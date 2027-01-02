window.createPartyBar = function (socket) {
  const root = document.querySelector('.party-strip');
  const list = root.querySelector('ul');
  const info = root.querySelector('output');
  const labels = {
    load:'KI lädt Spielstand', world:'KI erstellt die Welt', map:'KI zeichnet die Karte',
    summary:'KI schreibt die Chronik', art:'KI erstellt das Szenenbild',
    turn:'KI wertet Züge aus', work:'KI arbeitet', scene:'KI veröffentlicht die Szene',
    paused:'KI pausiert'
  };
  let state, phase, timer, last;
  function paint() {
    if (!state) return;
    const party = state.party || state.players || [];
    const active = party.filter(p=>!p.paused);
    const open = active.filter(p=>!p.hasPendingAction).length;
    const host = state.gmHost;
    const live = host?.online && phase?.playerId === host.playerId && labels[phase?.code];
    const idle = !host ? 'Keine KI-Leitung' : host.external ? 'Externe Leitung' :
      !host.online ? 'KI-Leitung offline' : state.campaign?.status === 'lobby' ? 'KI bereit' :
      state.campaign?.status === 'ended' ? 'Abenteuer beendet' :
      active.some(p=>p.hasPendingRoll || p.pendingRoll) ? 'KI wartet auf Würfe' :
      open ? 'KI wartet auf Züge' : 'KI bereit';
    const message = !socket.connected ? 'Verbindung unterbrochen' : live || idle;
    info.dataset.busy = live && phase.code !== 'paused' ? 'yes' : 'no';
    const line = 'Runde ' + state.round + ' · ' + message;
    if (info.textContent !== line) info.textContent = line;
  }
  function activity(value) {
    clearTimeout(timer);
    phase = value;
    if (value) timer = setTimeout(()=>activity(null), Math.max(0,value.until-Date.now()));
    paint();
  }
  socket.on('gm:activity',activity);
  socket.on('disconnect',()=>activity(null));
  socket.on('connect',paint);
  return function render(next) {
    state = next;
    root.hidden = false;
    paint();
    if (!list) return; // On phones the expandable group already contains all heroes.
    const rows = (state.party || state.players || []).map(p=>{
      const roll = p.hasPendingRoll || p.pendingRoll;
      const status = p.paused ? 'Pause' : roll ? (p.hasPendingAction ? '✓ Wurf offen' : 'Wurf offen') :
        p.hasPendingAction ? '✓ Abgegeben' : '○ Offen';
      return [p.name,p.hp,p.maxHp,status + (p.connected === false ? ' · Offline' : ''),
        p.paused ? 'pause' : roll ? 'roll' : p.hasPendingAction ? 'done' : 'open'];
    });
    const priority = {roll:0, open:1, done:2, pause:3};
    rows.sort((a,b) => priority[a[4]] - priority[b[4]]);
    const key = JSON.stringify(rows);
    if (key === last) return;
    last = key;
    const x = list.scrollLeft;
    list.replaceChildren(...rows.map(([name,hp,max,status,kind])=>{
      const li = document.createElement('li');
      li.dataset.kind = kind;
      li.innerHTML = '<b></b><span></span><small></small>';
      li.children[0].textContent = name;
      li.children[0].title = name;
      li.children[1].textContent = '♥ '+hp+'/'+max;
      li.children[2].textContent = status;
      return li;
    }));
    list.scrollLeft = x;
  };
};
