import { configuredStore } from './postgresStore.js';
import { syncWorldHeroes } from './world.js';
import { createHash } from 'node:crypto';
import { get, put, head, BlobPreconditionFailedError } from '@vercel/blob';
import { GameEngine } from './gameEngine.js';
import { getCache } from '@vercel/functions';

export function blobStorage(key) {
  return configuredStore(rawBlobStorage(key));
}

function rawBlobStorage(key) {
  return {
    key,
    async archive(value) {
      const blob = await put('game/archive/snapshot.json', JSON.stringify(value), {
        access:'private', addRandomSuffix:true, contentType:'application/json'
      });
      return blob.pathname;
    },
    async retrieve(path) {
      const result = await get(path, {access:'private', useCache:false});
      if (!result?.stream) throw new Error('Archiv fehlt. Aktiver Spielstand bleibt erhalten.');
      return new Response(result.stream).json();
    },
    async read(etag, retries = 3) {
      const response = await get(key, { access:'private', useCache:false, ifNoneMatch:etag });
      if (!response || response.statusCode === 304) return null;
      const tag = response.blob.etag.replace(/^W\//, '');
      // Compressed GETs return a weak ETag. Use the matching storage ETag for writes.
      if (tag.replaceAll('"','') === etag?.replaceAll('"','')) {
        await response.stream.cancel();
        return null;
      }
      // Consume this response immediately. A disturbed stream needs a fresh GET,
      // never a retry of the game action or a write against an unchecked version.
      let data;
      try {
        data = await new Response(response.stream).json();
      } catch (error) {
        if (retries && /disturbed|locked/i.test(error.message)) return this.read(etag, retries - 1);
        throw error;
      }
      const meta = await head(key);
      if (tag.replaceAll('"','') !== meta.etag.replaceAll('"','')) {
        if (retries) return this.read(etag, retries - 1);
        throw new Error('Version geändert');
      }
      return { etag:meta.etag, data };
    },
    async write(data, etag) {
      const result = await put(key, JSON.stringify(data), {
        access:'private', contentType:'application/json', addRandomSuffix:false,
        ...(etag ? { ifMatch:etag } : {})
      });
      try { await getCache().set(key, data.revision, {ttl:600}); }
      catch { /* The cache is only a wake-up signal. Blob remains authoritative. */ }
      return result.etag;
    }
  };
}

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function snapshotDigest({savedAt, ...content}) {
  return digest(content);
}

function summary(s) {
  return {campaignTitle:s.campaign.title, heroCount:s.players.length,
    heroNames:s.players.map(p => p.name), savedAt:s.savedAt};
}

// Only publish immutable references after the uploads succeed. A failed CAS
// leaves the old manifest valid, including for readers on another instance.
async function archiveSlots(store, previous, next) {
  if (!store.archive) return;
  const inactive = Object.entries(next.slots).filter(([id,s]) => id !== next.active && !s.archive);
  if (!inactive.length) return;
  if (!previous.legacyBackup && Object.keys(previous.slots).length > 1 &&
      !Object.values(previous.slots).some(s => s.archive)) {
    next.legacyBackup = await store.archive(previous);
  }
  await Promise.all(inactive.map(async ([id,s]) => {
    const hash = snapshotDigest(s);
    const known = id === previous.active ? previous.activeSource : previous.slots[id];
    const archive = known?.archive && known.digest === hash ? known.archive : await store.archive(s);
    next.slots[id] = {...summary(s), archive, digest:hash};
  }));
}

// The active room and archive index share one conditional write. Never acknowledge
// a turn or broadcast a roll until the corresponding snapshot has been stored.
export class CloudGame extends GameEngine {
  constructor(store = blobStorage('game/room-v1.json')) {
    super({ enablePersistence:false });
    this.store = store;
    this.queue = Promise.resolve();
    this.data = { active:'default', slots:{}, events:[], revision:0, owners:{} };
    this.etag = undefined;
    this.watchers = 0;
    this.waiters = 0;
    this.lastActivity = Date.now();
  }

  restore(data) {
    this.data = data;
    this.activeSlot = data.active;
    const saved = data.slots[data.active];
    if (!saved) return;
    if (saved.archive) throw new Error('Aktiver Spielstand wurde nicht geladen.');
    const { players, version, savedAt, ...fields } = saved;
    this.historyPages = [];
    this.visuals = undefined;
    this.chat = [];
    this.bestiary = [];
    this.book = [];
    Object.assign(this, fields);
    this._restoreWorld(saved);
    for (const q of this.questions) q.isPrivate = true;
    this.players = new Map(players.map(p => [p.id, p]));
  }

  listSaveSlots() {
    return Object.entries(this.data.slots).map(([slot, s]) => ({
      slot, ...(s.archive ? {campaignTitle:s.campaignTitle, heroCount:s.heroCount,
        heroNames:s.heroNames, savedAt:s.savedAt} : summary(s)), active:slot === this.activeSlot
    })).sort((a,b) => b.savedAt - a.savedAt);
  }

  importHero(raw) {
    if (!/^hero_[a-z0-9]+$/i.test(raw?.id) || !raw.name?.trim() ||
        !raw.stats || !raw.classId || !raw.raceId || !Array.isArray(raw.inventory)) {
      throw new Error('Unvollständiger Held.');
    }
    if (this.players.has(raw.id) || [...this.players.values()].some(p =>
      p.name.trim().toLowerCase() === raw.name.trim().toLowerCase())) {
      throw new Error('Held bereits vorhanden. Kein Spielstand wurde überschrieben.');
    }
    const player = this._migratePlayer(structuredClone(raw));
    this.players.set(player.id, player);
    syncWorldHeroes(this);
    this.data.personalHeroes ??= {};
    this.data.personalHeroes[player.id] = true;
    return {ok:true, id:player.id};
  }

  saveToSlot(name) {
    const slot = this._sanitizeSlot(name);
    const saved = structuredClone(this._buildSavePayload());
    const previous = this.data.slots[slot];
    if (previous?.archive && previous.digest === snapshotDigest(saved)) {
      return {ok:true, slot, savedAt:previous.savedAt, activeSlot:this.activeSlot};
    }
    Object.defineProperty(this.data.slots, slot, {value:saved, writable:true, enumerable:true, configurable:true});
    return {ok:true, slot, savedAt:saved.savedAt, activeSlot:this.activeSlot};
  }

  async loadFromSlot(name, hostId) {
    const slot = this._sanitizeSlot(name);
    if (!Object.hasOwn(this.data.slots, slot)) throw new Error('Spielstand fehlt.');
    const ref = this.data.slots[slot];
    if (ref.archive) {
      const saved = await this.store.retrieve(ref.archive);
      if (snapshotDigest(saved) !== ref.digest) throw new Error('Archiv beschädigt. Laden abgebrochen.');
      this.data.slots[slot] = {...saved, savedAt:ref.savedAt};
      this.data.activeSource = ref;
    } else if (slot !== this.activeSlot) delete this.data.activeSource;
    const owner = this.data.slots[slot].worldHost;
    if (hostId && owner && owner.playerId !== hostId) throw new Error('Dieser Spielstand hat eine andere Spielleitung.');
    this.restore({...this.data, active:slot});
    this._activateWorld();
    for (const p of this.players.values()) p.connected = Boolean(this.data.owners[p.id]);
    this.emitState();
    return {ok:true, slot, activeSlot:slot, state:this.getFullStateForGM()};
  }

  deleteSaveSlot(name) {
    const slot = this._sanitizeSlot(name);
    if (slot === 'default' || slot === this.activeSlot) throw new Error('Bitte zuerst einen anderen Spielstand laden.');
    if (!Object.hasOwn(this.data.slots, slot)) throw new Error('Spielstand fehlt.');
    delete this.data.slots[slot];
    return {ok:true, deleted:slot, activeSlot:this.activeSlot};
  }

  enqueue(fn) {
    const task = this.queue.then(fn);
    this.queue = task.catch(() => {});
    return task;
  }

  install({etag, data}) {
    const previous = this.data.revision;
    // The first load only catches up. Replaying stored events would show old scenes again.
    const initial = !this.etag;
    const wasIdle = this.pollDelay() > 1500;
    this.lastActivity = Date.now();
    if (wasIdle) this.schedulePoll();
    this.etag = etag;
    this.restore(data);
    this.emitState();
    if (initial) return;
    const fresh = data.events.filter(event => event.rev > previous);
    const scene = fresh.findLast(event => event.type === 'narration');
    for (const event of fresh) {
      if (event.type !== 'narration' || event === scene) this.emit(event.type, event.payload);
    }
  }

  async sync() {
    const current = await this.store.read(this.etag);
    if (current) this.install(current);
    this.checked = Date.now();
  }

  refresh() { return this.enqueue(() => this.sync()); }

  change(fn) {
    return this.enqueue(async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        if (!this.etag || attempt) await this.sync();
        const draft = new CloudGame(this.store);
        draft.restore(structuredClone(this.data));
        const data = draft.data;
        const rev = data.revision + 1;
        const events = [];
        draft.emit = (type, payload) => {
          if (!['state_changed','player_updated','shop_updated'].includes(type)) events.push({rev,type,payload});
          return true;
        };
        const result = await fn(draft);
        if (result?.ok === false) return result;
        if (this.store.archive && draft.narrationHistory.length > 40) {
          const path = await this.store.archive(draft.narrationHistory.splice(0,20));
          draft.historyPages.push(path);
        }
        // Compare persisted values, ignoring only the automatic timestamp.
        const old = this.data.slots[this.data.active];
        const explicitSave = data.slots[data.active]?.savedAt !== old?.savedAt;
        draft.saveToSlot(draft.activeSlot);
        if (old && !events.length && !explicitSave && data.active === this.data.active) {
          const saved = data.slots[data.active];
          const now = saved.savedAt;
          saved.savedAt = old.savedAt;
          if (JSON.stringify(data) === JSON.stringify(this.data)) {
            // Validate against concurrent writers before acknowledging a no-op.
            const tag = this.etag;
            await this.sync();
            if (tag === this.etag) return result;
            continue;
          }
          saved.savedAt = now;
        }
        const next = {...draft.data, revision:rev, events:data.events.concat(events).slice(-24)};
        if (!draft.players.size) next.owners = {};
        if (!draft.activityLog.length && !draft.players.size) next.events = [];
        try {
          await archiveSlots(this.store, this.data, next);
          const checkpoint = draft.round % 10 === 0 && draft.round > this.round &&
            next.active === this.data.active && events.some(e => e.type === 'narration');
          const etag = await this.store.write(next, this.etag, checkpoint);
          this.install({etag, data:next});
          this.emit('committed',events,next);
          return result;
        } catch (err) {
          if (!(err instanceof BlobPreconditionFailedError) && (this.etag || !/already exists/i.test(err.message))) throw err;
        }
      }
      throw new Error('Zeitgleiche Änderung. Bitte erneut versuchen.');
    });
  }

  async poll() {
    // Read a small regional revision signal, not the whole game on each tick.
    this.emit('poll_activity');
    let revision;
    try { revision = await getCache().get(this.store.key); } catch {}
    if (revision > this.data.revision || Date.now() - (this.checked || 0) > (revision == null ? 8000 : 60000)) {
      await this.refresh();
    }
  }

  pollDelay() {
    const idle = Date.now() - this.lastActivity;
    return this.waiters || idle < 60000 ? 1500 : idle < 300000 ? 5000 : 15000;
  }

  schedulePoll() {
    clearTimeout(this.timer);
    if (!this.watchers || this.polling) return;
    this.timer = setTimeout(async () => {
      this.polling = true;
      try { await this.poll(); }
      catch (e) { console.error('Room sync', e.name); }
      finally { this.polling = false; this.schedulePoll(); }
    }, this.pollDelay());
  }

  watch(waiting = false) {
    if (waiting) this.waiters++;
    if (++this.watchers === 1 || waiting) this.schedulePoll();
    return () => {
      if (waiting) this.waiters--;
      if (--this.watchers === 0) clearTimeout(this.timer);
    };
  }

  async waitForPlayers(options) {
    const stop = this.watch(true);
    try { await this.refresh(); return await super.waitForPlayers(options); }
    finally { stop(); }
  }
}
