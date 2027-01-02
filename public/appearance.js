window.installAppearance = (socket,gm,state) => {
  const dialog=document.createElement('dialog');
  dialog.className='modal-card looks';
  dialog.setAttribute('aria-label','Erscheinungsbild');
  dialog.innerHTML=`
    <div class="shop-modal-head"><h2>Erscheinungsbild</h2><button class="modal-close-x" aria-label="Schließen">✕</button></div>
    <fieldset>
      <select aria-label="Figur"></select>
      <input maxlength="60" placeholder="Name von Figur, Tier oder Gegenstand" aria-label="Name">
      <small data-info></small>
      <div data-preview><canvas aria-label="Bildvorschau"></canvas></div>
      <div data-crop>
        <small>Zieh ein Rechteck um die Figur. Du kannst es verschieben oder an den Ecken anpassen.</small>
        <button class="btn-chip-inline" data-reset>Ganzes Bild</button>
        <button class="btn-chip-inline" data-remove>Vorlage entfernen</button>
      </div>
      <details data-scenes open><summary>Bilder aus dem Abenteuer <span data-count></span></summary>
        <small>Wähle ein Bild, auf dem die Figur gut zu sehen ist. Du kannst jederzeit ein anderes ausprobieren.</small>
        <div data-gallery></div>
        <small data-progress role="status"></small><button data-more hidden class="btn-chip-inline">Archiv erneut laden</button>
        <input aria-label="Eigenes Bild" type="file" accept="image/jpeg,image/png,image/webp">
      </details>
      <details data-history><summary>Frühere Fassungen</summary><div></div></details>
      <section data-description>
        <label>Beschreibung<textarea rows="4" maxlength="700" placeholder="So sieht die Figur aus …"></textarea></label>
        <button data-read class="btn-secondary">Beschreibung aus Bild erstellen</button>
        <small>Der markierte Ausschnitt oder das ganze Bild geht an das hier unter „Leitung“ gewählte KI-Modell. Der Aufruf kann Kosten verursachen.</small>
        <div data-result hidden>
          <strong>Vorschlag</strong><div data-text></div>
          <button data-apply class="btn-secondary">Beschreibung übernehmen</button>
          <button data-dismiss class="btn-chip-inline">Verwerfen</button>
        </div>
      </section>
      <details><summary>Einzelne Merkmale und Veränderungen</summary><div data-fields></div></details>
      <label data-style>Bildstil des Abenteuers<textarea maxlength="240" rows="2" placeholder="Malerische Fantasy, natürliche Farben, dramatisches Licht"></textarea></label>
      <small>Gespeicherte Merkmale, Vorlagen und angelegte Ausrüstung sind für die Runde und den Illustrator sichtbar.</small>
      <div data-ai>
        <small>Der Illustrator nutzt den Bildausschnitt und die Beschreibung. Der Aufruf kann Kosten verursachen.</small>
        <button data-generate class="btn-secondary">Charakterbogen erzeugen</button>
      </div>
      <button data-save class="btn-primary">Erscheinungsbild speichern</button>
    </fieldset>
    <p role="status"></p>`;
  document.body.append(dialog);
  const el=q=>dialog.querySelector(q);
  const fields={face:'Gesicht und Augen',body:'Körperbau und Alter',hair:'Haare und Bart',marks:'Besondere Merkmale',outfit:'Kleidung und Farben',changes:'Aktuelle Veränderungen'};
  const inputs={};
  for (const [k,label] of Object.entries(fields)) {
    const field=document.createElement('label');
    field.textContent=label;
    const input=inputs[k]=document.createElement('input');
    input.maxLength=160;
    field.append(input);
    el('[data-fields]').append(field);
  }
  const who=el('select'), name=el('input'), style=el('[data-style] textarea'), status=el('p');
  const canvas=el('canvas');
  inputs.description=el('[data-description] textarea');
  let game,people,person,profile,source,dirty,lease,before,controller;
  const values=()=>Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value]));
  const valid=url=>/^\/api\/art\/[a-f0-9]{64}\.(jpg|webp|png)$/.test(url);
  // Keep the original bitmap until save. The selection is in source pixels,
  // independent of the screen width, orientation and device pixel ratio.
  let rect, drag;
  const reset=el('[data-reset]');
  function paint() {
    el('[data-preview]').hidden=el('[data-crop]').hidden=!source;
    el('[data-read]').disabled=!source;
    reset.disabled=!rect;
    if (!source) return;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    if (!rect) return;
    const sx=canvas.width/source.width,sy=canvas.height/source.height;
    const x=rect.x*sx,y=rect.y*sy,w=rect.w*sx,h=rect.h*sy;
    ctx.fillStyle='rgba(4,8,17,.66)';
    ctx.beginPath();
    ctx.rect(0,0,canvas.width,canvas.height);
    ctx.rect(x,y,w,h);
    ctx.fill('evenodd');
    const unit=canvas.width/(canvas.clientWidth || canvas.width);
    ctx.lineWidth=2*unit;
    ctx.strokeStyle='#ffdc85';
    ctx.strokeRect(x,y,w,h);
    ctx.fillStyle='white';
    for (const a of [x,x+w]) for (const b of [y,y+h]) ctx.fillRect(a-4*unit,b-4*unit,8*unit,8*unit);
  }
  function point(e) {
    const b=canvas.getBoundingClientRect();
    const clamp=n=>Math.max(0,Math.min(1,n));
    return {x:Math.round(clamp((e.clientX-b.left)/b.width)*source.width),
      y:Math.round(clamp((e.clientY-b.top)/b.height)*source.height)};
  }
  canvas.onpointerdown=e=>{
    if (!source || drag || e.button!==0 || el('fieldset').disabled) return;
    const p=point(e);
    el('[data-result]').hidden=true;
    drag={id:e.pointerId,start:p,old:rect};
    if (rect) {
      const {x,y,w,h}=rect;
      const b=canvas.getBoundingClientRect();
      const nearX=Math.min(Math.abs(p.x-x),Math.abs(p.x-x-w))*b.width/source.width<15;
      const nearY=Math.min(Math.abs(p.y-y),Math.abs(p.y-y-h))*b.height/source.height<15;
      if (nearX && nearY) drag.start={x:p.x<x+w/2?x+w:x,y:p.y<y+h/2?y+h:y};
      else if (p.x>=x && p.x<=x+w && p.y>=y && p.y<=y+h) drag.move=true;
    }
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const p=point(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y;
    if (drag.move) {
      const {x,y,w,h}=drag.old;
      rect={x:Math.max(0,Math.min(source.width-w,x+dx)),y:Math.max(0,Math.min(source.height-h,y+dy)),w,h};
    } else {
      rect={x:Math.min(p.x,drag.start.x),y:Math.min(p.y,drag.start.y),w:Math.abs(dx),h:Math.abs(dy)};
    }
    paint();
  };
  canvas.onpointerup=e=>{
    if (!drag || drag.id!==e.pointerId) return;
    canvas.onpointermove(e);
    if (rect.w<8 || rect.h<8) rect=drag.old;
    drag=null;
    paint();
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if (!drag || e.pointerId!==drag.id) return;
    rect=drag.old;
    drag=null;
    paint();
  };
  reset.onclick=()=>{el('[data-result]').hidden=true;rect=null;paint();};
  function jpeg() {
    if (!source) return;
    const {x,y,w,h}=rect || {x:0,y:0,w:source.width,h:source.height};
    const output=document.createElement('canvas');
    const scale=Math.min(1,1100/Math.max(w,h));
    output.width=Math.max(1,Math.round(w*scale));
    output.height=Math.max(1,Math.round(h*scale));
    output.getContext('2d').drawImage(source,x,y,w,h,0,0,output.width,output.height);
    for (const q of [.9,.75,.55,.35]) {
      const data=output.toDataURL('image/jpeg',q).split(',')[1];
      if (data.length<=850000) return data;
    }
    throw Error('Bild zu groß. Bitte Ausschnitt verkleinern.');
  }
  function setImage(bitmap,changed=true) {
    el('[data-result]').hidden=true;
    for (const btn of el('[data-gallery]').children) btn.removeAttribute('aria-pressed');
    source?.close();
    source=bitmap;
    dirty=changed;
    drag=rect=null;
    if (source) {
      const scale=Math.min(1,1400/Math.max(source.width,source.height));
      canvas.width=Math.max(1,Math.round(source.width*scale));
      canvas.height=Math.max(1,Math.round(source.height*scale));
      if (changed) dialog.scrollTop=0;
    }
    paint();
  }
  async function load(url,changed=true) {
    if (!valid(url)) throw Error('Unbekannte Bildadresse.');
    const res=await fetch(url,{signal:controller.signal,redirect:'error'});
    if (!res.ok) throw Error('Bild nicht verfügbar.');
    setImage(await createImageBitmap(await res.blob()),changed);
  }
  async function run(fn) {
    const session=controller;
    el('fieldset').disabled=true;
    status.textContent='Bitte warten …';
    try { await fn(); if (status.textContent==='Bitte warten …') status.textContent=''; }
    catch(e) { status.textContent=e.message; }
    finally { if (controller===session) el('fieldset').disabled=false; }
  }
  function thumb(box,entry,click) {
    const btn=document.createElement('button');
    btn.className='btn-chip-inline';
    if (valid(entry.image)) {
      const img=document.createElement('img');
      img.alt='';
      img.loading='lazy';
      img.src=entry.image;
      btn.append(img);
    }
    btn.append(document.createTextNode(entry.title || 'Szene'));
    btn.onclick=()=>run(click);
    box.append(btn);
  }
  const fill=p=>{for (const k in inputs) inputs[k].value=p[k] || '';};
  function choose() {
    person=people.find(p=>p.id===who.value);
    profile=person.look || {};
    name.hidden=person.id!=='new';
    name.value='';
    el('[data-info]').textContent=[person.raceName,person.className,person.appearance?.weapon,person.appearance?.armor,person.appearance?.trinket].filter(Boolean).join(' · ');
    fill(profile);
    setImage(null,false);
    const history=el('[data-history] div');
    history.replaceChildren();
    el('[data-history]').hidden=!profile.history?.length;
    for (const old of profile.history || []) thumb(history,{...old,title:new Date(old.at).toLocaleString('de-AT')},async()=>{
      if (old.image) await load(old.image); else setImage(null);
      fill(old);
    });
    if (profile.image) return load(profile.image,false);
  }

  const grid=el('[data-gallery]'), progress=el('[data-progress]'), retry=el('[data-more]');
  const seen=new Set();
  function addImage(image,title) {
    if (!valid(image) || seen.has(image)) return;
    seen.add(image);
    thumb(grid,{image,title},async()=>{
      await load(image);
      for (const btn of grid.children)
        btn.setAttribute('aria-pressed',String(btn.querySelector('img').getAttribute('src')===image));
    });
    el('[data-count]').textContent='('+seen.size+')';
  }
  async function loadArchive() {
    const session=controller;
    retry.hidden=true;
    try {
      while (before>0) {
        progress.textContent='Ältere Bilder werden geladen …';
        const page=await socket.timeout(15000).emitWithAck('player:history',{before});
        if (session.signal.aborted || session!==controller) return;
        if (page.error || page.activeSlot!==game.activeSlot || !Number.isInteger(page.before) ||
            page.before<0 || page.before>=before) throw Error('Archiv nicht verfügbar.');
        for (const entry of page.entries) {
          addImage(entry.imageUrl,entry.title);
          for (const url of entry.previousImages || []) addImage(url,entry.title+' · frühere Fassung');
        }
        before=page.before;
      }
      progress.textContent=seen.size ? '' : 'Noch keine Szenenbilder in diesem Spielstand.';
    } catch {
      if (session.signal.aborted || session!==controller) return;
      progress.textContent='Ein Teil der älteren Bilder fehlt noch.';
      retry.hidden=false;
    }
  }
  retry.onclick=loadArchive;
  function showGallery() {
    grid.replaceChildren();
    seen.clear();
    el('[data-count]').textContent='';
    el('[data-scenes]').open=true;
    for (const entry of [...(game.gallery || [])].reverse()) addImage(entry.image,entry.title);
    before=game.archivedScenes || 0;
    loadArchive();
  }
  document.getElementById('looks-btn').onclick=()=>{
    game=state();
    if (!game?.player || el('fieldset').disabled) return;
    controller=new AbortController();
    lease=gm.lookLease?.();
    people=game.party.filter(p=>lease || p.id===game.player.id)
      .map(p=>({...p,look:p.id===game.player.id?game.player.appearance:p.look}));
    if (lease) people.push(...(game.visuals?.cast || []).map(p=>({...p,look:p.appearance})),{id:'new',name:'+ Weitere Figur oder Gegenstand'});
    who.replaceChildren(...people.map(p=>new Option(p.name,p.id)));
    who.value=game.player.id;
    el('[data-ai]').hidden=el('[data-style]').hidden=!lease;
    style.value=game.visuals?.style || '';
    dialog.showModal();
    showGallery();
    dialog.scrollTop=0;
    run(choose);
  };
  who.onchange=()=>run(choose);
  el('.modal-close-x').onclick=()=>dialog.close();
  dialog.onclose=()=>{controller.abort(); setImage(null,false);};
  el('[data-remove]').onclick=()=>setImage(null);
  el('[type=file]').onchange=e=>run(async()=>{
    const file=e.target.files[0];
    e.target.value='';
    if (!file) return;
    if (file.size>10000000 || !['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error('PNG, JPEG oder WebP bis 10 MB wählen.');
    setImage(await createImageBitmap(file));
  });
  function hero() {
    const n=person.id==='new'?name.value.trim():person.name;
    if (!n) throw Error('Bitte Namen eintragen.');
    return {name:n,raceName:person.raceName,className:person.className};
  }
  el('[data-read]').onclick=()=>run(async()=>{
    const fields=await gm.portrait('describe',{hero:hero(),jpeg:jpeg(),signal:controller.signal});
    const text=fields.description || Object.values(fields).join('. ');
    if (!text) throw Error('Keine Figur eindeutig erkannt. Bitte den Ausschnitt prüfen.');
    el('[data-text]').textContent=text;
    el('[data-result]').hidden=false;
    el('[data-apply]').onclick=()=>{
      inputs.description.value=text.slice(0,700);
      for (const [k,v] of Object.entries(fields)) if (!inputs[k].value.trim()) inputs[k].value=v;
      el('[data-result]').hidden=true;
      status.textContent='Beschreibung übernommen. Zum Abschließen speichern.';
    };
    el('[data-result]').scrollIntoView({block:'nearest'});
  });
  el('[data-dismiss]').onclick=()=>{el('[data-result]').hidden=true;};
  el('[data-generate]').onclick=()=>run(async()=>{
    const data=await gm.portrait('illustrate',{scene:{},heroes:[{...hero(),appearance:{...person.appearance,...values()}}],
      sheet:true,jpeg:jpeg(),style:style.value,signal:controller.signal});
    setImage(await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/jpeg'})));
    dialog.scrollTop=0;
    status.textContent='Vorschau bereit. Erst Speichern übernimmt das Bild.';
  });
  el('[data-save]').onclick=()=>run(async()=>{
    const result=await socket.timeout(30000).emitWithAck('player:appearance',{
      slot:game.activeSlot,id:person.id,name:hero().name,revision:profile.revision,...values(),
      ...(lease?{leaseId:lease,style:style.value,previousStyle:game.visuals?.style || ''}:{}),
      keep:!dirty && !rect,jpeg:dirty || rect ? jpeg():undefined
    });
    if (!result?.ok) throw Error(result?.error || 'Speichern fehlgeschlagen.');
    dialog.close();
  });
};
