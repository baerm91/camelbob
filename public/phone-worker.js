self.addEventListener('push',event => {
  const roll = event.data?.text() === 'roll';
  event.waitUntil(self.registration.showNotification('Camelbob',{
    body:roll ? 'Deine Würfelprobe ist bereit.' : 'Eine neue Szene wartet auf dich.',
    tag:roll ? 'roll' : 'scene'
  }));
});
self.addEventListener('notificationclick',event => {
  event.notification.close();
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const game = tabs.find(tab => ['/','/play'].includes(new URL(tab.url).pathname));
    if (!game) return self.clients.openWindow('/play');
    await game.focus();
    game.postMessage('show-turn');
  })());
});
