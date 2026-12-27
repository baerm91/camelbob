import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Adventures } from '../src/adventures.js';
import { CloudGame } from '../src/cloudGame.js';
import { GameEngine } from '../src/gameEngine.js';
import { createMcpServerForEngine } from '../src/mcpServer.js';

function memoryCloud() {
  const files = new Map();
  let version = 0;
  const open = (key) => ({
    key,
    async read(tag) {
      const file = files.get(key);
      return file && file.etag !== tag ? structuredClone(file) : null;
    },
    async write(data, tag) {
      if (files.get(key)?.etag !== tag) throw new BlobPreconditionFailedError();
      const etag = String(++version);
      files.set(key, { etag, data: structuredClone(data) });
      return etag;
    }
  });
  const instance = () => new Adventures({ cloud: true, open, main: new CloudGame(open('game/room-v1.json')) });
  return { files, instance };
}

test('Cloud adventures run side by side without touching the first game', async () => {
  const { files, instance } = memoryCloud();
  const a = instance(), b = instance();
  const main = (await a.get('main')).engine;
  await main.change((g) => g.joinOrReconnectPlayer({ name: 'Elara', classId: 'barbar' }));
  const before = structuredClone(files.get('game/room-v1.json'));

  // Two server instances create an adventure at the same moment.
  const [wald, meer] = await Promise.all([a.create('Emmas Wald'), b.create('Meer')]);
  assert.match(wald.id, /^emmas-wald-[a-f0-9]{6}$/);
  assert.deepEqual((await instance().overview()).map((x) => x.title).sort(), ['Chroniken der Taverne', 'Emmas Wald', 'Meer']);

  const other = (await b.get(wald.id)).engine;
  await other.change((g) => g.joinOrReconnectPlayer({ name: 'Mia', classId: 'barbar' }));
  await other.change((g) => g.narrate({ title: 'Lichtung', description: 'Es raschelt.' }));
  assert.deepEqual(files.get('game/room-v1.json'), before);

  const list = await instance().overview();
  assert.deepEqual(list[0].heroes.map((h) => h.name), ['Elara']);
  const seen = list.find((x) => x.id === wald.id);
  assert.deepEqual([seen.heroes[0].name, seen.scene], ['Mia', 'Lichtung']);
  assert.equal(await a.get('unbekannt'), null);
  assert.equal(await a.get('../room-v1'), null);
  await assert.rejects(a.create('   '), /Namen/);
  assert.ok(meer.id);
});

test('Local adventures survive a restart in their own folders', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camelbob-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const start = () => new Adventures({
    main: new GameEngine({ savePath: path.join(dir, 'savegame.json') }), directory: path.join(dir, 'adventures')
  });
  const first = start();
  const { id } = await first.create('Höhle');
  const cave = (await first.get(id)).engine;
  cave.joinOrReconnectPlayer({ name: 'Mia', classId: 'barbar' });
  cave.saveToDiskNow();
  const list = await start().overview();
  assert.deepEqual(list.map((a) => [a.title, a.heroes.length]), [['Chroniken der Taverne', 0], ['Höhle', 1]]);
});

test('A game master tool never guesses between several adventures', async (t) => {
  const rooms = memoryCloud().instance();
  const main = (await rooms.get('main')).engine;
  const server = createMcpServerForEngine(main, true, rooms);
  const client = new Client({ name: 'adventure-test', version: '1' });
  const [x, y] = InMemoryTransport.createLinkedPair();
  await server.connect(x);
  await client.connect(y);
  t.after(async () => { await client.close(); await server.close(); });
  const narrate = (args) => client.callTool({ name: 'narrate', arguments: { title: 'Tor', description: 'Zu.', mood: 'forest', ...args } });

  const first = await narrate({}); assert.ok(!first.isError, first.content[0].text);
  const { id } = await rooms.create('Wald');
  const refused = await narrate({ title: 'Falsch' });
  assert.equal(refused.isError, true);
  assert.match(refused.content[0].text, new RegExp(id));
  assert.ok(!(await narrate({ title: 'Lichtung', adventure: id })).isError);
  assert.equal(main.scene.title, 'Tor');
  assert.equal((await rooms.get(id)).engine.scene.title, 'Lichtung');
  assert.ok(!(await client.callTool({ name: 'get_game_state', arguments: { adventure: 'main' } })).isError);
});
