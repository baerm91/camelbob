import {bindLooks} from './appearance.js';
import { atlasSnapshot, viewport } from './world/viewport.js';
import { createHash, randomBytes } from 'node:crypto';
import { installPush } from './push.js';
import { installPlayerGm, releasePlayerHost } from './playerGm.js';

const digest = value => createHash('sha256').update(String(value || '')).digest('hex');

// Ordered sockets receive a full projection on connect or when geography,
// knowledge or hero symbols change. Chat and inventory traffic can reuse it.
function emitSnapshot(socket, event, state, stamp, revision) {
  if (state.world && socket.handshake.auth?.worldCache && socket.data[event] === stamp) {
    const {world,...rest} = state;
    socket.emit(event,{...rest,reuseWorld:true});
  } else socket.emit(event,socket.handshake.auth?.worldCache ? atlasSnapshot(state,revision) : state);
  socket.data[event] = stamp;
}

// Connects one adventure to its own Socket.IO namespace, so events never reach another adventure.
export function serveRoom({ io, engine, cloud, guards, privateRoom, isPinValid, heroKey, timingSafeMatch }) {
  const bindPush = installPush(engine,cloud);
  const bindPlayerGm = installPlayerGm(io, engine, cloud);
  for (const guard of guards) io.use(guard);
  if (cloud) io.use(async (_socket, next) => {
    try { await engine.refresh(); next(); }
    catch (err) { console.error('Room read', err.name); next(new Error('Speicher nicht erreichbar.')); }
  });

  io.on('connection', (socket) => {
    socket.on('screen:register', async () => {
      // A new cloud instance starts empty. Load the room before showing it.
      if (cloud) await engine.refresh().catch(err => console.error('Screen sync',err.name));
      socket.join('screen');
      delete socket.data['state:public'];
      emitSnapshot(socket,'state:public',engine.getPublicState(),null,engine.worldRevision);
    });

    socket.on('world:viewport',(request,ack)=>{
      if (typeof ack !== 'function') return;
      const id = request?.personal ? socket.data.playerId : null;
      if (request?.personal ? !engine.players.has(id) : !socket.rooms.has('screen'))
        return ack({error:'Bitte erneut verbinden.'});
      ack(viewport(engine,id,request));
    });

    const stop = cloud ? engine.watch() : null;
    function detachPlayer(id) {
      if (!id) return;
      const remaining = () => io.adapter.rooms.get(`player:${id}`)?.values().next().value;
      if (!cloud) {
        if (!remaining()) engine.setPlayerConnected(id, false);
        return;
      }
      engine.change(game => {
        if (game.data.owners[id] !== socket.id) return {ok:false};
        // Recheck inside the queue, including after a concurrent cloud write.
        const next = remaining();
        if (next) game.data.owners[id] = next;
        else {
          delete game.data.owners[id];
          game.setPlayerConnected(id, false);
        }
      }).catch(err => console.error('Disconnect',err.name));
    }

    function onPlayer(event, handler) {
      socket.on(event, async (payload = {}, ack) => {
        const joining = event === 'player:join' || event === 'player:reconnect';
        const leaving = event === 'player:leave';
        const run = game => {
          if (cloud && joining && Object.hasOwn(game.data.personalHeroes || {}, payload?.playerId) &&
              !timingSafeMatch(payload.heroKey || '', heroKey(payload.playerId))) {
            return {ok:false,code:'PERSONAL_LINK',error:'Bitte öffne deinen persönlichen Heldenlink.'};
          }
          // IDs are public. Bind new heroes (and older heroes on first resume)
          // to a private device token, separate from the public player object.
          // Pages loaded before 4.0 cannot store the token, so never bind for them.
          const id = payload?.playerId;
          if (joining && id && !game.players.has(id)) return {ok:false,error:'Held wurde in dieser Sitzung nicht gefunden.'};
          if (joining && id && Object.hasOwn(game.resumeHashes,id) &&
              !timingSafeMatch(digest(payload.heroKey),game.resumeHashes[id])) {
            return {ok:false,code:'PERSONAL_LINK',error:'Bitte öffne diesen Helden auf seinem bisherigen Gerät.'};
          }
          let reply;
          handler(game, payload, result => { reply = result; });
          if (joining && reply?.ok && socket.handshake.auth?.worldCache && !game.data?.personalHeroes?.[reply.player.id] &&
              !Object.hasOwn(game.resumeHashes, reply.player.id)) {
            reply.heroKey = privateRoom && heroKey ? heroKey(reply.player.id) : randomBytes(32).toString('base64url');
            game.resumeHashes[reply.player.id] = digest(reply.heroKey);
            game.scheduleSave();
          }
          if (cloud && reply?.ok) {
            if (joining) game.data.owners[reply.player.id] = socket.id;
            if (leaving) delete game.data.owners[socket.data.playerId];
          }
          return reply;
        };
        try {
          const reply = cloud ? await engine.change(run) : run(engine);
          if (reply?.ok && (joining || leaving)) {
            const previous = socket.data.playerId;
            if (previous) socket.leave(`player:${previous}`);
            socket.data.playerId = joining ? reply.player.id : null;
            delete socket.data['state:player'];
            if (joining) {
              if (previous !== reply.player.id) detachPlayer(previous);
              if (socket.connected) socket.join(`player:${reply.player.id}`);
              else detachPlayer(reply.player.id);
            }
          }
          if (joining && reply?.state && socket.handshake.auth?.worldCache) {
            reply.state = atlasSnapshot(reply.state,engine.worldRevision);
          } else if (reply?.state?.world && socket.handshake.auth?.worldCache) {
            delete reply.state.world;
            reply.state.reuseWorld = true;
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
    bindLooks(socket,engine);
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
      detachPlayer(socket.data.playerId);
    });
  });

  // Broadcast engine events to clients
  engine.on('state_changed', (publicState) => {
    const stamp = publicState.world && JSON.stringify([engine.activeSlot,engine.worldRevision,
      publicState.players.map(({id,name,icon})=>[id,name,icon])]);
    const privateViews = new Map();
    for (const socket of io.sockets.values()) {
      if (socket.rooms.has('screen')) emitSnapshot(socket,'state:public',publicState,stamp,engine.worldRevision);
      const id = socket.data.playerId;
      if (!id || !engine.players.has(id)) continue;
      if (!privateViews.has(id)) privateViews.set(id,engine.getPlayerState(id));
      emitSnapshot(socket,'state:player',privateViews.get(id),stamp,engine.worldRevision);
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
}
