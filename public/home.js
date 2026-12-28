(() => {
  // Personal hero links belong to the game itself.
  if (new URLSearchParams(location.hash.slice(1)).has('hero')) return location.replace('/play' + location.hash);

  const $ = (id) => document.getElementById(id);
  const PIN_KEY = 'dnd_room_pin';
  const params = new URLSearchParams(location.search);
  if (params.has('pin')) {
    sessionStorage.setItem(PIN_KEY, params.get('pin'));
    history.replaceState({}, '', '/');
  }
  const link = (path, id) => (id === 'main' ? path : `${path}?a=${id}`);
  const heroKey = (id) => 'dnd_lite_player_id' + (id === 'main' ? '' : ':' + id);
  const headers = () => ({ 'X-Room-Pin': sessionStorage.getItem(PIN_KEY) || '' });

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function showMessage(text) {
    $('message').textContent = text || '';
    $('message').hidden = !text;
  }

  const ownHero = (a) => a.heroes.find((h) => h.id === localStorage.getItem(heroKey(a.id)));

  function card(a) {
    const mine = ownHero(a);
    const box = node('article', 'adventure' + (mine ? ' mine' : ''));
    box.append(node('h2', '', a.title));
    if (a.unavailable) return box;
    if (a.scene) box.append(node('p', '', 'Zuletzt: ' + a.scene));
    if (a.world) {
      const text = a.world.ready ? `Tag ${a.world.day} · ${a.world.enabled ? 'Karte und Journal' : 'Journal'}` : 'Welt in Vorbereitung';
      const atlas = node(a.world.ready ? 'a' : 'p', 'atlas-link', text);
      if (a.world.ready) atlas.href = link(mine ? '/play' : '/screen', a.id) + '#journal';
      box.append(atlas);
    }
    if (a.heroes.length) {
      const list = node('ul', 'heroes');
      for (const h of a.heroes) list.append(node('li', h.connected ? 'online' : '', `${h.icon} ${h.name} · Stufe ${h.level}`));
      box.append(list);
    } else box.append(node('p', '', 'Noch keine Helden.'));
    box.append(node('p', '', a.gm
      ? `🧙 Spielleitung: ${a.gm.name}${a.gm.online || a.gm.external ? '' : ' (offline)'}`
      : '🧙 Niemand leitet gerade am Handy. Nach dem Beitreten kann das jeder übernehmen.'));
    const actions = node('div', 'adventure-actions');
    const enter = node('a', 'btn-primary', mine ? `Weiterspielen als ${mine.name}` : 'Mitspielen');
    enter.href = link('/play', a.id);
    const invite = node('button', 'btn-secondary', 'Einladen');
    invite.type = 'button';
    invite.onclick = () => openInvite(a, mine);
    const screen = node('a', 'btn-secondary', 'Bildschirm');
    screen.href = link('/screen', a.id);
    actions.append(enter, invite, screen);
    box.append(actions);
    return box;
  }

  let shown;
  async function load() {
    try {
      const response = await fetch('/api/adventures');
      if (response.status === 401) return location.replace('/');
      if (!response.ok) throw new Error();
      const { adventures } = await response.json();
      const text = JSON.stringify(adventures);
      // Keep the focus and scroll position when nothing changed.
      if (text !== shown) {
        const order = [...adventures.filter(ownHero), ...adventures.filter((a) => !ownHero(a))];
        $('adventures').replaceChildren(...order.map(card));
        shown = text;
      }
      $('adventures').removeAttribute('aria-busy');
      showMessage('');
    } catch {
      showMessage('Die Abenteuer konnten nicht geladen werden. Ich versuche es gleich noch einmal.');
    }
  }

  async function openInvite(a, mine) {
    try {
      const response = await fetch(link('/api/join-info', a.id), { headers: headers() });
      if (!response.ok) throw new Error();
      const info = await response.json();
      $('invite-title').textContent = `Zu „${a.title}“ einladen`;
      $('invite-qr').src = info.qrDataUrl;
      $('invite-join').href = link('/play', a.id);
      $('invite-join').textContent = mine ? `Weiterspielen als ${mine.name}` : 'Eigenen Helden erstellen';
      const share = $('invite-share');
      share.textContent = navigator.share ? 'Link teilen' : 'Link kopieren';
      share.onclick = async () => {
        try {
          if (navigator.share) await navigator.share({ title: `Camelbob · ${a.title}`, url: info.url });
          else {
            await navigator.clipboard.writeText(info.url);
            share.textContent = 'Link kopiert';
          }
        } catch (err) {
          if (err.name !== 'AbortError') prompt('Link zum Kopieren', info.url);
        }
      };
      $('invite').showModal();
    } catch {
      showMessage('Die Einladung konnte nicht geladen werden. Bitte erneut versuchen.');
    }
  }
  $('invite-close').onclick = () => $('invite').close();

  $('new-adventure').onsubmit = async (event) => {
    event.preventDefault();
    const button = event.target.querySelector('button');
    button.disabled = true;
    if ($('new-pin').value) sessionStorage.setItem(PIN_KEY, $('new-pin').value.trim());
    try {
      const response = await fetch('/api/adventures', {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: $('new-title').value })
      });
      const result = await response.json();
      if (result.code === 'INVALID_PIN') $('new-pin').hidden = false;
      if (!response.ok) return showMessage(result.error);
      $('new-title').value = '';
      await load();
      await openInvite({ ...result, heroes: [] });
    } catch {
      showMessage('Das Abenteuer konnte nicht gestartet werden. Bitte erneut versuchen.');
    } finally {
      button.disabled = false;
    }
  };

  load();
  setInterval(() => { if (!document.hidden) load(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();
