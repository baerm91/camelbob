window.createPhonePlay = function(socket, toast, showTurn) {
  const el = id => document.getElementById(id);
  const name = key => 'camelbob.' + key;
  let state, speaking, before, loading = false, generation = 0;
  const sound = new window.SoundEngine();
  const speech = window.speechSynthesis;
  const read = el('read-scene');
  const push = el('phone-push');
  const hint = el('push-info');
  const older = el('older');
  const history = el('story-log');
  const prefs = ['auto-read','ambience','phone-alerts'];
  for (const id of prefs) {
    const input = el(id);
    input.checked = (localStorage.getItem(name(id)) ?? String(id === 'phone-alerts')) === 'true';
    input.onchange = () => {
      localStorage.setItem(name(id),input.checked);
      if (id === 'ambience') {
        sound.setAmbientEnabled(input.checked);
        if (input.checked && !sound.unlock()) input.checked = false;
      }
      if (id === 'auto-read') input.checked ? speakScene() : stop();
    };
  }
  sound.setAmbientEnabled(el('ambience').checked);
  document.addEventListener('pointerdown',() => {
    if (el('ambience').checked && !sound.unlocked) sound.unlock();
  });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) {
      stop();
      sound.setAmbientEnabled(false);
    } else {
      document.title = 'Camelbob · Abenteuer';
      sound.setAmbientEnabled(el('ambience').checked);
    }
  });
  if (!speech || !window.SpeechSynthesisUtterance) {
    read.disabled = el('auto-read').disabled = true;
    read.textContent = 'Keine Stimme';
  }
  function stop() {
    if (!speaking) return;
    speaking.textContent = '▶ Vorlesen';
    speaking = null;
    speech.cancel();
    sound.setDucked(false);
  }
  function speak(entry,button) {
    if (!speech || !window.SpeechSynthesisUtterance || document.hidden || !entry) return;
    const toggle = speaking === button;
    stop();
    if (toggle) return;
    const text = [entry.title, entry.prologue, entry.description].filter(Boolean).join('. ');
    const chunks = text.match(/[\s\S]{1,160}(?:[.!?]\s+|\s+|$)|[\s\S]{1,160}/g) || [];
    speaking = button;
    button.textContent = '■ Stopp';
    sound.setDucked(true);
    let current;
    const next = () => {
      if (!chunks.length) return stop();
      const utterance = current = new SpeechSynthesisUtterance(chunks.shift());
      utterance.lang = 'de-DE';
      utterance.onend = () => { if (speaking === button && utterance === current) next(); };
      utterance.onerror = event => {
        if (speaking !== button || ['canceled','interrupted'].includes(event.error)) return;
        stop();
        toast({title:'Vorlesen',message:'Bitte die deutsche Sprachausgabe am Gerät prüfen.'});
      };
      speech.speak(utterance);
    };
    next();
  }
  function speakScene() {
    if (state?.narrationId) speak(state.scene, read);
  }
  read.onclick = speakScene;

  function panel(button,section,open) {
    el(button).setAttribute('aria-expanded',String(open));
    el(section).hidden = !open;
  }
  el('phone-options').onclick = () => {
    panel('phone-options','phone-settings',el('phone-settings').hidden);
    panel('history-toggle','story-log',false);
  };
  el('history-toggle').onclick = () => {
    panel('phone-options','phone-settings',false);
    panel('history-toggle','story-log',history.hidden);
    if (!history.hidden && before === undefined) load();
  };
  function renderEntry(entry) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const time = document.createElement('time');
    time.textContent = (entry.round ? 'Runde ' + entry.round + ' · ' : '') +
      new Date(entry.timestamp).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'});
    summary.append(entry.title || 'Szene',time);
    const p = document.createElement('p');
    p.textContent = [entry.prologue,entry.description].filter(Boolean).join('\n\n');
    details.append(summary,p);
    if (speech) {
      const play = document.createElement('button');
      play.textContent = '▶ Vorlesen';
      play.onclick = () => speak(entry,play);
      details.append(play);
    }
    return details;
  }
  async function load() {
    if (loading || before === 0) return;
    const id = generation;
    loading = older.disabled = true;
    older.textContent = 'Lädt …';
    try {
      const page = await socket.timeout(12000).emitWithAck('player:history',{before});
      if (generation !== id) return;
      if (page.error || page.activeSlot !== state.activeSlot) throw new Error();
      const items = page.entries.map(renderEntry);
      if (before === undefined && items.length) items[0].open = true;
      el('story-pages').append(...items);
      before = page.before;
      older.textContent = 'Ältere Szenen laden';
      older.hidden = !before;
    } catch {
      if (id === generation) older.textContent = 'Fehler · Noch einmal laden';
    } finally {
      if (id === generation) loading = older.disabled = false;
    }
  }
  older.onclick = load;

  const supported = window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!supported) {
    push.disabled = true;
    hint.textContent = 'Für Push wird ein kompatibler Browser benötigt. Auf dem iPhone zum Home-Bildschirm hinzufügen und dort öffnen.';
  } else {
    navigator.serviceWorker.addEventListener('message',e => { if (e.data === 'show-turn') showTurn(); });
  }
  const deviceKey = name('pushDevice');
  const pushed = name('pushHero');
  function binding(game) { return JSON.stringify([game.activeSlot,game.player.id]); }
  async function changePush(enable) {
    push.disabled = true;
    let sub;
    try {
      if (enable && await Notification.requestPermission() !== 'granted')
        throw new Error('Bitte Mitteilungen in den Browser-Einstellungen erlauben.');
      if (enable) {
        const {key} = await (await fetch('/api/push-key')).json();
        if (!key) throw new Error('Push ist auf diesem Server nicht eingerichtet.');
        await navigator.serviceWorker.register('/phone-worker.js');
        const reg = await navigator.serviceWorker.ready;
        sub = await reg.pushManager.getSubscription() ||
          await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      }
      const device = localStorage.getItem(deviceKey) || crypto.randomUUID();
      localStorage.setItem(deviceKey,device);
      const reply = await socket.timeout(12000).emitWithAck('player:push',{device,sub:sub?.toJSON()});
      if (!reply?.ok) throw new Error('Speichern fehlgeschlagen.');
      if (!enable) {
        localStorage.removeItem(pushed);
        const reg = await navigator.serviceWorker.getRegistration();
        const current = await reg?.pushManager.getSubscription();
        await current?.unsubscribe();
      } else localStorage.setItem(pushed,binding(state));
      hint.textContent = enable ? 'Aktiv für neue Szenen und eigene Würfelproben.' : 'Push ist ausgeschaltet.';
    } catch (error) {
      hint.textContent = 'Push konnte nicht geändert werden. ' + error.message;
    } finally {
      push.checked = localStorage.getItem(pushed) === binding(state);
      push.disabled = false;
    }
  }
  push.onchange = () => changePush(push.checked);
  async function forget() {
    if (!confirm('Raumzugang und gespeicherte Heldenlinks auf diesem Gerät entfernen? Der Held bleibt in der Partie.')) return;
    try {
      if (state && localStorage.getItem(pushed) && socket.connected) await changePush(false);
      const reg = await navigator.serviceWorker?.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      await sub?.unsubscribe();
      const response = await fetch('/api/forget-room',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      if (!response.ok) throw new Error();
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith('dnd_key_') || ['dnd_lite_player_id','dnd_room_pin','dnd_gm_secret',deviceKey,pushed].includes(k)) localStorage.removeItem(k);
      }
      sessionStorage.removeItem('dnd_room_pin');
      socket.disconnect();
      location.replace('/play');
    } catch { toast({message:'Abmelden fehlgeschlagen. Bitte erneut versuchen.'}); }
  }
  el('forget-room').onclick = el('forget-join').onclick = forget;
  function update(game) {
    const previous = state;
    const same = previous && binding(game) === binding(previous);
    state = game;
    if (!same) push.checked = localStorage.getItem(pushed) === binding(game);
    sound.setMood(game.scene?.mood);
    const active = game.party.filter(p => p.connected && !p.paused);
    const rollers = active.filter(p => p.hasPendingRoll);
    const waiting = active.filter(p => !p.hasPendingAction);
    const names = list => list.map(p => p.id === game.player.id ? 'Du' : p.name).join(', ');
    el('turn-status').textContent = !active.length ? 'Niemand ist gerade aktiv.' :
      rollers.length ? 'Würfelprobe offen · ' + names(rollers) :
      waiting.length ? 'Am Zug · ' + names(waiting) : 'Alle bereit · Die Spielleitung ist dran.';
    const changed = !same || previous.narrationId !== game.narrationId;
    if (changed) {
      stop();
      generation++;
      before = undefined;
      loading = older.disabled = older.hidden = false;
      el('story-pages').replaceChildren();
      el('history-toggle').disabled = !game.previousScenes;
      if (speech) read.disabled = !game.narrationId;
      if (!game.previousScenes) panel('history-toggle','story-log',false);
      if (!history.hidden) load();
      if (same && game.scene.speak !== false && el('auto-read').checked) speakScene();
    }
    if (!same || !el('phone-alerts').checked) return;
    const roll = game.player.pendingRoll?.id && game.player.pendingRoll.id !== previous.player.pendingRoll?.id;
    if (!roll && !(changed && game.narrationId)) return;
    const title = roll ? 'Würfelprobe' : 'Neue Szene';
    if (document.hidden) document.title = title + ' · Camelbob';
    if (!roll) toast({icon:'📖',title,message:game.scene.title,onClick:showTurn});
    if (navigator.userActivation?.hasBeenActive && !document.hidden) navigator.vibrate?.(80);
  }
  return {update,stop};
};
