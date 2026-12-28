// Only the projected view enters this module. Personal annotations never enter
// the shared screen or the narrator prompt.
window.createAtlas = function createAtlas({journal,showJournal,propose,socket,preview}={}) {
  const personal = Boolean(journal);
  const trigger = document.getElementById('atlas-open');
  const dialog = document.createElement('dialog');
  dialog.className='atlas';
  dialog.setAttribute('aria-label','Karte und Journal');
  dialog.innerHTML = `
    <header>
      <button data-journal>Journal</button>
      <span data-date></span>
      <button data-full aria-label="Vollbild" title="Vollbild">⛶</button>
      <button data-close aria-label="Schließen">✕</button>
    </header>
    <div class="atlas-journal" hidden></div>
    <section class="atlas-map">
      <div class="atlas-menu">
        <select data-plane aria-label="Kartenebene"></select>
        <select data-place aria-label="Bekannte Orte und Markierungen"></select>
        <button data-toggle aria-label="Legende und Ebenen" aria-expanded="false">☷</button>
      </div>
      <div class="atlas-canvas">
        <small data-loading role="status" hidden></small>
        <canvas tabindex="0" aria-label="Karte. Pfeiltasten zum Verschieben, Plus und Minus zum Zoomen. Orte oben auswählbar."></canvas>
        <span class="atlas-north" aria-hidden="true">N<br>✥</span>
        <aside hidden>
          <strong>Legende</strong>
          <p>Hell · sichtbar<br>Gedämpft · zuletzt erkundet<br>Dunkel · unbekannt</p>
        </aside>
        <div class="atlas-zoom">
          <button data-plus aria-label="Vergrößern">+</button>
          <button data-minus aria-label="Verkleinern">−</button>
        </div>
        <div class="atlas-tools">
          <button data-me>Ich</button>
          <button data-group>Gruppe</button>
          <button data-pin>⚑ Merken</button>
        </div>
      </div>
      <div data-info role="status"></div>
    </section>
  `;
  document.body.append(dialog);
  const get=selector=>dialog.querySelector(selector);
  const el=name=>get('[data-'+name+']');
  async function excerpt(view,bounds) {
    const result=await socket.timeout(8000).emitWithAck('world:viewport',{
      personal,id:view.id,revision:view.viewport,...bounds
    });
    if (result.error) throw new Error();
    return result;
  }
  const chart=window.createChart(get('canvas'),choose,async (view,bounds)=>{
    const loading=el('loading');
    loading.hidden=false;
    loading.textContent='Karte lädt …';
    try {
      const result=await excerpt(view,bounds);
      loading.hidden=true;
      return result;
    } catch {
      loading.textContent='Karte nicht geladen. Zum Wiederholen verschieben.';
      return null;
    }
  });
  const {cam}=chart;
  // A small map around the heroes for the action tab. Drag and zoom work in place, a tap opens the large map.
  const mini=preview && window.createChart(preview.querySelector('canvas'),()=>openMap(),(...args)=>excerpt(...args).catch(()=>null));
  let framed='', heroesAt='';
  const frame=()=>JSON.stringify(mini.cam);
  if (mini) {
    const picture=preview.querySelector('canvas');
    const part=name=>preview.querySelector('[data-'+name+']');
    const moved=()=>{ part('home').hidden=frame()===framed; };
    for (const type of ['wheel','pointermove','pointerup']) picture.addEventListener(type,moved);
    for (const [name,factor] of [['in',1.4],['out',1/1.4]]) part(name).onclick=()=>{ mini.zoom(factor); moved(); };
    part('home').onclick=()=>{ framed=''; drawPreview(); };
    part('open').onclick=()=>openMap();
    new ResizeObserver(()=>drawPreview()).observe(picture);
  }
  const panel=get('.atlas-map'), info=el('info');
  const legend=get('aside');
  journal ||= get('.atlas-journal');
  let view,player,key,options,selected,signature,lastPosition,ready=false;
  let sites=new Map(), initial=location.hash==='#journal';
  const feature=id=>sites.get(id);
  const point=f=>f.points?.[0] || [f.x,f.y];
  const me=()=>view.heroes.find(f=>f.id===player) || view.heroes[0];
  const local=f=>f.plane===cam.plane;
  const node=(parent,tag,text='',cls='')=>{
    const item=document.createElement(tag);
    item.textContent=text;
    item.className=cls;
    parent.append(item);
    return item;
  };
  function button(parent,text,click) {
    const b=node(parent,'button',text);
    b.type='button';
    b.onclick=click;
    return b;
  }
  const time=()=>{
    const t=Math.floor(view.minutes);
    const weather={clear:'Klar',rain:'Regen',fog:'Nebel',storm:'Sturm',snow:'Schnee',cloudy:'Bewölkt'};
    const pad=n=>String(n).padStart(2,'0');
    return 'Tag '+(1+Math.floor(t/1440))+' · '+pad(Math.floor(t/60)%24)+':'+pad(t%60)+' · '+(weather[view.weather]||view.weather);
  };
  function save() {
    try { localStorage.setItem(key,JSON.stringify(options)); }
    catch {
      const parent=dialog.open ? info : journal;
      node(parent,'p','Gerätespeicher voll oder gesperrt. Änderungen gelten nur bis zum Neuladen.');
    }
  }
  function layers() {
    return {markers:view.settings.markers,labels:view.settings.labels,rumors:true,trails:true,pins:true,...options.layers};
  }
  for (const [id,label] of Object.entries({labels:'Namen',markers:'!  Verfolgte Ziele',rumors:'?  Gerüchte',trails:'Reisewege',pins:'Eigene Markierungen'})) {
    if (!personal && id==='pins') continue;
    const line=node(legend,'label');
    const box=node(line,'input');
    box.type='checkbox';
    box.name=id;
    line.append(label);
    box.onchange=()=>{
      options.layers[id]=box.checked;
      redraw();
      save();
    };
  }
  function redraw() {
    if (!view || !dialog.open || panel.hidden) return;
    const enabled=layers();
    const targets=new Set(view.quests.filter(q=>options.tracked.includes(q.id)).flatMap(q=>q.locations || []));
    chart.update({view,player,layers:enabled,pins:enabled.pins?options.pins:[],targets,selected});
    for (const b of legend.querySelectorAll('input')) b.checked=enabled[b.name];
  }
  function selectOptions(input,entries) {
    input.replaceChildren(...entries.map(([value,label])=>new Option(label,value)));
  }
  function menus() {
    const planes=new Set([...view.features,...view.heroes,...options.pins].map(f=>f.plane));
    const entries=[['region','Region'],['macro','Welt']];
    for (const plane of planes) if (plane!=='world') {
      const landmark=feature(plane) || view.features.find(f=>f.plane===plane && f.kind==='room') || view.features.find(f=>f.plane===plane);
      entries.push(['in:'+plane,'Innen · '+(landmark?.name || entries.length-1)]);
    }
    selectOptions(el('plane'),entries);
    el('plane').value=cam.macro?'macro':cam.plane==='world'?'region':'in:'+cam.plane;
    const places=[...sites.values(),...options.pins,...view.heroes];
    selectOptions(el('place'),[['','Ort suchen'],...places.map((f,i)=>[i,f.name]).sort((a,b)=>a[1].localeCompare(b[1],'de'))]);
    el('place').onchange=()=>{
      const f=places[el('place').value];
      if (f) center(f);
    };
  }
  function focusPoints(list,macro=false,plane=list[0]?.plane||'world') {
    cam.plane=plane;
    cam.macro=macro;
    const radius=macro?320:plane==='world'?88:18;
    const points=list.map(point);
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    cam.x=points.length ? (Math.min(...xs)+Math.max(...xs))/2 : 0;
    cam.y=points.length ? (Math.min(...ys)+Math.max(...ys))/2 : 0;
    const {clientWidth:w,clientHeight:h}=get('canvas');
    cam.scale=Math.min(Math.max(120,w-48)/Math.max(2*radius,Math.max(...xs)-Math.min(...xs)),
      Math.max(100,h-110)/Math.max(2*radius,Math.max(...ys)-Math.min(...ys)));
    menus();
    redraw();
  }
  function drawPreview() {
    if (!mini || !view || preview.hidden) return;
    const self=me();
    const {clientWidth:w,clientHeight:h}=preview.querySelector('canvas');
    if (!self || !w) return;
    const heroes=view.heroes.filter(f=>f.plane===self.plane);
    const [xs,ys]=['x','y'].map(axis=>heroes.map(f=>f[axis]));
    const span=list=>Math.max(...list)-Math.min(...list);
    const middle=list=>(Math.max(...list)+Math.min(...list))/2;
    // Keep the player's own view until the heroes move on.
    const position=JSON.stringify([key,heroes.map(f=>[f.id,f.x,f.y,f.plane])]);
    if (!framed || position!==heroesAt || frame()===framed) {
      const radius=self.plane==='world'?55:12;
      // The buttons cover a strip on the right.
      const scale=Math.min((w-110)/(span(xs)+2*radius),(h-30)/(span(ys)+2*radius));
      Object.assign(mini.cam,{plane:self.plane,macro:false,x:middle(xs)+25/scale,y:middle(ys),scale});
      framed=frame();
      heroesAt=position;
      preview.querySelector('[data-home]').hidden=true;
    }
    mini.update({view,player,pins:[],targets:new Set(),selected:null,
      layers:{...layers(),markers:false,rumors:false,pins:false}});
  }
  function center(f) {
    choose(f);
    focusPoints([f]);
  }
  function group() {
    choose();
    const here=view.heroes.filter(local);
    const list=here.length?here:view.heroes.filter(h=>h.plane===me()?.plane);
    focusPoints(list.length?list:view.features.slice(0,1));
    if (list.length && list.length<view.heroes.length) info.textContent='Weitere Helden sind auf einer anderen Karte.';
  }
  function pinForm(coords) {
    info.replaceChildren();
    const form=node(info,'form');
    const input=node(form,'input');
    input.maxLength=50;
    input.required=true;
    input.placeholder='Name auf diesem Gerät';
    input.setAttribute('aria-label','Eigene Markierung');
    node(form,'button','Speichern').type='submit';
    button(form,'Abbrechen',()=>choose());
    form.onsubmit=e=>{
      e.preventDefault();
      if (!input.value.trim()) return;
      const pin={name:input.value.trim(),kind:'pin',plane:cam.plane,points:[coords],shape:'point',visible:true};
      options.pins.push(pin);
      options.layers.pins=true;
      menus();
      choose(pin);
      save();
    };
    input.focus();
  }
  function choose(f,coords) {
    selected=f;
    info.replaceChildren();
    if (f) {
      node(info,'strong',f.name || 'Gerücht');
      if (f.visible===false) node(info,'small','Zuletzt gesehen');
      if (f.description || f.text) node(info,'p',f.description || f.text);
      for (const q of view.quests) if (q.locations?.includes(f.id)) node(info,'small',q.title);
      if (personal && f.shape && f.id && sites.has(f.id)) {
        const act=(text)=>{ dialog.close(); propose(text+' „'+f.name+'“.'); };
        button(info,'Als Ziel vorschlagen',()=>act('Ich gehe zum Ziel'));
        if (view.settings.fastTravel) button(info,'Schnellreise vorschlagen',()=>act('Ich versuche eine Schnellreise zum Ziel'));
      }
      if (options.pins.includes(f)) button(info,'Entfernen',()=>{
        options.pins.splice(options.pins.indexOf(f),1);
        menus();
        choose();
        save();
      });
    } else if (personal && coords) pinForm(coords);
    else info.textContent=view.features.length?'Wähle einen Ort auf der Karte oder in der Liste.':'Noch keine gemeinsam bekannten Orte.';
    redraw();
  }
  function openMap(f) {
    panel.hidden=false;
    if (!personal) journal.hidden=true;
    el('journal').hidden=false;
    if (!dialog.open) dialog.showModal();
    if (f) center(f);
    else if (!ready) {
      if (me()) { choose(); focusPoints([me()]); }
      else group();
    } else { menus(); redraw(); }
    ready=true;
  }
  trigger.onclick=()=>view.settings.enabled ? openMap() : openJournal();
  function openJournal() {
    if (personal) { dialog.close(); showJournal(); return; }
    panel.hidden=true;
    journal.hidden=false;
    el('journal').hidden=true;
    if (!dialog.open) dialog.showModal();
  }
  el('journal').onclick=openJournal;
  el('close').onclick=()=>dialog.close();
  // Native fullscreen excludes modal dialogs on some browsers. Expand the
  // dialog itself for a consistent edge-to-edge view, including on iOS.
  el('full').onclick=()=>{
    const full=dialog.classList.toggle('atlas-full');
    el('full').setAttribute('aria-pressed',String(full));
    el('full').title=full?'Vollbild verlassen':'Vollbild';
  };
  el('plane').onchange=()=>{
    const value=el('plane').value;
    const plane=value.startsWith('in:') ? value.slice(3) : 'world';
    const list=view.heroes.filter(h=>h.plane===plane);
    const sites=view.features.filter(f=>f.plane===plane);
    choose();
    const left=view.trails.findLast(t=>t.plane===plane && t.id===player && t.points.length);
    const places=sites.filter(f=>f.shape==='point');
    const known=left?[{plane,points:[left.points.at(-1)]}]:places.length?places:sites.slice(0,1);
    focusPoints(value==='macro'?sites:list.length?list:known,value==='macro',plane);
  };
  el('plus').onclick=()=>chart.zoom(1.4);
  el('minus').onclick=()=>chart.zoom(1/1.4);
  el('me').onclick=()=>center(me());
  el('group').onclick=group;
  el('toggle').onclick=()=>{
    legend.hidden=!legend.hidden;
    el('toggle').setAttribute('aria-expanded',String(!legend.hidden));
  };
  el('pin').hidden=!personal;
  el('pin').onclick=()=>pinForm([cam.x,cam.y]);

  function renderJournal() {
    const statuses={active:'Aktiv',offered:'Angeboten',deferred:'Zurückgestellt',completed:'Abgeschlossen',failed:'Gescheitert',abandoned:'Aufgegeben'};
    const kinds={main:'Hauptquest',side:'Nebenquest',personal:'Persönlich',dynamic:'Begegnung',faction:'Fraktion',discovery:'Entdeckung',hidden:'Entdeckung'};
    const opened=new Set([...journal.querySelectorAll('details[open]')].map(d=>d.dataset.key));
    const first=!journal.firstChild;
    journal.replaceChildren();
    const title=node(journal,'header');
    node(title,'h2','Journal');
    if (view.settings.enabled) button(title,'Karte öffnen',()=>openMap());
    if (personal) node(journal,'small',time());
    const sections=[];
    function section(key,name,expanded=false) {
      const d=node(journal,'details');
      d.dataset.key=key;
      d.open=opened.has(key) || (first && expanded);
      node(d,'summary',name);
      sections.push(d);
      return d;
    }
    for (const [status,name] of Object.entries(statuses)) {
      const quests=view.quests.filter(q=>q.status===status);
      if (!quests.length) continue;
      const parent=section(status,name+' · '+quests.length,['active','offered'].includes(status));
      for (const q of quests) {
        const row=node(parent,'article');
        const line=node(row,'header');
        node(line,'small',q.player_id?'Persönlich':kinds[q.kind]);
        const track=button(line,'',()=>{
          options.tracked=options.tracked.includes(q.id)?options.tracked.filter(id=>id!==q.id):[...options.tracked,q.id];
          sync();
          redraw();
          save();
        });
        function sync() {
          const on=options.tracked.includes(q.id);
          track.textContent=on?'✓ Verfolgt':'Verfolgen';
          track.setAttribute('aria-pressed',String(on));
          track.setAttribute('aria-label',q.title+' verfolgen');
        }
        sync();
        node(row,'h3',q.title);
        node(row,'p',q.description);
        if (q.giver) node(row,'small','Auftrag von '+q.giver);
        for (const [label,items] of [['Ziele',q.goals],['Hinweise',q.clues],['Entscheidungen',q.history]]) {
          if (!items?.length) continue;
          node(row,'strong',label);
          const list=node(row,'ul');
          for (const item of items) node(list,'li',item);
        }
        if (view.settings.enabled) for (const id of q.locations||[]) {
          const f=feature(id);
          if (f) button(row,'⌖ '+f.name,()=>openMap(f));
        }
      }
    }
    if (view.rumors.length) {
      const parent=section('rumors','Gerüchte · unbestätigt',true);
      for (const r of view.rumors) {
        const row=node(parent,'article');
        node(row,'p',r.text);
        if (view.settings.enabled && Number.isFinite(r.x) && Number.isFinite(r.y)) button(row,'Suchgebiet',()=>openMap(r));
      }
    }
    if (view.entities.length) {
      const parent=section('entities','Bekannte Personen und Fraktionen');
      for (const e of view.entities) {
        const row=node(parent,'article');
        node(row,'h3',e.name);
        node(row,'small',(e.kind==='npc'?'Person':'Fraktion')+(Number.isFinite(e.reputation)?' · Ansehen '+e.reputation:''));
        node(row,'p',e.description);
      }
    }
    if (!sections.length) node(journal,'p','Hier erscheinen eure ersten Aufträge, Begegnungen und Gerüchte.');
  }

  return {connect(value) { socket=value; }, update(next,id) {
    if (next && next===view && id===player) return true;
    const available=next?.stage==='ready';
    trigger.hidden=!available || (personal && !next.settings.enabled);
    if (preview) preview.hidden=trigger.hidden || !next.heroes.length;
    if (!available) {
      dialog.close();
      journal.replaceChildren();
      view=key=signature=null;
      sites.clear();
      info.replaceChildren();
      ready=false;
      return false;
    }
    const nextKey=window.adventure.key('atlas.'+JSON.stringify([next.id,id || 'public']));
    const change=nextKey!==key;
    if (!next.viewport) el('loading').hidden=true;
    if (change) {
      key=nextKey;
      ready=false;
      journal.replaceChildren();
      options={tracked:next.quests.filter(q=>q.status==='active').map(q=>q.id),pins:[],layers:{}};
      try { Object.assign(options,JSON.parse(localStorage.getItem(key))); } catch {}
      dialog.close();
      legend.hidden=true;
      el('toggle').setAttribute('aria-expanded','false');
      selected=null;
    }
    player=id;
    view=next;
    sites.clear();
    for (const f of view.features) if (f.visible || !sites.has(f.id)) sites.set(f.id,f);
    if (!personal) trigger.textContent=view.settings.enabled?'Karte & Journal':'Journal';
    if (!view.settings.enabled) {
      if (!panel.hidden) dialog.close();
      ready=false;
    }
    el('date').textContent=time();
    el('me').hidden=!personal || !me();
    el('group').hidden=!view.heroes.length;
    const current=JSON.stringify([view.quests,view.entities,view.rumors,view.settings.enabled,time(),view.features.map(f=>[f.id,f.name])]);
    if (change || current!==signature) renderJournal();
    signature=current;
    const position=JSON.stringify(me());
    if (position!==lastPosition) ready=false;
    lastPosition=position;
    drawPreview();
    if (initial) {
      initial=false;
      queueMicrotask(()=>{if(view) openJournal();});
    }
    if (dialog.open && !panel.hidden) {
      if (!ready && !info.querySelector('form')) openMap();
      else {
        menus();
        if (selected && !info.querySelector('form') && !options.pins.includes(selected)) {
          choose([...view.features,...view.heroes,...view.rumors].find(f=>f.id===selected.id));
        }
        redraw();
      }
    } else if (selected && !options.pins.includes(selected)) {
      selected=null;
      info.replaceChildren();
    }
    return true;
  }};
};
