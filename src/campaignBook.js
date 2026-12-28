// The campaign book keeps what stays true beyond a scene: quests, people and places.
// It is for the game master only. Never add it to a public or player state.
import crypto from 'node:crypto';
import { getItemDetails } from './classes.js';

export const NOTE_KINDS = ['quest', 'figur', 'ort'];
export const QUEST_STATUSES = ['offen', 'erledigt', 'gescheitert'];

const MAX_ENTRIES = 500;
const MAX_TEXT = 400;
const OPEN_QUESTS = 12;
const INDEX_NAMES = 40;

const words = (text) => String(text || '').toLowerCase().match(/[\p{L}\d]+/gu) || [];
const clip = (text, max) => String(text ?? '').trim().slice(0, max);
const nameKey = (name) => words(name).filter((w) => !['der', 'die', 'das'].includes(w)).join(' ');

// Words that appear in many names and would attach unrelated entries.
const COMMON = new Set(('alte alter altes alten neue neuer neues neuen große großer großes großen kleine kleiner ' +
  'kleines kleinen schwarze schwarzer schwarzes schwarzen dunkle dunkler dunkles dunklen eine einer eines einen ' +
  'einem oder über unter beim nach vom von zum zur und den dem des der die das').split(' '));

export function saveNotes(game, notes) {
  const skipped = [];
  if (!Array.isArray(notes)) return skipped;
  for (const raw of notes.slice(0, 12)) {
    const name = clip(raw?.name, 80);
    const kind = raw?.kind;
    if (!NOTE_KINDS.includes(kind) || !nameKey(name)) {
      skipped.push(`${name || 'Ohne Namen'}: Art oder Name ungültig.`);
      continue;
    }
    if (raw.status !== undefined && (kind !== 'quest' || !QUEST_STATUSES.includes(raw.status))) {
      skipped.push(`${name}: Status nur bei Quests (${QUEST_STATUSES.join(', ')}).`);
      continue;
    }
    let entry = game.book.find((e) => e.kind === kind && nameKey(e.name) === nameKey(name));
    if (!entry) {
      if (!clip(raw.text, MAX_TEXT) && !clip(raw.secret, MAX_TEXT)) {
        skipped.push(`${name}: Beschreibung fehlt.`);
        continue;
      }
      if (game.book.length >= MAX_ENTRIES) {
        skipped.push(`${name}: Das Kampagnenbuch ist voll.`);
        continue;
      }
      entry = {
        id: `note_${crypto.randomBytes(4).toString('hex')}`,
        kind,
        name,
        text: '',
        adventure: game.campaign.title,
        ...(kind === 'quest' ? { status: 'offen' } : {})
      };
      game.book.push(entry);
    }
    if (typeof raw.text === 'string' && raw.text.trim()) entry.text = clip(raw.text, MAX_TEXT);
    if (typeof raw.secret === 'string') {
      if (raw.secret.trim()) entry.secret = clip(raw.secret, MAX_TEXT);
      else delete entry.secret;
    }
    if (raw.status) entry.status = raw.status;
    entry.round = game.round;
    entry.updatedAt = Date.now();
  }
  return skipped;
}

// How well a name fits a text. German endings such as "des Müllers" still match.
function matchScore(name, haystack) {
  let score = 0;
  for (const token of new Set(words(name))) {
    if (token.length < 4 || COMMON.has(token)) continue;
    if (haystack.some((w) => w === token || (w.startsWith(token) && w.length - token.length <= 2))) {
      score += token.length;
    }
  }
  return score;
}

function noteView({ kind, name, text, status, secret, adventure }, game) {
  return {
    kind,
    name,
    text,
    ...(status ? { status } : {}),
    ...(secret ? { secret } : {}),
    ...(adventure && adventure !== game.campaign.title ? { adventure } : {})
  };
}

function beastView({ name, description, maxHp, ac, encountered, defeated, lastScene }) {
  return { kind: 'gegnerart', name, text: description, maxHp, ac, encountered, defeated, lastScene };
}

const byRecent = (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0);
const openQuests = (game) => game.book.filter((e) => e.status === 'offen').sort(byRecent);
const listedQuests = (game) => openQuests(game).slice(0, OPEN_QUESTS);

