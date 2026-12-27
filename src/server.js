import { installPush } from './push.js';
import { installPlayerGm, releasePlayerHost } from './playerGm.js';
import { mountArt } from './art.js';
import { mountOAuth } from './oauth.js';
import { CloudGame } from './cloudGame.js';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import QRCode from 'qrcode';

import {
  AVATAR_ICONS,
  BACKSTORY_PROMPTS,
  CLASS_LIST,
  ITEM_CATALOG,
  RACE_LIST,
  SHOP_CATALOG,
  SKILLS,
  STAT_NAMES
} from './classes.js';
import { APP_VERSION, CHANGELOG } from './changelog.js';
import { GameEngine } from './gameEngine.js';
import { mountMcpServer, turnResult } from './mcpServer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');

// Zero-dependency .env loader (only sets vars not already present in process.env)
function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      if (!key || process.env[key] !== undefined) continue;
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch (err) {
    console.error('[server] Konnte .env nicht lesen:', err.message);
  }
}
loadEnvFile();

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_URL = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
const GM_SECRET = (process.env.GM_SECRET || '').trim();
const ROOM_PIN = (process.env.ROOM_PIN || '').trim();
if (process.env.RAILWAY_PROJECT_ID) {
  if (process.env.PRIVATE_ROOM !== '1' || !ROOM_PIN || !GM_SECRET) {
    throw new Error('Railway benötigt PRIVATE_ROOM=1, ROOM_PIN und GM_SECRET.');
  }
  const mount = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (!mount || mount !== '/app/data') throw new Error('Railway-Volume unter /app/data fehlt.');
  fs.accessSync(mount, fs.constants.W_OK);
  process.env.DND_SAVE_PATH = path.join(mount, 'savegame.json');
}

function timingSafeMatch(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractGmSecret(req) {
  const headerSecret = req.headers['x-gm-secret'];
  if (typeof headerSecret === 'string' && headerSecret.trim()) {
    return headerSecret.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === 'string') {
    const m = auth.trim().match(/^(?:Bearer|Token)\s+(.+)$/i);
    if (m && m[1]) return m[1].trim();
  }
  return '';
}

function hasValidGmAuth(req) {
  if (!GM_SECRET) return true;
  const provided = extractGmSecret(req);
  if (!provided) return false;
  return timingSafeMatch(provided, GM_SECRET);
}

function requireGmAuth(req, res, next) {
  if (hasValidGmAuth(req)) {
    next();
    return;
  }
  res.status(401).json({ error: 'Ungültiger oder fehlender GM-Schlüssel.' });
}

function isLocalhostRequest(req) {
  if (req.headers['x-forwarded-for']) return false;
  const ip = req.socket?.remoteAddress || req.ip || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function isPinValid(providedPin) {
  if (!ROOM_PIN) return true;
  return timingSafeMatch(String(providedPin || '').trim(), ROOM_PIN);
}

function getLocalLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];

  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (addr.address.startsWith('169.254.')) continue; // skip link-local
      const lowerName = name.toLowerCase();
      const isVirtual =
        lowerName.includes('vethernet') ||
        lowerName.includes('docker') ||
        lowerName.includes('wsl') ||
        lowerName.includes('virtual') ||
        lowerName.includes('vmware') ||
        lowerName.includes('vbox') ||
        lowerName.includes('tailscale');
      const isPrivateLan =
        addr.address.startsWith('192.168.') ||
        addr.address.startsWith('10.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(addr.address);

      candidates.push({
        address: addr.address,
        score: (isVirtual ? 0 : 10) + (isPrivateLan ? 5 : 0) + (addr.address.startsWith('192.168.') ? 2 : 0)
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address || 'localhost';
}

const app = express();
export const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: '*' }
});

const cloud = process.env.VERCEL === '1';
const engine = cloud ? new CloudGame() : new GameEngine(
  process.env.DND_SAVE_PATH ? { savePath: process.env.DND_SAVE_PATH } : undefined
);

if (process.env.RAILWAY_PROJECT_ID) {
  process.once('SIGTERM', () => {
    if (engine._saveTimer) engine.saveToDiskNow();
    process.exit(0);
  });
}

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Health check (always public for Docker / Render / Fly.io / Railway)
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    version: APP_VERSION,
    players: engine.players.size,
    uptime: Math.round(process.uptime())
  });
});

