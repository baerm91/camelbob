import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { Server as SocketIOServer } from 'socket.io';
import { io as createClient } from 'socket.io-client';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { GameEngine } from '../src/gameEngine.js';
import { CloudGame } from '../src/cloudGame.js';
import { installPlayerGm, releasePlayerHost, PLAYER_GM_TOOLS } from '../src/playerGm.js';

function memoryStore() {
  let saved;
  const archives = new Map();
  return {
    async archive(value) {
      const path = 'archive/' + archives.size;
      archives.set(path, JSON.stringify(value));
      return path;
    },
    async retrieve(path) {
      return JSON.parse(archives.get(path));
    },
    async read(tag) {
      if (saved?.etag !== tag) return structuredClone(saved);
    },
    async write(data, tag) {
      if (saved?.etag !== tag) throw new BlobPreconditionFailedError();
      saved = { etag: String(data.revision), data: structuredClone(data) };
      return saved.etag;
    }
  };
}

async function createHarness(engine, cloud) {
  const httpServer = http.createServer();
  const io = new SocketIOServer(httpServer);
  const bindPlayerGm = installPlayerGm(io, engine, cloud);

  io.on('connection', (socket) => {
    socket.on('test:join', async (name, ack) => {
      const run = (game) => game.joinOrReconnectPlayer({ name, classId: 'barbar' });
      const player = cloud ? await engine.change(run) : run(engine);
      socket.data.playerId = player.id;
      socket.join(`player:${player.id}`);
      ack({ ok: true, player });
    });
    socket.on('test:ask', async (text, ack) => {
      const run = (game) => game.askQuestion(socket.data.playerId, text);
      const q = cloud ? await engine.change(run) : run(engine);
      ack({ ok: true, question: q });
    });
    socket.on('test:leave', async (ack) => {
      const id = socket.data.playerId;
      const run = (game) => {
        game.leavePlayer(id);
        releasePlayerHost(game, id);
      };
      if (cloud) await engine.change(run);
      else run(engine);
      socket.leave(`player:${id}`);
      socket.data.playerId = null;
      ack({ ok: true });
    });
    socket.on('disconnect', () => {
      const id = socket.data.playerId;
      if (!id) return;
      if (cloud) engine.change((g) => g.setPlayerConnected(id, false)).catch(() => {});
      else engine.setPlayerConnected(id, false);
    });
    bindPlayerGm(socket);
  });

  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${httpServer.address().port}`;
  const clients = [];

  async function connectPlayer(name) {
    const client = createClient(url, { transports: ['websocket'] });
    clients.push(client);
    await new Promise((resolve, reject) => {
      client.once('connect', resolve);
      client.once('connect_error', reject);
    });
    const joined = await client.emitWithAck('test:join', name);
    assert.equal(joined.ok, true);
    return { socket: client, player: joined.player };
  }

  async function close() {
    for (const c of clients) c.disconnect();
    io.close();
    await new Promise((resolve) => httpServer.close(resolve));
  }

  return { connectPlayer, close };
}

test('Player GM claim, tool allowlist, privacy, single-host lock and release (GameEngine)', async (t) => {
  const engine = new GameEngine({ enablePersistence: false });
  const h = await createHarness(engine, false);
  t.after(() => h.close());

  const a = await h.connectPlayer('Lina');
  const b = await h.connectPlayer('Tara');

  const claimA = await a.socket.emitWithAck('gm:claim', { provider: 'openai' });
  assert.equal(claimA.ok, true);
  assert.ok(claimA.leaseId);
  assert.ok(claimA.prompt.includes('D&D 5e'));

  const toolNames = claimA.tools.map((tool) => tool.function.name);
  assert.equal(toolNames.length, 13);
  assert.equal(PLAYER_GM_TOOLS.length, 13);
  for (const forbidden of ['reset_game', 'attach_artwork', 'wait_for_players']) {
    assert.ok(!toolNames.includes(forbidden), `${forbidden} must not be exposed`);
  }

  // gmHost visible without leaseId
  const pub = engine.getPublicState();
  assert.equal(pub.gmHost.playerId, a.player.id);
  assert.equal(pub.gmHost.name, 'Lina');
  assert.equal(pub.gmHost.provider, 'openai');
  assert.equal(pub.gmHost.online, true);
  assert.equal(pub.gmHost.leaseId, undefined);
  assert.equal(engine.getPlayerState(b.player.id).gmHost.leaseId, undefined);

  // Resume with existing leaseId keeps same leaseId
  const resumed = await a.socket.emitWithAck('gm:claim', { provider: 'gemini', leaseId: claimA.leaseId });
  assert.equal(resumed.ok, true);
  assert.equal(resumed.leaseId, claimA.leaseId);
  assert.equal(engine.getPublicState().gmHost.provider, 'gemini');

  // Single-host lock blocks second online player EVEN with force: true
  const blocked = await b.socket.emitWithAck('gm:claim', { provider: 'anthropic' });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'HOST_ACTIVE');
  const blockedForce = await b.socket.emitWithAck('gm:claim', { provider: 'anthropic', force: true });
  assert.equal(blockedForce.ok, false);
  assert.equal(blockedForce.code, 'HOST_ACTIVE');

  // Private question sends spoiler-free wakeup ONLY to active host
  const wakeA = [];
  const wakeB = [];
  a.socket.on('gm:wakeup', (msg) => wakeA.push(msg));
  b.socket.on('gm:wakeup', (msg) => wakeB.push(msg));
  await b.socket.emitWithAck('test:ask', 'Geheime Frage über den Drachen');
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(wakeA, [{ reason: 'question' }]);
  assert.deepEqual(wakeB, []);
  assert.equal(engine.getPublicState().unansweredQuestionCount, 0);
  assert.doesNotMatch(JSON.stringify(engine.getPublicState()), /Drachen/);

  // Gameplay tools work and forbidden tools are rejected
  const stateRes = await a.socket.emitWithAck('gm:state', { leaseId: claimA.leaseId });
  assert.equal(stateRes.ok, true);
  assert.equal(stateRes.state.pendingQuestions[0].text, 'Geheime Frage über den Drachen');

  const ans = await a.socket.emitWithAck('gm:tool', {
    leaseId: claimA.leaseId,
    name: 'answer_question',
    args: { answer: 'Der Drache schläft.', suggestedOptions: ['Leise schleichen'] }
  });
  assert.equal(ans.ok, true);

  const nar = await a.socket.emitWithAck('gm:tool', {
    leaseId: claimA.leaseId,
    name: 'narrate',
    args: {
      title: 'Tor der Nebel',
      description: 'Der Wind pfeift durch das alte Eisentor. Was tut ihr?',
      recap: 'Die Helden stehen vor dem Eisentor.',
      mood: 'mystery',
      suggestedOptions: ['Tor prüfen', 'Klopfen', 'Lauschen']
    }
  });
  assert.equal(nar.ok, true);

  const stateAfter = await a.socket.emitWithAck('gm:state', { leaseId: claimA.leaseId });
  assert.equal(stateAfter.state.recap, 'Die Helden stehen vor dem Eisentor.');
  assert.equal(stateAfter.state.recentScenes.at(-1).title, 'Tor der Nebel');

  const rollReq = await a.socket.emitWithAck('gm:tool', {
    leaseId: claimA.leaseId,
    name: 'request_roll',
    args: { playerId: b.player.id, skill: 'Wahrnehmung', dc: 13, reason: 'Nach Fallen suchen' }
  });
  assert.equal(rollReq.ok, true);

  const upd = await a.socket.emitWithAck('gm:tool', {
    leaseId: claimA.leaseId,
    name: 'update_player',
    args: { playerId: b.player.id, hpDelta: -2, goldDelta: 5 }
  });
  assert.equal(upd.ok, true);

  const xp = await a.socket.emitWithAck('gm:tool', {
    leaseId: claimA.leaseId,
    name: 'award_xp',
    args: { amount: 25, reason: 'Gutes Rollenspiel' }
  });
  assert.equal(xp.ok, true);

  const foe = await a.socket.emitWithAck('gm:tool', {
    leaseId: claimA.leaseId,
    name: 'manage_enemies',
    args: { action: 'add', name: 'Moorwolf', hp: 11, maxHp: 11, ac: 12 }
  });
  assert.equal(foe.ok, true);

  for (const bad of ['reset_game', 'attach_artwork', 'unknown_tool']) {
    const res = await a.socket.emitWithAck('gm:tool', { leaseId: claimA.leaseId, name: bad, args: {} });
    assert.equal(res.ok, false);
  }

  // Online host must release before another player can take over
  const stillBlocked = await b.socket.emitWithAck('gm:claim', { provider: 'openrouter', force: true });
  assert.equal(stillBlocked.ok, false);
  assert.equal(stillBlocked.code, 'HOST_ACTIVE');

  const relA = await a.socket.emitWithAck('gm:release', { leaseId: claimA.leaseId });
  assert.equal(relA.ok, true);
  assert.equal(engine.getPublicState().gmHost, null);

  // Old leaseId is invalidated after release
  const oldState = await a.socket.emitWithAck('gm:state', { leaseId: claimA.leaseId });
  assert.equal(oldState.ok, false);
  assert.equal(oldState.code, 'NOT_HOST');

  const oldTool = await a.socket.emitWithAck('gm:tool', {
    leaseId: claimA.leaseId,
    name: 'narrate',
    args: { title: 'X', description: 'Y', mood: 'tavern' }
  });
  assert.equal(oldTool.ok, false);
  assert.equal(oldTool.code, 'NOT_HOST');

  // Now b can claim cleanly
  const claimedB = await b.socket.emitWithAck('gm:claim', { provider: 'openrouter' });
  assert.equal(claimedB.ok, true);

  // Release clears gmHost
  const rel = await b.socket.emitWithAck('gm:release', { leaseId: claimedB.leaseId });
  assert.equal(rel.ok, true);
  assert.equal(engine.getPublicState().gmHost, null);

  // Clear on leave
  const c = await h.connectPlayer('Kaelen');
  const claimC = await c.socket.emitWithAck('gm:claim', { provider: 'custom' });
  assert.equal(claimC.ok, true);
  await c.socket.emitWithAck('test:leave');
  assert.equal(engine.getPublicState().gmHost, null);

  // Disconnected host can be replaced and old lease is rejected
  const claimA2 = await a.socket.emitWithAck('gm:claim', { provider: 'openai' });
  assert.equal(claimA2.ok, true);
  a.socket.disconnect();
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(engine.getPublicState().gmHost.online, false);
  const claimB2 = await b.socket.emitWithAck('gm:claim', { provider: 'openai' });
  assert.equal(claimB2.ok, true);
  assert.equal(engine.getPublicState().gmHost.playerId, b.player.id);
  const staleTool = await b.socket.emitWithAck('gm:tool', {
    leaseId: claimA2.leaseId,
    name: 'narrate',
    args: { title: 'X', description: 'Y', mood: 'tavern' }
  });
  assert.equal(staleTool.ok, false);
  assert.equal(staleTool.code, 'NOT_HOST');
});

test('Player GM works with CloudGame save slots, archiving and heroMissing', async (t) => {
  const store = memoryStore();
  const cloudGame = new CloudGame(store);
  const h = await createHarness(cloudGame, true);
  t.after(() => h.close());

  const a = await h.connectPlayer('Lina');
  const claim = await a.socket.emitWithAck('gm:claim', { provider: 'openai' });
  assert.equal(claim.ok, true);

  await a.socket.emitWithAck('gm:tool', {
    leaseId: claim.leaseId,
    name: 'narrate',
    args: { title: 'Anfang', description: 'Erste Szene.', mood: 'tavern' }
  });

  const saved1 = await a.socket.emitWithAck('gm:save_slot', { leaseId: claim.leaseId, slot: 'Start' });
  assert.equal(saved1.ok, true);
  assert.equal(saved1.slot, 'start');

  // Add second player and save second slot
  const b = await h.connectPlayer('Tara');
  const saved2 = await a.socket.emitWithAck('gm:save_slot', { leaseId: claim.leaseId, slot: 'Zwei' });
  assert.equal(saved2.ok, true);

  const list = await a.socket.emitWithAck('gm:saves', { leaseId: claim.leaseId });
  assert.equal(list.ok, true);
  assert.ok(list.slots.some((s) => s.slot === 'start'));
  assert.ok(list.slots.some((s) => s.slot === 'zwei'));

  // Lina releases, then Tara claims while both Lina and Tara are present
  const relCloud = await a.socket.emitWithAck('gm:release', { leaseId: claim.leaseId });
  assert.equal(relCloud.ok, true);
  const claimB = await b.socket.emitWithAck('gm:claim', { provider: 'gemini' });
  assert.equal(claimB.ok, true);

  // Tara loads 'start' where Tara is missing -> releases host cleanly
  const loadedMissing = await b.socket.emitWithAck('gm:load_slot', { leaseId: claimB.leaseId, slot: 'start' });
  assert.equal(loadedMissing.ok, true);
  assert.equal(loadedMissing.activeSlot, 'start');
  assert.equal(loadedMissing.heroMissing, true);
  assert.equal(cloudGame.getPublicState().gmHost, null);

  // Re-claim as Lina (who is in 'start') and verify 'zwei' can be loaded with Lina present
  const claimA = await a.socket.emitWithAck('gm:claim', { provider: 'openai' });
  assert.equal(claimA.ok, true);
  const loadedZwei = await a.socket.emitWithAck('gm:load_slot', { leaseId: claimA.leaseId, slot: 'zwei' });
  assert.equal(loadedZwei.ok, true);
  assert.equal(loadedZwei.activeSlot, 'zwei');
  assert.equal(loadedZwei.heroMissing, false);
  assert.equal(cloudGame.getPublicState().gmHost.playerId, a.player.id);
});

test('REST /api/gm/state still requires GM_SECRET when set', () => {
  const script = `
    import {server} from './src/server.js';
    import assert from 'node:assert/strict';
    import {once} from 'node:events';
    if (!server.listening) await once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    try {
      assert.equal((await fetch(base+'/api/gm/state')).status,401);
      assert.equal((await fetch(base+'/api/gm/state',{headers:{Authorization:'Bearer secret123'}})).status,200);
    } finally { server.close(); }
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: '39876',
      GM_SECRET: 'secret123',
      ROOM_PIN: '',
      PRIVATE_ROOM: '0',
      VERCEL: '0',
      RAILWAY_PROJECT_ID: ''
    },
    encoding: 'utf8',
    timeout: 10000
  });
  assert.equal(result.status, 0, result.stderr);
});

