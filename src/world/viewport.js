import { worldView } from '../world.js';
import { spatialIndex } from './geo.js';

// Work exclusively on filtered knowledge. Even a forged viewport covering the
// whole world can only retrieve what this socket has already discovered.
export function atlasSnapshot(state,revision) {
  const w = state?.world;
  if (!w?.settings.enabled) return state;
  const vertices = w.features.reduce((n,f)=>n+f.points.length,0) +
    w.visibility.reduce((n,f)=>n+(f.points?.length || 1),0) +
    w.trails.reduce((n,t)=>n+t.points.length,0);
  if (vertices < 120) return state;
  const locations = new Map();
  for (const f of w.features) {
    if (!locations.has(f.id) || f.visible) locations.set(f.id,{...f,points:[f.points[0]]});
  }
  return {...state,world:{...w,viewport:revision,features:[...locations.values()],visibility:[],trails:[]}};
}

export function viewport(game,playerId,query) {
  const {revision,id,plane,x,y,radius} = query || {};
  if (revision !== game.worldRevision || id !== game.world?.id ||
      typeof plane!=='string' || ![x,y,radius].every(Number.isFinite) || radius<=0)
    return {error:'Kartenstand veraltet.'};
  const w = worldView(game,playerId);
  if (!w?.settings.enabled) return {error:'Karte nicht verfügbar.'};
  const near = items=>spatialIndex(items)(plane,[x,y],radius);
  const visibility = near(w.visibility.map(v=>v.points ? v : {...v,
    points:[[v.x-v.radius,v.y-v.radius],[v.x+v.radius,v.y+v.radius]]}))
    .map(v=>v.radius ? {plane,x:v.x,y:v.y,radius:v.radius,visible:v.visible} : v);
  const trails = [];
  for (const trail of w.trails) {
    if (trail.plane!==plane) continue;
    let piece;
    for (let i=1;i<trail.points.length;i++) {
      const a=trail.points[i-1], b=trail.points[i];
      if (Math.min(a[0],b[0])>x+radius || Math.max(a[0],b[0])<x-radius ||
          Math.min(a[1],b[1])>y+radius || Math.max(a[1],b[1])<y-radius) {
        piece=null;
        continue;
      }
      if (!piece) {
        piece={...trail,points:[a]};
        trails.push(piece);
      }
      piece.points.push(b);
    }
  }
  return {features:near(w.features),visibility,trails};
}
