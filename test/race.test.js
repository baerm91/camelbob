import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/gameEngine.js';

test('Mensch erhält drei Boni, auch nach einem Volkswechsel', () => {
  const game = new GameEngine({enablePersistence:false});
  const p = game.joinOrReconnectPlayer({name:'Test',classId:'barbar',raceId:'mensch'});
  const expected = {STR:16,GES:13,KON:14,INT:8,WEI:11,CHA:10};
  assert.deepEqual(p.stats,expected);
  game.editCharacter(p.id,{raceId:'elf'});
  game.editCharacter(p.id,{raceId:'mensch'});
  assert.deepEqual(p.stats,expected);
});

test('Ältere Menschen behalten ihre Werte bis zum Wechsel, Stufenboni bleiben erhalten', () => {
  const game = new GameEngine({enablePersistence:false});
  const p = game.joinOrReconnectPlayer({name:'Test',classId:'barbar',raceId:'mensch'});
  p.raceTrait='Vielseitigkeit: +1 auf alle 6 Attribute – anpassungsfähig und entschlossen in jeder Lage.';
  p.stats={STR:16,GES:13,KON:15,INT:10,WEI:11,CHA:11};
  assert.equal(game.getPlayerState(p.id).player.raceBonuses.INT,1);
  game.editCharacter(p.id,{raceId:'elf'});
  assert.deepEqual(p.stats,{STR:15,GES:14,KON:14,INT:10,WEI:10,CHA:10});
});
