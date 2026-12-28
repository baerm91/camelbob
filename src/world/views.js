import { distance } from './geo.js';

function heroView(game,h) {
  const {name,icon} = game.players.get(h.id);
  return {id:h.id,name,icon,x:h.point[0],y:h.point[1],plane:h.plane};
}

export function project(game,w,playerId) {
  const {id,stage,minutes,weather,settings} = w;
  const party = w.heroes.filter(h=>game.players.has(h.id));
  const observer = playerId ? party.find(h=>h.id===playerId) : w.party;
  const features = settings.enabled ? observer?.knowledge || [] : [];
  const visible = new Set(features.filter(f=>f.visible).map(f=>f.id));
  const known = new Set(features.map(f=>f.id));
  const members = !settings.enabled ? [] : party.filter(h=>h.id===playerId || (!h.private && visible.has(h.location)));
  const heroes = members.map(h=>heroView(game,h));
  const trails = members.flatMap(h=>h.trails.filter(t=>h.id===playerId || (!t.personal &&
    (settings.shared || h.id===members[0].id))).map(({plane,points})=>({plane,points,id:h.id})));
  const active = new Set(observer?.current_visibility);
  const visibility = settings.enabled ? (observer?.explored || []).map((field,index)=>({
    ...field,visible:active.has(index)
  })) : [];
  const entities = w.entities.filter(e=>e.known).map(e=>({
    id:e.id,kind:e.kind,...(observer?.entities?.find(entry=>entry.id===e.id) || e.publicFacts),
    reputation:(e.reputation || []).filter(r=>!r.player_id || r.player_id===playerId).reduce((n,r)=>n+r.value,0)
  }));
  const allowed = item=>!item.player_id || item.player_id===playerId;
  const quests = w.quests.filter(q=>q.status!=='undiscovered' && allowed(q)).map(q=>({
    id:q.id,title:q.title,description:q.description,kind:q.kind,status:q.status,player_id:q.player_id,
    giver:entities.find(e=>e.id===q.giver)?.name,goals:q.goals || [],clues:q.clues || [],
    locations:(q.locations || []).filter(loc=>known.has(loc)),history:q.history || []
  }));
  const rumors = w.rumors.filter(allowed).map(r=>({
    id:r.id,text:r.text,plane:r.plane,x:r.x,y:r.y,radius:r.radius,minutes:r.minutes,
    quest_id:quests.find(q=>q.id===r.quest_id)?.id
  }));
  return {id,stage,minutes,weather,settings,features,heroes,trails,visibility,entities,quests,rumors};
}

export function context(game,w) {
  const {id,stage,settings,minutes,weather,lore,secrets,future,summary,summaryRound,start} = w;
  const party = w.heroes.filter(h=>game.players.has(h.id));
  const history = game.narrationHistory;
  const from = history.findLastIndex(e=>e.round<=summaryRound)+1;
  const chapter = history.slice(from,from+16);
  const input = [...game.players.values()].map(p=>p.pendingAction).join(' ').toLowerCase();
  const mentioned = item => input.includes((item.name || item.title).toLowerCase()) || input.includes(item.id.toLowerCase());
  const focus = f => Math.min(Infinity,...party.map(h=>h.plane!==f.plane ? Infinity : distance(h.point,f.points[0])));
  const fresh = new Set(w.fresh);
  const rank = f => fresh.has(f.id) ? -4 : mentioned(f) ? -3 : party.some(h=>h.location===f.id) ? -2 : focus(f);
  const nearby = [...w.features].sort((a,b)=>rank(a)-rank(b)).slice(0,35+fresh.size);
  const features = nearby.map(f=>({
    ...f,points:f.points.length<=4 ? f.points : [f.points[0],f.points.at(-1)],
    ...(f.points.length>4 && {endpointsOnly:true})
  }));
  const heroes = party.map(h=>({...heroView(game,h),location:h.location,light:h.light,
    revealed:h.revealed.slice(-12),visible:[...new Set(h.knowledge.filter(f=>f.visible).map(f=>f.id))].slice(0,30)}));
  const quests = [...w.quests].sort((a,b)=>{
    const score = q=>mentioned(q)?0:q.status==='active'?1:q.status==='offered'?2:q.status==='undiscovered'?3:4;
    return score(a)-score(b);
  }).slice(0,stage==='world'?50:16).map(q=>({...q,history:q.history?.slice(-5)}));
  const entities = [...w.entities].sort((a,b)=>{
    const score = e=>mentioned(e)?0:features.some(f=>f.id===e.location_id)?1:quests.some(q=>q.giver===e.id)?2:3;
    return score(a)-score(b);
  }).slice(0,stage==='world'?70:20).map(e=>({...e,memory:e.memory?.slice(-5)}));
  return {id,stage,settings,minutes,weather,lore,secrets,future,summary,summaryRound,start,
    features,heroes,entities,quests,regions:w.regions,rumors:w.rumors.slice(-6),
    events:w.events.filter(e=>e.status==='pending').sort((a,b)=>a.trigger_minutes-b.trigger_minutes).slice(0,8),
    recent:w.chronicle.slice(-6),
    ...(chapter.length===16 && {chapter:chapter.map(({round,title,description})=>({round,title,description:description.slice(0,600)}))})
  };
}
