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
      <div data-suggest hidden><small>Aus dem Verlauf vorgeschlagen · bitte die Zuordnung prüfen</small><div></div></div>
      <div data-preview><canvas aria-label="Bildvorschau"></canvas></div>
      <div data-crop>
        <label>Format<select aria-label="Ausschnitt" data-ratio><option value="0">Original</option><option value="1">Quadrat</option><option value="0.6">Hochformat</option></select></label>
        <label>Zoom<input type="range" min="1" max="8" value="1" step=".05"></label>
        <label>Horizontal<input type="range" min="0" max="100" value="50"></label>
        <label>Vertikal<input type="range" min="0" max="100" value="50"></label>
        <button class="btn-chip-inline" data-remove>Vorlage entfernen</button>
      </div>
      <details><summary>Szene oder eigenes Bild wählen</summary>
        <small>Zuerst erscheinen Szenen, in denen der Name vorkommt. Bitte die Figur im Bild prüfen und mit dem Zoom freistellen.</small>
        <div data-gallery></div>
        <button data-more class="btn-chip-inline">Ältere Szenen laden</button>
        <input aria-label="Eigenes Bild" type="file" accept="image/jpeg,image/png,image/webp">
      </details>
      <details data-history><summary>Frühere Fassungen</summary><div></div></details>
      <div data-fields></div>
      <label data-style>Bildstil des Abenteuers<textarea maxlength="240" rows="2" placeholder="Malerische Fantasy, natürliche Farben, dramatisches Licht"></textarea></label>
      <small>Gespeicherte Merkmale, Vorlagen und angelegte Ausrüstung sind für die Runde und den Illustrator sichtbar.</small>
      <div data-ai>
        <small>Analyse sendet die Vorschau an das Modell der Leitung. Der Charakterbogen nutzt den Illustrator. Beide Aufrufe können Kosten verursachen.</small>
        <button data-read class="btn-secondary">Leere Felder aus Bild ergänzen</button>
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
  const who=el('select'), name=el('input'), style=el('textarea'), status=el('p');
  const canvas=el('canvas'), [zoom,x,y]=dialog.querySelectorAll('[type=range]');
  let game,people,person,profile,source,dirty,lease,before,controller;
  const values=()=>Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value]));
  const valid=url=>/^\/api\/art\/[a-f0-9]{64}\.(jpg|webp|png)$/.test(url);
  function paint() {
    if (source) el('[data-suggest]').hidden=true;
    el('[data-preview]').hidden=el('[data-crop]').hidden=!source;
    el('[data-read]').disabled=!source;
    if (!source) return;
    const w=source.width,h=source.height;
    const ratio=Number(el('[data-ratio]').value) || w/h;
    const cw=Math.min(w,h*ratio)/zoom.value;
    const ch=cw/ratio;
    const scale=Math.min(1,1100/Math.max(cw,ch));
    canvas.width=Math.max(1,Math.round(cw*scale));
    canvas.height=Math.max(1,Math.round(ch*scale));
    canvas.getContext('2d').drawImage(source,(w-cw)*x.value/100,(h-ch)*y.value/100,cw,ch,0,0,canvas.width,canvas.height);
  }
  function jpeg() {
    if (!source) return;
    for (const q of [.9,.75,.55,.35]) {
      const data=canvas.toDataURL('image/jpeg',q).split(',')[1];
      if (data.length<=850000) return data;
    }
    throw Error('Bild zu groß. Bitte Ausschnitt verkleinern.');
  }
  function setImage(bitmap,changed=true) {
    source?.close();
    source=bitmap;
    dirty=changed;
    el('[data-ratio]').value='0';
    zoom.value=1;
    x.value=y.value=50;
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
    before=undefined;
    el('[data-more]').hidden=!game.previousScenes;
    el('[data-gallery]').replaceChildren();
    const priority=a=>Number(a.cast.includes(person.id));
    for (const a of [...(game.gallery || [])].sort((a,b)=>priority(b)-priority(a)))
      thumb(el('[data-gallery]'),a,()=>load(a.image));
    const suggestion=game.gallery?.find(a=>a.cast.includes(person.id));
    const box=el('[data-suggest]');
    box.hidden=!!profile.image || !suggestion;
    box.querySelector('div').replaceChildren();
    if (!box.hidden) thumb(box.querySelector('div'),{...suggestion,title:suggestion.title+' · Ausschnitt wählen'},()=>load(suggestion.image));
    if (profile.image) return load(profile.image,false);
  }
  el('[data-more]').onclick=()=>run(async()=>{
    const page=await socket.timeout(15000).emitWithAck('player:history',{before});
    if (page.error || page.activeSlot!==game.activeSlot) throw Error(page.error || 'Spielstand gewechselt.');
    const seen=new Set([...el('[data-gallery]').querySelectorAll('img')].map(i=>i.getAttribute('src')));
    for (const s of page.entries) if (valid(s.imageUrl) && !seen.has(s.imageUrl)) {
      seen.add(s.imageUrl);
      thumb(el('[data-gallery]'),{image:s.imageUrl,title:s.title},()=>load(s.imageUrl));
    }
    before=page.before;
    el('[data-more]').hidden=!before;
  });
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
    dialog.scrollTop=0;
    run(choose);
  };
  who.onchange=()=>run(choose);
  el('.modal-close-x').onclick=()=>dialog.close();
  dialog.onclose=()=>{controller.abort(); setImage(null,false);};
  for (const range of [zoom,x,y,el('[data-ratio]')]) range.oninput=()=>{dirty=true;paint();};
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
    let count=0;
    for (const [k,v] of Object.entries(fields)) if (!inputs[k].value.trim()) { inputs[k].value=v; count++; }
    status.textContent=count ? count+' Vorschläge eingefügt. Bitte vor dem Speichern prüfen.' : 'Keine eindeutigen Ergänzungen.';
  });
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
      keep:!dirty,jpeg:dirty?jpeg():undefined
    });
    if (!result?.ok) throw Error(result?.error || 'Speichern fehlgeschlagen.');
    dialog.close();
  });
};