// Player input and the current scene decide which entries travel along.
export function relevantEntries(game, { actionsOnly = false, limit = 8 } = {}) {
  const players = [...game.players.values()].filter((p) => !p.paused);
  const parts = [
    ...players.map((p) => p.pendingAction),
    ...game.questions.filter((q) => q.answer === null).map((q) => q.text)
  ];
  if (!actionsOnly) {
    parts.push(game.scene.title, game.scene.description, ...players.map((p) => p.lastRoll?.reason));
  }
  const haystack = words(parts.filter(Boolean).join(' '));
  if (!haystack.length) return [];
  const listed = listedQuests(game);
  const own = players.flatMap((p) => (p.itemLore || []).map((i) => ({ owner: p.name, ...i })));
  const found = [
    // Listed open quests are part of the turn state already.
    ...game.book.filter((e) => actionsOnly || !listed.includes(e)).map((e) => [e.name, () => noteView(e, game)]),
    ...game.bestiary.map((b) => [b.name, () => beastView(b)]),
    ...own.map((i) => [i.name, () => ({ kind: 'schatz', name: i.name, text: i.description, owner: i.owner })])
  ];
  return found
    .map(([name, view]) => ({ score: matchScore(name, haystack), view }))
    .filter((f) => f.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((f) => f.view());
}

function bookIndex(game) {
  const names = (list) => list.map((e) => e.name);
  const recent = (kind) => game.book.filter((e) => e.kind === kind).sort(byRecent).slice(0, INDEX_NAMES);
  const closed = game.book.filter((e) => e.kind === 'quest' && e.status !== 'offen').sort(byRecent);
  const openRest = openQuests(game).slice(OPEN_QUESTS);
  const index = {
    figuren: names(recent('figur')),
    orte: names(recent('ort')),
    weitereOffeneQuests: names(openRest),
    abgeschlosseneQuests: names(closed.slice(0, 10)),
    gegnerarten: names(game.bestiary.slice(-INDEX_NAMES)),
    abenteuer: game.chronicle.slice(-10).map((c) => c.title)
  };
  return Object.fromEntries(Object.entries(index).filter(([, list]) => list.length));
}

function playerView(p, awaited) {
  return {
    id: p.id,
    name: p.name,
    race: p.raceName,
    class: p.className,
    level: p.level,
    xp: p.xp,
    backstory: p.backstory || undefined,
    hp: p.hp,
    maxHp: p.maxHp,
    ac: p.ac,
    modifiers: p.modifiers,
    proficiencyBonus: p.proficiencyBonus,
    proficientSkills: p.proficientSkills,
    weapons: p.weapons,
    spellSlots: p.spellSlots || undefined,
    cantrips: p.cantrips?.length ? p.cantrips : undefined,
    spells: p.spells?.length ? p.spells : undefined,
    ability: p.ability,
    inventory: p.inventory,
    equipped: p.equipped,
    gold: p.gold,
    conditions: p.conditions?.length ? p.conditions : undefined,
    pendingLevelUp: p.pendingLevelUp || undefined,
    lastWhispers: p.whispers?.length ? p.whispers.slice(0, 3).map((w) => w.text) : undefined,
    connected: p.connected,
    paused: p.paused,
    awaited,
    // Always present: null means "nothing submitted", which callers check for.
    pendingAction: p.pendingAction,
    pendingRoll: p.pendingRoll,
    lastRoll: p.lastRoll
  };
}

// Everything the game master needs for one turn. Its size depends on the current
// situation, not on how long the campaign has been running.
export function turnState(game, { isAwaited, art = false } = {}) {
  const history = game.narrationHistory;
  const bookEmpty = !game.world && game.book.length === 0 && history.length > 1;
  const scenes = history.slice(bookEmpty ? -8 : -3);
  const { title, description, prologue, mood, suggestedOptions, artId, imageUrl } = game.scene;
  const state = {
    activeSlot: game.activeSlot,
    campaign: game.campaign,
    openQuests: listedQuests(game).map((e) => noteView(e, game)),
    bookIndex: bookIndex(game),
    ...(bookEmpty
      ? { bookHint: 'Das Kampagnenbuch ist noch leer. Trage beim nächsten narrate offene Quests, wichtige Figuren und Orte aus recap und recentScenes über notes nach.' }
      : {}),
    recap: history.findLast((s) => s.recap)?.recap,
    recentScenes: scenes.map((s) => ({
      round: s.round,
      title: s.title,
      ...(s.prologue && s === history.at(-1) ? { prologue: s.prologue } : {}),
      description: s.description
    })),
    round: game.round,
    // The text of the current scene is the last entry of recentScenes.
    scene: { title, mood, suggestedOptions, ...(history.length ? {} : { description, prologue }) },
    relevant: relevantEntries(game),
    players: [...game.players.values()].map((p) => playerView(p, isAwaited(p))),
    enemies: game.enemies.map(({ id, name, hp, maxHp, ac, description: text, status }) => ({
      id, name, hp, maxHp, ac, description: text, status
    })),
    shop: game.shop.open
      ? { open: true, name: game.shop.name, items: game.shop.items.map((i) => ({ name: i.name, price: i.price })) }
      : { open: false },
    pendingQuestions: game.questions
      .filter((q) => q.answer === null)
      .map(({ id, playerId, playerName, text }) => ({ id, playerId, playerName, text })),
    recentLog: game.activityLog
      .filter((e) => !['action', 'question', 'question_answer', 'narration', 'whisper', 'roll_request'].includes(e.type))
      .slice(0, 8)
      .map((e) => e.text)
  };
  if (art) {
    if (artId && !imageUrl) state.scene.artId = artId;
    const missing = [
      ...game.bestiary,
      ...[...game.players.values()].flatMap((p) => p.itemLore || [])
    ].filter((e) => e.artId && !e.imageUrl);
    if (missing.length) state.missingArt = missing.slice(-5).map((e) => ({ artId: e.artId, name: e.name }));
  }
  return state;
}

// Archived pages never change, so each instance has to fetch them only once.
const pages = new Map();
async function archivedScenes(game) {
  const paths = (game.historyPages || []).slice(-10);
  const loaded = await Promise.all(paths.map(async (path) => {
    if (!pages.has(path)) {
      try {
        pages.set(path, await game.store.retrieve(path));
        if (pages.size > 40) pages.delete(pages.keys().next().value);
      } catch {
        return []; // An unreadable archive must not block the turn.
      }
    }
    return pages.get(path) || [];
  }));
  return loaded.flat();
}

export async function lookUp(game, query) {
  const text = clip(query, 120);
  const terms = [...new Set(words(text))].filter((w) => w.length >= 3 && !COMMON.has(w));
  if (!terms.length) throw new Error('Bitte einen Namen oder ein Stichwort angeben.');
  const scenes = [...await archivedScenes(game), ...game.narrationHistory];
  // Only a verified GM can call look_up. Remote locations, dormant quests and
  // NPCs stay searchable even when outside the current turn's context budget.
  const w = game.world;
  const candidates = [
    ...(w ? [...w.entities,...w.quests,...w.features].map(item=>({
      title: [item.id,item.name || item.title].join(' '),
      body: [item.description,...(item.memory || []),...(item.history || [])].join(' '),
      bonus: 5,
      view: () => {
        const {points,history,memory,...facts} = item;
        return {...facts,history:history?.slice(-10),memory:memory?.slice(-10),
          ...(points && (points.length <= 8 ? {points} : {points:[points[0],points.at(-1)],endpointsOnly:true}))};
      }
    })) : []),
    ...game.book.map((e) => ({ title: e.name, body: `${e.text} ${e.secret || ''}`, bonus: 3, view: () => noteView(e, game) })),
    ...game.bestiary.map((b) => ({ title: b.name, body: b.description, bonus: 2, view: () => beastView(b) })),
    ...game.chronicle.map((c) => ({
      title: c.title,
      body: `${c.summary} ${(c.defeatedBosses || []).join(' ')}`,
      bonus: 2,
      view: () => ({ kind: 'abenteuer', name: c.title, text: clip(c.summary, 900), defeatedBosses: c.defeatedBosses, heroes: c.heroes })
    })),
    ...[...game.players.values()].flatMap((p) => [
      ...(p.itemLore || []).map((i) => ({
        title: i.name, body: i.description, bonus: 2,
        view: () => ({ kind: 'schatz', name: i.name, text: i.description, owner: p.name })
      })),
      ...(p.inventory || []).map((name) => {
        const item = getItemDetails(name);
        return {
          title: name, body: '', bonus: 1,
          view: () => ({ kind: 'gegenstand', name, text: item?.description, owner: p.name })
        };
      })
    ]),
    ...scenes.map((s) => ({
      title: s.title, body: `${s.description} ${s.prologue || ''}`, bonus: 0,
      view: () => ({ kind: 'szene', round: s.round, name: s.title, text: clip(s.description, 500) })
    }))
  ];
  const hits = candidates.map((c, order) => {
    const title = words(c.title);
    const body = words(c.body);
    let score = 0;
    for (const term of terms) {
      const near = (w) => w.startsWith(term) || (term.startsWith(w) && w.length >= 4 && term.length - w.length <= 2);
      if (title.some(near)) score += 10;
      else if (body.some(near)) score += 4;
    }
    return { score: score && score + c.bonus, order, view: c.view };
  }).filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score || b.order - a.order);
  return { query: text, results: hits.slice(0, 6).map((h) => h.view()), total: hits.length };
}
