import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { CloudGame, blobStorage } from './cloudGame.js';
import { GameEngine } from './gameEngine.js';

const MAX_ADVENTURES = 50;

function newId(title) {
  const slug = title.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-$/, '');
  return `${slug || 'abenteuer'}-${crypto.randomBytes(3).toString('hex')}`;
}

// The list of adventures in the cloud. It only holds IDs, each game has its own file.
class CloudIndex {
  constructor(open = blobStorage) {
    this.open = open;
    this.store = open('game/adventures.json');
    this.data = { revision: 0, adventures: [] };
  }

  async list() {
    const current = await this.store.read(this.etag);
    if (current) ({ etag: this.etag, data: this.data } = current);
    return this.data.adventures;
  }

  engine(id) { return new CloudGame(this.open(`game/adventures/${id}.json`)); }

  async create(id, title) {
    const engine = this.engine(id);
    await engine.change((game) => game.setCampaign({ title }));
    for (let attempt = 0; attempt < 5; attempt++) {
      const adventures = [...await this.list(), id];
      const data = { revision: this.data.revision + 1, adventures };
      try {
        this.etag = await this.store.write(data, this.etag);
        this.data = data;
        return engine;
      } catch (err) {
        if (!(err instanceof BlobPreconditionFailedError) && (this.etag || !/already exists/i.test(err.message))) throw err;
      }
    }
    throw new Error('Zeitgleiche Änderung. Bitte erneut versuchen.');
  }
}

// Local games: one folder per adventure, next to the first savegame.
class LocalIndex {
  constructor(directory) { this.directory = directory; }

  file(id) { return path.join(this.directory, id, 'savegame.json'); }

  async list() {
    if (!fs.existsSync(this.directory)) return [];
    return fs.readdirSync(this.directory).filter((id) => fs.existsSync(this.file(id)))
      .sort((a, b) => fs.statSync(path.join(this.directory, a)).birthtimeMs - fs.statSync(path.join(this.directory, b)).birthtimeMs);
  }

  engine(id) { return new GameEngine({ savePath: this.file(id) }); }

  async create(id, title) {
    const engine = this.engine(id);
    engine.setCampaign({ title });
    engine._writePayloadAtomic(this.file(id), engine._buildSavePayload());
    return engine;
  }
}

// All adventures run side by side. "main" is the original game and keeps its old storage and links.
export class Adventures {
  constructor({ main, cloud, directory, onOpen = () => {}, open }) {
    this.index = cloud ? new CloudIndex(open) : new LocalIndex(directory);
    this.onOpen = onOpen;
    this.rooms = new Map();
    this.add('main', main);
  }

  add(id, engine) {
    // Two requests can load the same adventure at once. Both must share one engine.
    if (!this.rooms.has(id)) {
      const room = { id, engine };
      this.rooms.set(id, room);
      this.onOpen(room);
    }
    return this.rooms.get(id);
  }

  opened() { return [...this.rooms.values()]; }

  async get(id) {
    if (this.rooms.has(id)) return this.rooms.get(id);
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,48}$/.test(id)) return null;
    if (!(await this.index.list()).includes(id)) return null;
    return this.rooms.get(id) || this.add(id, this.index.engine(id));
  }

  async create(value) {
    const title = typeof value === 'string' ? value.trim().slice(0, 60) : '';
    if (!title) throw new Error('Bitte gib dem Abenteuer einen Namen.');
    if ((await this.index.list()).length >= MAX_ADVENTURES) throw new Error('Es gibt schon sehr viele Abenteuer.');
    const id = newId(title);
    this.add(id, await this.index.create(id, title));
    return { id, title };
  }

  async overview() {
    const ids = ['main', ...await this.index.list()];
    return Promise.all(ids.map(async (id) => {
      try {
        const { engine } = await this.get(id);
        await engine.refresh?.();
        const {campaign, scene} = engine;
        const players = [...engine.players.values()];
        const gmHost = engine.getGmHostInfo();
        return {
          id,
          title: campaign.title,
          world: engine.world ? {
            ready:engine.world.stage === 'ready' && !!engine.narrationHistory.length,
            enabled:engine.world.settings.enabled,
            day:engine.narrationHistory.length ? Math.floor(engine.world.minutes / 1440) + 1 : null
          } : null,
          status: campaign.status,
          scene: engine.narrationHistory.length ? scene.title : null,
          gm: gmHost && { name: gmHost.name, online: gmHost.online, external:gmHost.external },
          heroes: players.map(({ id, name, icon, level, className, connected, paused }) =>
            ({ id, name, icon, level, className, connected, paused }))
        };
      } catch (err) {
        console.error('Adventure read', id, err.name);
        return { id, unavailable: true, title: 'Gerade nicht erreichbar', heroes: [], gm: null };
      }
    }));
  }

  // Engine for a game master's call. Never guess between several adventures.
  async choose(id) {
    if (id) {
      const room = await this.get(id);
      if (room) return room.engine;
    } else if (!(await this.index.list()).length) return this.rooms.get('main').engine;
    const list = (await this.overview()).map((a) =>
      `${a.id} = „${a.title}“ (${a.heroes.map((h) => h.name).join(', ') || 'noch keine Helden'})`);
    throw new Error(`${id ? 'Dieses Abenteuer gibt es nicht.' : 'Es gibt mehrere Abenteuer. Gib adventure an.'} ${list.join('; ')}`);
  }
}
