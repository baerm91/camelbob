import clipping from 'polygon-clipping';

export const same = (a,b) => a[0] === b[0] && a[1] === b[1];
export const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const interpolate = ([x,y],[u,v],t) => [x+t*(u-x),y+t*(v-y)];
const edges = points => points.map((a,i) => [a,points[(i+1)%points.length]]);
const cross = (x,y,u,v) => x*v-y*u;

// Intersection parameter along AB; parallel segments are handled by the midpoint test.
function crossing([x,y],[u,v],[p,q],[r,s]) {
  const d = cross(u-x,v-y,r-p,s-q);
  if (!d) return null;
  const t = cross(p-x,q-y,r-p,s-q)/d, k = cross(p-x,q-y,u-x,v-y)/d;
  return t>=0 && t<=1 && k>=0 && k<=1 ? t : null;
}

function inside([x,y],ring) {
  let yes = false;
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[i], [c,d]=ring[j];
    if ((b>y)!==(d>y) && x < (c-a)*(y-b)/(d-b)+a) yes = !yes;
  }
  return yes;
}

export function geometry(f) {
  const p = f.points;
  if (f.shape==='polygon' && same(p[0],p.at(-1))) p.pop();
  if ((f.shape==='point' && p.length!==1) || (f.shape==='line' && p.length<2) ||
      (f.shape==='polygon' && p.length<3) || p.some((a,i)=>i && same(a,p[i-1])))
    throw new Error('Ungültige Geometrie: '+f.id);
  if (f.shape==='polygon') {
    const ring = edges(p);
    if (!clipping.union([p]).length || ring.some(([a,b],i) =>
      ring.some(([c,d],j) => j>i+1 && !(i===0 && j===ring.length-1) && crossing(a,b,c,d)!==null)))
      throw new Error('Fläche ohne Inhalt oder mit Selbstschnitt: '+f.id);
  }
  f.plane ??= 'world';
  if ((f.plane==='world') === (f.level==='micro')) throw new Error('Falsche Kartenebene: '+f.id);
}

// Bounding volume hierarchy per plane. Long rivers stay one feature across all branches.
function tree(items,depth=0) {
  const limits = [Infinity,Infinity,-Infinity,-Infinity];
  for (const {box} of items) {
    for (let i=0;i<4;i++) limits[i] = i<2 ? Math.min(limits[i],box[i]) : Math.max(limits[i],box[i]);
  }
  if (items.length <= 8) return {limits,items};
  const axis = depth%2;
  items.sort((a,b)=>a.box[axis]-b.box[axis]);
  const mid = items.length>>1;
  return {limits,branches:[tree(items.slice(0,mid),depth+1),tree(items.slice(mid),depth+1)]};
}

export function spatialIndex(features) {
  const planes = new Map();
  for (const f of features) {
    if (f.planned) continue;
    const x = f.points.map(p=>p[0]), y = f.points.map(p=>p[1]);
    if (!planes.has(f.plane)) planes.set(f.plane,[]);
    planes.get(f.plane).push({f,box:[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]});
  }
  const roots = new Map([...planes].map(([key,items])=>[key,tree(items)]));
  return (plane,[x,y],r) => {
    const result = [];
    const intersects = ([a,b,c,d]) => a<=x+r && b<=y+r && c>=x-r && d>=y-r;
    function visit(node) {
      if (!node || !intersects(node.limits)) return;
      if (node.items) {
        for (const {f,box} of node.items) if (intersects(box)) result.push(f);
      } else node.branches.forEach(visit);
    }
    visit(roots.get(plane));
    return result;
  };
}

function sight(w,hero,player,nearby) {
  const [x,y] = hero.point;
  const hour = (w.minutes/60)%24;
  // Inhabited rooms are lit and dry. Caves and dungeons stay dark at any hour.
  const outside = hero.plane==='world';
  const night = outside ? hour<6 || hour>=20 : nearby.some(f=>/cave|dungeon|crypt|tomb|mine|tunnel/.test(f.kind));
  const dim = hero.light ? .9 : /Dunkelsicht/i.test(player.raceTrait || '') ? .72 : .38;
  const forest = nearby.some(f => f.kind==='forest' && f.shape==='polygon' && inside(hero.point,f.points));
  const skill = (player.modifiers?.WEI || 0) + (player.proficientSkills?.includes('Wahrnehmung') ? player.proficiencyBonus : 0);
  const r = (outside ? 80 : 16) * Math.max(.25,1+skill*.04+(hero.bonus||0)/100)
    * (night ? dim : 1) * (forest ? .6 : 1) * (outside && {fog:.33,storm:.45,rain:.72,snow:.6}[w.weather] || 1);
  const height = nearby.find(f=>f.id===hero.location)?.height || 0;
  const walls = [];
  for (const f of nearby) {
    if (f.kind!=='wall' && !(f.kind==='door' && f.closed) && !(f.height > height+2)) continue;
    if (f.shape==='point') {
      const [u,v] = f.points[0];
      const k = .8 / (Math.hypot(u-x,v-y)||1);
      walls.push([[u-k*(v-y),v+k*(u-x)],[u+k*(v-y),v-k*(u-x)]]);
    } else walls.push(...edges(f.points).slice(0,f.shape==='polygon'?undefined:-1));
  }
  // Sample a conservative arc, tracing additional rays just to either side of occluders.
  const angles = new Set(Array.from({length:48},(_,i)=>Math.PI*(i/24-1)));
  for (const wall of walls) for (const [u,v] of wall) {
    const a = Math.atan2(v-y,u-x);
    for (const t of [a-.0001,a,a+.0001]) angles.add(t>=Math.PI ? t-2*Math.PI : t< -Math.PI ? t+2*Math.PI : t);
  }
  let blocked = false;
  const points = [...angles].sort((a,b)=>a-b).map(angle=>{
    const end = [x+Math.cos(angle)*r,y+Math.sin(angle)*r];
    let t = 1;
    for (const [a,b] of walls) {
      const hit = crossing(hero.point,end,a,b);
      if (hit!==null && hit>0) t = Math.min(t,hit);
    }
    if (t<1) blocked = true;
    return interpolate(hero.point,end,t);
  });
  // Keep the 48 vertices transient unless an obstacle actually deforms the view.
  const field = blocked ? {plane:hero.plane,points} : {plane:hero.plane,x,y,radius:r};
  return {field,points,radius:r};
}

