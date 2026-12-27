import webpush from 'web-push';
import {waitUntil} from '@vercel/functions';

export function subscription(value) {
  const url = new URL(value.endpoint);
  const hosts = ['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'];
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !(hosts.includes(url.hostname) || url.hostname.endsWith('.notify.windows.com')) ||
      url.href.length > 2048) throw new Error('Unbekannter Push-Dienst.');
  const {p256dh,auth} = value.keys || {};
  if (!/^[\w-]{87}$/.test(p256dh) || !/^[\w-]{22}$/.test(auth))
    throw new Error('Ungültiger Push-Schlüssel.');
  return {endpoint:url.href,keys:{p256dh,auth}};
}

export function recipients(events,data) {
  const players = data.slots[data.active].players;
  return Object.entries(data.devices || {}).flatMap(([device,d]) => {
    const hero = players.find(p => p.id === d.hero);
    if (!hero || hero.paused || d.slot !== data.active) return [];
    const roll = events.some(e => e.type === 'roll_requested' && e.payload.playerId === d.hero);
    if (!roll && !events.some(e => e.type === 'narration')) return [];
    return [{device,sub:d.sub,kind:roll ? 'roll' : 'scene'}];
  });
}

const pushKeys = cloud => cloud && process.env.CAMELBOB_PUSH ? JSON.parse(process.env.CAMELBOB_PUSH) : null;

export function mountPushKey(app,cloud) {
  app.get('/api/push-key', (_req,res) => res.json({key:pushKeys(cloud)?.publicKey || null}));
}

export function installPush(engine,cloud) {
  const keys = pushKeys(cloud);
  if (!keys) return () => {};
  const vapidDetails = {subject:'https://camelbob.vercel.app', ...keys};
  async function send(events,data) {
    await Promise.all(recipients(events,data).map(async ({device,sub,kind}) => {
      try {
        await webpush.sendNotification(sub,kind,{vapidDetails,TTL:900,timeout:6000,topic:kind});
      } catch (error) {
        if ([404,410].includes(error.statusCode)) {
          await engine.change(game => {
            if (game.data.devices?.[device]?.sub.endpoint !== sub.endpoint) return {ok:false};
            delete game.data.devices[device];
          });
        } else console.warn('Push fehlgeschlagen',error.statusCode || error.name);
      }
    }));
  }
  // Only the writer sends notifications, never replicas replaying saved events.
  engine.on('committed',(events,data) => {
    if (!data.devices || !events.some(e => ['narration','roll_requested'].includes(e.type))) return;
    waitUntil(send(events,data).catch(e => console.warn('Push',e.name)));
  });
  return (socket,onPlayer) => onPlayer('player:push',(game,{device,sub},reply) => {
    const hero = socket.data.playerId;
    if (!game.players.has(hero) || !/^[a-f0-9-]{36}$/.test(device)) return reply({ok:false});
    const devices = game.data.devices ??= {};
    if (!sub) delete devices[device];
    else {
      if (!devices[device] && Object.keys(devices).length >= 64) return reply({ok:false});
      const clean = subscription(sub);
      for (const [id,d] of Object.entries(devices)) if (d.sub.endpoint === clean.endpoint) delete devices[id];
      devices[device] = {hero,slot:game.activeSlot,sub:clean};
    }
    reply({ok:true});
  });
}
