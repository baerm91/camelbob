// Which adventure this page shows. Links without ?a= open the first one ("main").
(() => {
  const wanted = new URLSearchParams(location.search).get('a') || 'main';
  const id = /^[a-z0-9-]{1,48}$/.test(wanted) ? wanted : 'main';
  const main = id === 'main';
  window.adventure = {
    id,
    namespace: main ? '/' : '/a/' + id,
    // The first adventure keeps the storage names that existing phones already use.
    key: (name) => (main ? name : `${name}:${id}`),
    url: (path) => (main ? path : `${path}${path.includes('?') ? '&' : '?'}a=${id}`)
  };
})();
