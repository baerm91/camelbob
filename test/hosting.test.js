import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { GameEngine } from '../src/gameEngine.js';
import { createMcpServerForEngine } from '../src/mcpServer.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

test('Neustart stellt aktiven Speicherplatz und getrennte Spielstände wieder her', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camelbob-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const open = () => new GameEngine({ savePath: path.join(dir, 'savegame.json') });
  const game = open();
  game.round = 3;
  game.saveToSlot('Taverne');
  game.round = 7;
  game.scheduleSave();
  game.loadFromSlot('Taverne');
  assert.equal(game.round, 3);
  game.round = 4;
  game.saveToDiskNow();
  const restored = open();
  assert.equal(restored.activeSlot, 'taverne');
  assert.equal(restored.round, 4);
  restored.deleteSaveSlot('taverne');
  restored.saveToDiskNow();
  assert.equal(open().round, 7);
});

test('Fehler bei Migration oder Slot-Markierung lassen den laufenden Stand unangetastet', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camelbob-'));
  const savePath = path.join(dir, 'savegame.json');
  const game = new GameEngine({savePath});
  t.after(() => {
    clearTimeout(game._saveTimer);
    fs.rmSync(dir, {recursive:true, force:true});
  });
  game.round = 2;
  game.saveToSlot('kopie');
  game.round = 11;
  const hero = game.joinOrReconnectPlayer({name:'Anna',classId:'barbar'});
  const broken = path.join(dir, 'saves', 'defekt.json');
  fs.writeFileSync(broken, JSON.stringify({round:4, players:[null]}));
  assert.throws(() => game.loadFromSlot('defekt'));
  assert.equal(game.round,11);
  assert.equal(game.players.get(hero.id),hero);
  fs.mkdirSync(savePath + '.active');
  assert.throws(() => game.loadFromSlot('kopie'));
  game.saveToDiskNow();
  assert.equal(JSON.parse(fs.readFileSync(savePath)).round,11);
  assert.equal(game.activeSlot,'default');
});

test('Railway startet ohne Volume nicht', () => {
  const result = spawnSync(process.execPath, ['src/server.js'], {
    env: { ...process.env, RAILWAY_PROJECT_ID: 'test', RAILWAY_VOLUME_MOUNT_PATH: '',
      PRIVATE_ROOM: '1', ROOM_PIN: 'test', GM_SECRET: 'test' },
    encoding: 'utf8', timeout: 5000
  });
  assert.match(result.stderr, /Railway-Volume/);
});

