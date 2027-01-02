import {appearance,gallery} from './appearance.js';
import { prepareWorld, applyWorld, worldView, worldContext, restoreWorld, syncWorldHeroes } from './world.js';
import { EventEmitter } from 'events';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { lookUp, relevantEntries, saveNotes, turnState } from './campaignBook.js';
import {
  DND_CLASSES,
  DND_RACES,
  SHOP_CATALOG,
  SKILLS,
  STAT_KEYS,
  STAT_NAMES,
  getItemDetails,
  getModifier,
  getProficiencyBonus,
  getXpThreshold
} from './classes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_SAVE_PATH = path.resolve(__dirname, '..', 'data', 'savegame.json');

// Whoever plays along is waited for, even with the phone in standby. Only a pause exempts a hero.
export function isAwaited(p) {
  return !p.paused;
}

function makeId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function computeModifiers(stats) {
  const mods = {};
  for (const key of STAT_KEYS) {
    mods[key] = getModifier(stats[key] ?? 10);
  }
  return mods;
}

function computeAc(cls, modifiers) {
  let ac = cls.baseAc ?? 12;
  if (cls.armorType === 'medium') {
    ac += Math.min(2, Math.max(0, modifiers.GES ?? 0));
  } else if (cls.armorType === 'light' || cls.armorType === 'unarmored') {
    ac += Math.max(0, modifiers.GES ?? 0);
  }
  return Math.max(11, Math.min(17, ac));
}

function computeMaxInventory(modifiers) {
  return 12 + Math.max(0, modifiers?.STR ?? 0);
}

function computeEquippedAc(cls, modifiers, equipped) {
  let ac = cls ? computeAc(cls, modifiers) : 12;
  if (equipped?.armor) {
    ac += getItemDetails(equipped.armor).acBonus || 0;
  }
  if (equipped?.trinket) {
    ac += getItemDetails(equipped.trinket).acBonus || 0;
  }
  return Math.max(11, Math.min(20, ac));
}

function autoFillEquipmentSlots(player) {
  const eq = {
    weapon: player.equipped?.weapon || null,
    armor: player.equipped?.armor || null,
    trinket: player.equipped?.trinket || null
  };
  const inv = Array.isArray(player.inventory) ? player.inventory : [];

  // Clear slots whose item is no longer in inventory
  for (const slotKey of ['weapon', 'armor', 'trinket']) {
    if (eq[slotKey] && !inv.some((i) => i.toLowerCase() === eq[slotKey].toLowerCase())) {
      eq[slotKey] = null;
    }
  }

  // Auto-equip empty slots from inventory (prefer higher acBonus for armor/trinket)
  for (const slotKey of ['weapon', 'armor', 'trinket']) {
    if (eq[slotKey]) continue;
    const candidates = inv
      .map((name) => ({ name, details: getItemDetails(name) }))
      .filter((c) => c.details.slot === slotKey);
    if (candidates.length > 0) {
      if (slotKey === 'armor' || slotKey === 'trinket') {
        candidates.sort((a, b) => (b.details.acBonus || 0) - (a.details.acBonus || 0));
      }
      eq[slotKey] = candidates[0].name;
    }
  }

  player.equipped = eq;
  return eq;
}

function buildDetailedInventory(player) {
  const equippedSeen = { weapon: false, armor: false, trinket: false };
  return (player.inventory || []).map((name, index) => {
    const details = getItemDetails(name);
    const custom = player.itemLore?.find(item => item.name === name);
    if (custom) Object.assign(details, custom);
    let equippedSlot = null;
    for (const slotKey of ['weapon', 'armor', 'trinket']) {
      if (
        !equippedSeen[slotKey] &&
        player.equipped?.[slotKey] &&
        player.equipped[slotKey].toLowerCase() === name.toLowerCase()
      ) {
        equippedSlot = slotKey;
        equippedSeen[slotKey] = true;
        break;
      }
    }
    return {
      index,
      ...details,
      name,
      equippedSlot
    };
  });
}

function parseDiceExpression(rawDice = '1d20') {
  const normalized = String(rawDice || '1d20')
    .trim()
    .toLowerCase()
    .replace(/w/g, 'd')
    .replace(/\s+/g, '');
  const match = normalized.match(/^(\d+)d(\d+)([+-]\d+)?$/);
  if (!match) {
    throw new Error(`Ungültiger Würfelausdruck '${rawDice}'. Beispiel: 1d20, 1d8, 2d6+2.`);
  }
  const count = parseInt(match[1], 10);
  const sides = parseInt(match[2], 10);
  const flatBonus = match[3] ? parseInt(match[3], 10) : 0;
  if (count < 1 || count > 20 || sides < 2 || sides > 100) {
    throw new Error(`Würfel außerhalb des erlaubten Bereichs: '${rawDice}'.`);
  }
  return {
    dice: `${count}d${sides}${flatBonus ? (flatBonus > 0 ? `+${flatBonus}` : `${flatBonus}`) : ''}`,
    count,
    sides,
    flatBonus
  };
}

// Older human heroes retain their original bonuses until they change race.
function appliedRaceBonuses(player) {
  if (player.raceId === 'mensch' && String(player.raceTrait).includes('+1 auf alle 6 Attribute')) {
    return Object.fromEntries(STAT_KEYS.map(key => [key, 1]));
  }
  return (DND_RACES[player.raceId] || DND_RACES.mensch).bonuses;
}

export class GameEngine extends EventEmitter {
  constructor({ savePath = DEFAULT_SAVE_PATH, savesDir, enablePersistence = true } = {}) {
    super();
    this.savePath = savePath;
    this.savesDir = savesDir || path.join(path.dirname(savePath), 'saves');
    this.enablePersistence = enablePersistence;
    this.activeSlot = 'default';
    this._saveTimer = null;

    this._initEmptyState();
    if (this.enablePersistence) {
      const marker = this.savePath + '.active';
      if (fs.existsSync(marker)) {
        const slot = this._sanitizeSlot(JSON.parse(fs.readFileSync(marker, 'utf8')));
        if (this.loadFromDisk(this._getSlotPath(slot))) this.activeSlot = slot;
        else throw new Error('Aktiver Spielstand konnte nicht geladen werden.');
      } else if (fs.existsSync(this.savePath) && !this.loadFromDisk()) {
        throw new Error('Spielstand konnte nicht geladen werden. Die Datei bleibt unverändert.');
      }
    }
  }

  _restoreWorld(data) {
    this.world = restoreWorld(data.world);
    this.worldRevision = data.worldRevision || ('legacy-' + (data.savedAt || 0));
    this.worldRequests = data.worldRequests || [];
    this.resumeHashes = data.resumeHashes || {};
    this.worldHost = data.worldHost || null;
  }

  _initEmptyState() {
    this.visuals = undefined;
    this._restoreWorld({worldRevision: crypto.randomUUID()});
    this.campaign = {
      title: 'Chroniken der Taverne',
      setting: 'D&D 5e Klassische Fantasy',
      act: 1,
      status: 'lobby' // 'lobby' | 'exploring' | 'combat' | 'ended'
    };
    this.scene = {
      title: 'Warten auf die Helden...',
      description:
        'Scannt den QR-Code mit euren Handys, wählt euer Volk und eure D&D-Klasse und macht euch bereit. Sobald alle versammelt sind, beginnt euer KI-Spielleiter das Abenteuer!',
      mood: 'tavern', // tavern | dungeon | forest | combat | mystery | city | boss | victory
      imageUrl: null,
      suggestedOptions: [],
      updatedAt: Date.now(),
      speak: false
    };
    this.shop = {
      open: false,
      name: 'Wandernder Händler',
      greeting: '',
      items: []
    };
    this.chronicle = [];
    this.bestiary = [];
    this.book = [];
    this.narrationHistory = [];
    this.historyPages = [];
    this.players = new Map();
    this.enemies = [];
    this.questions = [];
    this.round = 1;
    this.activityLog = [];
    this.chat = [];
  }

  _sanitizeSlot(slotName) {
    const raw = String(slotName || '').trim().toLowerCase();
    if (raw === 'default') return 'default';
    const slug = raw
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
    if (!slug) {
      throw new Error('Ungültiger Speicherplatz-Name.');
    }
    return slug;
  }

  _getSlotPath(slot) {
    if (slot === 'default') return this.savePath;
    return path.join(this.savesDir, `${slot}.json`);
  }

  _buildSavePayload() {
    return {
      version: 4,
      ...(this.visuals ? {visuals:this.visuals} : {}),
      world: this.world,
      worldRevision: this.worldRevision,
      worldRequests: this.worldRequests,
      resumeHashes: this.resumeHashes,
      worldHost:this.worldHost,
      savedAt: Date.now(),
      campaign: this.campaign,
      scene: this.scene,
      shop: this.shop,
      chronicle: this.chronicle,
      bestiary: this.bestiary,
      book: this.book,
      narrationHistory: this.narrationHistory,
      historyPages: this.historyPages,
      players: Array.from(this.players.values()),
      enemies: this.enemies,
      questions: this.questions,
      round: this.round,
      chat: this.chat,
      activityLog: this.activityLog
    };
  }

  _writePayloadAtomic(filePath, payload) {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  }

