(() => {
  const panel = document.getElementById('bestiary');
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Name oder Schauplatz suchen';
  search.setAttribute('aria-label', search.placeholder);
  const grid = document.createElement('div');
  grid.className = 'beast-grid';
  const empty = document.createElement('p');
  panel.append(search, grid, empty);
  let snapshot, rows = [];
  function filter() {
    const term = search.value.trim().toLowerCase();
    let hits = 0;
    for (const [node, text] of rows) {
      node.hidden = !text.includes(term);
      if (!node.hidden) hits++;
    }
    empty.hidden = hits > 0;
    empty.textContent = rows.length ? 'Keine passenden Einträge.' : 'Sobald ihr einem Gegner begegnet, erscheint er hier.';
  }
  search.addEventListener('input', filter);
  function element(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  window.artPath = url => /^\/api\/art\/[a-f0-9]{64}\.(png|webp|jpg)$/.test(url) ? url : '';
  window.showArt = (img, url) => {
    const src = window.artPath(url);
    img.hidden = !src;
    if (!src) img.removeAttribute('src');
    else if (img.getAttribute('src') !== src) img.src = src;
  };
  window.renderBestiary = (entries = []) => {
    const key = JSON.stringify(entries);
    if (key === snapshot) return;
    snapshot = key;
    document.getElementById('beast-count').textContent = entries.length;
    search.hidden = entries.length < 6;
    if (search.hidden) search.value = '';
    rows = entries.map((b, index) => {
      const card = element('article', '', 'beast');
      const art = element('div', '', 'beast-art');
      if (window.artPath(b.imageUrl)) {
        const image = new Image();
        image.loading = 'lazy';
        image.alt = '';
        image.src = b.imageUrl;
        art.append(image);
      } else {
        art.append(element('span', b.name.slice(0,1).toUpperCase()));
      }
      const body = element('div', '', 'beast-body');
      body.append(element('small', '#' + String(index+1).padStart(3,'0') + '  ·  RK ' + b.ac + '  ·  ' + b.maxHp + ' TP'),
        element('h4', b.name), element('strong', b.encountered + '× angetroffen · ' + b.defeated + '× besiegt', b.defeated ? 'beast-won' : ''));
      if (b.description) body.append(element('p', b.description));
      if (b.firstScene) body.append(element('p','Zuerst in „'+b.firstScene+'“','beast-place'));
      if (b.lastScene && b.firstScene !== b.lastScene) body.append(element('p','Zuletzt in „'+b.lastScene+'“','beast-place'));
      card.append(art,body);
      return [card,body.textContent.toLowerCase()];
    });
    grid.replaceChildren(...rows.map(([node])=>node));
    filter();
  };
})();
