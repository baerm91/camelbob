import { geometry, same, observe } from './geo.js';
import { stages } from './schema.js';

export function find(list,id) {
  const item = list.find(e=>e.id===id);
  if (!item) throw new Error('Unbekannte ID: '+id);
  return item;
}

function unique(list) {
  const ids = new Set();
  for (const item of list) {
    if (ids.has(item.id)) throw new Error('Doppelte ID: '+item.id);
    ids.add(item.id);
  }
}

function validateQuest(w,q) {
  if (q.kind==='personal' && !q.player_id) throw new Error('Persönliche Quest braucht player_id.');
  if (q.giver) find(w.entities,q.giver);
  for (const id of q.participants || []) find(w.entities,id);
  if (w.start) for (const id of q.locations || []) find(w.features,id);
  for (const id of q.dependencies || []) {
    if (id===q.id) throw new Error('Quest verweist auf sich selbst.');
    find(w.quests,id);
  }
}

export function validateWorld(game,w) {
  unique(w.entities);
  unique(w.quests);
  unique(w.features);
  for (const q of w.quests) {
    if (q.player_id && !game.players.has(q.player_id) && !w.heroes.some(h=>h.id===q.player_id))
      throw new Error('Unbekannter Questinhaber.');
    validateQuest(w,q);
  }
  if (!w.start) return;
  for (const f of w.features) {
    geometry(f);
    if (f.owner) find(w.entities,f.owner);
    for (const id of f.links || []) find(w.features,id);
  }
  // Links are bidirectional. Every interior needs a route back to the world,
  // including multi-storey dungeons connected through other local planes.
  const planes = new Map(w.features.map(f=>[f.plane,new Set()]));
  for (const f of w.features) for (const id of f.links || []) {
    const target = find(w.features,id);
    planes.get(f.plane).add(target.plane);
    planes.get(target.plane).add(f.plane);
  }
  const accessible = new Set(['world']);
  for (const plane of accessible) for (const next of planes.get(plane) || []) accessible.add(next);
  for (const plane of planes.keys()) if (!accessible.has(plane))
    throw new Error('Innenraum ohne Zugang: '+plane);
  const start = find(w.features,w.start);
  if ((!w.heroes.length && (start.hidden || start.closed)) || start.planned || start.shape!=='point')
    throw new Error('Start muss ein zugänglicher Punkt sein.');
  for (const e of w.entities) if (e.location_id) find(w.features,e.location_id);
}

export function expand(w,{region,features,extensions=[]}) {
  if (w.regions.includes(region)) throw new Error('Region bereits kartiert.');
  if (!features.length && !extensions.length) throw new Error('Leere Erweiterung.');
  for (const {id,points} of extensions) {
    const f = find(w.features,id);
    if (f.shape!=='line' || points.length<2) throw new Error('Keine gültige Verlängerung.');
    if (same(f.points.at(-1),points[0])) f.points.push(...points.slice(1));
    else if (same(f.points[0],points[0])) f.points.unshift(...points.slice(1).reverse());
    else throw new Error('Anschluss fehlt: '+id);
  }
  for (const f of features) {
    const existing = w.features.find(e=>e.id===f.id);
    if (existing?.planned && !existing.established && existing.kind===f.kind && existing.name===f.name)
      Object.assign(existing,f,{planned:false});
    else w.features.push(f);
  }
  w.regions.push(region);
  w.fresh = [...(w.fresh || []), ...features.map(f=>f.id), ...extensions.map(e=>e.id)];
}

function activeHeroes(game,w) {
  return w.heroes.filter(h=>game.players.has(h.id));
}

export function syncHeroes(game,w) {
  const start = find(w.features,w.start);
  const group = activeHeroes(game,w).find(h=>!h.private && !find(w.features,h.location).hidden);
  for (const id of game.players.keys()) {
    if (w.heroes.some(h=>h.id===id)) continue;
    const location = group?.location || start.id;
    const {plane,points} = find(w.features,location);
    w.heroes.push({id,location,plane,point:points[0],revealed:[...(w.publicReveals || [])],trails:[{plane,points:[points[0]]}]});
  }
  observe(game,w);
}