  scheduleSave() {
    if (!this.enablePersistence || !this.savePath) return;
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.saveToDiskNow();
    }, 250);
  }

  saveToDiskNow() {
    if (!this.enablePersistence || !this.savePath) return;
    try {
      const targetPath = this._getSlotPath(this.activeSlot);
      this._writePayloadAtomic(targetPath, this._buildSavePayload());
    } catch (err) {
      console.error('[GameEngine] Fehler beim Speichern des Spielstands:', err.message);
    }
  }

  _migratePlayer(raw) {
    const cls = DND_CLASSES[raw.classId] || DND_CLASSES.kaempfer;
    const race = DND_RACES[raw.raceId] || DND_RACES.mensch;
    const isLegacy =
      !raw.stats ||
      STAT_KEYS.some((k) => typeof raw.stats[k] !== 'number') ||
      typeof raw.level !== 'number' ||
      typeof raw.ac !== 'number';

    if (!isLegacy) {
      const level = Math.max(1, Number(raw.level) || 1);
      const modifiers = computeModifiers(raw.stats);
      const xp = Math.max(0, Number(raw.xp) || 0);
      const xpToNextLevel = getXpThreshold(level);
      const migratedHero = {
        ...raw,
        raceId: race.id,
        raceName: raw.raceName || race.name,
        raceIcon: raw.raceIcon || race.icon,
        raceTrait: raw.raceTrait || `${race.traitName}: ${race.traitDesc}`,
        backstory: typeof raw.backstory === 'string' ? raw.backstory : '',
        level,
        xp,
        xpToNextLevel,
        pendingLevelUp: xp >= xpToNextLevel,
        hitDie: raw.hitDie || cls.hitDie,
        proficiencyBonus: getProficiencyBonus(level),
        modifiers,
        maxInventory: computeMaxInventory(modifiers),
        equipped: raw.equipped || { weapon: null, armor: null, trinket: null },
        proficientSkills: Array.isArray(raw.proficientSkills)
          ? raw.proficientSkills
          : [...cls.proficientSkills],
        weapons: Array.isArray(raw.weapons) ? raw.weapons : cls.weapons.map((w) => ({ ...w })),
        spellSlots:
          raw.spellSlots !== undefined
            ? raw.spellSlots
            : cls.spellcasting
              ? { current: cls.spellcasting.slotsMax, max: cls.spellcasting.slotsMax }
              : null,
        cantrips: Array.isArray(raw.cantrips)
          ? raw.cantrips
          : cls.spellcasting
            ? [...cls.spellcasting.cantrips]
            : [],
        spells: Array.isArray(raw.spells)
          ? raw.spells
          : cls.spellcasting
            ? [...cls.spellcasting.spells]
            : [],
        connected: false,
        paused: Boolean(raw.paused)
      };
      autoFillEquipmentSlots(migratedHero);
      migratedHero.ac = Math.max(
        migratedHero.ac || 12,
        computeEquippedAc(cls, modifiers, migratedHero.equipped)
      );
      return migratedHero;
    }

    // Legacy 4-stat D&D Lite hero -> migrate cleanly to 6-stat D&D 5e Kompakt Lv1
    const stats = {};
    for (const key of STAT_KEYS) {
      stats[key] = (cls.baseStats[key] ?? 10) + (race.bonuses[key] ?? 0);
    }
    const modifiers = computeModifiers(stats);
    const maxHp = Math.max(6, cls.hitDie + modifiers.KON + (race.id === 'zwerg' ? 1 : 0));
    const hp = typeof raw.hp === 'number' ? Math.max(0, Math.min(maxHp, raw.hp)) : maxHp;
    const level = 1;
    const xp = 0;
    const xpToNextLevel = getXpThreshold(level);

    const legacyMigrated = {
      id: raw.id || makeId('hero'),
      name: (raw.name || 'Held').slice(0, 28),
      raceId: race.id,
      raceName: race.name,
      raceIcon: race.icon,
      raceTrait: `${race.traitName}: ${race.traitDesc}`,
      classId: cls.id,
      className: cls.name,
      icon: cls.icon,
      backstory: typeof raw.backstory === 'string' ? raw.backstory : '',
      level,
      xp,
      xpToNextLevel,
      pendingLevelUp: false,
      hitDie: cls.hitDie,
      hp,
      maxHp,
      ac: computeAc(cls, modifiers),
      proficiencyBonus: getProficiencyBonus(level),
      stats,
      modifiers,
      maxInventory: computeMaxInventory(modifiers),
      equipped: { weapon: null, armor: null, trinket: null },
      proficientSkills: [...cls.proficientSkills],
      weapons: cls.weapons.map((w) => ({ ...w })),
      spellSlots: cls.spellcasting
        ? { current: cls.spellcasting.slotsMax, max: cls.spellcasting.slotsMax }
        : null,
      cantrips: cls.spellcasting ? [...cls.spellcasting.cantrips] : [],
      spells: cls.spellcasting ? [...cls.spellcasting.spells] : [],
      ability: { ...cls.ability },
      inventory: Array.isArray(raw.inventory) ? [...raw.inventory] : [...cls.startingInventory],
      gold: typeof raw.gold === 'number' ? raw.gold : cls.startingGold,
      conditions: Array.isArray(raw.conditions) ? [...raw.conditions] : [],
      pendingAction: raw.pendingAction || null,
      pendingActionAt: raw.pendingActionAt || null,
      pendingRoll: null,
      lastRoll: raw.lastRoll || null,
      whispers: Array.isArray(raw.whispers) ? [...raw.whispers] : [],
      connected: false,
      paused: Boolean(raw.paused)
    };
    autoFillEquipmentSlots(legacyMigrated);
    legacyMigrated.ac = computeEquippedAc(cls, modifiers, legacyMigrated.equipped);
    return legacyMigrated;
  }

  loadFromDisk(filePath = this.savePath) {
    const draft = this._readSlotDraft(filePath);
    if (!draft) return false;
    Object.assign(this, draft);
    return true;
  }

  _readSlotDraft(filePath) {
    const draft = Object.create(GameEngine.prototype);
    return draft._loadSnapshot(filePath) ? draft : null;
  }

  _loadSnapshot(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return false;
    try {
      const rawText = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(rawText);
      if (!data || !Array.isArray(data.players)) throw new Error('Ungültiger Spielstand.');
      this._initEmptyState();
      this._restoreWorld(data);
      if (data.campaign) this.campaign = { ...this.campaign, ...data.campaign };
      if (data.scene) {
        this.scene = {
          ...this.scene,
          ...data.scene,
          imageUrl: typeof data.scene.imageUrl === 'string' && data.scene.imageUrl.trim() ? data.scene.imageUrl.trim() : null,
          suggestedOptions: Array.isArray(data.scene.suggestedOptions)
            ? data.scene.suggestedOptions
            : []
        };
      }
      if (data.shop && typeof data.shop === 'object') {
        this.shop = {
          open: Boolean(data.shop.open),
          name: data.shop.name || 'Wandernder Händler',
          greeting: data.shop.greeting || '',
          items: Array.isArray(data.shop.items) ? data.shop.items : []
        };
      }
      if (Array.isArray(data.chronicle)) this.chronicle = data.chronicle.slice(-100);
      this.visuals = data.visuals;
      this.historyPages = data.historyPages || [];
      if (Array.isArray(data.narrationHistory)) this.narrationHistory = data.narrationHistory;
      this.bestiary = data.bestiary || [];
      this.book = Array.isArray(data.book) ? data.book : [];
      if (Array.isArray(data.enemies)) this.enemies = data.enemies;
      if (Array.isArray(data.questions)) this.questions = data.questions.map(q => ({...q,isPrivate:true}));
      if (typeof data.round === 'number') this.round = data.round;
      if (Array.isArray(data.chat)) this.chat = data.chat.slice(-80);
      if (Array.isArray(data.activityLog)) this.activityLog = data.activityLog.slice(0, 40);

      this.players = new Map();
      if (Array.isArray(data.players)) {
        for (const p of data.players) {
          const migrated = this._migratePlayer(p);
          this.players.set(migrated.id, migrated);
        }
      }
      return true;
    } catch (err) {
      console.error('[GameEngine] Konnte Savegame nicht laden:', err.message);
      return false;
    }
  }

  listSaveSlots() {
    const slots = [];
    const readMeta = (slot, filePath) => {
      try {
        const raw = fs.readFileSync(filePath, 'utf8');
        const data = JSON.parse(raw);
        const stat = fs.statSync(filePath);
        const players = Array.isArray(data.players) ? data.players : [];
        return {
          slot,
          campaignTitle: data.campaign?.title || 'Unbenanntes Abenteuer',
          heroCount: players.length,
          heroNames: players.map((p) => p.name).filter(Boolean),
          savedAt: data.savedAt || stat.mtimeMs,
          active: slot === this.activeSlot
        };
      } catch {
        return null;
      }
    };

    if (this.savePath && fs.existsSync(this.savePath)) {
      const meta = readMeta('default', this.savePath);
      if (meta) slots.push(meta);
    }

    if (this.savesDir && fs.existsSync(this.savesDir)) {
      const files = fs.readdirSync(this.savesDir).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        const slot = file.slice(0, -5);
        if (slot === 'default') continue;
        const meta = readMeta(slot, path.join(this.savesDir, file));
        if (meta) slots.push(meta);
      }
    }

    slots.sort((a, b) => {
      if (a.slot === 'default') return -1;
      if (b.slot === 'default') return 1;
      return (b.savedAt || 0) - (a.savedAt || 0);
    });
    return slots;
  }

  saveToSlot(slotName) {
    const slot = this._sanitizeSlot(slotName);
    const targetPath = this._getSlotPath(slot);
    const payload = this._buildSavePayload();
    this._writePayloadAtomic(targetPath, payload);
    this.logEvent('system', `💾 Spielstand im Slot „${slot}“ gespeichert.`);
    return { ok: true, slot, savedAt: payload.savedAt, activeSlot: this.activeSlot };
  }

  loadFromSlot(slotName, hostId) {
    const slot = this._sanitizeSlot(slotName);
    const targetPath = this._getSlotPath(slot);
    if (!fs.existsSync(targetPath)) {
      throw new Error(`Speicherstand '${slot}' nicht gefunden.`);
    }
    if (this._saveTimer) {
      this._writePayloadAtomic(this._getSlotPath(this.activeSlot), this._buildSavePayload());
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    const draft = this._readSlotDraft(targetPath);
    if (!draft) {
      throw new Error(`Speicherstand '${slot}' konnte nicht gelesen werden.`);
    }
    if (hostId && draft.worldHost && draft.worldHost.playerId !== hostId)
      throw new Error('Dieser Spielstand hat eine andere Spielleitung.');
    this._writePayloadAtomic(this.savePath + '.active', slot);
    Object.assign(this, draft);
    this.activeSlot = slot;
    this._activateWorld();
    this.logEvent('system', `📂 Spielstand „${slot}“ geladen.`);
    this.emitState();
    return { ok: true, slot, activeSlot: this.activeSlot, state: this.getFullStateForGM() };
  }

  _activateWorld() {
    // A named copy can have the same revision as its source slot. A response
    // generated before switching slots must never be applied to that copy.
    if (!this.world) return;
    this.worldRevision = crypto.randomUUID();
    const host = this.data?.gmHost || this.gmHost;
    if (this.worldHost && this.worldHost.playerId !== host?.playerId) {
      if (this.data) delete this.data.gmHost;
      else this.gmHost = null;
    }
  }

  deleteSaveSlot(slotName) {
    const slot = this._sanitizeSlot(slotName);
    if (slot === 'default') {
      throw new Error('Der Standard-Spielstand (default) kann nicht gelöscht werden.');
    }
    const targetPath = this._getSlotPath(slot);
    if (!fs.existsSync(targetPath)) {
      throw new Error(`Speicherstand '${slot}' nicht gefunden.`);
    }
    if (this.activeSlot === slot && this.world) throw new Error('Bitte zuerst einen anderen Spielstand laden.');
    if (this.activeSlot === slot) {
      // Future autosaves must never write the deleted adventure over default.
      const fallback = fs.existsSync(this.savePath) ? this._readSlotDraft(this.savePath) : Object.create(GameEngine.prototype);
      if (!fallback) throw new Error('Standard-Spielstand konnte nicht geladen werden.');
      if (!fallback.players) fallback._initEmptyState();
      fs.rmSync(this.savePath + '.active', { force: true });
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
      Object.assign(this, fallback);
      this.activeSlot = 'default';
      this._activateWorld();
    }
    fs.unlinkSync(targetPath);
    this.emitState();
    return { ok: true, deleted: slot, activeSlot: this.activeSlot };
  }

  resetGame({ keepHeroes = false } = {}) {
    if (keepHeroes) this._closeAdventure();
    const resumeHashes = this.resumeHashes;
    const preservedPlayers = keepHeroes ? Array.from(this.players.values()) : [];
    const preservedBestiary = this.bestiary;
    const preservedVisuals = this.visuals;
    const preservedBook = this.book;
    const preservedChronicle = keepHeroes ? [...this.chronicle] : [];
    this._initEmptyState();

    if (keepHeroes && preservedPlayers.length > 0) {
      this.resumeHashes = resumeHashes;
      this.chronicle = preservedChronicle;
      this.bestiary = preservedBestiary;
      this.visuals = preservedVisuals;
      this.book = preservedBook;
      for (const p of preservedPlayers) {
        p.hp = p.maxHp;
        if (p.spellSlots) {
          p.spellSlots.current = p.spellSlots.max;
        }
        p.conditions = [];
        p.pendingAction = null;
        p.pendingActionAt = null;
        p.pendingRoll = null;
        p.lastRoll = null;
        p.whispers = [];
        this.players.set(p.id, p);
      }
      this.logEvent(
        'system',
        `🔄 Neues Abenteuer gestartet – ${preservedPlayers.length} Held(en) bleiben erhalten und wurden vollständig ausgeruht!`
      );
    }

    this.emitState();
    this.scheduleSave();
  }

  // A new adventure clears scenes and recap. Keep their outcome in the chronicle first,
  // unless the game master has just recorded it.
  _closeAdventure() {
    const last = this.narrationHistory.at(-1);
    if (!last || !this.players.size) return;
    const title = this.campaign.title.toLowerCase();
    const recorded = this.chronicle.some((c) => c.completedAt >= last.timestamp ||
      (c.title.toLowerCase() === title && c.completedAt >= this.narrationHistory[0].timestamp));
    if (recorded) return;
    this.recordChronicle({ summary: this.storyRecap()?.text });
  }

  logEvent(type, text, meta = {}) {
    const entry = {
      id: makeId('log'),
      type,
      text,
      meta,
      timestamp: Date.now()
    };
    this.activityLog.unshift(entry);
    if (this.activityLog.length > 40) {
      this.activityLog.length = 40;
    }
    return entry;
  }

  emitState() {
    this.emit('state_changed', this.getPublicState());
  }

  joinOrReconnectPlayer({ playerId, name, classId, raceId = 'mensch', backstory = '' }) {
    if (playerId && this.players.has(playerId)) {
      const existing = this.players.get(playerId);
      existing.connected = true;
      if (name && name.trim()) existing.name = name.trim().slice(0, 28);
      if (typeof backstory === 'string' && backstory.trim()) {
        existing.backstory = backstory.trim().slice(0, 600);
      }
      this.emitState();
      this.emit('player_updated', existing);
      this.scheduleSave();
      return existing;
    }

    const cleanName = (name || '').trim().slice(0, 28);
    if (!cleanName) {
      throw new Error('Bitte gib einen Heldennamen ein.');
    }

    const cls = DND_CLASSES[classId];
    if (!cls) {
      throw new Error(`Unbekannte Klasse: ${classId}`);
    }

    const race = DND_RACES[raceId] || DND_RACES.mensch;
    const stats = {};
    for (const key of STAT_KEYS) {
      stats[key] = (cls.baseStats[key] ?? 10) + (race.bonuses[key] ?? 0);
    }
    const modifiers = computeModifiers(stats);
    const maxHp = Math.max(6, cls.hitDie + modifiers.KON + (race.id === 'zwerg' ? 1 : 0));
    const ac = computeAc(cls, modifiers);
    const level = 1;
    const xpToNextLevel = getXpThreshold(level);

    const id = playerId || makeId('hero');
    const player = {
      id,
      name: cleanName,
      raceId: race.id,
      raceName: race.name,
      raceIcon: race.icon,
      raceTrait: `${race.traitName}: ${race.traitDesc}`,
      classId: cls.id,
      className: cls.name,
      icon: cls.icon,
      backstory: typeof backstory === 'string' ? backstory.trim().slice(0, 600) : '',
      level,
      xp: 0,
      xpToNextLevel,
      pendingLevelUp: false,
      hitDie: cls.hitDie,
      hp: maxHp,
      maxHp,
      ac,
      proficiencyBonus: getProficiencyBonus(level),
      stats,
      modifiers,
      maxInventory: computeMaxInventory(modifiers),
      equipped: { weapon: null, armor: null, trinket: null },
      proficientSkills: [...cls.proficientSkills],
      weapons: cls.weapons.map((w) => ({ ...w })),
      spellSlots: cls.spellcasting
        ? { current: cls.spellcasting.slotsMax, max: cls.spellcasting.slotsMax }
        : null,
      cantrips: cls.spellcasting ? [...cls.spellcasting.cantrips] : [],
      spells: cls.spellcasting ? [...cls.spellcasting.spells] : [],
      ability: { ...cls.ability },
      inventory: [...cls.startingInventory],
      gold: cls.startingGold,
      conditions: [],
      pendingAction: null,
      pendingActionAt: null,
      pendingRoll: null,
      lastRoll: null,
      whispers: [],
      connected: true,
      paused: false
    };

    autoFillEquipmentSlots(player);
    player.ac = computeEquippedAc(cls, modifiers, player.equipped);

    const midAdventure = this.campaign.status !== 'lobby';
    this.players.set(id, player);
    syncWorldHeroes(this);
    if (midAdventure) {
      this.logEvent(
        'join',
        `✨ NEUER HELD (Drop-In mitten im Abenteuer): ${player.icon} ${player.name} (${player.raceName} · ${player.className}) ist zur Gruppe gestoßen!`
      );
    } else {
      this.logEvent(
        'join',
        `${player.icon} ${player.name} (${player.raceName} · ${player.className}) ist der Gruppe beigetreten.`
      );
    }
    this.emitState();
    this.emit('player_joined', {
      playerId: player.id,
      name: player.name,
      className: player.className,
      raceName: player.raceName,
      raceIcon: player.raceIcon,
      icon: player.icon,
      midAdventure
    });
    this.scheduleSave();
    return player;
  }

  updateBackstory(playerId, backstory) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    p.backstory = String(backstory || '').trim().slice(0, 600);
    this.logEvent('update', `📜 ${p.icon} ${p.name} hat die Hintergrundgeschichte aktualisiert.`);
    this.emit('player_updated', p);
    this.emitState();
    this.scheduleSave();
    return p;
  }

  editCharacter(playerId, { name, raceId, icon, backstory, diceStyle } = {}) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');

    const changes = [];
    if (diceStyle) {
      const {color,cut} = diceStyle;
      if (!['gold','ruby','jade','ice','amethyst','ember'].includes(color) ||
          !['classic','crystal','stars'].includes(cut)) throw new Error('Unbekanntes Würfeldesign.');
      if (p.diceStyle?.color !== color || p.diceStyle?.cut !== cut) {
        p.diceStyle = {color,cut};
        changes.push('Würfeldesign');
      }
    }
    if (typeof name === 'string' && name.trim()) {
      const cleanName = name.trim().slice(0, 28);
      if (cleanName !== p.name) {
        p.name = cleanName;
        changes.push(`Name → ${p.name}`);
      }
    }

    if (typeof icon === 'string' && icon.trim()) {
      const cleanIcon = icon.trim().slice(0, 8);
      if (cleanIcon !== p.icon) {
        p.icon = cleanIcon;
        changes.push(`Icon → ${p.icon}`);
      }
    }

    if (typeof backstory === 'string') {
      const cleanBackstory = backstory.trim().slice(0, 600);
      if (cleanBackstory !== p.backstory) {
        p.backstory = cleanBackstory;
        changes.push('Backstory aktualisiert');
      }
    }

    if (typeof raceId === 'string' && raceId && raceId !== p.raceId) {
      const newRace = DND_RACES[raceId];
      if (!newRace) {
        throw new Error(`Unbekanntes Volk: ${raceId}`);
      }
      const oldRace = DND_RACES[p.raceId] || DND_RACES.mensch;
      const oldBonuses = appliedRaceBonuses(p);
      const oldKonMod = p.modifiers?.KON ?? getModifier(p.stats?.KON ?? 10);
      const cls = DND_CLASSES[p.classId];
      const oldComputedAc = cls ? computeEquippedAc(cls, p.modifiers, p.equipped) : p.ac;
      const acExtraBonus = Math.max(0, (p.ac ?? oldComputedAc) - oldComputedAc);

      for (const key of STAT_KEYS) {
        const base = (p.stats[key] ?? 10) - (oldBonuses[key] ?? 0) + (newRace.bonuses[key] ?? 0);
        p.stats[key] = Math.max(6, Math.min(20, base));
      }
      p.modifiers = computeModifiers(p.stats);
      p.maxInventory = computeMaxInventory(p.modifiers);

      const level = Math.max(1, p.level || 1);
      const konDelta = (p.modifiers.KON - oldKonMod) * level;
      const dwarfDelta = ((newRace.id === 'zwerg' ? 1 : 0) - (oldRace.id === 'zwerg' ? 1 : 0)) * level;
      const hpDelta = konDelta + dwarfDelta;
      if (hpDelta !== 0) {
        p.maxHp = Math.max(6, p.maxHp + hpDelta);
        if (p.hp > 0) {
          p.hp = Math.max(1, Math.min(p.maxHp, p.hp + hpDelta));
        }
      }

      if (cls) {
        p.ac = Math.min(20, computeEquippedAc(cls, p.modifiers, p.equipped) + acExtraBonus);
      }

      p.raceId = newRace.id;
      p.raceName = newRace.name;
      p.raceIcon = newRace.icon;
      p.raceTrait = `${newRace.traitName}: ${newRace.traitDesc}`;
      changes.push(`Volk → ${newRace.icon} ${newRace.name}`);
    }

    if (changes.length > 0) {
      this.logEvent('update', `✏️ ${p.icon} ${p.name}: ${changes.join(', ')}`);
      this.emit('player_updated', p);
      this.emitState();
      this.scheduleSave();
    }
    return p;
  }

  manageShop({ action = 'open', name, greeting, items, customItems } = {}) {
    if (action === 'close') {
      this.shop.open = false;
      this.logEvent('shop', `🛒 ${this.shop.name} hat seinen Stand geschlossen.`);
      this.emit('shop_updated', this.shop);
      this.emitState();
      this.scheduleSave();
      return this.shop;
    }

    if (action !== 'open') {
      throw new Error(`Unbekannte Shop-Aktion: ${action}. Erlaubt: 'open' oder 'close'.`);
    }

    const provided = Array.isArray(items) && items.length > 0
      ? items
      : Array.isArray(customItems) && customItems.length > 0
        ? customItems
        : null;

    const shopItems = provided
      ? provided.map((item, idx) => ({
          id: item.id || `custom_${idx + 1}`,
          name: String(item.name || 'Gegenstand').trim(),
          category: item.category || 'ausruestung',
          price: Math.max(1, Math.round(Number(item.price) || 10)),
          description: String(item.description || '').trim(),
          ...(item.weapon ? { weapon: { ...item.weapon } } : {}),
          ...(typeof item.acBonus === 'number' ? { acBonus: item.acBonus } : {})
        }))
      : SHOP_CATALOG.map((item) => ({
          ...item,
          ...(item.weapon ? { weapon: { ...item.weapon } } : {})
        }));

    this.shop = {
      open: true,
      name: (name && String(name).trim()) || this.shop.name || 'Wandernder Händler',
      greeting:
        greeting !== undefined
          ? String(greeting).trim()
          : 'Willkommen, tapfere Helden! Schaut euch meine feinsten Waren an.',
      items: shopItems
    };

    this.logEvent('shop', `🛒 ${this.shop.name} hat geöffnet! (${shopItems.length} Waren)`);
    this.emit('shop_updated', this.shop);
    this.emitState();
    this.scheduleSave();
    return this.shop;
  }

  buyShopItem(playerId, itemId) {
    if (!this.shop.open) {
      throw new Error('Der Händler hat derzeit geschlossen.');
    }
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');

    const item = this.shop.items.find((i) => i.id === itemId);
    if (!item) throw new Error(`Gegenstand '${itemId}' ist nicht im Angebot.`);

    if (p.gold < item.price) {
      throw new Error(`Nicht genug Gold! Benötigt: ${item.price} Gold, vorhanden: ${p.gold} Gold.`);
    }

    const maxInv = p.maxInventory || computeMaxInventory(p.modifiers);
    if (p.inventory.length >= maxInv) {
      throw new Error(
        `Rucksack ist voll (${p.inventory.length}/${maxInv} Plätze)! Verkaufe oder lege zuerst einen Gegenstand ab.`
      );
    }

    p.gold -= item.price;
    p.inventory.push(item.name);

    if (item.weapon && !p.weapons.some((w) => w.name.toLowerCase() === item.weapon.name.toLowerCase())) {
      p.weapons.push({ ...item.weapon });
    }

    const details = getItemDetails(item.name);
    const slot = item.slot || details.slot;
    if (!p.equipped) {
      p.equipped = { weapon: null, armor: null, trinket: null };
    }
    if (slot && !p.equipped[slot]) {
      p.equipped[slot] = item.name;
      const cls = DND_CLASSES[p.classId];
      if (cls) {
        p.ac = computeEquippedAc(cls, p.modifiers, p.equipped);
      }
    }

    this.logEvent('shop', `🛒 ${p.icon} ${p.name} kauft ${item.name} für ${item.price} Gold.`);

    const payload = {
      playerId: p.id,
      playerName: p.name,
      item,
      remainingGold: p.gold
    };
    this.emit('shop_purchase', payload);
    this.emit('player_updated', p);
    this.emitState();
    this.scheduleSave();
    return { ...payload, player: p };
  }

  equipItem(playerId, itemName) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    const target = String(itemName || '').trim();
    if (!target) throw new Error('Kein Gegenstand angegeben.');

    const matchedName = p.inventory.find((i) => i.toLowerCase() === target.toLowerCase());
    if (!matchedName) {
      throw new Error(`Gegenstand '${target}' nicht im Inventar gefunden.`);
    }

    const details = getItemDetails(matchedName);
    if (!details.slot) {
      throw new Error(`'${matchedName}' kann nicht ausgerüstet werden.`);
    }

    if (!p.equipped) {
      p.equipped = { weapon: null, armor: null, trinket: null };
    }
    p.equipped[details.slot] = matchedName;

    const cls = DND_CLASSES[p.classId];
    if (cls) {
      p.ac = computeEquippedAc(cls, p.modifiers, p.equipped);
    }

    if (details.slot === 'weapon') {
      const wIdx = p.weapons.findIndex((w) => w.name.toLowerCase() === matchedName.toLowerCase());
      if (wIdx > 0) {
        const [w] = p.weapons.splice(wIdx, 1);
        p.weapons.unshift(w);
      } else if (wIdx === -1) {
        p.weapons.unshift({
          name: matchedName,
          dice: details.damageDice || '1d6',
          stat: details.damageStat || 'STR',
          type: details.damageType || 'Hieb'
        });
      }
    }

    this.logEvent('equip', `⚔️ ${p.icon} ${p.name} rüstet ${matchedName} aus.`);
    this.emit('player_updated', p);
    this.emitState();
    this.scheduleSave();
    return p;
  }

  dropItem(playerId, itemName) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    const target = String(itemName || '').trim();
    if (!target) throw new Error('Kein Gegenstand angegeben.');

    const idx = p.inventory.findIndex((i) => i.toLowerCase() === target.toLowerCase());
    if (idx === -1) {
      throw new Error(`Gegenstand '${target}' nicht im Inventar gefunden.`);
    }

    const [removed] = p.inventory.splice(idx, 1);
    const stillHasCopy = p.inventory.some((i) => i.toLowerCase() === removed.toLowerCase());

    if (!stillHasCopy && p.equipped) {
      let unequipped = false;
      for (const slotKey of ['weapon', 'armor', 'trinket']) {
        if (p.equipped[slotKey] && p.equipped[slotKey].toLowerCase() === removed.toLowerCase()) {
          p.equipped[slotKey] = null;
          unequipped = true;
        }
      }
      if (unequipped) {
        const cls = DND_CLASSES[p.classId];
        if (cls) {
          p.ac = computeEquippedAc(cls, p.modifiers, p.equipped);
        }
      }
    }

    this.logEvent('item', `🗑️ ${p.icon} ${p.name} legt ${removed} ab.`);
    const payload = {
      playerId: p.id,
      playerName: p.name,
      itemName: removed
    };
    this.emit('item_dropped', payload);
    this.emit('player_updated', p);
    this.emitState();
    this.scheduleSave();
    return { ...payload, player: p };
  }

  sellItem(playerId, itemName) {
    if (!this.shop.open) {
      throw new Error('Der Händler hat derzeit geschlossen – du kannst gerade nichts verkaufen.');
    }
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    const target = String(itemName || '').trim();
    if (!target) throw new Error('Kein Gegenstand angegeben.');

    const idx = p.inventory.findIndex((i) => i.toLowerCase() === target.toLowerCase());
    if (idx === -1) {
      throw new Error(`Gegenstand '${target}' nicht im Inventar gefunden.`);
    }

    const [sold] = p.inventory.splice(idx, 1);
    const details = getItemDetails(sold);
    const sellPrice = Math.max(1, details.sellPrice || Math.floor((details.price || 10) * 0.5));

    const stillHasCopy = p.inventory.some((i) => i.toLowerCase() === sold.toLowerCase());
    if (!stillHasCopy && p.equipped) {
      let unequipped = false;
      for (const slotKey of ['weapon', 'armor', 'trinket']) {
        if (p.equipped[slotKey] && p.equipped[slotKey].toLowerCase() === sold.toLowerCase()) {
          p.equipped[slotKey] = null;
          unequipped = true;
        }
      }
      if (unequipped) {
        const cls = DND_CLASSES[p.classId];
        if (cls) {
          p.ac = computeEquippedAc(cls, p.modifiers, p.equipped);
        }
      }
    }

    p.gold += sellPrice;
    this.logEvent('shop', `💰 ${p.icon} ${p.name} verkauft ${sold} für +${sellPrice} Gold!`);

    const payload = {
      playerId: p.id,
      playerName: p.name,
      itemName: sold,
      sellPrice,
      remainingGold: p.gold
    };
    this.emit('shop_sale', payload);
    this.emit('player_updated', p);
    this.emitState();
    this.scheduleSave();
    return { ...payload, player: p };
  }

  useItem(playerId, itemName) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    const target = String(itemName || '').trim();
    if (!target) throw new Error('Kein Gegenstand angegeben.');

    const idx = p.inventory.findIndex((i) => i.toLowerCase() === target.toLowerCase());
    if (idx === -1) {
      throw new Error(`Gegenstand '${target}' nicht im Inventar gefunden.`);
    }

    const foundName = p.inventory[idx];
    const lower = foundName.toLowerCase();

    if (lower === 'heiltrank' || lower === 'starker heiltrank') {
      const isStrong = lower === 'starker heiltrank';
      const diceCount = isStrong ? 4 : 2;
      const flat = isStrong ? 4 : 2;
      const rolls = [];
      for (let i = 0; i < diceCount; i += 1) {
        rolls.push(Math.floor(Math.random() * 4) + 1);
      }
      const total = rolls.reduce((a, b) => a + b, 0) + flat;
      p.hp = Math.min(p.maxHp, p.hp + total);
      p.inventory.splice(idx, 1);

      this.logEvent(
        'item',
        `🧪 ${p.icon} ${p.name} trinkt ${foundName}: +${total} HP (${p.hp}/${p.maxHp} HP).`
      );
      const payload = {
        playerId: p.id,
        playerName: p.name,
        itemName: foundName,
        effect: 'heal',
        rolls,
        total,
        hp: p.hp,
        maxHp: p.maxHp
      };
      this.emit('item_used', payload);
      this.emit('player_updated', p);
      this.emitState();
      this.scheduleSave();
      return { consumed: true, ...payload, player: p };
    }

    if (lower === 'gegengift') {
      const beforeCount = p.conditions.length;
      p.conditions = p.conditions.filter((c) => !/gift/i.test(c));
      const cured = beforeCount - p.conditions.length;
      p.inventory.splice(idx, 1);

      this.logEvent(
        'item',
        `🧪 ${p.icon} ${p.name} nutzt Gegengift${cured > 0 ? ' und heilt die Vergiftung!' : '.'}`
      );
      const payload = {
        playerId: p.id,
        playerName: p.name,
        itemName: foundName,
        effect: 'cure',
        rolls: [],
        total: cured,
        hp: p.hp,
        maxHp: p.maxHp
      };
      this.emit('item_used', payload);
      this.emit('player_updated', p);
      this.emitState();
      this.scheduleSave();
      return { consumed: true, ...payload, player: p };
    }

    return {
      consumed: false,
      hint: 'Nutze diesen Gegenstand über das Aktionsfeld.',
      player: p
    };
  }

  recordChronicle({ title, setting, summary, defeatedBosses = [] } = {}) {
    const cleanTitle = (title && String(title).trim()) || this.campaign.title || 'Unbenanntes Abenteuer';
    const cleanSetting = (setting && String(setting).trim()) || this.campaign.setting || 'D&D 5e Fantasy';
    const cleanSummary =
      (summary && String(summary).trim()) || `Das Abenteuer „${cleanTitle}“ wurde erfolgreich gemeistert.`;
    const heroes = Array.from(this.players.values()).map(
      (p) => `${p.icon} ${p.name} (St. ${p.level} ${p.className})`
    );
    const bosses = Array.isArray(defeatedBosses)
      ? defeatedBosses.map((b) => String(b).trim()).filter(Boolean)
      : [];

    const now = Date.now();
    const existingIdx = this.chronicle.findIndex(
      (c) =>
        c.title.toLowerCase() === cleanTitle.toLowerCase() &&
        now - (c.completedAt || 0) < 10 * 60 * 1000
    );

    const entry = {
      id: existingIdx !== -1 ? this.chronicle[existingIdx].id : makeId('chr'),
      title: cleanTitle,
      setting: cleanSetting,
      summary: cleanSummary,
      heroes,
      defeatedBosses: bosses,
      completedAt: now
    };

    if (existingIdx !== -1) {
      this.chronicle[existingIdx] = entry;
    } else {
      this.chronicle.push(entry);
      if (this.chronicle.length > 100) {
        this.chronicle.shift();
      }
    }

    this.logEvent('chronicle', `📜 Abenteuer in der Chronik verewigt: „${cleanTitle}“`);
    this.emitState();
    this.scheduleSave();
    return entry;
  }

  setPlayerConnected(playerId, connected) {
    const p = this.players.get(playerId);
    if (!p) return;
    if (p.connected === connected) return;
    p.connected = connected;
    this.emitState();
    this.emit('player_connection_changed', { playerId: p.id, connected });
    this.scheduleSave();
  }

  pausePlayer(playerId, paused) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    const nextPaused = Boolean(paused);
    if (p.paused !== nextPaused) {
      p.paused = nextPaused;
      if (nextPaused) {
        this.logEvent('pause', `⏸️ ${p.icon} ${p.name} pausiert vorübergehend (Drop-Out).`);
      } else {
        this.logEvent('pause', `▶️ ${p.icon} ${p.name} ist zurück im Abenteuer!`);
      }
      this.emit('player_paused', { playerId: p.id, name: p.name, paused: p.paused });
      this.emit('player_updated', p);
      this.emitState();
      this.scheduleSave();
    }
    return p;
  }

  // Any player may set an absent hero aside, so a lost phone cannot block the group forever.
  pauseAbsentPlayer(byId, targetId) {
    const target = this.players.get(targetId);
    if (!this.players.has(byId) || !target) throw new Error('Spieler nicht gefunden.');
    if (target.connected) throw new Error(`${target.name} ist online und kann selbst pausieren.`);
    return this.pausePlayer(targetId, true);
  }

  leavePlayer(playerId) {
    const p = this.players.get(playerId);
    if (!p) return null;
    this.players.delete(playerId);
    syncWorldHeroes(this);
    this.logEvent('leave', `🚪 ${p.icon} ${p.name} (${p.className}) hat die Gruppe verlassen (Drop-Out).`);
    this.emit('player_left', {
      playerId: p.id,
      name: p.name,
      className: p.className,
      icon: p.icon
    });
    this.emitState();
    this.scheduleSave();
    return p;
  }

  removePlayer(playerId) {
    return this.leavePlayer(playerId) !== null;
  }

  postChat(playerId, {text, id}, gm = false) {
    const player = this.players.get(playerId);
    if (!gm && !player) throw new Error('Bitte zuerst mit einem Helden beitreten.');
    if (typeof text !== 'string' || !text.trim() || text.length > 500 ||
        typeof id !== 'string' || !/^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
      throw new Error('Bitte eine Nachricht mit bis zu 500 Zeichen eingeben.');
    }
    const author = gm ? 'gm' : player.id;
    const previous = this.chat.find(m => m.id === id && m.author === author);
    if (previous) return previous;
    const now = Date.now();
    if (this.chat.filter(m => m.author === author && now-m.at < 10000).length >= 8)
      throw new Error('Bitte kurz warten und erneut senden.');
    const message = {id, author, name:gm ? 'Spielleitung' : player.name, text:text.trim(), at:now};
    this.chat = [...this.chat, message].slice(-80);
    this.emitState();
    this.scheduleSave();
    return message;
  }

  submitAction(playerId, actionText) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    const text = (actionText || '').trim();
    if (text.length > 400) throw new Error('Bitte kürze deine Aktion auf 400 Zeichen.');
    if (!text) throw new Error('Bitte gib eine Aktion ein.');

    if (this.world && p.pendingAction && p.pendingAction!==text) this.worldRevision=crypto.randomUUID();
    p.paused = false;
    p.pendingAction = text;
    p.pendingActionAt = Date.now();
    this.logEvent('action', `${p.icon} ${p.name} hat eine Aktion eingereicht.`);
    this.emitState();
    this.emit('action_submitted', { playerId: p.id, playerName: p.name, action: text });
    this.scheduleSave();
    return p;
  }

  askQuestion(playerId, text) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    const cleanText = (text || '').trim().slice(0, 300);
    if (!cleanText) throw new Error('Bitte gib eine Frage ein.');

    const question = {
      id: makeId('q'),
      playerId: p.id,
      playerName: p.name,
      playerIcon: p.icon,
      text: cleanText,
      answer: null,
      isPrivate: true,
      askedAt: Date.now(),
      answeredAt: null
    };

    this.questions.push(question);
    // Keep pending questions, even when the answer history is full.
    const oldest = this.questions.findIndex(q => q.answer !== null);
    if (this.questions.length > 25 && oldest >= 0) this.questions.splice(oldest,1);
    this.emit('question_asked', question);
    this.emitState();
    this.scheduleSave();
    return question;
  }

  answerQuestion({ questionId, answer, suggestedOptions } = {}) {
    const cleanAnswer = String(answer || '').trim();
    if (!cleanAnswer) throw new Error('Bitte gib eine Antwort ein.');

    let question = null;
    if (questionId) {
      question = this.questions.find((q) => q.id === questionId);
      if (!question) throw new Error(`Frage '${questionId}' nicht gefunden.`);
    } else {
      question = this.questions.find((q) => q.answer === null);
      if (!question) throw new Error('Keine offene Frage vorhanden.');
    }

    question.answer = cleanAnswer;
    question.isPrivate = true;
    question.answeredAt = Date.now();
    if (Array.isArray(suggestedOptions)) {
      question.suggestedOptions = suggestedOptions.map(s => String(s || '').trim()).filter(Boolean).slice(0,5);
      question.forScene = this.narrationHistory.at(-1)?.id || 'lobby';
    }
    const payload = {...question, speak:false};
    this.emit('question_answered', payload);
    this.emitState();
    this.scheduleSave();
    return payload;
  }

  clearPendingActions() {
    for (const p of this.players.values()) {
      p.pendingAction = null;
      p.pendingActionAt = null;
    }
  }

  // Heroes the story still has to wait for: no action yet, or an open roll.
  missingPlayers() {
    return Array.from(this.players.values()).filter(p =>
      isAwaited(p) && (p.pendingAction === null || p.pendingRoll !== null));
  }

  _assertTurnComplete() {
    if (['lobby','ended'].includes(this.campaign.status) || !this.narrationHistory.length) return;
    const missing = this.missingPlayers();
    if (!missing.length) return;
    const names = missing.map(p => p.name + (p.pendingRoll ? ' (Würfelprobe offen)' : '')).join(', ');
    throw Object.assign(new Error(
      `Szene nicht geändert. Es fehlen noch: ${names}. Erzähle erst weiter, wenn alle eingereicht und gewürfelt haben.`
    ), {code:'WAITING'});
  }

  setCampaign({ title, setting, act, status }) {
    if (title !== undefined) this.campaign.title = title;
    if (setting !== undefined) this.campaign.setting = setting;
    if (act !== undefined) this.campaign.act = act;
    if (status !== undefined) this.campaign.status = status;

    if (status === 'ended') {
      const alreadyRecorded = this.chronicle.some(
        (c) => c.title.toLowerCase() === (this.campaign.title || '').toLowerCase()
      );
      if (!alreadyRecorded) {
        this.recordChronicle({
          title: this.campaign.title,
          setting: this.campaign.setting,
          summary: this.storyRecap()?.text || this.scene.description || `Das Abenteuer „${this.campaign.title}“ wurde abgeschlossen.`
        });
        return this.campaign;
      }
    }

    this.emitState();
    this.scheduleSave();
    return this.campaign;
  }

  // One revision per accepted scene or generation step. CloudGame retries this check
  // on the winning snapshot. Locally persist a draft before broadcasting either part.
  _worldCommit(input, operation) {
    const { request_id: key, world_revision: expected } = input;
    if (key !== undefined && (typeof key !== 'string' || !/^[a-zA-Z0-9._:-]{1,120}$/.test(key)))
      throw new Error('Ungültige Vorgangs-ID.');
    const fingerprint = key && crypto.createHash('sha256').update(JSON.stringify(input,(_name,value)=>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])) : value
    )).digest('hex');
    const previous = key && this.worldRequests.find(r => r.key === key);
    if (previous) {
      if (previous.operation !== operation || previous.fingerprint !== fingerprint)
        throw new Error('Vorgangs-ID bereits für einen anderen Inhalt vergeben.');
      if (operation === 'prepare') return {...worldContext(this), worldRevision:this.worldRevision};
      return previous.result;
    }
    if ((expected !== undefined || this.world) && expected !== this.worldRevision)
      throw Object.assign(new Error('Weltstand geändert. Bitte get_game_state neu laden und world_revision übernehmen.'), {code:'STALE_WORLD'});
    const draft = Object.create(this);
    if (operation === 'prepare' && input.stage === 'leadership') {
      if (!this.world) throw new Error('Keine Welt vorhanden.');
      const id = input.data?.player_id;
      if (id !== null && !this.players.has(id)) throw new Error('Unbekannter Held.');
      draft.worldHost = id ? {playerId:id,name:this.players.get(id).name} : {playerId:null,name:'Externe Spielleitung'};
    } else if (operation === 'prepare') {
      prepareWorld(draft, input);
    } else {
      if (this.world && this.questions.some(q=>q.answer===null))
        throw Object.assign(new Error('Bitte zuerst die private Rückfrage beantworten.'),{code:'WAITING'});
      if (!input.skipWaiting) this._assertTurnComplete();
      if (this.world?.stage === 'world') throw new Error('Bitte zuerst die Karte fertigstellen.');
      if (this.world && (!input.title?.trim() || !input.description?.trim())) throw new Error('Titel und Erzählung fehlen.');
      applyWorld(draft, input);
      Object.assign(draft, structuredClone({scene:this.scene, campaign:this.campaign, players:this.players,
        book:this.book, activityLog:this.activityLog}), {narrationHistory:this.narrationHistory.slice()});
    }
    draft.worldRevision = crypto.randomUUID();
    const result = operation === 'prepare'
      ? {...worldContext(draft),worldRevision:draft.worldRevision}
      : draft._narrate(input);
    if (draft.world && !this.world) {
      const host = this.getGmHostInfo();
      draft.worldHost = host ? {playerId:host.playerId,name:host.name} : {playerId:null,name:'Externe Spielleitung'};
    }
    if (key) {
      const receipt = {key,operation,fingerprint};
      if (operation === 'scene') {
        const {id,round,title,artId,illustrate} = result;
        receipt.result = {id,round,title,artId,illustrate};
      }
      draft.worldRequests = [...this.worldRequests.slice(-63),receipt];
    }
    if (this.enablePersistence) this._writePayloadAtomic(this._getSlotPath(this.activeSlot), draft._buildSavePayload());
    Object.assign(this, draft);
    if (operation === 'prepare' && input.stage === 'leadership') {
      if (this.data) delete this.data.gmHost;
      else this.gmHost = null;
    }
    this.emitState();
    if (operation === 'scene') this.emit('narration', this.narrationHistory.at(-1));
    return result;
  }

  prepareWorld(input) { return this._worldCommit(input, 'prepare'); }

  narrate(input) {
    if (this.world || input.map_actions !== undefined || input.elapsed_minutes != null || input.request_id || input.world_revision)
      return this._worldCommit(input, 'scene');
    if (!input.skipWaiting) this._assertTurnComplete();
    const result = this._narrate(input);
    this.emit('narration', this.narrationHistory.at(-1));
    this.emitState();
    this.scheduleSave();
    return result;
  }

  _narrate({ title, description, prologue, recap, mood, speak = true, clearActions = true, status, suggestedOptions, imageUrl, illustrate, notes }) {
    const prevMood = this.scene.mood;
    this.scene.prologue = typeof prologue === 'string' ? prologue.trim() : '';
    if (title) this.scene.title = title;
    if (description) this.scene.description = description;
    if (mood) this.scene.mood = mood;
    const major = illustrate ?? (Boolean(this.scene.prologue) || this.campaign.status === 'lobby' ||
      (prevMood !== this.scene.mood && !['combat','mystery'].includes(this.scene.mood)));
    if (typeof imageUrl === 'string') {
      delete this.scene.artId;
      this.scene.imageUrl = imageUrl.trim() || null;
    } else if (major) {
      this.scene.artId = makeId('scene');
      this.scene.imageUrl = null;
    }
    if (Array.isArray(suggestedOptions)) {
      this.scene.suggestedOptions = suggestedOptions
        .map((s) => String(s || '').trim())
        .filter(Boolean)
        .slice(0, 5);
    } else if (clearActions) {
      this.scene.suggestedOptions = [];
    }
    this.scene.speak = speak;
    this.scene.updatedAt = Date.now();

    if (status) {
      this.campaign.status = status;
    } else if (this.campaign.status === 'lobby') {
      this.campaign.status = 'exploring';
    }

    if (clearActions) {
      this.clearPendingActions();
      // An unanswered roll belongs to the previous scene, never prompt for it later.
      for (const p of this.players.values()) p.pendingRoll = null;
      this.round += 1;
    }

    const entry = {
      id: makeId('nar'),
      artId: this.scene.artId,
      illustrate: Boolean(major && this.scene.artId),
      title: this.scene.title,
      description: this.scene.description,
      prologue: this.scene.prologue,
      mood: this.scene.mood,
      imageUrl: this.scene.imageUrl,
      suggestedOptions: [...this.scene.suggestedOptions],
      speak,
      round: this.round,
      timestamp: this.scene.updatedAt
    };
    const summary = typeof recap === 'string' ? recap.trim().slice(0,900) : '';
    this.narrationHistory.push(summary ? {...entry,recap:summary} : entry);

    const skippedNotes = saveNotes(this, notes);

    this.logEvent('narration', `Spielleiter: „${this.scene.title}“`);

    return skippedNotes.length ? { ...entry, skippedNotes } : entry;
  }

  whisperPlayer(playerId, text) {
    const p = this.players.get(playerId);
    if (!p) throw new Error(`Spieler '${playerId}' nicht gefunden.`);

    const whisper = {
      id: makeId('whisp'),
      text: String(text || '').trim(),
      timestamp: Date.now(),
      read: false
    };
    p.whispers.unshift(whisper);
    if (p.whispers.length > 20) p.whispers.length = 20;

    this.logEvent('whisper', `🤫 Der Spielleiter flüstert ${p.name} etwas Geheimes zu...`);
    this.emit('whisper', { playerId: p.id, whisper });
    this.emitState();
    this.scheduleSave();
    return whisper;
  }

  requestRoll({
    playerId,
    stat,
    skill,
    dice = '1d20',
    dc,
    reason = 'Würfelprobe',
    advantage = 'normal',
    rollType = 'check'
  }) {
    const p = this.players.get(playerId);
    if (!p) throw new Error(`Spieler '${playerId}' nicht gefunden.`);

    const parsed = parseDiceExpression(dice);

    let upperStat = stat ? String(stat).toUpperCase() : null;
    if (!upperStat && skill && SKILLS[skill]) {
      upperStat = SKILLS[skill];
    }
    if (upperStat && !STAT_NAMES[upperStat]) {
      throw new Error(`Ungültiges Attribut '${stat}'. Erlaubt: ${STAT_KEYS.join(', ')}.`);
    }

    const isD20Check =
      parsed.count === 1 &&
      parsed.sides === 20 &&
      ['check', 'attack', 'save'].includes(rollType);

    const isProficient = Boolean(
      isD20Check &&
        ((skill && p.proficientSkills.includes(skill)) || rollType === 'attack')
    );

    const statMod = upperStat ? (p.modifiers[upperStat] ?? 0) : 0;
    const profMod = isProficient ? (p.proficiencyBonus ?? getProficiencyBonus(p.level)) : 0;
    const modifier = statMod + profMod + parsed.flatBonus;

    const req = {
      id: makeId('roll'),
      playerId: p.id,
      playerName: p.name,
      stat: upperStat,
      statLabel: upperStat ? STAT_NAMES[upperStat] : null,
      skill: skill || null,
      dice: parsed.dice,
      diceCount: parsed.count,
      diceSides: parsed.sides,
      flatBonus: parsed.flatBonus,
      statMod,
      profMod,
      isProficient,
      modifier,
      dc: typeof dc === 'number' ? dc : null,
      reason,
      advantage: isD20Check ? advantage : 'normal', // 'normal' | 'advantage' | 'disadvantage'
      rollType, // 'check' | 'attack' | 'save' | 'damage' | 'heal'
      requestedAt: Date.now()
    };

    p.pendingRoll = req;
    const label = req.skill
      ? `${req.skill} (${req.stat})`
      : req.statLabel
        ? `${req.statLabel}`
        : req.dice.toUpperCase().replace('D', 'W');
    const dcText = req.dc !== null ? ` (SG ${req.dc})` : '';
    this.logEvent('roll_request', `🎲 ${p.name} würfelt ${label}${dcText}: ${reason}`);
    this.emit('roll_requested', req);
    this.emitState();
    this.scheduleSave();
    return req;
  }

  resolveRoll(playerId, rollId) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    if (!p.pendingRoll) throw new Error('Keine offene Würfelprobe vorhanden.');
    if (rollId && p.pendingRoll.id !== rollId) {
      throw new Error('Diese Würfelprobe ist nicht mehr aktuell.');
    }

    const req = p.pendingRoll;
    const isD20Check =
      req.diceCount === 1 &&
      req.diceSides === 20 &&
      ['check', 'attack', 'save'].includes(req.rollType);

    let rolls = [];
    let natural = 0;
    let total = 0;
    let outcome = 'roll';

    if (isD20Check) {
      const d1 = Math.floor(Math.random() * 20) + 1;
      const d2 = req.advantage === 'normal' ? null : Math.floor(Math.random() * 20) + 1;
      rolls = d2 !== null ? [d1, d2] : [d1];
      natural = d1;
      if (req.advantage === 'advantage') natural = Math.max(d1, d2);
      if (req.advantage === 'disadvantage') natural = Math.min(d1, d2);
      total = natural + req.modifier;

      if (natural === 20) {
        outcome = 'crit_success';
      } else if (natural === 1) {
        outcome = 'crit_fail';
      } else if (req.dc !== null) {
        outcome = total >= req.dc ? 'success' : 'fail';
      } else {
        outcome = 'roll';
      }
    } else {
      for (let i = 0; i < req.diceCount; i += 1) {
        rolls.push(Math.floor(Math.random() * req.diceSides) + 1);
      }
      natural = rolls.reduce((sum, v) => sum + v, 0);
      total = natural + req.modifier;
      if (req.rollType === 'damage') outcome = 'damage';
      else if (req.rollType === 'heal') outcome = 'heal';
      else outcome = 'roll';
    }

    const result = {
      ...req,
      diceStyle:p.diceStyle,
      rolls,
      natural,
      total,
      outcome,
      resolvedAt: Date.now()
    };

    p.paused = false;
    p.pendingRoll = null;
    p.lastRoll = result;

    const outcomeLabel = {
      crit_success: 'KRITISCHER ERFOLG! 🌟',
      success: 'Erfolg ✅',
      fail: 'Fehlschlag ❌',
      crit_fail: 'KRITISCHER PATZER! 💀',
      damage: `${total} Schaden 💥`,
      heal: `${total} Heilung 💚`,
      roll: `Ergebnis: ${total} 🎲`
    }[outcome];

    const modSign = req.modifier >= 0 ? `+${req.modifier}` : `${req.modifier}`;
    const dcPart = req.dc !== null ? ` gegen SG ${req.dc}` : '';
    this.logEvent(
      'roll_result',
      `🎲 ${p.name} würfelt ${req.dice.toUpperCase().replace('D', 'W')}: ${natural} (${modSign}) = ${total}${dcPart} → ${outcomeLabel}`,
      { result }
    );

    this.emit('roll_resolved', result);
    this.emitState();
    this.scheduleSave();
    return result;
  }

  awardXp({ amount, playerId, reason = '' }) {
    const amt = Math.round(Number(amount));
    if (!Number.isFinite(amt) || amt <= 0) {
      throw new Error('XP-Betrag muss eine positive Zahl sein.');
    }

    const targets = playerId
      ? [this.players.get(playerId)].filter(Boolean)
      : Array.from(this.players.values());

    if (targets.length === 0) {
      throw new Error(playerId ? `Spieler '${playerId}' nicht gefunden.` : 'Keine Helden in der Gruppe.');
    }

    const newlyReady = [];
    for (const p of targets) {
      const wasReady = p.pendingLevelUp;
      p.xp += amt;
      p.pendingLevelUp = p.xp >= p.xpToNextLevel;
      if (!wasReady && p.pendingLevelUp) {
        newlyReady.push({ playerId: p.id, name: p.name, nextLevel: p.level + 1 });
      }
    }

    const targetLabel = playerId ? targets[0].name : 'die gesamte Gruppe';
    const reasonText = reason ? ` (${reason})` : '';
    this.logEvent('xp', `✨ +${amt} XP für ${targetLabel}${reasonText}!`);

    const payload = {
      amount: amt,
      playerId: playerId || null,
      reason: reason || '',
      newlyReady,
      players: targets.map((p) => ({
        playerId: p.id,
        name: p.name,
        xp: p.xp,
        xpToNextLevel: p.xpToNextLevel,
        pendingLevelUp: p.pendingLevelUp
      }))
    };

    this.emit('xp_awarded', payload);
    this.emitState();
    this.scheduleSave();
    return payload;
  }

  levelUpPlayer(playerId, { statToBoost } = {}) {
    const p = this.players.get(playerId);
    if (!p) throw new Error('Spieler nicht gefunden.');
    if (!p.pendingLevelUp) {
      throw new Error(`${p.name} hat noch nicht genug XP für einen Stufenaufstieg.`);
    }
    const stat = String(statToBoost || '').toUpperCase();
    if (!STAT_KEYS.includes(stat)) {
      throw new Error(`Ungültiges Attribut '${statToBoost}'. Erlaubt: ${STAT_KEYS.join(', ')}.`);
    }

    p.level += 1;
    p.stats[stat] = Math.min(20, (p.stats[stat] ?? 10) + 1);
    p.modifiers = computeModifiers(p.stats);
    p.maxInventory = computeMaxInventory(p.modifiers);
    p.proficiencyBonus = getProficiencyBonus(p.level);

    const cls = DND_CLASSES[p.classId];
    if (cls) {
      const recomputedAc = computeEquippedAc(cls, p.modifiers, p.equipped);
      if (recomputedAc > p.ac) p.ac = recomputedAc;
    }

    const hpGain = Math.max(
      1,
      Math.floor((p.hitDie || 8) / 2) + 1 + p.modifiers.KON + (p.raceId === 'zwerg' ? 1 : 0)
    );
    p.maxHp += hpGain;
    p.hp = Math.min(p.maxHp, p.hp + hpGain);

    if (p.spellSlots) {
      p.spellSlots.max = Math.min(6, p.spellSlots.max + 1);
      p.spellSlots.current = p.spellSlots.max;
    }

    p.xpToNextLevel = getXpThreshold(p.level);
    p.pendingLevelUp = p.xp >= p.xpToNextLevel;

    this.logEvent(
      'level_up',
      `🎉 ${p.icon} ${p.name} erreicht Stufe ${p.level}! (+1 ${STAT_NAMES[stat]}, +${hpGain} Max-HP)`
    );

    const payload = {
      playerId: p.id,
      name: p.name,
      icon: p.icon,
      level: p.level,
      statToBoost: stat,
      statName: STAT_NAMES[stat],
      newStatScore: p.stats[stat],
      newModifier: p.modifiers[stat],
      hpGain,
      maxHp: p.maxHp,
      proficiencyBonus: p.proficiencyBonus
    };

    this.emit('player_leveled_up', payload);
    this.emit('player_updated', p);
    this.emitState();
    this.scheduleSave();
    return payload;
  }

  restParty({ type = 'short', playerId } = {}) {
    if (type !== 'short' && type !== 'long') {
      throw new Error(`Ungültiger Rast-Typ '${type}'. Erlaubt: 'short' oder 'long'.`);
    }

    const targets = playerId
      ? [this.players.get(playerId)].filter(Boolean)
      : Array.from(this.players.values());

    if (targets.length === 0) {
      throw new Error(playerId ? `Spieler '${playerId}' nicht gefunden.` : 'Keine Helden in der Gruppe.');
    }

    const summary = [];
    for (const p of targets) {
      if (type === 'short') {
        const heal = Math.max(2, Math.floor((p.hitDie || 8) / 2) + 1 + (p.modifiers?.KON ?? 0));
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + heal);
        if (p.classId === 'hexenmeister' && p.spellSlots) {
          p.spellSlots.current = p.spellSlots.max;
        }
        summary.push({ playerId: p.id, name: p.name, healed: p.hp - before, hp: p.hp, maxHp: p.maxHp });
      } else {
        const before = p.hp;
        p.hp = p.maxHp;
        if (p.spellSlots) {
          p.spellSlots.current = p.spellSlots.max;
        }
        p.conditions = [];
        summary.push({ playerId: p.id, name: p.name, healed: p.hp - before, hp: p.hp, maxHp: p.maxHp });
      }
      this.emit('player_updated', p);
    }

    const restLabel = type === 'short' ? 'Kurze Rast ⛺' : 'Lange Rast 🌙';
    const who = playerId ? targets[0].name : 'die Gruppe';
    this.logEvent('rest', `${restLabel} für ${who} – Kräfte wurden wiederhergestellt.`);
    this.emitState();
    this.scheduleSave();
    return { type, players: summary };
  }

  updatePlayer({
    playerId,
    hpDelta,
    setHp,
    maxHp,
    ac,
    goldDelta,
    spellSlotDelta,
    xpDelta,
    backstory,
    treasures = [],
    addItems = [],
    removeItems = [],
    addConditions = [],
    removeConditions = []
  }) {
    const p = this.players.get(playerId);
    if (!p) throw new Error(`Spieler '${playerId}' nicht gefunden.`);

    for (const treasure of treasures) {
      if (!treasure.name?.trim() || !treasure.description?.trim()) throw new Error('Name und Beschreibung fehlen.');
      const name = treasure.name.trim();
      if (p.itemLore?.some(it => it.name === name)) continue;
      if (p.inventory.some(it => it.toLowerCase() === name.toLowerCase())) throw new Error('Dieser Name ist bereits im Rucksack.');
    }
    const changes = [];
    if (typeof maxHp === 'number' && maxHp > 0) {
      p.maxHp = Math.round(maxHp);
      if (p.hp > p.maxHp) p.hp = p.maxHp;
    }
    if (typeof setHp === 'number') {
      p.hp = Math.max(0, Math.min(p.maxHp, Math.round(setHp)));
      changes.push(`HP → ${p.hp}/${p.maxHp}`);
    } else if (typeof hpDelta === 'number' && hpDelta !== 0) {
      p.hp = Math.max(0, Math.min(p.maxHp, p.hp + Math.round(hpDelta)));
      changes.push(hpDelta > 0 ? `+${hpDelta} HP` : `${hpDelta} HP`);
    }

    if (typeof ac === 'number' && ac > 0) {
      p.ac = Math.round(ac);
      changes.push(`RK → ${p.ac}`);
    }

    if (typeof goldDelta === 'number' && goldDelta !== 0) {
      p.gold = Math.max(0, p.gold + Math.round(goldDelta));
      changes.push(goldDelta > 0 ? `+${goldDelta} Gold` : `${goldDelta} Gold`);
    }

    if (typeof spellSlotDelta === 'number' && spellSlotDelta !== 0 && p.spellSlots) {
      p.spellSlots.current = Math.max(
        0,
        Math.min(p.spellSlots.max, p.spellSlots.current + Math.round(spellSlotDelta))
      );
      changes.push(`Zauberplätze ${p.spellSlots.current}/${p.spellSlots.max}`);
    }

    if (typeof xpDelta === 'number' && xpDelta !== 0) {
      p.xp = Math.max(0, p.xp + Math.round(xpDelta));
      p.pendingLevelUp = p.xp >= p.xpToNextLevel;
      changes.push(xpDelta > 0 ? `+${xpDelta} XP` : `${xpDelta} XP`);
    }

    if (typeof backstory === 'string') {
      p.backstory = backstory.trim().slice(0, 600);
      changes.push('Hintergrundgeschichte aktualisiert');
    }

    for (const treasure of treasures) {
      const name = treasure.name.trim();
      p.itemLore ??= [];
      if (p.itemLore.some(it => it.name === name)) continue;
      p.itemLore.push({name, description:treasure.description.trim(), artId:makeId('loot'),
        rarity:['common','uncommon','rare','epic','legendary'].includes(treasure.rarity) ? treasure.rarity : 'rare'});
      p.inventory.push(name);
      changes.push('+' + name);
    }
    for (const item of addItems) {
      if (item && item.trim()) {
        p.inventory.push(item.trim());
        changes.push(`+${item.trim()}`);
      }
    }
    for (const item of removeItems) {
      const idx = p.inventory.findIndex((i) => i.toLowerCase() === item.toLowerCase());
      if (idx !== -1) {
        const [removed] = p.inventory.splice(idx, 1);
        changes.push(`-${removed}`);
      }
    }

    for (const cond of addConditions) {
      const c = cond.trim();
      if (c && !p.conditions.includes(c)) {
        p.conditions.push(c);
        changes.push(`Status: ${c}`);
      }
    }
    for (const cond of removeConditions) {
      p.conditions = p.conditions.filter((c) => c.toLowerCase() !== cond.toLowerCase());
    }

    if (changes.length > 0) {
      this.logEvent('update', `${p.icon} ${p.name}: ${changes.join(', ')}`);
    }

    this.emit('player_updated', p);
    this.emitState();
    this.scheduleSave();
    return p;
  }

  // One entry per known kind. Instances remember their own outcome across saves.
  encounter(enemy, kind) {
    if (enemy.artId) return this.bestiary.find(b => b.artId === enemy.artId);
    const name = kind?.trim() || enemy.name.trim();
    let record = this.bestiary.find(b => b.name.toLowerCase() === name.toLowerCase());
    if (!record) {
      record = {name, artId:makeId('foeart'), firstScene:this.scene.title,
        encountered:0, defeated:0};
      this.bestiary.push(record);
    }
    enemy.artId = record.artId;
    record.encountered++;
    record.lastScene = this.scene.title;
    record.maxHp = enemy.maxHp;
    record.ac = enemy.ac;
    if (enemy.description) record.description = enemy.description;
    if (enemy.status === 'besiegt') {
      enemy.counted = true;
      record.defeated++;
    }
    return record;
  }

  artTarget(artId) {
    const target = [this.scene, ...this.bestiary, ...Array.from(this.players.values()).flatMap(p => p.itemLore || [])]
      .find(entry => artId && entry.artId === artId);
    if (!target) throw new Error('Das Motiv gehört nicht mehr zum aktiven Spielstand.');
    return target;
  }

  assertCurrentScene(narrationId) {
    const entry = this.narrationHistory.at(-1);
    if (!entry || entry.id !== narrationId) throw new Error('Die Szene ist inzwischen weitergegangen.');
    return entry;
  }

  illustrateScene(narrationId, imageUrl) {
    const entry = this.assertCurrentScene(narrationId);
    if (this.scene.imageUrl !== imageUrl) {
      // A replacement may be the only other depiction of a hero in this scene.
      if (entry.imageUrl?.startsWith('/api/art/')) {
        entry.previousImages = [...new Set([...(entry.previousImages || []),entry.imageUrl])];
      }
      this.scene.artId = entry.artId = makeId('scene');
      this.scene.imageUrl = entry.imageUrl = imageUrl;
      this.emitState();
      this.scheduleSave();
    }
    return {ok:true,artId:this.scene.artId,imageUrl};
  }

  attachArt(artId, imageUrl) {
    const target = this.artTarget(artId);
    if (target.imageUrl && target.imageUrl !== imageUrl) throw new Error('Dieses Motiv hat bereits ein Bild.');
    target.imageUrl = imageUrl;
    for (const entry of this.narrationHistory) if (entry.artId === artId) entry.imageUrl = imageUrl;
    this.emitState();
    this.scheduleSave();
    return {ok:true,artId,imageUrl};
  }

  manageEnemies({ action, enemyId, name, kind, hp, maxHp, ac = 12, description = '', delta = 0 }) {
    for (const existing of this.enemies) this.encounter(existing);
    if (action === 'clear') {
      this.enemies = [];
      if (this.campaign.status === 'combat') {
        this.campaign.status = 'exploring';
      }
      this.logEvent('combat', '⚔️ Alle Gegner wurden besiegt oder sind geflohen.');
      this.emitState();
      this.scheduleSave();
      return this.enemies;
    }

    if (action === 'add') {
      const enemy = {
        id: enemyId || makeId('foe'),
        name: name || 'Unbekannter Gegner',
        hp: hp ?? maxHp ?? 12,
        maxHp: maxHp ?? hp ?? 12,
        ac,
        description,
        status: 'aktiv'
      };
      if (this.enemies.some(e => e.id === enemy.id)) throw new Error('Gegner-ID schon vergeben.');
      this.encounter(enemy, kind);
      this.enemies.push(enemy);
      this.campaign.status = 'combat';
      this.logEvent('combat', `👹 Gegner erscheint: ${enemy.name} (${enemy.hp} HP, RK ${enemy.ac})`);
      this.emitState();
      this.scheduleSave();
      return enemy;
    }

    const idx = this.enemies.findIndex(
      (e) => enemyId ? e.id === enemyId : name && e.name.toLowerCase() === name.toLowerCase()
    );
    if (idx === -1) {
      throw new Error(`Gegner '${enemyId || name}' nicht gefunden.`);
    }
    const enemy = this.enemies[idx];

    if (action === 'remove') {
      this.enemies.splice(idx, 1);
      this.logEvent('combat', `💀 ${enemy.name} wurde aus dem Kampf entfernt.`);
      if (this.enemies.length === 0 && this.campaign.status === 'combat') {
        this.campaign.status = 'exploring';
      }
      this.emitState();
      this.scheduleSave();
      return { removed: enemy };
    }

    if (action === 'damage' || action === 'heal') {
      const amt = Math.abs(Math.round(delta));
      if (action === 'damage') {
        enemy.hp = Math.max(0, enemy.hp - amt);
        this.logEvent('combat', `💥 ${enemy.name} erleidet ${amt} Schaden (${enemy.hp}/${enemy.maxHp} HP).`);
        if (enemy.hp === 0 && enemy.status !== 'besiegt') {
          if (!enemy.counted) {
            this.encounter(enemy).defeated++;
            enemy.counted = true;
          }
          enemy.status = 'besiegt';
          this.logEvent('combat', `🏆 ${enemy.name} wurde besiegt!`);
        }
      } else {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + amt);
        if (enemy.hp > 0) enemy.status = 'aktiv';
        this.logEvent('combat', `💚 ${enemy.name} heilt ${amt} HP (${enemy.hp}/${enemy.maxHp} HP).`);
      }
      this.emitState();
      this.scheduleSave();
      return enemy;
    }

    throw new Error(`Unbekannte Gegner-Aktion: ${action}`);
  }

  waitForPlayers({ timeoutMs = 45000, mode = 'actions' } = {}) {
    const getActivePlayers = () =>
      Array.from(this.players.values()).filter(isAwaited);

    const getPendingQuestions = () => this.questions.filter((q) => q.answer === null);

    const checkReady = () => {
      const active = getActivePlayers();
      if (active.length === 0) return false;

      if (mode === 'rolls') {
        const stillPending = active.some((p) => p.pendingRoll !== null);
        return !stillPending;
      }
      if (mode === 'actions') {
        return active.every((p) => p.pendingAction !== null);
      }
      return false;
    };

    if ((mode === 'actions' || mode === 'any') && getPendingQuestions().length > 0) {
      return Promise.resolve({
        ready: false,
        timedOut: false,
        event: 'question',
        pendingQuestions: getPendingQuestions(),
        state: this.getFullStateForGM()
      });
    }

    if (mode !== 'any' && checkReady()) {
      return Promise.resolve({ ready: true, timedOut: false, state: this.getFullStateForGM() });
    }

    return new Promise((resolve) => {
      let done = false;
      const cleanup = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.off('action_submitted', onActivity);
        this.off('roll_resolved', onActivity);
        this.off('player_joined', onActivity);
        this.off('question_asked', onQuestion);
        this.off('player_left', onPartyChange);
        this.off('player_paused', onPartyChange);
        this.off('player_connection_changed', onPartyChange);
      };

      const onQuestion = () => {
        if (mode === 'actions' || mode === 'any') {
          cleanup();
          resolve({
            ready: false,
            timedOut: false,
            event: 'question',
            pendingQuestions: getPendingQuestions(),
            state: this.getFullStateForGM()
          });
        }
      };

      const onActivity = () => {
        if (mode === 'any' || checkReady()) {
          cleanup();
          resolve({ ready: true, timedOut: false, state: this.getFullStateForGM() });
        }
      };

      const onPartyChange = () => {
        if (checkReady()) {
          cleanup();
          resolve({ ready: true, timedOut: false, state: this.getFullStateForGM() });
        }
      };

      const timer = setTimeout(() => {
        cleanup();
        resolve({ ready: false, timedOut: true, state: this.getFullStateForGM() });
      }, Math.min(Math.max(timeoutMs, 1000), 120000));

      this.on('action_submitted', onActivity);
      this.on('roll_resolved', onActivity);
      this.on('player_joined', onActivity);
      this.on('question_asked', onQuestion);
      this.on('player_left', onPartyChange);
      this.on('player_paused', onPartyChange);
      this.on('player_connection_changed', onPartyChange);
    });
  }

  getGmHostInfo() {
    const host = this.data?.gmHost || this.gmHost || this.worldHost || null;
    if (!host) return null;
    return {
      playerId: host.playerId,
      name: host.name,
      provider: host.provider || null,
      reserved: Boolean(this.worldHost),
      external: host.playerId === null,
      online: Boolean(this.players.get(host.playerId)?.connected)
    };
  }

  getPublicState() {
    const players = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      raceId: p.raceId,
      raceName: p.raceName,
      raceIcon: p.raceIcon,
      raceTrait: p.raceTrait,
      classId: p.classId,
      className: p.className,
      icon: p.icon,
      level: p.level,
      xp: p.xp,
      xpToNextLevel: p.xpToNextLevel,
      pendingLevelUp: p.pendingLevelUp,
      hp: p.hp,
      maxHp: p.maxHp,
      ac: p.ac,
      proficiencyBonus: p.proficiencyBonus,
      stats: p.stats,
      modifiers: p.modifiers,
      spellSlots: p.spellSlots,
      ability: p.ability,
      inventoryCount: p.inventory.length,
      maxInventory: p.maxInventory || computeMaxInventory(p.modifiers),
      equipped: p.equipped || { weapon: null, armor: null, trinket: null },
      gold: p.gold,
      conditions: p.conditions,
      hasPendingAction: p.pendingAction !== null,
      pendingRoll: p.pendingRoll,
      lastRoll: p.lastRoll,
      whisperCount: p.whispers.length,
      connected: p.connected,
      awaited: isAwaited(p),
      paused: p.paused
    }));


    return {
      world: worldView(this),
      worldRevision:this.worldRevision,
      campaign: this.campaign,
      scene: this.scene,
      shop: this.shop,
      chronicle: this.chronicle,
      bestiary: this.bestiary,
      activeSlot: this.activeSlot,
      gmHost: this.getGmHostInfo(),
      round: this.round,
      players,
      enemies: this.enemies,
      questions: [],
      unansweredQuestionCount: 0,
      chat: this.chat,
      activityLog: this.activityLog.filter(e => !['question','question_answer'].includes(e.type)).slice(0, 15)
    };
  }

  getPlayerState(playerId) {
    const p = this.players.get(playerId);
    if (!p) return null;
    const maxInventory = p.maxInventory || computeMaxInventory(p.modifiers);
    const equipped = p.equipped || { weapon: null, armor: null, trinket: null };
    const questions = this.questions.filter(q => q.playerId === playerId).map(q => ({...q,isPrivate:true}));
    const sceneId = this.narrationHistory.at(-1)?.id || 'lobby';
    const options = questions.filter(q => q.forScene === sceneId && q.suggestedOptions)
      .sort((a,b) => b.answeredAt-a.answeredAt)[0]?.suggestedOptions;
    return {
      world: worldView(this, playerId),
      ...(this.world && this.getGmHostInfo()?.playerId === playerId ? {
        worldConfig:{id:this.world.id,settings:this.world.settings,stage:this.world.stage}
      } : {}),
      player: {
        ...p,
        xpLevelStart: p.level > 1 ? getXpThreshold(p.level - 1) : 0,
        raceBonuses: appliedRaceBonuses(p),
        maxInventory,
        equipped,
        inventoryDetailed: buildDetailedInventory(p)
      },
      campaign: this.campaign,
      scene: options ? {...this.scene,suggestedOptions:options} : this.scene,
      shop: this.shop,
      chronicle: this.chronicle,
      bestiary: this.bestiary,
      activeSlot: this.activeSlot,
      gmHost: this.getGmHostInfo(),
      round: this.round,
      enemies: this.enemies,
      questions,
      chat: this.chat,
      narrationId:this.narrationHistory.at(-1)?.id,
      recapVersion:this.narrationHistory.at(-1)?.recapVersion || 0,
      previousScenes:Math.max(0, this.narrationHistory.length - 1) + this.historyPages.length * 20,
      visuals:this.visuals,
      gallery:gallery(this),
      archivedScenes:this.historyPages.length * 20,
      party: Array.from(this.players.values()).map((o) => ({
        appearance:appearance(o),
        ...(this.getGmHostInfo()?.playerId===playerId && o.appearance ? {look:o.appearance} : {}),
        id: o.id,
        name: o.name,
        raceName: o.raceName,
        raceIcon: o.raceIcon,
        className: o.className,
        icon: o.icon,
        level: o.level,
        ac: o.ac,
        hp: o.hp,
        maxHp: o.maxHp,
        pendingLevelUp: o.pendingLevelUp,
        conditions: o.conditions,
        pendingActionAt:o.pendingActionAt,
        hasPendingRoll: Boolean(o.pendingRoll),
        pendingRollId: o.pendingRoll?.id,
        awaited: isAwaited(o),
        hasPendingAction: o.pendingAction !== null,
        connected: o.connected,
        paused: o.paused
      }))
    };
  }

  // Backfill or correct a recap without narrating again, clearing actions or notifying the party.
  setRecap({activeSlot, narrationId, previous, recap}) {
    const current = this.narrationHistory.at(-1);
    if (!current || activeSlot !== this.activeSlot || current.id !== narrationId ||
        (current.recap ?? null) !== previous) {
      throw new Error('Die Szene oder der Rückblick hat sich geändert. Bitte neu laden.');
    }
    if (typeof recap !== 'string' || recap.length > 900) throw new Error('Maximal 900 Zeichen.');
    const text = recap.trim();
    if (text !== (current.recap || '')) {
      if (text) current.recap = text;
      else delete current.recap;
      current.recapVersion = (current.recapVersion || 0) + 1;
      this.emitState();
      this.scheduleSave();
    }
    return {ok:true,narrationId,round:this.round};
  }

  // Only public narration is eligible. Never derive a recap from GM state, player
  // actions, questions, private suggestions, chat, or activity logs.
  storyRecap() {
    const scenes = this.narrationHistory;
    if (!scenes.length) return null;
    const latest = scenes.at(-1);
    if (latest.recap) return {text:latest.recap, excerpts:false};
    const lastSummary = scenes.findLastIndex(e => e.recap);
    const recent = scenes.slice(lastSummary+1);
    const picks = recent.length <= 4 ? recent :
      [recent[0], recent[Math.floor(recent.length/2)], ...recent.slice(-2)];
    const parts = new Set();
    if (lastSummary >= 0) parts.add(scenes[lastSummary].recap);
    const sentences = new Intl.Segmenter('de',{granularity:'sentence'});
    for (const scene of picks) {
      const body = (scene.description || scene.prologue || scene.title || '').trim();
      const lines = Array.from(sentences.segment(body),s => s.segment.trim()).filter(Boolean);
      const sentence = lines.find(s => s.length >= 30 && !s.endsWith('?')) || lines[0];
      if (!sentence) continue;
      const short = sentence.length <= 230 ? sentence : sentence.slice(0,227).replace(/\s+\S*$/,'')+'…';
      parts.add(short);
    }
    return {text:[...parts].join('\n\n'), excerpts:true};
  }

  // Cursor is a count from the start, so newly arriving turns never shift older pages.
  async historyPage(before) {
    const archived = this.historyPages.length * 20;
    const total = archived + this.narrationHistory.length;
    const end = Math.min(Math.max(0,total - 1), Number.isSafeInteger(before) ? Math.max(0,before) : total);
    const start = Math.max(0,end - 20);
    const entries = this.narrationHistory.slice(Math.max(0,start-archived), Math.max(0,end-archived));
    if (start < archived) {
      for (let i = Math.floor((Math.min(end,archived)-1)/20); i >= Math.floor(start/20); i--) {
        const page = await this.store.retrieve(this.historyPages[i]);
        entries.unshift(...page.slice(Math.max(0,start-i*20),Math.min(20,end-i*20)));
      }
    }
    return {
      entries:entries.reverse().map(({recap,...entry}) => entry), before:start, activeSlot:this.activeSlot,
      ...(before == null ? {recap:this.storyRecap()} : {})
    };
  }

  // Compact state for the AI. Older details are found with lookUp.
  getTurnStateForGM({ art = false } = {}) {
    return {...turnState(this, { isAwaited, art }), world:worldContext(this), worldRevision:this.worldRevision};
  }

  lookUp(query) {
    return lookUp(this, query);
  }

  getFullStateForGM() {
    return {
      world: worldContext(this), worldRevision:this.worldRevision,
      mentioned: relevantEntries(this, { actionsOnly: true, limit: 4 }),
      recap:this.narrationHistory.at(-1)?.recap,
      campaign: this.campaign,
      scene: this.scene,
      shop: this.shop,
      chronicle: this.chronicle,
      bestiary: this.bestiary,
      activeSlot: this.activeSlot,
      round: this.round,
      players: Array.from(this.players.values()),
      enemies: this.enemies,
      questions: this.questions,
      pendingQuestions: this.questions.filter((q) => q.answer === null),
      recentLog: this.activityLog.slice(0, 12)
    };
  }
}
