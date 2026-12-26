import { CloudGame } from '../src/cloudGame.js';
import { BlobPreconditionFailedError } from '@vercel/blob';
import test from 'node:test';
import assert from 'node:assert/strict';

function memoryStore() {
  let saved;
  return {
    async read(tag) { if (saved?.etag !== tag) return structuredClone(saved); },
    async write(data, tag) {
      if (saved?.etag !== tag) throw new BlobPreconditionFailedError();
      saved = {etag:String(data.revision),data:structuredClone(data)};
      return saved.etag;
    }
  };
}

test('Two instances preserve simultaneous joins, actions and saved games', async () => {
  const store = memoryStore();
  const a = new CloudGame(store), b = new CloudGame(store);
  const clients = [a,b];
  const players = await Promise.all(clients.map((room,i) =>
    room.change(g => g.joinOrReconnectPlayer({name:'Test'+i,classId:'barbar'}))));
  await Promise.all(clients.map((room,i) => room.change(g => g.submitAction(players[i].id,'Zug'+i))));
  await a.change(g => g.saveToSlot('Test'));
  await b.change(g => g.leavePlayer(players[0].id));
  const fresh = new CloudGame(store);
  await fresh.refresh();
  assert.equal(fresh.players.size,1);
  await fresh.change(g => g.loadFromSlot('Test'));
  for (const [i,player] of players.entries()) assert.equal(fresh.players.get(player.id).pendingAction,'Zug'+i);
  await b.refresh();
  assert.equal(b.activeSlot,'test');
  assert.equal(b.players.size,2);
});

test('Failed writes do not publish or mutate the room', async () => {
  const store=memoryStore();
  store.write=async()=>{throw new Error('offline')};
  const room=new CloudGame(store);
  let emitted=false;
  room.on('state_changed',()=>{emitted=true});
  await assert.rejects(room.change(g=>g.joinOrReconnectPlayer({name:'Test',classId:'barbar'})), /offline/);
  assert.equal(emitted,false);
  assert.equal(room.players.size,0);
});

test('Import preserves one hero across reconnects and rejects duplicate IDs and names', async () => {
  const store = memoryStore();
  const game = new CloudGame(store);
  const source = new CloudGame(store);
  const hero = source.joinOrReconnectPlayer({name:'Test',classId:'waldlaeufer',raceId:'elf'});
  hero.connected = false;
  hero.gold = 70;
  await game.change(g => g.importHero(hero));
  const fresh = new CloudGame(store);
  await fresh.refresh();
  assert.deepEqual(fresh.players.get(hero.id),hero);
  assert.equal(fresh.data.personalHeroes[hero.id],true);
  await assert.rejects(fresh.change(g=>g.importHero({...hero,name:'Other'})),/bereits/);
  await assert.rejects(fresh.change(g=>g.importHero({...hero,id:'hero_00000000'})),/bereits/);
  assert.equal(fresh.players.size,1);
});

test('Room chat survives reload without submitting actions or changing GM context', async () => {
  const store=memoryStore(), room=new CloudGame(store);
  const player=await room.change(g=>g.joinOrReconnectPlayer({name:'Testelf',classId:'barbar'}));
  const msg={id:'message-0001',text:'  Hallo Team!  ',name:'Spielleitung',author:'gm'};
  await room.change(g=>g.postChat(player.id,msg));
  await room.change(g=>g.postChat(player.id,msg));
  const fresh=new CloudGame(store);
  await fresh.refresh();
  const chat=fresh.getPlayerState(player.id).chat;
  assert.equal(chat.length,1);
  assert.equal(chat[0].name,player.name);
  assert.equal(chat[0].author,player.id);
  assert.equal(chat[0].text,'Hallo Team!');
  assert.deepEqual(chat,fresh.getPublicState().chat);
  assert.equal(fresh.players.get(player.id).pendingAction,null);
  assert.ok(!JSON.stringify(fresh.getFullStateForGM()).includes('Hallo Team!'));
  await assert.rejects(fresh.change(g=>g.postChat(null,msg)),/beitreten/);
  await assert.rejects(fresh.change(g=>g.postChat(player.id,{...msg,text:'x'.repeat(501)})),/500/);
});

function enableArchives(store) {
  const files = new Map();
  store.archive = async value => {
    const path = 'archive/' + files.size;
    files.set(path, JSON.stringify(value));
    return path;
  };
  store.retrieve = async path => JSON.parse(files.get(path));
  return files;
}

