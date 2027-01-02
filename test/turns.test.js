import test from 'node:test';
import assert from 'node:assert/strict';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { GameEngine } from '../src/gameEngine.js';
import { CloudGame } from '../src/cloudGame.js';

const scene = title => ({title, description:title + '. Was tut ihr?', mood:'tavern'});

function party() {
  const game = new GameEngine({enablePersistence:false});
  const lina = game.joinOrReconnectPlayer({name:'Lina',classId:'barbar'});
  const tara = game.joinOrReconnectPlayer({name:'Tara',classId:'magier'});
  game.narrate(scene('Eins'));
  return {game, lina, tara};
}

test('Zu lange Korrekturen verändern die bisherige Aktion nicht', () => {
  const {game,lina} = party();
  const original = 'a'.repeat(400);
  game.submitAction(lina.id, original);
  assert.throws(() => game.submitAction(lina.id, original + ' weiter'), /400/);
  assert.equal(lina.pendingAction, original);
});

test('Die Geschichte geht erst weiter, wenn alle eingereicht haben', () => {
  const {game, lina, tara} = party();
  game.submitAction(lina.id,'Ich lausche');
  assert.throws(() => game.narrate(scene('Zu früh')), err => err.code === 'WAITING' && /Tara/.test(err.message) && !/Lina/.test(err.message));
  assert.throws(() => game.narrate({...scene('Zu früh'),clearActions:false}), /Tara/);
  assert.equal(game.scene.title,'Eins');
  assert.equal(lina.pendingAction,'Ich lausche');
  game.submitAction(tara.id,'Ich warte');
  game.narrate(scene('Zwei'));
  assert.equal(game.round,3);
});

test('Eine zweite Szene im selben Zug ersetzt die erste nicht', () => {
  const {game} = party();
  assert.throws(() => game.narrate(scene('Doppelt')), /Lina, Tara/);
  assert.equal(game.scene.title,'Eins');
  game.narrate({...scene('Von Hand'),skipWaiting:true});
  assert.equal(game.scene.title,'Von Hand');
});

test('Auf ein Handy im Standby wird gewartet, bis der Held pausiert wird', async () => {
  const {game, lina, tara} = party();
  game.submitAction(lina.id,'Ich lausche');
  assert.throws(() => game.pauseAbsentPlayer(lina.id,tara.id), /online/);
  game.setPlayerConnected(tara.id,false);
  assert.equal((await game.waitForPlayers({timeoutMs:1000})).ready,false);
  assert.throws(() => game.narrate(scene('Zu früh')), /Tara/);
  const waiting = game.waitForPlayers({timeoutMs:3000});
  game.pauseAbsentPlayer(lina.id,tara.id);
  assert.equal((await waiting).ready,true);
  game.narrate(scene('Zwei'));
  game.submitAction(lina.id,'Weiter');
  game.setPlayerConnected(tara.id,true);
  game.pausePlayer(tara.id,false);
  assert.throws(() => game.narrate(scene('Zu früh')), /Tara/);
});

test('Offene Proben halten die Szene an und verfallen mit ihr', () => {
  const {game, lina, tara} = party();
  game.submitAction(lina.id,'A');
  game.submitAction(tara.id,'B');
  game.requestRoll({playerId:tara.id,stat:'GES',dc:12});
  assert.throws(() => game.narrate(scene('Zu früh')), /Tara/);
  game.setPlayerConnected(tara.id,false);
  assert.throws(() => game.narrate(scene('Zu früh')), /Tara/);
  game.pausePlayer(tara.id,true);
  game.narrate(scene('Zwei'));
  assert.equal(tara.pendingRoll,null);
});

test('Eine neue Serverinstanz spielt keine alten Szenen erneut ab', async () => {
  let saved;
  const store = {
    async read(tag) { if (saved?.etag !== tag) return structuredClone(saved); },
    async write(data,tag) {
      if (saved?.etag !== tag) throw new BlobPreconditionFailedError();
      saved = {etag:String(data.revision),data:structuredClone(data)};
      return saved.etag;
    }
  };
  const a = new CloudGame(store), b = new CloudGame(store);
  await a.change(g => g.narrate(scene('Eins')));
  await a.change(g => g.narrate(scene('Zwei')));
  const seen = [];
  b.on('narration',e => seen.push(e.title));
  const stop = b.watch();
  await b.refresh();
  assert.deepEqual(seen,[]);
  await a.change(g => g.narrate(scene('Drei')));
  await a.change(g => g.narrate(scene('Vier')));
  await b.refresh();
  stop();
  assert.deepEqual(seen,['Vier']);
});

test('Verkaufspreis entspricht der Anzeige, Ausrüstung wird abgelegt', () => {
  const {game, lina} = party();
  game.manageShop({action:'open',name:'Gundrens Schmiede'});
  const item = game.getPlayerState(lina.id).player.inventoryDetailed.find(i => i.equippedSlot === 'weapon');
  const gold = lina.gold;
  const sale = game.sellItem(lina.id,item.name);
  assert.equal(sale.sellPrice,Math.max(1,item.sellPrice || Math.floor((item.price || 10) * 0.5)));
  assert.equal(lina.gold,gold + sale.sellPrice);
  assert.equal(lina.equipped.weapon,null);
  assert.ok(!lina.inventory.includes(item.name));
});

test('Der Erfahrungsbalken beginnt mit jeder Stufe neu', () => {
  const {game, lina} = party();
  assert.equal(game.getPlayerState(lina.id).player.xpLevelStart,0);
  game.awardXp({amount:160,playerId:lina.id});
  game.levelUpPlayer(lina.id,{statToBoost:'STR'});
  const {xp,xpLevelStart,xpToNextLevel} = game.getPlayerState(lina.id).player;
  assert.deepEqual([xp,xpLevelStart,xpToNextLevel],[160,100,250]);
});