test('Spielleiter kann MCP-Werkzeuge abrufen', async () => {
  const server = createMcpServerForEngine(new GameEngine({ enablePersistence:false }));
  const client = new Client({name:'hosting-test', version:'1'});
  const [a,b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  await client.connect(b);
  const {tools} = await client.listTools();
  assert.ok(tools.length > 5);
  await client.close();
  await server.close();
});
test('Raum-QR enthält die PIN nur nach Anmeldung und keinen persönlichen Schlüssel', async () => {
  const script = `
    import {server} from './src/server.js';
    import assert from 'node:assert/strict';
    import {once} from 'node:events';
    if (!server.listening) await once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    try {
      assert.equal((await fetch(base+'/api/join-info')).status,401);
      const id='hero_0012abcd';
      const key=(await import('node:crypto')).createHmac('sha256','test').update('resume:'+id).digest('base64url');
      const access=(id,key)=>fetch(base+'/api/hero-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,key})});
      assert.equal((await access(id,'')).status,401);
      assert.equal((await access('hero_00000000',key)).status,401);
      const personal=await access(id,key);
      assert.equal(personal.status,204);
      const personalCookie=personal.headers.get('set-cookie').split(';')[0];
      assert.equal((await fetch(base+'/play',{headers:{cookie:personalCookie}})).status,200);
      const overview=await (await fetch(base+'/',{headers:{cookie:personalCookie}})).text();
      assert.ok(overview.includes('id="adventures"') && !overview.includes('id="play-screen"'));
      const home=await (await fetch(base+'/play',{headers:{cookie:personalCookie}})).text();
      assert.ok(home.includes('id="voice-choice"') && home.includes('id="play-screen"'));
      assert.ok(home.includes('id="hdr-invite-btn"') && home.includes('id="party-invite-btn"') && home.includes('id="invite-modal"'));
      assert.ok(!(await (await fetch(base+'/screen',{headers:{cookie:personalCookie}})).text()).includes('id="play-screen"'));
      assert.equal((await fetch(base+'/api/gm/state',{headers:{cookie:personalCookie}})).status,401);
      const screen=await fetch(base+'/screen?pin=4321');
      const cookie=screen.headers.get('set-cookie').split(';')[0];
      assert.match(screen.headers.get('set-cookie'),/Max-Age=15552000/);
      assert.match(screen.headers.get('set-cookie'),/HttpOnly/);
      assert.equal((await fetch(base+'/play',{headers:{cookie:cookie+'wrong'}})).status,401);
      const session=await fetch(base+'/play',{method:'POST',body:new URLSearchParams({pin:'4321'}),redirect:'manual'});
      assert.equal(session.status,303);
      assert.doesNotMatch(session.headers.get('set-cookie'),/Max-Age=/);
      assert.equal((await fetch(base+'/api/adventures')).status,401);
      const back=await fetch(base+'/play?a=wald-1',{method:'POST',body:new URLSearchParams({pin:'4321'}),redirect:'manual'});
      assert.equal(back.headers.get('location'),'/play?a=wald-1');
      assert.equal((await fetch(base+'/api/state?a=wald-1',{headers:{cookie}})).status,404);
      const info=await (await fetch(base+'/api/join-info',{headers:{cookie}})).json();
      assert.equal(info.url,'https://room.example/play?pin=4321');
      assert.ok(info.qrDataUrl.startsWith('data:image/png;base64,'));
      assert.equal((await fetch(base+'/api/gm/state',{headers:{cookie}})).status,401);
    } finally { server.close(); }
  `;
  const result=spawnSync(process.execPath,['--input-type=module','-e',script],{
    env:{...process.env, HOST:'127.0.0.1', PORT:'39875', PUBLIC_URL:'https://room.example',
      PRIVATE_ROOM:'1', ROOM_PIN:'4321', GM_SECRET:'test', VERCEL:'0',RAILWAY_PROJECT_ID:''},
    encoding:'utf8',timeout:10000
  });
  assert.equal(result.status,0,result.stderr);
});

test('Compact MCP waits preserve questions, prior actions and dice results', async t => {
  const game = new GameEngine({enablePersistence:false});
  const hero = game.joinOrReconnectPlayer({name:'Lina',classId:'barbar'});
  const server = createMcpServerForEngine(game);
  const client = new Client({name:'turn-test',version:'1'});
  const [a,b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  await client.connect(b);
  t.after(async () => { await client.close(); await server.close(); });
  const call = async (name,args={}) => {
    const response = await client.callTool({name, arguments:args});
    const text = response.content[0].text;
    assert.equal(text.includes('\n'),false);
    return JSON.parse(text);
  };
  const wait = mode => call('wait_for_players',{mode, timeoutSeconds:1});
  assert.deepEqual(await wait('actions'),{ready:false,timedOut:true,waitingFor:['Lina']});
  const q = game.askQuestion(hero.id,'Wo?');
  const question = await wait('actions');
  assert.equal(question.pendingQuestions[0].id,q.id);
  assert.equal(question.state.shop,undefined);
  game.answerQuestion({questionId:q.id,answer:'Hier'});
  game.submitAction(hero.id,'Suche');
  assert.equal((await wait('actions')).state.players[0].pendingAction,'Suche');
  const roll = game.requestRoll({playerId:hero.id});
  const result = game.resolveRoll(hero.id,roll.id);
  assert.deepEqual((await wait('rolls')).state.players[0].lastRoll,JSON.parse(JSON.stringify(result)));
  const loot = await call('update_player',{playerId:hero.id,treasures:[{name:'Ring',description:'Blau'}]});
  assert.ok(loot.itemLore[0].artId);
  assert.ok((await call('get_game_state')).shop);
});

test('join-info reveals PIN only with valid x-room-pin header in non-private PIN rooms', () => {
  const script = `
    import {server} from './src/server.js';
    import assert from 'node:assert/strict';
    import {once} from 'node:events';
    if (!server.listening) await once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    try {
      const noPin = await (await fetch(base+'/api/join-info',{headers:{'x-forwarded-for':'203.0.113.10'}})).json();
      assert.equal(noPin.url,'https://room.example/play');
      assert.equal(noPin.roomPinHint,null);
      const wrongPin = await (await fetch(base+'/api/join-info',{headers:{'x-forwarded-for':'203.0.113.10','x-room-pin':'0000'}})).json();
      assert.equal(wrongPin.url,'https://room.example/play');
      assert.equal(wrongPin.roomPinHint,null);
      const validPin = await (await fetch(base+'/api/join-info',{headers:{'x-forwarded-for':'203.0.113.10','x-room-pin':'4321'}})).json();
      assert.equal(validPin.url,'https://room.example/play?pin=4321');
      assert.equal(validPin.roomPinHint,'4321');
      assert.ok(validPin.qrDataUrl.startsWith('data:image/png;base64,'));
    } finally { server.close(); }
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: '39877',
      PUBLIC_URL: 'https://room.example',
      PRIVATE_ROOM: '0',
      ROOM_PIN: '4321',
      GM_SECRET: 'test',
      VERCEL: '0',
      RAILWAY_PROJECT_ID: ''
    },
    encoding: 'utf8',
    timeout: 10000
  });
  assert.equal(result.status, 0, result.stderr);
});