const oauth = cloud ? mountOAuth(app, {secret:GM_SECRET, signingKey:process.env.OAUTH_SIGNING_KEY}) : null;
app.use('/mcp', (req,res,next) => {
  if (oauth && !hasValidGmAuth(req)) return oauth(req,res,next);
  requireGmAuth(req,res,next);
});
mountMcpServer(app, engine);

const privateRoom = cloud || process.env.PRIVATE_ROOM === '1';
if (privateRoom) {
  if (!GM_SECRET || !ROOM_PIN) throw new Error('Online-Zugangsdaten fehlen');
  const lifetime = 180 * 86400000;
  const signature = expiry => crypto.createHmac('sha256', GM_SECRET)
    .update('room:' + expiry + ':' + ROOM_PIN).digest('hex');
  function admitted(req) {
    const value = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith('camelRoom='))?.slice(10);
    if (!value) return false;
    const [expires, mac] = value.split('.');
    return Number(expires) > Date.now() && Boolean(mac) && timingSafeMatch(signature(expires),mac);
  }
  function remember(req,res,persist) {
    const expires = Date.now() + lifetime;
    res.cookie('camelRoom', expires + '.' + signature(expires), {
      httpOnly:true, sameSite:'lax', secure:cloud || req.secure,
      ...(persist ? {maxAge:lifetime} : {})
    });
  }
  // A personal invitation already proves access. Never put its key into a request URL.
  app.post('/api/hero-access', (req,res) => {
    res.set('Cache-Control','private, no-store');
    const {id,key} = req.body || {};
    if (!req.is('application/json') || typeof id !== 'string' || typeof key !== 'string' ||
        !/^hero_[a-z0-9]+$/i.test(id) || !timingSafeMatch(key,heroKey(id))) return res.sendStatus(401);
    remember(req,res,true);
    res.sendStatus(204);
  });
  app.post('/api/forget-room', (req,res) => {
    if (!req.is('application/json')) return res.sendStatus(415);
    res.clearCookie('camelRoom',{httpOnly:true,sameSite:'lax',secure:cloud || req.secure});
    res.sendStatus(204);
  });
  const gates = ['/', '/play', '/screen'];
  app.post(gates, express.urlencoded({extended:false,limit:'2kb'}), (req,res,next) => {
    if (!isPinValid(req.body?.pin)) return next();
    res.set({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'});
    remember(req,res,req.body.remember === 'on');
    res.redirect(303,req.path);
  });
  io.use((socket, next) => {
    const { origin, host } = socket.request.headers;
    if (origin && origin !== 'https://' + host && origin !== 'http://' + host) return next(new Error('Origin'));
    next(admitted(socket.request) ? undefined : new Error('Raum-PIN erforderlich'));
  });
  app.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    res.set('Referrer-Policy', 'no-referrer');
    if (admitted(req) || hasValidGmAuth(req)) return next();
    if (req.method === 'GET' && gates.includes(req.path)) {
      const legacy = crypto.createHmac('sha256',GM_SECRET).update(ROOM_PIN).digest('hex');
      if ((req.headers.cookie || '').split(/;\s*/).includes('camelRoom=' + legacy)) {
        remember(req,res,true);
        return next();
      }
    }
    if (['GET','POST'].includes(req.method) && gates.includes(req.path)) {
      if (req.method === 'GET' && typeof req.query.pin === 'string' && isPinValid(req.query.pin)) {
        remember(req,res,true);
        return next();
      }
      return res.status(401).type('html').send(`<!doctype html><html lang="de"><meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1"><title>Camelbob · Spielraum</title>
        <style>body{max-width:23rem;margin:10vh auto;background:#17141c;color:#ffe4ae;font:18px system-ui;display:grid;place-items:center;min-height:90vh}
        input,button{box-sizing:border-box;width:100%;font:inherit;padding:.7em;border:0;border-radius:6px;margin:.5em 0}
        input[type=checkbox]{width:1.2em;height:1.2em;accent-color:#edc583;vertical-align:middle}
        button{background:#edc583;cursor:pointer;margin-top:1.2em}</style><form method="post" action="${req.path}"><h1>Camelbob</h1>
        ${req.method === 'POST' || req.query.pin !== undefined ? '<p>Die PIN stimmt nicht.</p>' : ''}
        <label>Raum-PIN<input name="pin" type="password" maxlength="32" required autofocus></label>
        <label><input type="checkbox" name="remember" ${req.method === 'GET' || req.body?.remember ? 'checked' : ''}> Gerät 180 Tage merken</label>
        <button>Raum betreten</button>
        ${req.path !== '/screen' ? '<p style="font-size:15px;line-height:1.45">Schon ein Held? Scanne auf diesem Gerät einmal deinen persönlichen QR-Code. Danach genügt die Hauptadresse.</p>' : ''}
        </form>
        <script>
        const form = document.forms[0];
        form.action = location.pathname + location.hash;
        if (location.pathname !== '/screen') (async () => {
          try {
            const params = new URLSearchParams(location.hash.slice(1));
            const id = params.get('hero') || localStorage.getItem('dnd_lite_player_id');
            const key = params.get('key') || localStorage.getItem('dnd_key_' + id);
            if (!id || !key || sessionStorage.getItem('camelbob.accessRetry')) return;
            form.hidden = true;
            const response = await fetch('/api/hero-access', {
              method:'POST', headers:{'Content-Type':'application/json'},
              body:JSON.stringify({id,key}), signal:AbortSignal.timeout?.(10000)
            });
            if (response.ok) {
              sessionStorage.setItem('camelbob.accessRetry','1');
              location.reload();
              return;
            }
          } catch {}
          form.hidden = false;
        })();
        </script></html>`);
    }
    res.sendStatus(401);
  });
}