function cutLine(points,ring) {
  const parts = [];
  const border = edges(ring);
  for (let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i];
    const cuts = [0,1,...border.map(([c,d])=>crossing(a,b,c,d)).filter(t=>t!==null)].sort((u,v)=>u-v);
    for(let j=1;j<cuts.length;j++) {
      const t=cuts[j-1], u=cuts[j];
      if (t===u || !inside(interpolate(a,b,(t+u)/2),ring)) continue;
      const start = interpolate(a,b,t), end = interpolate(a,b,u);
      if (parts.length && same(parts.at(-1).at(-1),start)) parts.at(-1).push(end);
      else parts.push([start,end]);
    }
  }
  return parts;
}

function fragments(f,ring) {
  if (f.shape==='point') return inside(f.points[0],ring) ? [f.points] : [];
  if (f.shape==='line') return cutLine(f.points,ring);
  return clipping.intersection([ring],[f.points]).map(p=>p[0].slice(0,-1));
}

function remember(observer,fields,features,allowed,entities) {
  observer.current_visibility = [];
  observer.explored ??= [];
  observer.knowledge ??= [];
  for (const old of observer.knowledge) old.visible = false;
  for (const {field,points:ring} of fields) {
    let index = observer.explored.findIndex(f=>f.plane===field.plane && f.x===field.x && f.y===field.y &&
      f.radius===field.radius && (!field.points || JSON.stringify(f.points)===JSON.stringify(field.points)));
    if (index===-1) index = observer.explored.push(field)-1;
    if (observer.current_visibility.includes(index)) continue;
    observer.current_visibility.push(index);
    // A formerly known point may have moved away while we were absent.
    observer.knowledge = observer.knowledge.filter(p=>p.visible || p.shape!=='point' ||
      p.plane!==field.plane || !inside(p.points[0],ring));
    for (const f of features) {
      if (f.plane!==field.plane || (f.hidden && !allowed(f.id))) continue;
      const {id,name,kind,description,level,plane,shape} = f;
      for (const points of fragments(f,ring)) {
        const part = {id,name,kind,description,level,plane,shape,points,visible:true};
        const old = observer.knowledge.find(p=>p.id===id && (shape==='point'||JSON.stringify(p.points)===JSON.stringify(points)));
        if (old) Object.assign(old,part);
        else observer.knowledge.push(part);
        f.established = true;
      }
    }
  }
  observer.entities ??= [];
  for (const e of entities) {
    if (!e.known || !e.location_id || !observer.knowledge.some(f=>f.id===e.location_id && f.visible)) continue;
    const snapshot = {id:e.id,name:e.name,description:e.description};
    const old = observer.entities.find(entry=>entry.id===e.id);
    if (old) Object.assign(old,snapshot);
    else observer.entities.push(snapshot);
  }
}

export function observe(game,w) {
  if (!w.settings.enabled || !w.start) return;
  const query = spatialIndex(w.features);
  const present = w.heroes.filter(h=>game.players.has(h.id));
  const fields = [], candidates = new Set();
  for (const h of present) {
    const nearby = query(h.plane,h.point,256);
    nearby.forEach(f=>candidates.add(f));
    fields.push(sight(w,h,game.players.get(h.id),nearby));
  }
  w.party ??= {};
  // Keep the shared screen independent of individual discoveries, even in shared sight mode.
  const allKnow = id=>w.publicReveals?.includes(id);
  const together = present.every(h=>h.plane===present[0].plane && same(h.point,present[0].point));
  const shareable = fields.filter((field,i)=>!present[i].private);
  const common = w.settings.shared ? shareable : together && fields.length && shareable.length===fields.length ?
    [fields.reduce((a,b)=>a.radius<=b.radius?a:b)] : [];
  remember(w.party,common,candidates,allKnow,w.entities);
  for (const [i,h] of present.entries()) {
    const sight = w.settings.shared ? [...new Set([...shareable,fields[i]])] : [fields[i]];
    remember(h,sight,candidates,id=>h.revealed.includes(id),w.entities);
    h.bonus = 0;
  }
}
