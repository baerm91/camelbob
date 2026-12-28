import { validateWorld, expand, syncHeroes, retrace, applyTurn } from './world/actions.js';
import { project, context } from './world/views.js';
import { randomUUID } from 'node:crypto';
import { stages, settings, turnSchema } from './world/schema.js';
export { WORLD_SCHEMAS, WORLD_GUIDE, ACTION_GUIDE, MAP_GUIDE } from './world/schema.js';

export function restoreWorld(world) {
  if (!world) return null;
  if (world.version !== 1) throw new Error('Unbekannte Weltversion.');
  return world;
}

export function prepareWorld(game, payload) {
  const { stage, data } = payload;
  if (!Object.hasOwn(stages,stage)) throw new Error('Unbekannter Generierungsschritt.');
  const w = structuredClone(game.world);
  if (stage === 'world') {
    if (w) throw new Error('Diese Welt existiert bereits.');
    const {settings:options,...model} = data;
    const world = {
      version:1,id:randomUUID(),minutes:480,weather:'clear',summaryRound:0,summary:'',
      settings:{enabled:true,shared:false,style:'parchment',labels:true,markers:true,fastTravel:false,...settings.parse(options || {})},
      features:[],regions:[],events:[],chronicle:[],rumors:[],heroes:[],...stages.world.parse(model)
    };
    for (const e of world.entities) {
      e.alive ??= true;
      if (e.known) e.publicFacts = {name:e.name,description:e.description};
    }
    world.stage = world.settings.enabled ? 'world' : 'ready';
    validateWorld(game,world);
    game.world = world;
  } else {
    if (!w) throw new Error('Welt fehlt.');
    const value = stages[stage].parse(data);
    if (stage === 'map') {
      if (w.start) throw new Error('Karte bereits erstellt.');
      const {visited,...atlas} = value;
      Object.assign(w,atlas,{stage:'ready'});
      validateWorld(game,w);
      if (visited?.length && !w.heroes.length) retrace(game,w,visited);
      else syncHeroes(game,w);
    } else if (stage === 'settings') {
      Object.assign(w.settings,value);
      w.stage = w.settings.enabled && !w.start ? 'world' : 'ready';
      if (w.settings.enabled && w.start) syncHeroes(game,w);
    } else if (stage === 'expansion') {
      if (!w.start || !w.settings.enabled) throw new Error('Keine aktive Karte.');
      expand(w,value);
      validateWorld(game,w);
    } else {
      if (value.round <= w.summaryRound || value.round > game.round) throw new Error('Ungültiger Chronikabschnitt.');
      w.summaryRound = value.round;
      w.summary = value.summary;
    }
    game.world = w;
  }
  return worldContext(game);
}

export function syncWorldHeroes(game) {
  const w = game.world;
  if (!w?.start || !w.settings.enabled) return;
  syncHeroes(game,w);
}

export function applyWorld(game, payload = {}) {
  const turn = turnSchema.parse(payload);
  if (!game.world) {
    if (turn.map_actions.length) throw new Error('Zuerst Welt erstellen.');
    return;
  }
  if (game.world.stage !== 'ready') throw new Error('Karte zuerst fertigstellen.');
  const w = structuredClone(game.world);
  applyTurn(game,w,turn);
  game.world = w;
}

export function worldView(game,playerId = null) {
  if (!game.world || game.world.stage !== 'ready' || game.campaign.status === 'lobby' || !game.narrationHistory.length) return null;
  return project(game,game.world,playerId);
}

export function worldContext(game) {
  const w = game.world;
  if (!w) return null;
  return context(game,w);
}

