import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GameEngine } from '../src/gameEngine.js';
import { CloudGame } from '../src/cloudGame.js';
import { turnResult } from '../src/mcpServer.js';

function party(game = new GameEngine({ enablePersistence: false })) {
  const lina = game.joinOrReconnectPlayer({ name: 'Lina', classId: 'barbar', backstory: 'Aus dem Norden.' });
  const tara = game.joinOrReconnectPlayer({ name: 'Tara', classId: 'magier' });
  return { game, lina, tara };
}

const scene = (title, extra = {}) => ({
  title, description: `${title}. Was tut ihr?`, mood: 'forest', skipWaiting: true, ...extra
});

test('Notizen werden zusammengeführt, ungültige halten die Szene nicht auf', () => {
  const { game } = party();
  game.narrate(scene('Mühle', { notes: [
    { kind: 'quest', name: 'Das verschwundene Mehl', text: 'Der Müller bittet um Hilfe.' },
    { kind: 'figur', name: 'Barnabas, der Müller', text: 'Freundlich.', secret: 'Er ist der Dieb.' }
  ] }));
  const result = game.narrate(scene('Keller', { notes: [
    { kind: 'quest', name: 'das verschwundene mehl', status: 'erledigt' },
    { kind: 'figur', name: 'Barnabas der Müller', text: 'Schuldet Lina Geld.' },
    { kind: 'drache', name: 'Unfug', text: 'x' },
    { kind: 'ort', name: 'Leer' }
  ] }));
  assert.equal(game.scene.title, 'Keller');
  assert.equal(result.skippedNotes.length, 2);
  assert.equal(game.book.length, 2);
  assert.equal(game.book[0].status, 'erledigt');
  assert.equal(game.book[0].text, 'Der Müller bittet um Hilfe.');
  assert.equal(game.book[1].text, 'Schuldet Lina Geld.');
  assert.equal(game.book[1].secret, 'Er ist der Dieb.');
});

test('Das Kampagnenbuch und seine Geheimnisse erreichen weder Bildschirm noch Handys', async () => {
  const { game, lina } = party();
  const seen = [];
  for (const event of ['narration', 'state_changed', 'player_updated']) game.on(event, (e) => seen.push(e));
  game.narrate(scene('Mühle', { notes: [
    { kind: 'figur', name: 'Zacharias', text: 'Notiztext', secret: 'Verräter' }
  ] }));
  for (const data of [seen, game.getPublicState(), game.getPlayerState(lina.id), await game.historyPage()]) {
    assert.doesNotMatch(JSON.stringify(data), /Zacharias|Notiztext|Verräter/);
  }
});

test('Erwähnte Einträge werden beigelegt, andere nur mit Namen genannt', () => {
  const { game, lina, tara } = party();
  game.narrate(scene('Mühle', { notes: [
    { kind: 'figur', name: 'Barnabas der Müller', text: 'Kennt den Geheimgang.' },
    { kind: 'figur', name: 'Alte Hexe', text: 'Lebt im Sumpf.' }
  ] }));
  game.narrate(scene('Lager'));
  game.submitAction(lina.id, 'Ich suche das Haus des Müllers');
  game.submitAction(tara.id, 'Ich nehme die alte Laterne');
  const state = game.getTurnStateForGM();
  assert.deepEqual(state.relevant.map((e) => e.name), ['Barnabas der Müller']);
  assert.deepEqual([...state.bookIndex.figuren].sort(), ['Alte Hexe', 'Barnabas der Müller']);
  assert.doesNotMatch(JSON.stringify(state), /Lebt im Sumpf/);
  const waited = turnResult({ ready: true, timedOut: false, state: game.getFullStateForGM() }, 'actions');
  assert.deepEqual(waited.mentioned.map((e) => e.name), ['Barnabas der Müller']);
});

test('Nachschlagen findet Notizen, Gegnerarten, Schätze, Chronik und alte Szenen', async () => {
  const { game, lina } = party();
  game.narrate(scene('Sumpf', { notes: [{ kind: 'ort', name: 'Rabenturm', text: 'Verlassen.' }] }));
  game.manageEnemies({ action: 'add', name: 'Moorwolf 1', kind: 'Moorwolf', hp: 9, description: 'Fürchtet Feuer.' });
  game.updatePlayer({ playerId: lina.id, treasures: [{ name: 'Mondsplitter', description: 'Leuchtet nachts.' }] });
  game.recordChronicle({ title: 'Der Brunnen', summary: 'Ihr habt den Brunnen gereinigt.' });
  const first = async (q) => (await game.lookUp(q)).results[0];
  assert.equal((await first('Rabenturm')).text, 'Verlassen.');
  assert.equal((await first('Moorwölfe Moorwolf')).text, 'Fürchtet Feuer.');
  assert.equal((await first('Mondsplitter')).owner, 'Lina');
  assert.equal((await first('Brunnen')).kind, 'abenteuer');
  assert.equal((await first('Sumpf')).kind, 'szene');
  assert.deepEqual((await game.lookUp('Zeppelin')).results, []);
  await assert.rejects(game.lookUp(' '), /Stichwort/);
});