function travel(game,w,a) {
  if (!w.settings.enabled || !w.start) throw new Error('Karte deaktiviert.');
  const heroes = a.player_id ? [find(w.heroes,a.player_id)] : activeHeroes(game,w);
  if (a.location_id && !a.player_id) {
    find(w.features,a.location_id);
    if (!(w.publicReveals ??= []).includes(a.location_id)) w.publicReveals.push(a.location_id);
  }
  for (const h of heroes) {
    if (a.type==='perception') {
      h.bonus = a.bonus ?? 0;
      h.light = a.light ?? h.light;
      continue;
    }
    const to = find(w.features,a.destination_id || a.location_id);
    if (to.planned) throw new Error('Ort zuerst ausarbeiten: '+to.id);
    if (a.location_id) {
      if (!h.revealed.includes(to.id)) h.revealed.push(to.id);
      continue;
    }
    const from = find(w.features,h.location);
    if (to.hidden && !h.revealed.includes(to.id)) throw new Error('Ziel noch verborgen.');
    if (to.closed) throw new Error('Ziel verschlossen.');
    if (a.fast && (!w.settings.fastTravel || !h.knowledge.some(f=>f.id===to.id)))
      throw new Error('Schnellreise nicht möglich.');
    const transition = ['enter_location','leave_location'].includes(a.type);
    if (transition) {
      if (from.closed || !(from.links?.includes(to.id) || to.links?.includes(from.id)))
        throw new Error('Kein offener Übergang von '+from.id+' nach '+to.id);
    } else if (to.plane!==from.plane) throw new Error('Ebenenwechsel braucht Eingang oder Ausgang.');
    // Keep an entire secret interior and its trail private until the hero exits.
    h.private = Boolean((to.hidden && !w.publicReveals?.includes(to.id)) ||
      (h.private && to.plane!=='world') || (from.hidden && !w.publicReveals?.includes(from.id) && transition && to.plane!=='world'));
    const personal = h.private || (!w.settings.shared && Boolean(a.player_id));
    if (h.location!==to.id && (h.plane!==to.plane || personal!==Boolean(h.trails.at(-1).personal)))
      h.trails.push({plane:to.plane,points:[],personal});
    if (h.location!==to.id) h.trails.at(-1).points.push(to.points[0]);
    Object.assign(h,{point:to.points[0],plane:to.plane,location:to.id});
    to.established = true;
  }
}

function applyEffect(game,w,a) {
  if (a.player_id && !game.players.has(a.player_id) && !w.heroes.some(h=>h.id===a.player_id))
    throw new Error('Unbekannter Held.');
  switch (a.type) {
    case 'update_location': {
      const f = find(w.features,a.location_id);
      if (a.changes.owner) find(w.entities,a.changes.owner);
      if (a.changes.points && w.heroes.some(h=>h.location===f.id)) throw new Error('Bewohnten Ort zuerst verlassen.');
      Object.assign(f,a.changes);
      geometry(f);
      break;
    }
    case 'update_entity': {
      let e = w.entities.find(e=>e.id===a.entity_id);
      if (!e) {
        e = stages.world.shape.entities.element.parse({kind:'npc',alive:true,...a.changes,id:a.entity_id});
        w.entities.push(e);
      }
      if (a.changes.kind && a.changes.kind!==e.kind) throw new Error('Art einer bestehenden Figur oder Fraktion bleibt erhalten.');
      if (a.changes.location_id && w.start) find(w.features,a.changes.location_id);
      Object.assign(e,a.changes);
      if (a.changes.known===true) {
        e.publicFacts = {name:e.name,description:e.description};
        for (const observer of [w.party,...w.heroes]) {
          if (observer?.entities) observer.entities = observer.entities.filter(entry=>entry.id!==e.id);
        }
      }
      if (a.remember) (e.memory ??= []).push(a.remember);
      break;
    }
    case 'update_reputation': {
      const e = find(w.entities,a.entity_id);
      const scores = e.reputation ??= [];
      let score = scores.find(s=>s.player_id===a.player_id);
      if (!score) {
        score = {player_id:a.player_id,value:0};
        scores.push(score);
      }
      score.value = Math.max(-100,Math.min(100,score.value+a.delta));
      (e.memory ??= []).push(a.reason);
      break;
    }
    case 'update_quest': {
      let q = w.quests.find(q=>q.id===a.quest_id);
      if (!q) {
        q = stages.world.shape.quests.element.parse({...a.changes,id:a.quest_id});
        w.quests.push(q);
      }
      if (a.changes.player_id && !game.players.has(a.changes.player_id)) throw new Error('Unbekannter Questinhaber.');
      if (q.player_id && a.changes.player_id && q.player_id!==a.changes.player_id) throw new Error('Quest bleibt persönlich.');
      Object.assign(q,a.changes);
      validateQuest(w,q);
      if (a.decision) (q.history ??= []).push(a.decision);
      break;
    }
    case 'weather': w.weather = a.weather; break;
    default: throw new Error('Ungültiger Ereigniseffekt.');
  }
}

