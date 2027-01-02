// No prompts, keys, player names or endpoints belong in this device's ledger.
globalThis.CamelbobUsage = (() => {
  'use strict';
  // Standard USD per million input, cached input, output tokens (January 2027).
  // developers.openai.com/api/docs/pricing, aistudio.google.com/docs/pricing,
  // platform.claude.com/docs/en/about-claude/pricing. Router-reported cost wins.
  const rates = {
    openai: {
      'gpt-6-luna':[.1,.01,.5], 'gpt-6-sol':[2,.2,10],
      'gpt-5.4':[2.5,.25,15], 'gpt-5.4-mini':[.75,.075,4.5],
      'gpt-5.4-nano':[.2,.02,1.25], 'gpt-5-mini':[.25,.025,2],
      'gpt-5':[1.25,.125,10], 'gpt-5.2':[1.75,.175,14]
    },
    gemini: {
      'gemini-3.1-flash-lite':[.25,.025,1.5], 'gemini-3.5-flash-lite':[.3,.03,2.5],
      'gemini-3.8-flash':[1.5,.15,7.5]
    },
    anthropic: {
      'claude-sonnet-5-6':[2,.1,10], 'claude-sonnet-4-6':[3,.3,15]
    }
  };
  const valid = n => Number.isFinite(n) && n >= 0;
  const number = n => valid(n) ? n : 0;
  function estimate({providerId,model=''}, u, input, output, cached, writes) {
    if (!input && !output) return null;
    const id = model.replace(/^models\//,'').replace(/-(?:\d{4}-\d{2}-\d{2}|\d{8})$/,'');
    if (providerId === 'openai' && /^gpt-image-2\.6-(flare|sunburst)$/.test(id)) {
      const d = u.input_tokens_details;
      if (!valid(d?.image_tokens) || !valid(d.text_tokens) || cached || !output) return null;
      return (d.text_tokens*5 + d.image_tokens*8 + output*30)/1e6;
    }
    if (providerId === 'gemini' && id === 'gemini-nano-banana-3') {
      const images = u.image_tokens;
      return !cached && images > 0 && images <= output ? (input*1.5 + images*30 + (output-images)*7.5)/1e6 : null;
    }
    const price = rates[providerId]?.[id];
    if (!Array.isArray(price) || input > 200000 || cached + writes > input) return null;
    const [normal,read,out] = price;
    const hour = number(u.cache_creation?.ephemeral_1h_input_tokens);
    if (hour > writes) return null;
    return ((input-cached-writes)*normal + cached*read + output*out +
      ((writes-hour)*1.25 + hour*2)*normal)/1e6;
  }

  function measure(config, usage) {
    const u = usage || {};
    const claude = config.providerId === 'anthropic';
    const details = u.prompt_tokens_details || u.input_tokens_details;
    const cached = number(claude ? u.cache_read_input_tokens : details?.cached_tokens);
    const writes = number(claude ? u.cache_creation_input_tokens : details?.cache_write_tokens);
    const input = number(u.prompt_tokens ?? u.input_tokens) + (claude ? cached+writes : 0);
    // Chat Completions already includes reasoning in completion_tokens.
    const output = number(u.completion_tokens ?? u.output_tokens);
    const thinking = number(u.completion_tokens_details?.reasoning_tokens ?? u.output_tokens_details?.reasoning_tokens);
    const actual = valid(u.cost);
    const complete = valid(u.prompt_tokens ?? u.input_tokens) && valid(u.completion_tokens ?? u.output_tokens);
    const cost = actual ? u.cost : complete ? estimate(config,u,input,output,cached,writes) : null;
    return {calls:1,input,output,cached,writes,thinking,usd:cost ?? 0,
      unknown:+(cost === null),estimated:+(!actual && cost !== null)};
  }

  function add(target, entry) {
    for (const [k,v] of Object.entries(entry)) if (valid(v)) target[k] = number(target[k])+v;
    return target;
  }
  function money(row) {
    if (!row?.calls || row.unknown === row.calls) return '–';
    const amount = row.usd && row.usd < .00001 ? '<0,00001' :
      row.usd.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:5});
    return (row.estimated ? '≈' : '') + amount + (row.unknown ? '*' : '');
  }

  function situation(role,game={},task) {
    if (role === 'world' || role === 'map') return ['high',role==='world'?'Weltaufbau':'Kartografie'];
    if (role === 'summary' || task === 'describe') return ['low',role==='summary'?'Chronik':'Bildbeschreibung'];
    if (task === 'question') return game.pendingQuestions?.length > 1 || game.pendingQuestions?.[0]?.text?.length > 150 ?
      ['medium','Mehrere Rückfragen'] : ['low','Rückfrage'];
    const actions = (game.players || []).filter(p=>p.awaited !== false && !p.paused && p.pendingAction)
      .map(p=>p.pendingAction.toLowerCase());
    const text = actions.join(' ');
    const conflict = actions.length > 1 && [
      [/angreif|greife.*an|töte|attackier/,/verschon|verhandel|friedlich|rette/],
      [/öffne|aufmachen/,/verschließ|schließe|geschlossen halten|zu halten/],
      [/helfe|beschütze|verteidige/,/töte|angreif|greife.*an/],
      [/flieh|rückzug|flüchte/,/angreif|kämpfe|stürme/]
    ].some(([a,b])=>actions.some((s,i)=>a.test(s) && actions.some((v,j)=>i!==j && b.test(v))));
    if (conflict) return ['high','Gegensätzliche Aktionen'];
    if (/boss|finale|wendepunkt|enthüllung|verrat|schicksal|opferung/.test(
      [game.scene?.mood,game.scene?.title,text].join(' ').toLowerCase())) return ['high','Schlüsselszene'];
    const foes = (game.enemies || []).filter(e=>e.hp == null || e.hp > 0).length;
    if (foes || game.campaign?.status==='combat' || game.scene?.mood==='combat') {
      return foes >= 3 || actions.length > 1 || text.length > 160 ?
        ['high','Komplexer Kampf'] : ['medium','Kampf'];
    }
    if (actions.length > 1) return ['medium','Mehrere Aktionen'];
    if (/frag|sprech|sprich|rede|verhandel|überzeug|erzähle|drohe/.test(text)) return ['medium','Gespräch'];
    if (text.length < 110 && /kauf|verkauf|benutze|trinke|untersuche|schaue|sehe mich|erkunde|lausche|gehe|folge|warte/.test(text))
      return ['low','Einfache Aktion'];
    return ['medium','Spielzug'];
  }

  function resolve(config,role,game,task) {
    if (config.effort !== 'auto') return config;
    const [wanted,reason] = situation(role,game,task);
    const ids = globalThis.CamelbobRoles.efforts(config);
    const order = wanted === 'high' ? ['high','medium','low'] :
      wanted === 'medium' ? ['medium','low','high'] : ['low','minimal','medium'];
    const effort = order.find(id=>ids.includes(id)) || (ids.includes('none') ? 'none' : '');
    return {...config,effort,reason};
  }

  function summarize(book,chosen) {
    const totals = {}, all = {}, part = {};
    for (const [k,rows] of Object.entries(book)) for (const [role,row] of Object.entries(rows)) {
      add(totals[role] ||= {},row);
      add(all,row);
      if (k===chosen) add(part,row);
    }
    return {totals,all,part};
  }

  function meter(root,names,levels) {
    const key = adventure.key('camelbob.cost.v1');
    const load = name => {
      try { return JSON.parse(localStorage.getItem(name)) || {}; } catch { return {}; }
    };
    const legacy = Object.entries(load(adventure.key('camelbob.usage.v1')))
      .filter(([id,v])=>Object.hasOwn(names,id) && v?.tokens)
      .map(([id,v])=>names[id]+' '+number(v.tokens).toLocaleString('de-DE')).join(', ');
    let book = load(key), current, volatile=false, session=0;
    const fmt = n => number(n).toLocaleString('de-DE');
    root.innerHTML = '<summary></summary><div class="cost-panel">' +
      '<label>Spielrunde<select aria-label="Spielrunde für Kosten"></select></label>' +
      '<table><thead><tr><th>Rolle</th><th>Runde</th><th>Abenteuer</th></tr></thead><tbody></tbody></table>' +
      '<p class="cost-tokens"></p><small></small></div>';
    const get = s=>root.querySelector(s);
    const picker = get('select');
    const roundKey = game=>JSON.stringify([game.activeSlot || 'default',game.round || 1]);
    const roundName = id=>{
      const [slot,n] = JSON.parse(id);
      return 'Runde '+n+(slot==='default'?'':' · '+slot);
    };
    function paint() {
      if (!current) return;
      const selection = picker.value;
      const keys = Object.keys(book).reverse();
      const last = keys[0] || current;
      if (!keys.includes(current)) keys.unshift(current);
      // Avoid building hundreds of options on every state update while collapsed.
      if (root.open) picker.replaceChildren(new Option('Zuletzt · '+roundName(last),''),
        ...keys.map(k=>new Option(roundName(k)+(k===current?' · aktuell':''),k)));
      picker.value = keys.includes(selection) ? selection : '';
      const chosen = picker.value || last;
      const {totals,all,part}=summarize(book,chosen);
      get('summary').textContent = all.calls ?
        'Kosten · '+roundName(chosen)+' '+money(part)+' · Gesamt '+money(all)+' USD' :
        'Kosten & Verbrauch · noch keine Anfragen';
      const body = get('tbody');
      body.replaceChildren();
      for (const [role,label] of Object.entries({...names,total:'Gesamt'})) {
        const a = role==='total'?part:book[chosen]?.[role];
        const b = role==='total'?all:totals[role];
        const tr = body.insertRow();
        const th = document.createElement('th');
        th.scope='row'; th.textContent=label; tr.append(th);
        tr.insertCell().textContent=money(a);
        tr.insertCell().textContent=money(b);
        if (!b?.calls) continue;
        const info=body.insertRow();
        info.className='cost-detail';
        info.insertCell().textContent=a?.decisions?.join(' / ') || '';
        for (const v of [a,b]) info.insertCell().textContent = v?.calls ?
          fmt(v.calls)+'× / '+fmt(number(v.input)+number(v.output)) : '';
      }
      const tokens = row=>fmt(row.input)+' Eingabe, '+fmt(row.output)+' Ausgabe' +
        (row.cached || row.writes ? ' · Cache '+fmt(row.cached)+' gelesen, '+fmt(row.writes)+' geschrieben' : '')+
        (row.thinking ? ' · davon '+fmt(row.thinking)+' Denktoken in der Ausgabe' : '');
      get('.cost-tokens').textContent = 'Runde: '+tokens(part)+'\nAbenteuer: '+tokens(all)+'\nSeit dem Öffnen: '+fmt(session)+' Token';
      get('small').textContent = (volatile?'Speicher voll oder gesperrt. Neue Daten nur in diesem Tab. ':'')+
        'USD auf diesem Gerät · Anfragen / Token. ≈ enthält Schätzungen zum Standardtarif. '+
        '– ohne Preis oder Anfrage.'+(all.unknown?' * Teilbetrag, '+all.unknown+' Anfragen ohne Preis.':'')+
        (legacy?' Frühere Token ohne Preis · '+legacy+'.':'');
    }
    function refresh(game) {
      if (!game || current===roundKey(game)) return;
      current=roundKey(game);
      paint();
    }
    function record(game,role,config,u) {
      const id=roundKey(game);
      const entry=measure(config,u);
      const level=levels[config.effort] || '';
      session+=entry.input+entry.output;
      const save=()=>{
        if (!volatile) book=load(key);
        const rows=book[id] || {};
        delete book[id];
        book[id]=rows;
        const row=add(rows[role] ||= {},entry);
        // Keep different decisions in the same round (e.g. question then combat).
        const label = [level,config.reason].filter(Boolean).join(' · ');
        if (label) row.decisions = [...new Set([...(row.decisions || []),label])];
        try { localStorage.setItem(key,JSON.stringify(book)); } catch { volatile=true; }
        paint();
      };
      if (navigator.locks) navigator.locks.request(key,save);
      else save();
    }
    root.ontoggle=paint;
    picker.onchange=paint;
    window.addEventListener('storage',e=>{
      if (e.key===key && !volatile) { book=load(key); paint(); }
    });
    return {record,refresh};
  }
  return {resolve,situation,measure,money,meter,summarize};
})();
