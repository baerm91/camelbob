/* A chart is drawn entirely from the projected (public or personal) knowledge.
 * Paper and engraving stamps are generated here, independently of the world. */
window.createChart = function createChart(canvas, choose, load) {
  const c = canvas.getContext('2d');
  const cam = { x: 0, y: 0, scale: 2, plane: 'world', macro: false };
  let width, height, data, frame, hits = [];
  const screen = ([x,y]) => [width/2 + (x-cam.x)*cam.scale, height/2 + (y-cam.y)*cam.scale];
  const world = ([x,y]) => [(x-width/2)/cam.scale+cam.x, (y-height/2)/cam.scale+cam.y];
  const paper = document.createElement('canvas');
  paper.width = paper.height = 384;
  const p = paper.getContext('2d');
  let seed = 375;
  const random = () => (seed = seed * 16807 % 2147483647)/2147483647;
  for (let i=0; i<27000; i++) {
    p.fillStyle = i % 2 ? '#4f311921' : '#fff3ce36';
    p.fillRect(random()*384,random()*384,1.8,1);
  }
  for (let i=0; i<100; i++) {
    const x=65+random()*254, y=65+random()*254;
    const stain=p.createRadialGradient(x,y,0,x,y,10+random()*55);
    stain.addColorStop(0, i%2 ? '#7048260f' : '#fff8d520');
    stain.addColorStop(1, '#70482600');
    p.fillStyle=stain;
    p.fillRect(x-65,y-65,130,130);
  }
  const grain = c.createPattern(paper, 'repeat');
  const stamp = {
    mountain: [['M-20 11L-13 1L-10 3L-2 -15L6 -3L9 -6L19 10', '#e3ca94'],
      ['M-19 10L-13 1L-12 6L-8 5L-2 -15L-3 -4L0 -6L-4 3L-2 2L-5 10Z M3 9L9 -6L9 1L12 3L8 4L9 9Z','#7e694c'],
      ['M-11 0L-6 -1L-3 -4L0 -2L4 -4 M-16 13L-7 12 M-2 11L2 10 M11 12L17 11']],
    forest: [['M-15 6L-11 0H-13L-9 -9L-4 0H-6L-3 6Z M3 7L7 1H5L10 -10L14 0H12L16 7Z','#94a06a'],
      ['M-8 10L-3 3H-6L-2 -4H-4L1 -15L5 -4H3L7 3H4L9 10Z','#53704e'],
      ['M1 -10V13 M-6 14L3 13 M-15 9H-10 M11 10L16 9']],
    town: [['M-14 10V-2H-7V-7H4V0H12V10Z','#efe0b3'],
      ['M-17 -2L-11 -9L-5 -2Z M-9 -7L-1 -16L6 -7Z M0 0L8 -8L16 0Z','#ae5841'],
      ['M-6 10V-6 M3 9V0 M8 10V5H10V10 M-1 -4V0 M-11 4V1 M-18 12H16']],
    building: [['M-10 10V-2H10V10Z','#f4e3ba'],['M-13 -2L0 -13L13 -2Z','#ad5939'],
      ['M-2 10V3H2V10 M-7 2V5 M6 2V5 M-14 12H12']],
    ruins: [['M-13 10V-5H-8V-12H-4V3H2V-4H6V-8H10V10Z','#b9ac8e'],
      ['M-11 0L-9 5L-12 8 M-1 4L-3 10 M-16 12H13']],
    cave: [['M-17 8L-11 -4L-3 -10L8 -7L16 7Z','#a08c74'],['M-7 8Q0 -11 8 8Z','#382f29']],
    stairs: [['M-12 9H12V-9H6V-4H0V1H-6V6H-12Z','#fdf0cd']],
    lock: [['M-17 11V-3H-13V-9H-7V-3H7V-9H13V-3H17V11H9V5Q9 -1 4 -1V11H-4V-1Q-9 -1 -9 5V11Z','#cbbf9f'],
      ['M-4 0H4V7H-4Z','#805b3c'],['M0 0V7 M-17 -3H17 M-14 3H-11 M11 3H14']],
    bridge: [['M-18 -4Q0 -13 18 -4V9H12Q10 -1 0 -1Q-10 -1 -12 9H-18Z','#cbbf9f'],['M-18 -8Q0 -17 18 -8 M-9 -12V-7 M0 -13V-8 M9 -12V-7']],
    pin: [['M0 5V-17L15 -13L0 -8Z','#be3828'],['M-4 6H5']],
    dot: [['M0 -6L6 0L0 6L-6 0Z','#ffe7a4']]
  };
  for (const shapes of Object.values(stamp)) for (const s of shapes) s[0] = new Path2D(s[0]);
  const aliases = {village:'town',city:'town',settlement:'town',tavern:'building',house:'building',
    weir:'lock',sluice:'lock',dam:'lock',mill:'building',watermill:'building',ruin:'ruins',woods:'forest',mountains:'mountain',dungeon:'cave'};
  function symbol(kind,x,y,size=1) {
    c.save();
    c.translate(x,y);
    c.scale(size,size);
    c.lineWidth=1.35;
    c.strokeStyle='#48372b';
    const id=Object.hasOwn(aliases,kind) ? aliases[kind] : kind;
    for (const [path,fill] of Object.hasOwn(stamp,id) ? stamp[id] : stamp.dot) {
      if (fill) { c.fillStyle=fill; c.fill(path); }
      c.stroke(path);
    }
    c.restore();
  }

  function path(points, close=false) {
    const value = new Path2D();
    for (const point of points) value.lineTo(...screen(point));
    if (close) value.closePath();
    return value;
  }
  function line(value, color, size, dash=[]) {
    c.strokeStyle=color;
    c.lineWidth=size;
    c.setLineDash(dash);
    c.stroke(value);
    c.setLineDash([]);
  }
  function circle(x,y,r,fill,stroke,size=1.5,dash=[]) {
    const value=new Path2D();
    value.arc(x,y,r,0,Math.PI*2);
    c.fillStyle=fill;
    c.fill(value);
    line(value,stroke,size,dash);
  }

  const water = /river|lake|sea|coast|water|stream/;
  const rays=Array.from({length:48},(_,i)=>{
    const angle=Math.PI*(i/24-1);
    return [Math.cos(angle),Math.sin(angle)];
  });
  function field({points,x,y,radius}) {
    if (points) return path(points,true);
    const [u,v]=screen([x,y]);
    const extent=radius*cam.scale;
    if (u+extent<0 || v+extent<0 || u-extent>width || v-extent>height) return null;
    const area=new Path2D();
    for (const [a,b] of rays) area.lineTo(u+a*extent,v+b*extent);
    area.closePath();
    return area;
  }
  function geometry(f, value, ink) {
    const kind = aliases[f.kind] || f.kind;
    if (f.shape==='polygon') {
      c.fillStyle = water.test(kind) ? '#82b8bf' : ({
        forest:'#93a164',mountain:'#bda583',building:'#e2b582',room:'#f0ddb4',town:'#ddb47e'
      })[kind] || '#c5b579';
      c.fill(value);
      line(value,ink,kind==='room' ? 3 : 1);
      if (['forest','mountain'].includes(kind)) {
        const coords=f.points.map(screen);
        const left=Math.min(...coords.map(p=>p[0])), top=Math.min(...coords.map(p=>p[1]));
        const right=Math.min(width+30,Math.max(...coords.map(p=>p[0])));
        const bottom=Math.min(height+30,Math.max(...coords.map(p=>p[1])));
        c.save();
        c.clip(value);
        for (let j=Math.max(0,Math.floor((-top-30)/23)); top+j*23<bottom; j++) {
          for (let i=Math.max(0,Math.floor((-left-30)/32)); left+i*32<right; i++) {
            symbol(kind,left+i*32+j%2*14,top+j*23+4*Math.sin(i+3*j),0.7+0.15*Math.sin(i*j));
          }
        }
        c.restore();
      }
    } else if (water.test(kind)) {
      const size=Math.min(26,Math.max(7,cam.scale*4));
      line(value,'#477287',size);
      line(value,'#82b8bf',size-3);
      line(value,'#c4e2df99',Math.max(1,size/9),[size*1.6,size*1.1]);
    } else if (/road|path|route/.test(kind)) {
      line(value,'#7c5c37',4);
      line(value,'#f3d9a3',2);
    } else {
      line(value,ink,kind==='wall'?5:2,kind==='door'?[5,4]:[]);
    }
  }

  // A place standing in a river is drawn as what spans it, even if the
  // cartographer only called it a landmark.
  function crossing(f,features) {
    if (stamp[aliases[f.kind] || f.kind]) return f.kind;
    const [x,y]=f.points[0];
    const wet=features.some(r=>r.shape==='line' && water.test(r.kind) && r.points.some(([u,v],i)=>{
      if (!i) return false;
      const [a,b]=r.points[i-1];
      const t=Math.max(0,Math.min(1,((x-a)*(u-a)+(y-b)*(v-b))/((u-a)**2+(v-b)**2 || 1)));
      return Math.hypot(a+t*(u-a)-x,b+t*(v-b)-y)<2;
    }));
    if (!wet) return f.kind;
    return /brücke|steg|furt/i.test(f.name) ? 'bridge' : /schleuse|wehr|damm/i.test(f.name) ? 'lock' : f.kind;
  }

  let labels,obstacles;
  function label(name,x,y,lit=false) {
    if (!name || !data.layers.labels) return;
    c.font='bold 14px Georgia, serif';
    c.lineWidth=3.5;
    c.strokeStyle=lit?'#141c27':'#f3dfb2';
    c.fillStyle=lit?'#fff1c8':'#3e2d22';
    const half=Math.min(100,c.measureText(name).width/2);
    x=Math.min(width-half-4,Math.max(half+4,x));
    const position=[y,y+(lit?56:-48),y+(lit?-17:17),...(lit?[]:[y+34,y-65,y+51])].find(loc=>loc>8 && loc<height-8 &&
      !obstacles.some(([xx,yy,r])=>Math.abs(yy-loc)<8+r && Math.abs(xx-x)<r+half+3) &&
      !labels.some(([xx,yy,r])=>Math.abs(yy-loc)<17 && Math.abs(xx-x)<r+half+5));
    if (position==null) return;
    y=position;
    labels.push([x,y,half]);
    c.strokeText(name,x,y,200);
    c.fillText(name,x,y,200);
  }

  function anchor({points,shape}) {
    const spots=points.map(screen);
    if (shape==='polygon') return [0,1].map(i=>(Math.min(...spots.map(p=>p[i]))+Math.max(...spots.map(p=>p[i])))/2);
    if (shape!=='line') return spots[0];
    const mid=spots.length>>1;
    return [0,1].map(i=>(spots[mid-1][i]+spots[mid][i])/2);
  }

  // Larger maps keep just the place index on the phone. Fetch a margin
  // around the camera, with at most one outstanding read per canvas.
  let loaded, pending=false;
  function terrain(view) {
    if (!view.viewport) return view;
    const {x,y,plane}=cam;
    const radius=(Math.max(width,height)/2+100)/cam.scale;
    const same=loaded?.view===view && loaded.plane===plane;
    if (!pending && (!same || Math.max(Math.abs(x-loaded.x),Math.abs(y-loaded.y))+radius>loaded.radius)) {
      pending=true;
      const bounds={plane,x,y,radius:radius*1.7};
      load(view,bounds).then(result=>{
        pending=false;
        if (result) loaded={view,...bounds,...result};
        if (result || view!==data.view) render();
      });
    }
    return same ? loaded : {features:[],visibility:[],trails:[]};
  }

  function draw() {
    frame=0;
    if (!data || !canvas.clientWidth) return;
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    const ratio=Math.min(2,window.devicePixelRatio || 1);
    if (canvas.width!==Math.round(width*ratio) || canvas.height!==Math.round(height*ratio)) {
      canvas.width=Math.round(width*ratio);
      canvas.height=Math.round(height*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);
    c.lineJoin=c.lineCap='round';
    c.textAlign='center';
    c.textBaseline='middle';
    hits=[];
    labels=[];
    obstacles=[];
    const {view,layers,targets,pins,selected}=data;
    const onPlane = f => f.plane===cam.plane;
    const ink=view.settings.style==='ink';
    const sky=c.createRadialGradient(width*.5,height*.45,0,width*.5,height*.5,Math.hypot(width,height)*.58);
    sky.addColorStop(0,ink?'#4b5966':'#40555a');
    sky.addColorStop(1,'#0e1929');
    c.fillStyle=sky;
    c.fillRect(0,0,width,height);
    const areaData=terrain(view);
    const visibility=areaData.visibility.filter(onPlane);
    const features=areaData.features.filter(f=>onPlane(f) && (!cam.macro || f.level==='macro' ||
      (f.shape==='point' || targets.has(f.id) || selected===f)));
    // Two passes paint the last known landscape first, then current light.
    for (const now of [false,true]) {
      const area=new Path2D();
      for (const v of visibility) if (Boolean(v.visible)===now) {
        const ring=field(v);
        if (ring) area.addPath(ring);
      }
      c.save();
      c.fillStyle=ink?'#d8dfe0':'#e3ce99';
      c.shadowColor=now?'#ffdfa275':'#0d141e66';
      c.shadowBlur=38;
      c.fill(area);
      c.shadowBlur=0;
      c.clip(area);
      for (const shape of ['polygon','line']) {
        for (const f of features) if (f.shape===shape && Boolean(f.visible)===now) {
          const value=path(f.points,shape==='polygon');
          geometry(f,value,ink?'#374355':'#726044');
          hits.push({value,f});
        }
      }
      if (!now) { c.fillStyle='#19233069'; c.fillRect(0,0,width,height); }
      // Feather the rim inwards without drawing beyond the projected area.
      for (let i=1;i<=5;i++) line(area,'#23334212',i*6);
      c.globalAlpha=.6;
      c.fillStyle=grain;
      c.fillRect(0,0,width,height);
      c.restore();
    }
    c.save();
    c.translate(Math.round(-cam.x*cam.scale)%384,Math.round(-cam.y*cam.scale)%384);
    c.fillStyle=grain;
    c.globalAlpha=.17;
    c.fillRect(-384,-384,width+768,height+768);
    c.restore();
    if (layers.trails) for (const trail of areaData.trails.filter(onPlane)) {
      line(path(trail.points),'#8c3522',2.4,[4,6]);
    }
    if (layers.rumors) for (const r of view.rumors.filter(onPlane)) {
      if (!Number.isFinite(r.x) || !Number.isFinite(r.y)) continue;
      const [x,y]=screen([r.x,r.y]);
      circle(x,y,Math.max(18,(r.radius||0)*cam.scale),'#dda0ff27','#8c558e',2,[5,4]);
      circle(x,y,11,'#664278','#f6e1fa');
      c.font='bold 16px Georgia';
      c.fillStyle='white';
      c.fillText('?',x,y);
      obstacles.push([x,y,11]);
      hits.push({x,y,f:r});
    }
    for (const f of [...features,...pins.filter(onPlane)]) {
      const [x,y]=screen(f.points[0]);
      if (x < -110 || x>width+110 || y< -40 || y>height+40) continue;
      const marked=layers.markers && targets.has(f.id);
      if (f===selected) circle(x,y,23,'#ffe29466','#913e24',2);
      if (f.shape==='point') {
        c.globalAlpha=f.visible ? 1 : .65;
        symbol(crossing(f,features),x,y,cam.macro ? .75 : 1);
        obstacles.push([x,y,14]);
        c.globalAlpha=1;
        hits.push({x,y,f});
      }
      if (marked) {
        circle(x+12,y-14,10,'#963e28','#ffebac');
        c.font='bold 16px Georgia';
        c.fillStyle='#fff6cd';
        c.fillText('!',x+12,y-14);
        obstacles.push([x+12,y-14,10]);
      }
    }
    const badges=[];
    for (const h of view.heroes.filter(onPlane)) {
      let [x,y]=screen([h.x,h.y]);
      const origin=[x,y];
      for (let i=0;obstacles.some(([a,b,r])=>Math.hypot(a-x,b-y)<r+19);i++) {
        const radius=42*(1+Math.floor(i/6));
        x=origin[0]+radius*Math.cos(i*5*Math.PI/6+Math.PI);
        y=origin[1]+radius*Math.sin(i*5*Math.PI/6+Math.PI);
      }
      obstacles.push([x,y,17]);
      badges.push({x,y,h});
      const connector=new Path2D();
      const gap=Math.hypot(x-origin[0],y-origin[1]);
      if (gap) connector.moveTo(origin[0]+(x-origin[0])*15/gap,origin[1]+(y-origin[1])*15/gap);
      connector.lineTo(x,y);
      line(connector,'#5d4132',1.8);
    }
    for (const {x,y,h} of badges) {
      circle(x,y,17,'#162535',h.id===data.player?'#f8cb6a':'#fff4d9',2.5);
      c.font='19px sans-serif';
      c.fillStyle='#fff';
      c.fillText(h.icon || h.name[0],x,y,24);
      label(h.name,x,y-28,true);
      hits.push({x,y,f:h});
    }
    // Rivers and woods arrive as several explored pieces. Name each place once,
    // preferably on the part currently in sight.
    const named=new Set();
    const rank=f=>(f.shape==='point' ? 0 : 2)+(f.visible ? 0 : 1);
    for (const f of [...pins.filter(onPlane),...features].sort((a,b)=>rank(a)-rank(b))) {
      if (f.shape!=='point' && f.level!=='macro' && selected!==f && !targets.has(f.id)) continue;
      if (f.id && named.has(f.id)) continue;
      const [x,y]=anchor(f);
      if (x<0 || x>width || y<0 || y>height) continue;
      named.add(f.id);
      label(f.name,x,f.shape==='point' ? y+24 : y,!f.visible);
    }
  }

  const render = () => { if (!frame) frame=requestAnimationFrame(draw); };
  new ResizeObserver(render).observe(canvas);
  function zoom(factor, point=[width/2,height/2]) {
    const before=world(point);
    cam.scale=Math.min(100,Math.max(.015,cam.scale*factor));
    const after=world(point);
    cam.x+=before[0]-after[0];
    cam.y+=before[1]-after[1];
    render();
  }
  const relative=e=>{
    const rect=canvas.getBoundingClientRect();
    return [e.clientX-rect.left,e.clientY-rect.top];
  };
  canvas.onwheel=e=>{
    e.preventDefault();
    zoom(Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.002),relative(e));
  };
  const fingers=new Map();
  let start;
  function gesture() {
    const [a,b=a]=fingers.values();
    return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.hypot(a[0]-b[0],a[1]-b[1])};
  }
  canvas.onpointerdown=e=>{
    if (e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,relative(e));
    start=fingers.size===1 ? relative(e) : null;
  };
  canvas.onpointermove=e=>{
    if (!fingers.has(e.pointerId)) return;
    const prev=gesture();
    fingers.set(e.pointerId,relative(e));
    const next=gesture();
    if (start && Math.hypot(start[0]-next.x,start[1]-next.y)>5) start=null;
    cam.x+=(prev.x-next.x)/cam.scale;
    cam.y+=(prev.y-next.y)/cam.scale;
    if (prev.d && next.d) zoom(next.d/prev.d,[next.x,next.y]);
    render();
  };
  canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
  canvas.onpointerup=e=>{
    if (!fingers.delete(e.pointerId) || !start) return;
    const [x,y]=relative(e);
    const {a}=c.getTransform();
    c.lineWidth=14;
    const dist=h=>Math.hypot(x-h.x,y-h.y);
    const hit=hits.filter(h=>dist(h)<20).sort((a,b)=>dist(a)-dist(b))[0]
      || hits.slice().reverse().find(h=>h.value && (h.f.shape==='line'
        ? c.isPointInStroke(h.value,x*a,y*a) : c.isPointInPath(h.value,x*a,y*a)));
    choose(hit?.f,world([x,y]));
  };
  canvas.onkeydown=e=>{
    if (e.key==='+' || e.key==='=') zoom(1.3);
    else if (e.key==='-') zoom(.75);
    else if (e.key.startsWith('Arrow')) {
      cam.x+=((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*60/cam.scale;
      cam.y+=((e.key==='ArrowDown')-(e.key==='ArrowUp'))*60/cam.scale;
      render();
    } else return;
    e.preventDefault();
  };
  return {cam,zoom,update(next) { data=next; render(); }};
};