test('Nachschlagen liest auch ausgelagerte Szenen', async () => {
  const archives = [];
  const game = new CloudGame({
    async archive(value) { archives.push(structuredClone(value)); return `book-test/${archives.length - 1}`; },
    async retrieve(p) { return archives[Number(p.split('/')[1])]; },
    async read() {},
    async write(data) { return String(data.revision); }
  });
  await game.change((g) => g.narrate(scene('Beim Glasbläser')));
  for (let i = 0; i < 45; i++) await game.change((g) => g.narrate(scene(`Weg ${i}`)));
  assert.equal(game.historyPages.length, 1);
  assert.equal((await game.lookUp('Glasbläser')).results[0].name, 'Beim Glasbläser');
});

test('Ein neues Abenteuer behält Buch und Zusammenfassung', () => {
  const { game } = party();
  game.setCampaign({ title: 'Moorlicht' });
  game.narrate(scene('Finale', { recap: 'Ihr habt das Moor befreit.', notes: [
    { kind: 'quest', name: 'Der Rabenkönig', text: 'Er ist entkommen.' }
  ] }));
  game.resetGame({ keepHeroes: true });
  assert.equal(game.chronicle.length, 1);
  assert.equal(game.chronicle[0].title, 'Moorlicht');
  assert.equal(game.chronicle[0].summary, 'Ihr habt das Moor befreit.');
  game.setCampaign({ title: 'Winterwacht' });
  const quest = game.getTurnStateForGM().openQuests[0];
  assert.equal(quest.name, 'Der Rabenkönig');
  assert.equal(quest.adventure, 'Moorlicht');
  // Nothing happened yet, so nothing is recorded.
  game.resetGame({ keepHeroes: true });
  assert.equal(game.chronicle.length, 1);
  // A summary the game master has just written is kept.
  game.narrate(scene('Ende'));
  game.recordChronicle({ title: 'Winterwacht', summary: 'Eigene Fassung.' });
  game.resetGame({ keepHeroes: true });
  assert.deepEqual(game.chronicle.map((c) => c.summary), ['Ihr habt das Moor befreit.', 'Eigene Fassung.']);
  game.resetGame();
  assert.deepEqual(game.book, []);
});

test('Das Buch übersteht Speichern und Laden, alte Spielstände bleiben lesbar', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camelbob-'));
  const savePath = path.join(dir, 'savegame.json');
  try {
    const { game } = party(new GameEngine({ savePath }));
    game.narrate(scene('Mühle', { notes: [{ kind: 'ort', name: 'Mühle', text: 'Am Bach.' }] }));
    game.saveToDiskNow();
    clearTimeout(game._saveTimer);
    assert.equal(new GameEngine({ savePath }).book[0].name, 'Mühle');
    const old = JSON.parse(fs.readFileSync(savePath, 'utf8'));
    delete old.book;
    fs.writeFileSync(savePath, JSON.stringify(old));
    const loaded = new GameEngine({ savePath });
    assert.deepEqual(loaded.book, []);
    assert.equal(loaded.players.size, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const cloud = new CloudGame();
  cloud.narrate(scene('Alt'));
  cloud.saveToSlot('default');
  delete cloud.data.slots.default.book;
  const copy = new CloudGame();
  copy.restore(structuredClone(cloud.data));
  assert.deepEqual(copy.book, []);
});

test('Der Spielstand für die KI wächst nicht mit der Zahl der Runden', () => {
  const { game, lina, tara } = party();
  const text = 'Nebel zieht über die moosigen Steine und etwas wartet. '.repeat(6);
  const play = (from, to) => {
    for (let i = from; i < to; i++) {
      game.manageEnemies({ action: 'add', name: `Art${i}`, hp: 5, description: text });
      game.manageEnemies({ action: 'clear' });
      game.whisperPlayer(lina.id, text);
      game.updatePlayer({ playerId: tara.id, treasures: [{ name: `Fund${i}`, description: text }], removeItems: [`Fund${i}`] });
      game.askQuestion(tara.id, 'Was sehe ich?');
      game.answerQuestion({ answer: text });
      game.narrate(scene(`Szene ${i}`, { description: text, recap: text, notes: [
        { kind: 'figur', name: `Person${i}`, text },
        { kind: 'quest', name: `Auftrag${i}`, text, status: i % 5 ? 'erledigt' : 'offen' }
      ] }));
    }
    return JSON.stringify(game.getTurnStateForGM()).length;
  };
  const early = play(0, 70);
  const late = play(70, 200);
  assert.ok(late < early * 1.05, `${early} -> ${late}`);
});