test('Legacy slots are backed up, indexed and loaded only when selected', async () => {
  const store = memoryStore(), game = new CloudGame(store);
  await game.change(g => g.joinOrReconnectPlayer({name:'Lina',classId:'barbar'}));
  await game.change(g => g.data.owners[[...g.players.keys()][0]] = 'socket');
  await game.change(g => g.saveToSlot('Burg'));
  const original = structuredClone(game.data);
  const files = enableArchives(store);
  await game.change(g => g.round++);
  assert.deepEqual(await store.retrieve(game.data.legacyBackup), original);
  assert.equal(files.size, 2);
  assert.equal(game.data.slots.burg.players, undefined);
  const fresh = new CloudGame(store);
  await fresh.refresh();
  assert.deepEqual(fresh.listSaveSlots().find(s => s.slot === 'burg').heroNames,['Lina']);
  const ref = fresh.data.slots.burg.archive;
  const bytes = files.get(ref);
  files.set(ref, '{"round":99}');
  await assert.rejects(fresh.change(g => g.loadFromSlot('Burg')), /beschädigt/);
  assert.equal(fresh.activeSlot, 'default');
  files.set(ref, bytes);
  await fresh.change(g => g.loadFromSlot('Burg'));
  assert.equal(fresh.round, original.slots.burg.round);
  await fresh.change(g => g.loadFromSlot('default'));
  assert.equal(fresh.round, original.slots.burg.round + 1);
  assert.equal(fresh.data.slots.burg.archive, ref);
  await fresh.change(g => g.round++);
  assert.equal(files.size, 3);
});

test('Failed archive and duplicate chat cannot advance the published revision', async () => {
  const store = memoryStore(), room = new CloudGame(store);
  const hero = await room.change(g => g.joinOrReconnectPlayer({name:'Lina',classId:'barbar'}));
  const msg = {id:'message-12345',text:'Hi'};
  await room.change(g => g.postChat(hero.id,msg));
  const revision = room.data.revision;
  await room.change(g => g.postChat(hero.id,msg));
  assert.equal(room.data.revision,revision);
  store.archive = async () => { throw new Error('offline'); };
  await assert.rejects(room.change(g => g.saveToSlot('Test')), /offline/);
  assert.equal(room.data.revision, revision);
  assert.equal(room.listSaveSlots().length,1);
});

test('Stale no-op is re-evaluated after another instance changes the player', async () => {
  const store = memoryStore(), a = new CloudGame(store), b = new CloudGame(store);
  const hero = await a.change(g => g.joinOrReconnectPlayer({name:'Lina',classId:'barbar'}));
  await b.change(g => g.pausePlayer(hero.id,true));
  await a.change(g => g.pausePlayer(hero.id,false));
  await b.refresh();
  assert.equal(b.players.get(hero.id).paused,false);
});

test('Idle polling slows down but GM waits restore fast sync and release timers', () => {
  const room = new CloudGame(memoryStore());
  const stop = room.watch();
  room.lastActivity -= 65000;
  assert.equal(room.pollDelay(),5000);
  room.lastActivity -= 300000;
  assert.equal(room.pollDelay(),15000);
  const resume = room.watch(true);
  assert.equal(room.pollDelay(),1500);
  resume();
  stop();
  assert.equal(room.watchers,0);
});

test('Phone history pages survive archiving, concurrent turns and slot changes', async () => {
  const store=memoryStore();
  enableArchives(store);
  const room=new CloudGame(store);
  for (let n=1;n<=64;n++) await room.change(g => g.narrate({description:String(n)}));
  assert.ok(room.narrationHistory.length <= 40);
  await room.change(g => g.saveToSlot('Nordtor'));
  const first=await room.historyPage();
  assert.equal(first.entries[0].description,'63');
  await room.change(g => g.narrate({description:'65'}));
  const results=[...first.entries];
  let before=first.before;
  while (before) {
    const page=await room.historyPage(before);
    results.push(...page.entries);
    before=page.before;
  }
  assert.deepEqual(results.map(e => Number(e.description)), Array.from({length:63},(_,i) => 63-i));
  const fresh=new CloudGame(store);
  await fresh.change(g => g.loadFromSlot('Nordtor'));
  assert.equal((await fresh.historyPage(1)).entries[0].description,'1');
  assert.equal((await fresh.historyPage()).entries[0].description,'63');
});