// Static files & views
app.use(express.static(PUBLIC_DIR));

app.get(privateRoom ? '/screen' : ['/', '/screen'], (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'screen.html'));
});

app.get(privateRoom ? ['/', '/play'] : '/play', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'play.html'));
});

// REST API
app.get('/api/auth-status', (_req, res) => {
  res.json({
    gmProtected: Boolean(GM_SECRET),
    pinRequired: Boolean(ROOM_PIN)
  });
});

app.post('/api/auth/verify-gm', requireGmAuth, (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/changelog', (_req, res) => {
  res.json({
    version: APP_VERSION,
    changelog: CHANGELOG
  });
});

app.get('/api/classes', (_req, res) => {
  res.json({
    appVersion: APP_VERSION,
    pinRequired: Boolean(ROOM_PIN) && !privateRoom,
    privateRoom,
    gmProtected: Boolean(GM_SECRET),
    classes: CLASS_LIST,
    races: RACE_LIST,
    statNames: STAT_NAMES,
    skills: SKILLS,
    backstoryPrompts: BACKSTORY_PROMPTS,
    shopCatalog: SHOP_CATALOG,
    itemCatalog: ITEM_CATALOG,
    avatarIcons: AVATAR_ICONS
  });
});

app.get('/api/join-info', async (req, res) => {
  try {
    const reqHost = (req.get('host') || '').trim();
    const isReqLocalHost =
      !reqHost ||
      reqHost.startsWith('localhost') ||
      reqHost.startsWith('127.0.0.1') ||
      reqHost.startsWith('[::1]');

    let baseUrl;
    if (PUBLIC_URL) {
      baseUrl = PUBLIC_URL;
    } else if (!isReqLocalHost) {
      baseUrl = `${req.protocol}://${reqHost}`;
    } else {
      baseUrl = `http://${getLocalLanIp()}:${PORT}`;
    }

    const playUrl = `${baseUrl}/play`;
    // Private rooms already require a room cookie or GM authorization on this route.
    // Their shared screen should invite new devices without sharing a hero key.
    const pinHeader = typeof req.headers['x-room-pin'] === 'string' ? req.headers['x-room-pin'].trim() : '';
    const canRevealPin =
      privateRoom ||
      isLocalhostRequest(req) ||
      (GM_SECRET && hasValidGmAuth(req)) ||
      (Boolean(ROOM_PIN) && Boolean(pinHeader) && isPinValid(pinHeader));
    const inviteUrl =
      ROOM_PIN && canRevealPin ? `${playUrl}?pin=${encodeURIComponent(ROOM_PIN)}` : playUrl;
    const localUrl = `http://localhost:${PORT}/play`;
    const mcpUrl = `${baseUrl}/mcp`;
    const isPublic =
      Boolean(PUBLIC_URL) ||
      (!baseUrl.includes('192.168.') &&
        !baseUrl.includes('10.') &&
        !baseUrl.includes('localhost') &&
        !baseUrl.includes('127.0.0.1'));

    const qrDataUrl = await QRCode.toDataURL(inviteUrl, {
      margin: 4,
      width: 320,
      color: { dark: '#111827', light: '#ffffff' }
    });
    res.json({
      url: inviteUrl,
      playUrl,
      localUrl,
      mcpUrl,
      port: PORT,
      isPublic,
      pinRequired: Boolean(ROOM_PIN),
      roomPinHint: ROOM_PIN && canRevealPin ? ROOM_PIN : null,
      gmProtected: Boolean(GM_SECRET),
      appVersion: APP_VERSION,
      qrDataUrl
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

if (cloud) {
  const refresh = async (_req, res, next) => {
    try { await engine.refresh(); next(); }
    catch (err) { console.error('Room read', err.name); res.status(503).json({error:'Speicher nicht erreichbar.'}); }
  };
  app.get(['/api/state','/api/gm/state','/api/gm/look-up','/api/gm/recap','/api/gm/questions','/api/saves'], refresh);
  io.use(async (_socket, next) => {
    try { await engine.refresh(); next(); }
    catch (err) { console.error('Room read', err.name); next(new Error('Speicher nicht erreichbar.')); }
  });
}

app.get('/api/state', (_req, res) => {
  res.json(engine.getPublicState());
});

// Protect GM & Savegame management routes when GM_SECRET is configured
app.use('/api/gm', requireGmAuth);
mountArt(app,engine,express);
app.use('/api/saves', requireGmAuth);

function heroKey(id) {
  return crypto.createHmac('sha256', GM_SECRET).update('resume:' + id).digest('base64url');
}

if (cloud) {
  app.post('/api/gm/import-hero', gmRoute(({player}, game) => game.importHero(player)));
}

app.get('/api/gm/recap', (_req,res) => {
  const latest = engine.narrationHistory.at(-1);
  res.set('Cache-Control','private, no-store').json({
    activeSlot:engine.activeSlot, narrationId:latest?.id, recap:latest?.recap ?? null,
    scenes:engine.narrationHistory.slice(-20).map(({title,prologue,description}) => ({title,prologue,description}))
  });
});
app.post('/api/gm/recap', gmRoute((body,game) => game.setRecap(body)));

app.get('/api/gm/questions', (_req,res) => {
  res.set('Cache-Control','private, no-store').json(engine.questions.filter(q => q.answer === null));
});

app.get('/api/gm/state', (req, res) => {
  res.json(req.query.compact === '1' ? engine.getTurnStateForGM() : engine.getFullStateForGM());
});

app.get('/api/gm/look-up', async (req, res) => {
  try { res.json(await engine.lookUp(req.query.query)); }
  catch (err) { res.status(400).json({ error: err.message }); }
});

function gmRoute(handler) {
  return async (req, res) => {
    try {
      const run = game => handler(req.body || {}, game);
      const result = await (cloud && req.path !== '/api/gm/wait' ? engine.change(run) : run(engine));
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message || 'Ungültige Anfrage.' });
    }
  };
}

app.post(
  '/api/gm/narrate',
  gmRoute((body, engine) => engine.narrate(body))
);

app.post(
  '/api/gm/chat',
  gmRoute((body, game) => ({ok:true,message:game.postChat(null, body, true)}))
);

app.post(
  '/api/gm/answer-question',
  gmRoute((body, engine) => engine.answerQuestion(body))
);

app.post(
  '/api/gm/request-roll',
  gmRoute((body, engine) => engine.requestRoll(body))
);

app.post(
  '/api/gm/whisper',
  gmRoute((body, engine) => engine.whisperPlayer(body.playerId, body.text))
);

app.post(
  '/api/gm/enemy',
  gmRoute((body, engine) => engine.manageEnemies(body))
);

app.post(
  '/api/gm/shop',
  gmRoute((body, engine) => engine.manageShop(body))
);

app.post(
  '/api/gm/chronicle',
  gmRoute((body, engine) => engine.recordChronicle(body))
);

app.get('/api/saves', (_req, res) => {
  try {
    res.json({
      activeSlot: engine.activeSlot,
      slots: engine.listSaveSlots()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(
  '/api/saves/save',
  gmRoute((body, engine) => engine.saveToSlot(body.slot))
);

app.post(
  '/api/saves/load',
  gmRoute((body, engine) => engine.loadFromSlot(body.slot))
);

app.delete('/api/saves/:slot', async (req, res) => {
  try {
    const result = cloud ? await engine.change(game => game.deleteSaveSlot(req.params.slot)) : engine.deleteSaveSlot(req.params.slot);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Konnte Speicherstand nicht löschen.' });
  }
});

app.post(
  '/api/gm/update-player',
  gmRoute((body, engine) => engine.updatePlayer(body))
);

app.post(
  '/api/gm/award-xp',
  gmRoute((body, engine) => engine.awardXp(body))
);

app.post(
  '/api/gm/rest',
  gmRoute((body, engine) => engine.restParty(body))
);

app.post(
  '/api/gm/campaign',
  gmRoute((body, engine) => engine.setCampaign(body))
);

app.post(
  '/api/gm/reset',
  gmRoute((body, engine) => {
    const keepHeroes = Boolean(body.keepHeroes);
    engine.resetGame({ keepHeroes });
    return { ok: true, keepHeroes, state: engine.getFullStateForGM() };
  })
);

app.post(
  '/api/gm/wait',
  gmRoute((body, engine) => {
    const timeoutMs =
      typeof body.timeoutMs === 'number'
        ? body.timeoutMs
        : (typeof body.timeoutSeconds === 'number' ? body.timeoutSeconds : 45) * 1000;
    const mode = body.mode || 'actions';
    const wait = engine.waitForPlayers({ timeoutMs, mode });
    return body.compact === true ? wait.then(result => turnResult(result, mode)) : wait;
  })
);

const bindPush = installPush(app,engine,cloud);
const bindPlayerGm = installPlayerGm(io, engine, cloud);
// Socket.io handling
io.on('connection', (socket) => {
  socket.on('screen:register', async () => {
    // A new cloud instance starts empty. Load the room before showing it.
    if (cloud) await engine.refresh().catch(err => console.error('Screen sync',err.name));
    socket.join('screen');
    socket.emit('state:public', engine.getPublicState());
  });

  const stop = cloud ? engine.watch() : null;
  function onPlayer(event, handler) {
    socket.on(event, async (payload = {}, ack) => {
      const joining = event === 'player:join' || event === 'player:reconnect';
      const leaving = event === 'player:leave';
      const run = game => {
        if (cloud && joining && Object.hasOwn(game.data.personalHeroes || {}, payload?.playerId) &&
            !timingSafeMatch(payload.heroKey || '', heroKey(payload.playerId))) {
          return {ok:false,code:'PERSONAL_LINK',error:'Bitte öffne deinen persönlichen Heldenlink.'};
        }
        let reply;
        handler(game, payload, result => { reply = result; });
        if (cloud && reply?.ok) {
          if (joining) game.data.owners[reply.player.id] = socket.id;
          if (leaving) delete game.data.owners[socket.data.playerId];
        }
        return reply;
      };
      try {
        const reply = cloud ? await engine.change(run) : run(engine);
        if (reply?.ok && (joining || leaving)) {
          if (socket.data.playerId) socket.leave(`player:${socket.data.playerId}`);
          socket.data.playerId = joining ? reply.player.id : null;
          if (joining) socket.join(`player:${reply.player.id}`);
        }
        if (typeof ack === 'function') ack(reply);
      } catch (err) {
        console.error('Room write',err.name,err.message);
        if (typeof ack === 'function') ack({ok:false,code:'SAVE_FAILED',error:'Speichern fehlgeschlagen. Bitte erneut versuchen.'});
      }
    });
  }

  socket.on('player:history', async ({before} = {}, ack) => {
    if (typeof ack !== 'function') return;
    if (!engine.players.has(socket.data.playerId)) return ack({error:'Bitte erneut verbinden.'});
    try { ack(await engine.historyPage(before)); }
    catch { ack({error:'Verlauf konnte nicht geladen werden.'}); }
  });
  bindPush(socket,onPlayer);
  bindPlayerGm(socket);

  onPlayer('player:join', (engine, payload, cb) => {
    try {
      const providedPin = payload.pin ?? socket.handshake?.auth?.pin ?? '';
      if (!privateRoom && !isPinValid(providedPin)) {
        cb?.({ ok: false, code: 'INVALID_PIN', error: 'Bitte gib die richtige Raum-PIN ein.' });
        return;
      }
      const player = engine.joinOrReconnectPlayer({
        playerId: payload.playerId,
        name: payload.name,
        classId: payload.classId,
        raceId: payload.raceId,
        backstory: payload.backstory
      });
      const state = engine.getPlayerState(player.id);
      cb?.({ ok: true, player, state });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:reconnect', (engine, payload, cb) => {
    try {
      const providedPin = payload.pin ?? socket.handshake?.auth?.pin ?? '';
      if (!privateRoom && !isPinValid(providedPin)) {
        cb?.({ ok: false, code: 'INVALID_PIN', error: 'Bitte gib die richtige Raum-PIN ein.' });
        return;
      }
      const { playerId } = payload;
      if (!playerId || !engine.players.has(playerId)) {
        cb?.({ ok: false, error: 'Held wurde in dieser Sitzung nicht gefunden.' });
        return;
      }
      engine.setPlayerConnected(playerId, true);
      const player = engine.players.get(playerId);
      const state = engine.getPlayerState(playerId);
      cb?.({ ok: true, player, state });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:chat', (game, payload, cb) => {
    try { cb({ok:true,message:game.postChat(socket.data.playerId, payload)}); }
    catch (err) { cb({ok:false,error:err.message}); }
  });

  onPlayer('player:action', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const player = engine.submitAction(id, payload.text);
      cb?.({ ok: true, player, state: engine.getPlayerState(id) });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:ask', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const question = engine.askQuestion(id, payload.text);
      cb?.({ ok: true, question, state: engine.getPlayerState(id) });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:update_backstory', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      if (!id || payload.playerId !== id || (payload.slot && payload.slot !== engine.activeSlot)) {
        return cb?.({ok:false,error:'Spielstand gewechselt. Bitte neu verbinden.'});
      }
      const current = engine.players.get(id)?.backstory || '';
      if (payload.base !== undefined && payload.base !== current && current !== payload.backstory) {
        return cb?.({ok:false,current,error:'Anderswo geändert. Entwurf bleibt erhalten.'});
      }
      const player = engine.updateBackstory(id, payload.backstory);
      cb?.({ ok: true, player, state: engine.getPlayerState(id) });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:level_up', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const result = engine.levelUpPlayer(id, { statToBoost: payload.statToBoost });
      cb?.({ ok: true, result, player: engine.players.get(id), state: engine.getPlayerState(id) });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:buy_item', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const result = engine.buyShopItem(id, payload.itemId);
      cb?.({
        ok: true,
        player: result.player,
        item: result.item,
        remainingGold: result.remainingGold,
        state: engine.getPlayerState(id)
      });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:use_item', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const result = engine.useItem(id, payload.itemName);
      cb?.({
        ok: true,
        ...result,
        state: engine.getPlayerState(id)
      });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:edit_character', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const player = engine.editCharacter(id, {
        name: payload.name,
        raceId: payload.raceId,
        icon: payload.icon,
        diceStyle: payload.diceStyle
      });
      cb?.({ ok: true, player, state: engine.getPlayerState(id) });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:equip_item', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const player = engine.equipItem(id, payload.itemName);
      cb?.({ ok: true, player, state: engine.getPlayerState(id) });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:drop_item', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const result = engine.dropItem(id, payload.itemName);
      cb?.({
        ok: true,
        player: result.player,
        itemName: result.itemName,
        state: engine.getPlayerState(id)
      });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:sell_item', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const result = engine.sellItem(id, payload.itemName);
      cb?.({
        ok: true,
        player: result.player,
        itemName: result.itemName,
        sellPrice: result.sellPrice,
        remainingGold: result.remainingGold,
        state: engine.getPlayerState(id)
      });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:roll', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const result = engine.resolveRoll(id, payload.rollId);
      cb?.({ ok: true, result, state: engine.getPlayerState(id) });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:pause', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      const player = engine.pausePlayer(id, payload.paused);
      cb?.({ ok: true, player, state: engine.getPlayerState(id) });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:pause_absent', (engine, payload, cb) => {
    try {
      engine.pauseAbsentPlayer(socket.data.playerId, payload.targetId);
      cb?.({ ok: true });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  onPlayer('player:leave', (engine, payload, cb) => {
    try {
      const id = socket.data.playerId;
      if (!id) {
        cb?.({ ok: false, error: 'Kein Spieler angegeben.' });
        return;
      }
      engine.leavePlayer(id);
      releasePlayerHost(engine, id);
      for (const [device,d] of Object.entries(engine.data?.devices || {})) {
        if (d.hero === id && d.slot === engine.activeSlot) delete engine.data.devices[device];
      }
      cb?.({ ok: true });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  socket.on('disconnect', () => {
    stop?.();
    const id = socket.data.playerId;
    if (!id) return;
    // Only mark disconnected if no other active socket belongs to this player
    const room = io.sockets.adapter.rooms.get(`player:${id}`);
    if (!room || room.size === 0) {
      if (!cloud) engine.setPlayerConnected(id, false);
      else engine.change(game => {
        if (game.data.owners[id] !== socket.id) return {ok:false};
        delete game.data.owners[id];
        game.setPlayerConnected(id, false);
      }).catch(err => console.error('Disconnect',err.name));
    }
  });
});

// Broadcast engine events to clients
engine.on('state_changed', (publicState) => {
  io.to('screen').emit('state:public', publicState);
  for (const player of engine.players.values()) {
    const room = `player:${player.id}`;
    if (io.sockets.adapter.rooms.has(room)) io.to(room).emit('state:player', engine.getPlayerState(player.id));
  }
});

engine.on('narration', (entry) => {
  io.emit('event:narration', entry);
});

engine.on('roll_resolved', (result) => {
  io.emit('event:roll_resolved', result);
});

engine.on('whisper', ({ playerId, whisper }) => {
  io.to(`player:${playerId}`).emit('event:whisper', whisper);
});

// Question events can also be replayed from older cloud snapshots.
engine.on('question_answered', payload => {
  io.to(`player:${payload.playerId}`).emit('event:question_answered',
    {...payload,isPrivate:true,speak:false});
});

engine.on('xp_awarded', (payload) => {
  io.emit('event:xp_awarded', payload);
});

engine.on('player_leveled_up', (payload) => {
  io.emit('event:player_leveled_up', payload);
});

engine.on('shop_purchase', (payload) => {
  io.emit('event:shop_purchase', payload);
});

engine.on('item_used', (payload) => {
  io.emit('event:item_used', payload);
});

engine.on('item_dropped', (payload) => {
  io.emit('event:item_dropped', payload);
});

engine.on('shop_sale', (payload) => {
  io.emit('event:shop_sale', payload);
});

engine.on('player_joined', (payload) => {
  io.to('screen').emit('event:player_joined', payload);
});

engine.on('player_left', (payload) => {
  io.to('screen').emit('event:player_left', payload);
});

if (!cloud) server.listen(PORT, HOST, () => {
  const lanIp = getLocalLanIp();
  if (privateRoom) return;
  const displayBase = PUBLIC_URL || `http://${lanIp}:${PORT}`;
  console.log('');
  console.log(`🐉 D&D 5e Kompakt Couch-RPG Server v${APP_VERSION} gestartet!`);
  console.log(`   📺 Gemeinsamer Bildschirm: http://localhost:${PORT}/screen`);
  console.log(`   📱 Handy-Controller:       ${displayBase}/play`);
  console.log(`   🤖 MCP-Endpunkt (HTTP):    ${displayBase}/mcp`);
  if (GM_SECRET) console.log('   🔐 GM-Schutz:              AKTIV (GM_SECRET gesetzt)');
  if (ROOM_PIN) console.log(`   🔑 Raum-PIN:               AKTIV (${ROOM_PIN})`);
  console.log('');
});