function record(game,w,action,event) {
  w.chronicle.push({round:game.round,minutes:w.minutes,action,event});
}

function advance(game,w,elapsed) {
  if (!elapsed) return;
  const end = w.minutes + elapsed;
  const due = w.events.filter(e=>e.status==='pending' && e.trigger_minutes<=end)
    .sort((a,b)=>a.trigger_minutes-b.trigger_minutes);
  for (const e of due) {
    w.minutes = Math.max(w.minutes,e.trigger_minutes);
    if (e.conditions?.some(c=>find(w.entities,c.entity_id)[c.property]!==c.equals)) continue;
    // A once-valid event can become impossible (e.g. moving an occupied site).
    // Defer it without blocking every subsequent time advance.
    const next = structuredClone(w);
    try {
      applyEffect(game,next,e.action);
    } catch (error) {
      e.blocked = error.message;
      continue;
    }
    for (const field of ['features','heroes','party','entities','quests','weather']) w[field] = next[field];
    delete e.blocked;
    e.status = 'done';
    record(game,w,e.action,e.id);
  }
  w.minutes = end;
}

export function applyTurn(game,w,{map_actions,elapsed_minutes}) {
  delete w.fresh;
  if (elapsed_minutes && map_actions.some(a=>a.type==='advance_time')) throw new Error('Zeit nur einmal angeben.');
  for (const a of map_actions) {
    if (a.player_id && !game.players.has(a.player_id)) throw new Error('Unbekannter Held.');
    if (a.type==='advance_time') advance(game,w,a.minutes);
    else if (a.type==='schedule_event') {
      if (w.events.some(e=>e.id===a.id) || a.trigger_minutes<w.minutes) throw new Error('Ereignis doppelt oder vergangen.');
      for (const c of a.conditions || []) {
        find(w.entities,c.entity_id);
        if ((c.property==='location_id') !== (typeof c.equals==='string')) throw new Error('Ungültige Bedingung.');
      }
      // Reject impossible references while the original scene can still be corrected.
      applyEffect(game,structuredClone(w),a.action);
      w.events.push({...a,status:'pending'});
    } else if (a.type==='create_rumor') {
      if (a.quest_id) {
        const q = find(w.quests,a.quest_id);
        if (q.player_id && q.player_id!==a.player_id) throw new Error('Persönliches Gerücht braucht den Questinhaber.');
      }
      if (w.rumors.some(r=>r.id===a.id) || (a.x==null)!==(a.y==null)) throw new Error('Ungültiges Gerücht.');
      w.rumors.push({plane:'world',...a,minutes:w.minutes});
    } else if (a.type.startsWith('update_') || a.type==='weather') applyEffect(game,w,a);
    else travel(game,w,a);
    record(game,w,a);
  }
  advance(game,w,elapsed_minutes);
  observe(game,w);
}

// A map drawn for a running adventure already contains the route travelled so far.
// Those places were seen in passing, so today's fog or darkness must not hide them.
export function retrace(game,w,visited) {
  const {start,minutes,weather} = w;
  const route = visited.concat(start).map(id=>find(w.features,id));
  if (route.some(f=>f.shape!=='point' || f.planned || f.hidden || f.closed)) throw new Error('Bereiste Orte müssen zugängliche Punkte sein.');
  Object.assign(w,{start:route[0].id,minutes:720,weather:'clear'});
  syncHeroes(game,w);
  for (const [i,to] of route.slice(1).entries()) {
    if (to.id===start) Object.assign(w,{minutes,weather});
    travel(game,w,{type:to.plane===route[i].plane ? 'move_group' : 'enter_location',destination_id:to.id});
    observe(game,w);
  }
  Object.assign(w,{start,minutes,weather});
}