test('Hero GM vault syncs across devices (E2EE and server-encrypted), isolates players and supports same-hero handoff', async (t) => {
  const engine = new GameEngine({ enablePersistence: false });
  const rawVaults = new Map();
  const vaultSpy = {
    async read(id) {
      return rawVaults.has(id) ? structuredClone(rawVaults.get(id)) : null;
    },
    async write(id, rec) {
      rawVaults.set(id, structuredClone(rec));
    },
    async remove(id) {
      rawVaults.delete(id);
    }
  };

  const httpServer = http.createServer();
  const io = new SocketIOServer(httpServer);
  const bindPlayerGm = installPlayerGm(io, engine, false, vaultSpy);
  io.on('connection', (socket) => {
    socket.on('test:attach', (id, ack) => {
      socket.data.playerId = id;
      socket.join(`player:${id}`);
      ack({ ok: true });
    });
    bindPlayerGm(socket);
  });

  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${httpServer.address().port}`;
  const sockets = [];
  const open = async (id) => {
    const s = createClient(url, { transports: ['websocket'] });
    sockets.push(s);
    await new Promise((resolve, reject) => {
      s.once('connect', resolve);
      s.once('connect_error', reject);
    });
    assert.equal((await s.emitWithAck('test:attach', id)).ok, true);
    return s;
  };
  t.after(async () => {
    for (const s of sockets) s.disconnect();
    io.close();
    await new Promise((resolve) => httpServer.close(resolve));
  });

  const lina = engine.joinOrReconnectPlayer({ name: 'Lina', classId: 'barbar' });
  const tara = engine.joinOrReconnectPlayer({ name: 'Tara', classId: 'magier' });

  const pc = await open(lina.id);
  const phone = await open(lina.id);
  const other = await open(tara.id);

  // 1. E2EE vault save on PC -> load on Phone, isolated from Tara and game state
  const e2eeSave = await pc.emitWithAck('gm:vault_save', { mode: 'e2ee', iv: 'AAAAAAAAAAAA', ct: 'Y2lwaGVydGV4dA==' });
  assert.equal(e2eeSave.ok, true);
  assert.equal(e2eeSave.mode, 'e2ee');
  const loadedE2ee = await phone.emitWithAck('gm:vault_load', {});
  assert.equal(loadedE2ee.ok, true);
  assert.equal(loadedE2ee.vault.mode, 'e2ee');
  assert.equal(loadedE2ee.vault.iv, 'AAAAAAAAAAAA');
  assert.equal(loadedE2ee.vault.ct, 'Y2lwaGVydGV4dA==');
  assert.equal((await other.emitWithAck('gm:vault_load', {})).vault, null);

  // 2. Server-encrypted vault stores ciphertext (no plaintext key) and decrypts only for Lina
  const secretKey = 'sk-secret-test-key-12345';
  const plainSave = await pc.emitWithAck('gm:vault_save', {
    mode: 'plain',
    data: { provider: 'gemini', model: 'gemini-2.5-flash', effort: 'low', baseUrl: '', apiKey: secretKey, autoRun: true }
  });
  assert.equal(plainSave.ok, true);
  assert.equal(plainSave.mode, 'server');
  assert.doesNotMatch(JSON.stringify(rawVaults.get(lina.id)), new RegExp(secretKey));
  assert.doesNotMatch(JSON.stringify(engine.getPublicState()), new RegExp(secretKey));
  assert.doesNotMatch(JSON.stringify(engine.getPlayerState(lina.id)), new RegExp(secretKey));
  assert.doesNotMatch(JSON.stringify(engine.getFullStateForGM()), new RegExp(secretKey));

  const loadedPlain = await phone.emitWithAck('gm:vault_load', {});
  assert.equal(loadedPlain.ok, true);
  assert.equal(loadedPlain.vault.mode, 'plain');
  assert.equal(loadedPlain.vault.data.apiKey, secretKey);
  assert.equal(loadedPlain.vault.data.effort, 'low');
  assert.equal(loadedPlain.vault.data.provider, 'gemini');
  assert.equal(loadedPlain.vault.data.model, 'gemini-2.5-flash');
  assert.equal((await other.emitWithAck('gm:vault_load', {})).vault, null);

  // 3. Same-hero device handoff (PC -> Phone) revokes PC lease, keeps Tara blocked
  const claimPc = await pc.emitWithAck('gm:claim', { provider: 'gemini' });
  assert.equal(claimPc.ok, true);
  let pcRevoked = null;
  let phoneRevoked = null;
  pc.once('gm:revoked', (msg) => { pcRevoked = msg; });
  phone.once('gm:revoked', (msg) => { phoneRevoked = msg; });

  const claimPhone = await phone.emitWithAck('gm:claim', { provider: 'gemini' });
  assert.equal(claimPhone.ok, true);
  assert.notEqual(claimPhone.leaseId, claimPc.leaseId);
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(pcRevoked, { by: 'Lina', sameHero: true });
  assert.equal(phoneRevoked, null);

  assert.equal((await pc.emitWithAck('gm:state', { leaseId: claimPc.leaseId })).code, 'NOT_HOST');
  assert.equal((await phone.emitWithAck('gm:state', { leaseId: claimPhone.leaseId })).ok, true);
  assert.equal((await other.emitWithAck('gm:claim', { provider: 'openai', force: true })).code, 'HOST_ACTIVE');

  // 4. Vault deletion wipes saved credentials
  assert.equal((await phone.emitWithAck('gm:vault_delete', {})).ok, true);
  assert.equal((await pc.emitWithAck('gm:vault_load', {})).vault, null);
});
