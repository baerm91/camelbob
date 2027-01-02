(() => {
  'use strict';

  // Kurzregeln für die Grundversionen. Würfel und Attribut stehen am Helden.
  const spellEffects = new Map(Object.entries({
    'Gehässiger Spott': '18 m · Misslingt dem Ziel der Weisheitswurf, erleidet es psychischen Schaden und hat Nachteil beim nächsten Angriff bis Ende seines nächsten Zuges.',
    'Kleine Illusion': '9 m · Erzeuge für bis zu 1 Minute ein Geräusch oder das unbewegte Bild eines Gegenstands bis 1,5 m Größe. Berührung verrät das Bild.',
    'Heilige Flamme': '18 m · Bei misslungenem Geschicklichkeitswurf erleidet das Ziel gleißenden Schaden. Deckung hilft beim Wurf nicht.',
    'Führung': 'Berührung · Das Ziel darf einmal 1W4 zu einer Attributsprobe addieren. Konzentration bis 1 Minute.',
    'Dornenpeitsche': '9 m · Bei einem Nahkampf-Zaubertreffer verursachst du Stichschaden. Ein höchstens großes Ziel kannst du bis zu 3 m zu dir ziehen.',
    'Druidenkunst': '9 m · Sage das Wetter für 24 Stunden voraus, öffne eine Blüte, erzeuge ein kleines Naturgeräusch oder entzünde bzw. lösche eine Kerze, Fackel oder ein kleines Lagerfeuer.',
    'Feuerpfeil': '36 m · Fernkampf-Zauberangriff mit Feuerschaden. Brennbare Gegenstände entzünden sich, wenn sie niemand trägt oder hält.',
    'Froststrahl': '18 m · Bei einem Fernkampftreffer erleidet das Ziel Kälteschaden und ist bis zu deinem nächsten Zug 3 m langsamer.',
    'Schauriger Strahl': '36 m · Ein Fernkampf-Zauberangriff trifft ein Wesen mit magischem Energieschaden.',
    'Magierhand': '9 m · Eine schwebende Hand bewegt bis zu 4,5 kg oder öffnet unverschlossene Türen. Sie bleibt 1 Minute und kann nicht angreifen.',
    'Heilendes Wort': 'Bonusaktion · Heile ein sichtbares Wesen auf bis zu 18 m. Wirkt weder auf Untote noch auf Konstrukte.',
    'Person bezaubern': '9 m · Misslingt der Weisheitswurf, hält dich ein Humanoider bis zu 1 Stunde für einen Freund. Schaden durch euch beendet den Zauber. Danach weiß er davon.',
    'Donnerwoge': '4,5-m-Würfel vor dir · Alle darin erleiden Schallschaden und werden 3 m weggestoßen. Erfolgreicher Konstitutionswurf halbiert den Schaden und verhindert den Stoß.',
    'Wunden heilen': 'Berührung · Gib einem Wesen Trefferpunkte zurück, auch dir selbst. Wirkt weder auf Untote noch auf Konstrukte.',
    'Segnen': '9 m · Bis zu drei Wesen addieren 1W4 zu Angriffen und Rettungswürfen. Konzentration bis 1 Minute.',
    'Lenkendes Geschoss': '36 m · Fernkampftreffer verursachen gleißenden Schaden. Der nächste Angriff gegen das Ziel hat bis Ende deines nächsten Zuges Vorteil.',
    'Verstricken': '27 m · Pflanzen machen ein 6-m-Quadrat zu schwierigem Gelände. Wer dort den Stärkewurf verfehlt, ist festgesetzt und kann sich mit einer Stärkeprobe als Aktion befreien. Konzentration bis 1 Minute.',
    'Feenfeuer': '18 m · In einem 6-m-Würfel leuchten Gegenstände und alle Wesen, deren Geschicklichkeitswurf misslingt. Unsichtbarkeit hilft ihnen nicht. Wer sie sieht, greift mit Vorteil an. Konzentration bis 1 Minute.',
    'Göttliches Niederstrecken': 'Nach einem Nahkampfwaffentreffer verursachst du zusätzlichen gleißenden Schaden. Gegen Untote oder Unholde kommt 1W8 hinzu.',
    'Schild des Glaubens': 'Bonusaktion · Ein Wesen in 18 m erhält +2 Rüstungsklasse. Konzentration bis 10 Minuten.',
    'Zeichen des Jägers': 'Bonusaktion · Markiere ein sichtbares Wesen in 27 m. Deine Waffentreffer gegen es verursachen Extraschaden. Du hast Vorteil beim Aufspüren. Konzentration bis 1 Stunde.',
    'Gute Beere': 'Erschaffe bis zu zehn Beeren, die 24 Stunden wirken. Eine Beere zu essen kostet eine Aktion, heilt 1 Trefferpunkt und sättigt für einen Tag.',
    'Mit Tieren sprechen': '10 Minuten lang kannst du Tiere verstehen und mit ihnen reden. Was sie wissen und ob sie helfen, hängt vom Tier ab.',
    'Magisches Geschoss': '36 m · Drei Geschosse treffen sichtbare Wesen automatisch. Verteile sie frei oder bündle sie. Jedes verursacht 1W4+1 Energieschaden.',
    'Brennende Hände': '4,5-m-Kegel · Alle Wesen darin erleiden Feuerschaden. Ein erfolgreicher Geschicklichkeitswurf halbiert ihn.',
    'Schild': 'Reaktion auf einen Treffer oder Magisches Geschoss · Erhöhe deine Rüstungsklasse auch gegen diesen Treffer bis zum Beginn deines nächsten Zuges. Blockt Magisches Geschoss.',
    'Verhexen': 'Bonusaktion · Verfluche ein Wesen in 27 m. Deine Treffer verursachen zusätzlichen nekrotischen Schaden. Das Ziel hat Nachteil auf Proben eines gewählten Attributs. Konzentration bis 1 Stunde.',
    'Höllischer Tadel': 'Reaktion auf Schaden · Der sichtbare Angreifer in 18 m erleidet Feuerschaden. Ein erfolgreicher Geschicklichkeitswurf halbiert ihn.',
    'Rüstung von Agathys': 'Du erhältst 5 temporäre Trefferpunkte für bis zu 1 Stunde. Solange davon welche übrig sind, erleidet jeder, der dich im Nahkampf trifft, 5 Kälteschaden.',
    'Magierüstung': 'Berührung · Ein Wesen ohne Rüstung hat bis zu 8 Stunden eine Grundrüstungsklasse von 13 plus Geschicklichkeitsmodifikator. Anlegen einer Rüstung beendet den Effekt.',
    'Schlaf': '27 m · Verteile 5W8 Trefferpunkte auf Wesen im Umkreis von 6 m, beginnend beim schwächsten. Voll erfasste Wesen schlafen bis zu 1 Minute, bis sie Schaden nehmen oder geweckt werden. Untote und gegen Bezauberung immune Wesen bleiben wach.',
    'Magie entdecken': 'Spüre Magie im Umkreis von 9 m. Mit einer Aktion erkennst du Auren an sichtbaren Wesen und Dingen und erfährst die Magieschule. Konzentration bis 10 Minuten.'
  }));

  function spellRow(name, trick, preview) {
    const effect = spellEffects.get(name.split(' (')[0]) || 'Frag die Spielleitung nach der Wirkung dieses Zaubers.';
    const label = preview ? '<strong>' + escapeHtml(name) + '</strong> · ' + (trick ? 'Zaubertrick' : '1 Platz')
      : '<button type="button" class="spell-pill">' + escapeHtml(name) + ' → Aktion</button>';
    return '<div class="spell-entry">' + label + '<p>' + escapeHtml(effect) + '</p></div>';
  }

  function renderSpellGroup(wrap, list, names, trick, empty = false) {
    wrap.classList.toggle('hidden', !names.length);
    const key = JSON.stringify([names, empty]);
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.innerHTML = names.map(name => spellRow(name, trick, false)).join('');
    for (const [index, button] of list.querySelectorAll('button').entries()) {
      button.disabled = empty;
      button.onclick = () => prefillActionAndSwitch('Ich wirke ' + names[index] + '! ');
    }
  }

  const adventure = window.adventure;
  const STORAGE_KEY = adventure.key('dnd_lite_player_id');
  const SEEN_VERSION_KEY = 'dnd_lite_seen_version';
  const PIN_STORAGE_KEY = 'dnd_room_pin';
  const heroLink = new URLSearchParams(location.hash.slice(1));
  const requestedHero = heroLink.get('hero');
  const requestedKey = heroLink.get('key');
  let resume = /^hero_[a-z0-9]+$/i.test(requestedHero) && /^[\w-]{43}$/.test(requestedKey)
    ? {id:requestedHero, key:requestedKey} : null;
  const STAT_KEYS = ['STR', 'GES', 'KON', 'INT', 'WEI', 'CHA'];

  sessionStorage.removeItem('camelbob.accessRetry');
  localStorage.removeItem(PIN_STORAGE_KEY);
  // Capture magic invite link ?pin=... immediately on load
  (function captureInvitePinFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlPin = (params.get('pin') || '').trim();
      if (urlPin) {
        sessionStorage.setItem(PIN_STORAGE_KEY, urlPin);
        params.delete('pin');
        const qs = params.toString();
        const cleanUrl = window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash;
        window.history.replaceState({}, '', cleanUrl);
      }
    } catch {
      // ignore URL parsing errors
    }
  })();

  function getSavedPin() {
    return (sessionStorage.getItem(PIN_STORAGE_KEY) || '').trim();
  }

  const FANTASY_NAMES = [
    'Lyra', 'Thorin', 'Kaelen', 'Mira', 'Borin', 'Sera',
    'Alaric', 'Freya', 'Dorian', 'Nyx', 'Garrick', 'Elara',
    'Fenris', 'Yara', 'Orin', 'Vesper', 'Talia', 'Ronan'
  ];

  const MOOD_LABELS = {
    tavern: '🍺 Taverne',
    dungeon: '🕯️ Verlies',
    forest: '🌲 Wald',
    combat: '⚔️ Kampf',
    mystery: '🔮 Geheimnis',
    city: '🏰 Stadt',
    boss: '🐉 Bosskampf',
    victory: '🏆 Triumph'
  };

  const ROLL_TYPE_LABELS = {
    check: '🎲 Würfelprobe',
    attack: '⚔️ Angriffswurf',
    save: '🛡️ Rettungswurf',
    damage: '💥 Schadenswurf',
    heal: '💚 Heilungswurf'
  };

  const DEFAULT_AVATAR_ICONS = [
    '🪓', '🎵', '✨', '🌿', '⚔️', '🥋', '🛡️', '🏹',
    '🗡️', '🔥', '👁️', '📖', '🧙', '🧝', '🐉', '🐺'
  ];

  const RARITY_LABELS = {
    common: 'Gewöhnlich',
    uncommon: 'Ungewöhnlich',
    rare: 'Selten',
    epic: 'Episch',
    legendary: 'Legendär'
  };

  const CATEGORY_LABELS = {
    waffe: 'Waffe',
    ruestung: 'Rüstung',
    trank: 'Trank',
    ausruestung: 'Ausrüstung',
    magie: 'Magie'
  };

  // ==================== STATE ====================
  const state = {
    classes: [],
    races: [],
    statNames: {
      STR: 'Stärke',
      GES: 'Geschicklichkeit',
      KON: 'Konstitution',
      INT: 'Intelligenz',
      WEI: 'Weisheit',
      CHA: 'Charisma'
    },
    skills: {},
    backstoryPrompts: [],
    shopCatalog: [],
    itemCatalog: {},
    avatarIcons: [...DEFAULT_AVATAR_ICONS],
    selectedRaceId: 'mensch',
    selectedClassId: null,
    pinRequired: false,
    pendingReconnectWithPin: false,
    playerId: localStorage.getItem(STORAGE_KEY) || null,
    gameState: null, // { player, campaign, scene, round, enemies, party, questions, shop, chronicle }
    activeTab: 'action',
    isEditingAction: false,
    qaExpanded: false,
    chronicleExpanded: false,
    backstoryDirty: false,
    unreadWhispers: 0,
    unreadChat: 0,
    seenWhisperIds: new Set(),
    shopModal: {
      open: false,
      category: 'alle'
    },
    editCharModal: {
      open: false,
      selectedRaceId: 'mensch',
      selectedIcon: '⚔️'
    },
    inspectorModal: {
      open: false,
      item: null,
      source: 'backpack', // 'backpack' | 'shop'
      confirmDrop: false
    },
    changelog: {
      version: null,
      entries: []
    },
    // Roll modal state
    rollModal: {
      open: false,
      rollId: null,
      diceSides: 20,
      rolling: false,
      resolved: false,
      tumbleTimer: null
    },
    // Level-up modal state
    levelUpModal: {
      open: false,
      selectedStat: null
    },
    // Speech recognition state
    speech: {
      supported: false,
      recognition: null,
      listening: false
    }
  };

  // ==================== DOM REFS ====================
  const $ = (id) => document.getElementById(id);

  const els = {
    connBanner: $('conn-banner'),
    connBannerText: $('conn-banner-text'),
    toastContainer: $('toast-container'),
    reconnectScreen: $('reconnect-screen'),
    joinScreen: $('join-screen'),
    playScreen: $('play-screen'),

    // Join screen
    joinWhatsNewBtn: $('join-whats-new-btn'),
    joinVersionTag: $('join-version-tag'),
    roomPinSection: $('room-pin-section'),
    roomPinInput: $('room-pin-input'),
    pinReconnectBtn: $('pin-reconnect-btn'),
    roomPinHint: $('room-pin-hint'),
    heroNameInput: $('hero-name-input'),
    randomNameBtn: $('random-name-btn'),
    raceGrid: $('race-grid'),
    selectedRaceBadge: $('selected-race-badge'),
    raceTraitPreview: $('race-trait-preview'),
    raceTraitName: $('race-trait-name'),
    raceTraitDesc: $('race-trait-desc'),
    classGrid: $('class-grid'),
    selectedClassBadge: $('selected-class-badge'),
    classPreview: $('class-preview'),
    previewIcon: $('preview-icon'),
    previewName: $('preview-name'),
    previewTagline: $('preview-tagline'),
    previewHp: $('preview-hp'),
    previewAc: $('preview-ac'),
    previewStats: $('preview-stats'),
    previewSkills: $('preview-skills'),
    previewWeapons: $('preview-weapons'),
    previewSpellsBlock: $('preview-spells-block'),
    previewSlots: $('preview-slots'),
    previewSpells: $('preview-spells'),
    previewAbilityName: $('preview-ability-name'),
    previewAbilityDesc: $('preview-ability-desc'),
    previewInventory: $('preview-inventory'),
    previewGold: $('preview-gold'),
    joinBackstoryInput: $('join-backstory-input'),
    randomBackstoryBtn: $('random-backstory-btn'),
    joinError: $('join-error'),
    joinSubmitBtn: $('join-submit-btn'),

    // Play header
    hdrIcon: $('hdr-icon'),
    hdrName: $('hdr-name'),
    hdrLevel: $('hdr-level'),
    hdrHp: $('hdr-hp'),
    hdrHpFill: $('hdr-hp-fill'),
    hdrXp: $('hdr-xp'),
    hdrXpFill: $('hdr-xp-fill'),
    heroOpen: $('hero-open'),
    menuBtn: $('menu-btn'),
    mainMenu: $('main-menu'),
    hdrWhatsNewBtn: $('hdr-whats-new-btn'),
    pauseBtn: $('pause-btn'),
    pauseBtnIcon: $('pause-btn-icon'),
    pauseBtnLabel: $('pause-btn-label'),
    leaveBtn: $('leave-btn'),
    pausedBanner: $('paused-banner'),
    resumeInlineBtn: $('resume-inline-btn'),
    headerLevelupBanner: $('header-levelup-banner'),
    headerLevelupText: $('header-levelup-text'),
    headerShopBanner: $('header-shop-banner'),
    headerShopText: $('header-shop-text'),
    pendingRollBanner: $('pending-roll-banner'),
    pendingRollBannerText: $('pending-roll-banner-text'),

    // Action tab
    sceneCard: $('scene-card'),
    sceneMoodBadge: $('scene-mood-badge'),
    sceneTitle: $('scene-title'),
    sceneDescription: $('scene-description'),
    enemiesCard: $('enemies-card'),
    enemiesList: $('enemies-list'),
    qaToggleBtn: $('qa-toggle-btn'),
    qaCountBadge: $('qa-count-badge'),
    qaBody: $('qa-body'),
    qaInput: $('qa-input'),
    qaSendBtn: $('qa-send-btn'),
    qaError: $('qa-error'),
    qaList: $('qa-list'),
    actionStatusPill: $('action-status-pill'),
    actionSubmittedView: $('action-submitted-view'),
    submittedActionText: $('submitted-action-text'),
    editActionBtn: $('edit-action-btn'),
    actionInputView: $('action-input-view'),
    suggestedOptionsWrap: $('suggested-options-wrap'),
    suggestedOptionsList: $('suggested-options-list'),
    quickChips: $('quick-chips'),
    actionTextarea: $('action-textarea'),
    voiceStatus: $('voice-status'),
    charCounter: $('char-counter'),
    actionError: $('action-error'),
    voiceBtn: $('voice-btn'),
    submitActionBtn: $('submit-action-btn'),

    // Hero tab
    heroLevelupBtn: $('hero-levelup-btn'),
    heroLevelupBtnText: $('hero-levelup-btn-text'),
    heroShopBtn: $('hero-shop-btn'),
    heroShopBtnText: $('hero-shop-btn-text'),
    scrollBackstoryBtn: $('scroll-backstory-btn'),
    editCharBtn: $('edit-char-btn'),
    heroBackstoryCard: $('hero-backstory-card'),
    heroBigIcon: $('hero-big-icon'),
    heroFullName: $('hero-full-name'),
    heroLevelBadge: $('hero-level-badge'),
    heroClassSubtitle: $('hero-class-subtitle'),
    heroAc: $('hero-ac'),
    heroProf: $('hero-prof'),
    heroGold: $('hero-gold'),
    heroHpText: $('hero-hp-text'),
    heroHpFill: $('hero-hp-fill'),
    heroXpText: $('hero-xp-text'),
    heroXpFill: $('hero-xp-fill'),
    heroRaceTraitBox: $('hero-race-trait-box'),
    heroRaceTraitTitle: $('hero-race-trait-title'),
    heroRaceTraitDesc: $('hero-race-trait-desc'),
    heroConditions: $('hero-conditions'),
    heroStatsGrid: $('hero-stats-grid'),
    heroSkillsList: $('hero-skills-list'),
    heroWeaponsList: $('hero-weapons-list'),
    heroSpellsCard: $('hero-spells-card'),
    heroSlotsText: $('hero-slots-text'),
    heroSlotsPips: $('hero-slots-pips'),
    heroCantripsWrap: $('hero-cantrips-wrap'),
    heroCantripsList: $('hero-cantrips-list'),
    heroSpellsWrap: $('hero-spells-wrap'),
    heroSpellsList: $('hero-spells-list'),
    heroAbilityName: $('hero-ability-name'),
    heroAbilityDesc: $('hero-ability-desc'),
    heroBackstoryTextarea: $('hero-backstory-textarea'),
    heroBackstoryRandomBtn: $('hero-backstory-random-btn'),
    backstorySaveStatus: $('backstory-save-status'),
    saveBackstoryBtn: $('save-backstory-btn'),
    equippedSlotsGrid: $('equipped-slots-grid'),
    inventoryCount: $('inventory-count'),
    inventoryCapacityFill: $('inventory-capacity-fill'),
    heroInventory: $('hero-inventory'),
    partyCount: $('party-count'),
    partyList: $('party-list'),
    chronicleToggleBtn: $('chronicle-toggle-btn'),
    chronicleCountBadge: $('chronicle-count-badge'),
    chronicleBody: $('chronicle-body'),
    chronicleList: $('chronicle-list'),
    heroTabBadge: $('hero-tab-badge'),

    // Whispers tab
    whispersList: $('whispers-list'),
    whisperBadge: $('whisper-badge'),

    // Roll modal
    rollModal: $('roll-modal'),
    rollTypeTag: $('roll-type-tag'),
    rollAdvantageBadge: $('roll-advantage-badge'),
    rollModalTitle: $('roll-modal-title'),
    rollSkillPill: $('roll-skill-pill'),
    rollMeta1Label: $('roll-meta-1-label'),
    rollMeta2Label: $('roll-meta-2-label'),
    rollStatDisplay: $('roll-stat-display'),
    rollDcDisplay: $('roll-dc-display'),
    d20Die: $('d20-die'),
    d20Value: $('d20-value'),
    rollSubdice: $('roll-subdice'),
    rollResultBox: $('roll-result-box'),
    rollEquation: $('roll-equation'),
    rollOutcomeBanner: $('roll-outcome-banner'),
    rollError: $('roll-error'),
    rollExecuteBtn: $('roll-execute-btn'),
    rollCloseBtn: $('roll-close-btn'),

    // Level-up modal
    levelupModal: $('levelup-modal'),
    levelupModalTitle: $('levelup-modal-title'),
    levelupModalDesc: $('levelup-modal-desc'),
    levelupStatGrid: $('levelup-stat-grid'),
    levelupError: $('levelup-error'),
    levelupCancelBtn: $('levelup-cancel-btn'),
    levelupConfirmBtn: $('levelup-confirm-btn'),

    // Shop modal
    shopModal: $('shop-modal'),
    shopModalTitle: $('shop-modal-title'),
    shopPlayerGold: $('shop-player-gold'),
    shopCloseBtn: $('shop-close-btn'),
    shopGreeting: $('shop-greeting'),
    shopCategories: $('shop-categories'),
    shopError: $('shop-error'),
    shopItemsList: $('shop-items-list'),

    // Character Editor modal
    editCharModal: $('edit-char-modal'),
    editCharCloseBtn: $('edit-char-close-btn'),
    editCharName: $('edit-char-name'),
    editIconGrid: $('edit-icon-grid'),
    editRaceGrid: $('edit-race-grid'),
    editCharError: $('edit-char-error'),
    editCharCancelBtn: $('edit-char-cancel-btn'),
    editCharSaveBtn: $('edit-char-save-btn'),

    // Diablo Item Inspector modal
    itemInspectorModal: $('item-inspector-modal'),
    inspectorModalCard: $('inspector-modal-card'),
    inspectorItemIcon: $('inspector-item-icon'),
    inspectorItemName: $('inspector-item-name'),
    inspectorRarityBadge: $('inspector-rarity-badge'),
    inspectorCategoryBadge: $('inspector-category-badge'),
    inspectorEquippedTag: $('inspector-equipped-tag'),
    inspectorCloseBtn: $('inspector-close-btn'),
    inspectorItemDesc: $('inspector-item-desc'),
    inspectorStatsBlock: $('inspector-stats-block'),
    inspectorCompareBlock: $('inspector-compare-block'),
    inspectorCompareTarget: $('inspector-compare-target'),
    inspectorCompareDeltas: $('inspector-compare-deltas'),
    inspectorValueRow: $('inspector-value-row'),
    inspectorError: $('inspector-error'),
    inspectorActions: $('inspector-actions'),

    // What's New (Changelog) modal
    whatsNewModal: $('whats-new-modal'),
    whatsNewVersionTag: $('whats-new-version-tag'),
    whatsNewCloseBtn: $('whats-new-close-btn'),
    whatsNewBody: $('whats-new-body'),
    whatsNewAckBtn: $('whats-new-ack-btn'),

    // Invite QR modal
    hdrInviteBtn: $('hdr-invite-btn'),
    partyInviteBtn: $('party-invite-btn'),
    inviteModal: $('invite-modal'),
    inviteCloseBtn: $('invite-close-btn'),
    inviteDoneBtn: $('invite-done-btn'),
    inviteQrImage: $('invite-qr-image'),
    inviteQrStatus: $('invite-qr-status'),
    invitePinNote: $('invite-pin-note'),
    inviteUrlBox: $('invite-url-box'),
    inviteUrlText: $('invite-url-text'),
    inviteError: $('invite-error'),
    inviteCopyBtn: $('invite-copy-btn'),
    inviteShareBtn: $('invite-share-btn'),

    // Leave modal
    leaveModal: $('leave-modal'),
    leaveCancelBtn: $('leave-cancel-btn'),
    leaveConfirmBtn: $('leave-confirm-btn')
  };

  // ==================== SOCKET.IO ====================
  const socket = io(adventure.namespace, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 800,
    reconnectionDelayMax: 4000,
    auth: { pin: getSavedPin(), worldCache:true }
  });

  // ==================== HELPERS ====================
  function getModifier(score) {
    return Math.floor((Number(score || 10) - 10) / 2);
  }

  function formatMod(val) {
    const num = Number(val) || 0;
    return num >= 0 ? `+${num}` : `${num}`;
  }

  function formatDiceDe(diceStr) {
    if (!diceStr) return 'W20';
    const s = String(diceStr).trim().toLowerCase();
    if (s === '1d20') return 'W20';
    return s.replace(/d/g, 'W').toUpperCase();
  }

  function parseDiceSides(diceStr) {
    const m = String(diceStr || '1d20').trim().toLowerCase().match(/^(\d+)d(\d+)/);
    return m ? Math.max(2, Number(m[2])) : 20;
  }

  function formatTime(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  function showError(el, msg) {
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
    } else {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  function showToast({ icon = '✨', title = '', message = '', type = '', onClick = null, duration = 4500 }) {
    const toast = document.createElement('div');
    toast.className = `toast ${type ? `toast-${type}` : ''}`;
    toast.innerHTML = `
      <span class="toast-icon">${escapeHtml(icon)}</span>
      <div class="toast-body">
        ${title ? `<div class="toast-title">${escapeHtml(title)}</div>` : ''}
        <div class="toast-msg">${escapeHtml(message)}</div>
      </div>
    `;
    if (onClick) {
      toast.style.cursor = 'pointer';
      toast.addEventListener('click', () => {
        onClick();
        toast.remove();
      });
    }
    if (type === 'success' && !onClick) $('success-notices').replaceChildren(toast);
    else els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, duration);
  }

  function showScreen(name) {
    els.reconnectScreen.classList.toggle('hidden', name !== 'reconnect');
    els.joinScreen.classList.toggle('hidden', name !== 'join');
    els.playScreen.classList.toggle('hidden', name !== 'play');
  }

  function pickRandomBackstory() {
    if (!state.backstoryPrompts.length) return '';
    return state.backstoryPrompts[Math.floor(Math.random() * state.backstoryPrompts.length)];
  }

  function formatRaceBonuses(bonuses) {
    if (!bonuses) return '';
    const entries = Object.entries(bonuses);
    if (entries.length === 6 && entries.every(([, v]) => v === 1)) {
      return '+1 alle Attribute';
    }
    return entries.map(([k, v]) => `${k} ${formatMod(v)}`).join(' · ');
  }

  // ==================== LOAD CLASSES & RACES ====================
  async function loadClasses() {
    try {
      const res = await fetch('/api/classes');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      state.classes = Array.isArray(data.classes) ? data.classes : [];
      state.races = Array.isArray(data.races) ? data.races : [];
      if (data.statNames) state.statNames = data.statNames;
      if (data.skills) state.skills = data.skills;
      if (Array.isArray(data.backstoryPrompts)) state.backstoryPrompts = data.backstoryPrompts;
      if (Array.isArray(data.shopCatalog)) state.shopCatalog = data.shopCatalog;
      if (data.itemCatalog && typeof data.itemCatalog === 'object') state.itemCatalog = data.itemCatalog;
      if (Array.isArray(data.avatarIcons) && data.avatarIcons.length) state.avatarIcons = data.avatarIcons;
      if (data.privateRoom) {
        sessionStorage.removeItem(PIN_STORAGE_KEY);
        $('forget-room').hidden = false;
        $('forget-join').hidden = false;
      }
      if (typeof data.pinRequired === 'boolean') {
        state.pinRequired = state.pinRequired || data.pinRequired;
        renderRoomPinSection();
      }

      if (state.races.length && !state.races.some((r) => r.id === state.selectedRaceId)) {
        state.selectedRaceId = state.races[0].id;
      }

      renderRaceGrid();
      renderClassGrid();
      updateRaceTraitPreview();
      updateClassPreview();
    } catch {
      els.classGrid.innerHTML = `<div class="loading-placeholder">Klassen konnten nicht geladen werden. Bitte Seite neu laden.</div>`;
    }
  }

  function renderRaceGrid() {
    if (!state.races.length) {
      els.raceGrid.innerHTML = '<div class="loading-placeholder">Keine Völker verfügbar.</div>';
      return;
    }

    els.raceGrid.innerHTML = state.races
      .map((race) => {
        const selected = state.selectedRaceId === race.id;
        return `
          <button
            type="button"
            class="race-card ${selected ? 'selected' : ''}"
            data-race-id="${escapeHtml(race.id)}"
            role="radio"
            aria-checked="${selected}"
          >
            <div class="race-card-top">
              <span class="race-card-icon">${escapeHtml(race.icon || '👤')}</span>
              <span class="race-card-name">${escapeHtml(race.name)}</span>
            </div>
            <div class="race-card-bonuses">${escapeHtml(formatRaceBonuses(race.bonuses))}</div>
          </button>
        `;
      })
      .join('');

    els.raceGrid.querySelectorAll('.race-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectRace(btn.dataset.raceId);
      });
    });
  }

  function selectRace(raceId) {
    state.selectedRaceId = raceId;
    els.raceGrid.querySelectorAll('.race-card').forEach((btn) => {
      const sel = btn.dataset.raceId === raceId;
      btn.classList.toggle('selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
    updateRaceTraitPreview();
    updateClassPreview();
  }

  function updateRaceTraitPreview() {
    const race = state.races.find((r) => r.id === state.selectedRaceId);
    if (!race) {
      els.selectedRaceBadge.classList.add('hidden');
      els.raceTraitPreview.classList.add('hidden');
      return;
    }
    els.selectedRaceBadge.textContent = `${race.icon} ${race.name}`;
    els.selectedRaceBadge.classList.remove('hidden');

    if (race.traitName) {
      els.raceTraitName.textContent = `${race.icon} ${race.traitName}`;
      els.raceTraitDesc.textContent = race.traitDesc || '';
      els.raceTraitPreview.classList.remove('hidden');
    } else {
      els.raceTraitPreview.classList.add('hidden');
    }
  }

  function renderClassGrid() {
    if (!state.classes.length) {
      els.classGrid.innerHTML = '<div class="loading-placeholder">Keine Klassen verfügbar.</div>';
      return;
    }

    els.classGrid.innerHTML = state.classes
      .map((cls) => {
        const selected = state.selectedClassId === cls.id;
        const baseStats = cls.baseStats || cls.stats || {};
        // Show top 2 stats on card for clarity
        const topStats = STAT_KEYS
          .map((k) => [k, baseStats[k] ?? 10])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 2);

        const statsHtml = topStats
          .map(([k, v]) => {
            const mod = v > 6 ? getModifier(v) : v;
            return `<span class="mini-stat high">${k} ${formatMod(mod)}</span>`;
          })
          .join('');

        const hitDieLabel = cls.hitDie ? `W${cls.hitDie}` : `❤️ ${cls.maxHp || 12}`;
        const acLabel = cls.baseAc ? `RK ${cls.baseAc}` : '';

        return `
          <button
            type="button"
            class="class-card ${selected ? 'selected' : ''}"
            data-class-id="${escapeHtml(cls.id)}"
            role="radio"
            aria-checked="${selected}"
          >
            <div class="class-card-top">
              <span class="class-card-icon">${escapeHtml(cls.icon)}</span>
              <div class="class-card-badges">
                <span class="class-card-hp">${escapeHtml(hitDieLabel)}</span>
                ${acLabel ? `<span class="class-card-ac">${escapeHtml(acLabel)}</span>` : ''}
              </div>
            </div>
            <div class="class-card-name">${escapeHtml(cls.name)}</div>
            <div class="class-card-tagline">${escapeHtml(cls.tagline)}</div>
            <div class="class-card-stats">${statsHtml}</div>
          </button>
        `;
      })
      .join('');

    els.classGrid.querySelectorAll('.class-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectClass(btn.dataset.classId);
      });
    });
  }

  function selectClass(classId) {
    state.selectedClassId = classId;
    els.classGrid.querySelectorAll('.class-card').forEach((btn) => {
      const isSelected = btn.dataset.classId === classId;
      btn.classList.toggle('selected', isSelected);
      btn.setAttribute('aria-checked', String(isSelected));
    });
    updateClassPreview();
    updateJoinButtonState();
  }

  function updateClassPreview() {
    const cls = state.classes.find((c) => c.id === state.selectedClassId);
    const race = state.races.find((r) => r.id === state.selectedRaceId) || { id: 'mensch', name: 'Mensch', icon: '👤', bonuses: {} };

    if (!cls) {
      els.selectedClassBadge.classList.add('hidden');
      els.classPreview.classList.add('hidden');
      return;
    }

    els.selectedClassBadge.textContent = `${cls.icon} ${cls.name}`;
    els.selectedClassBadge.classList.remove('hidden');

    // Compute combined Race + Class stats
    const combinedStats = {};
    const combinedMods = {};
    const baseStats = cls.baseStats || {};
    for (const k of STAT_KEYS) {
      const base = baseStats[k] ?? 10;
      const bonus = race.bonuses?.[k] ?? 0;
      combinedStats[k] = base + bonus;
      combinedMods[k] = getModifier(combinedStats[k]);
    }

    const hitDie = cls.hitDie || 10;
    const estHp = Math.max(6, hitDie + combinedMods.KON + (race.id === 'zwerg' ? 1 : 0));
    const estAc = cls.baseAc ? Math.min(17, Math.max(11, cls.baseAc + (cls.baseAc <= 13 ? Math.max(0, Math.min(2, combinedMods.GES)) : 0))) : 12;

    els.previewIcon.textContent = cls.icon;
    els.previewName.textContent = `${race.icon} ${race.name} · ${cls.name}`;
    els.previewTagline.textContent = cls.tagline;
    els.previewHp.textContent = `${estHp} HP`;
    els.previewAc.textContent = String(estAc);

    els.previewStats.innerHTML = STAT_KEYS.map(
      (k) => `
        <div class="preview-stat-box">
          <span class="lbl">${k}</span>
          <span class="val">${formatMod(combinedMods[k])}</span>
          <span class="raw">${combinedStats[k]}</span>
        </div>
      `
    ).join('');

    // Proficient Skills
    const profSkills = Array.isArray(cls.proficientSkills) ? cls.proficientSkills : [];
    els.previewSkills.innerHTML = profSkills.length
      ? profSkills
          .map((sk) => {
            const st = state.skills[sk] || 'WEI';
            const total = (combinedMods[st] ?? 0) + 2;
            return `<span class="preview-pill">${escapeHtml(sk)} ${formatMod(total)}</span>`;
          })
          .join('')
      : '<span class="condition-empty">–</span>';

    // Weapons
    const weapons = Array.isArray(cls.weapons) ? cls.weapons : [];
    els.previewWeapons.innerHTML = weapons.length
      ? weapons
          .map((w) => {
            const mod = combinedMods[w.stat] ?? 0;
            return `<span class="preview-pill">${escapeHtml(w.name)} · ${escapeHtml(formatDiceDe(w.dice))} ${formatMod(mod)}</span>`;
          })
          .join('')
      : '<span class="condition-empty">–</span>';

    // Spellcasting
    if (cls.spellcasting) {
      els.previewSpellsBlock.classList.remove('hidden');
      els.previewSlots.textContent = String(cls.spellcasting.slotsMax ?? 2);
      els.previewSpells.innerHTML = [
        ...(cls.spellcasting.cantrips || []).map(sp => spellRow(sp, true, true)),
        ...(cls.spellcasting.spells || []).map(sp => spellRow(sp, false, true))
      ].join('');
    } else {
      els.previewSpellsBlock.classList.add('hidden');
    }

    els.previewAbilityName.textContent = cls.ability?.name || '';
    els.previewAbilityDesc.textContent = cls.ability?.description || '';
    els.previewInventory.textContent = (cls.startingInventory || []).join(', ');
    els.previewGold.textContent = cls.startingGold ?? 0;
    els.classPreview.classList.remove('hidden');
  }

  function renderRoomPinSection(hintMsg = '', highlight = false) {
    els.roomPinSection.classList.toggle('hidden', !state.pinRequired);
    els.roomPinSection.classList.toggle('pin-highlight', Boolean(highlight));
    if (state.pinRequired && !els.roomPinInput.value) {
      els.roomPinInput.value = getSavedPin();
    }
    els.pinReconnectBtn.classList.toggle('hidden', !(state.pinRequired && state.pendingReconnectWithPin && (resume || state.playerId)));
    if (hintMsg) {
      els.roomPinHint.textContent = hintMsg;
      els.roomPinHint.classList.remove('hidden');
    } else if (!highlight) {
      els.roomPinHint.classList.add('hidden');
    }
    updateJoinButtonState();
  }

  function updateJoinButtonState() {
    const nameOk = els.heroNameInput.value.trim().length > 0;
    const classOk = Boolean(state.selectedClassId);
    const pinOk = !state.pinRequired || els.roomPinInput.value.trim().length > 0;
    els.joinSubmitBtn.disabled = !(nameOk && classOk && pinOk);
  }

  function handleJoinSubmit() {
    const name = els.heroNameInput.value.trim();
    const classId = state.selectedClassId;
    const raceId = state.selectedRaceId || 'mensch';
    const backstory = els.joinBackstoryInput.value.trim();
    const pin = (els.roomPinInput.value || getSavedPin()).trim();

    if (state.pinRequired && !pin) {
      showError(els.joinError, 'Bitte gib die Raum-PIN ein.');
      renderRoomPinSection('Dieser Raum ist mit einer PIN geschützt – bitte gib die Raum-PIN ein.', true);
      els.roomPinInput.focus();
      return;
    }
    if (!name) {
      showError(els.joinError, 'Bitte gib einen Heldennamen ein.');
      return;
    }
    if (!classId) {
      showError(els.joinError, 'Bitte wähle eine Klasse aus.');
      return;
    }

    if (pin) sessionStorage.setItem(PIN_STORAGE_KEY, pin);
    showError(els.joinError, '');
    els.joinSubmitBtn.disabled = true;
    els.joinSubmitBtn.textContent = 'Trete bei…';

    socket.emit('player:join', { name, classId, raceId, backstory, pin }, (res) => {
      els.joinSubmitBtn.textContent = '⚔️ Abenteuer beitreten';
      updateJoinButtonState();

      if (!res || !res.ok) {
        if (res?.code === 'INVALID_PIN') {
          state.pinRequired = true;
          renderRoomPinSection('Falsche oder fehlende Raum-PIN – bitte erneut eingeben.', true);
          els.roomPinInput.focus();
        }
        showError(els.joinError, res?.error || 'Beitritt fehlgeschlagen.');
        return;
      }

      state.pendingReconnectWithPin = false;
      const player = res.player || res.state?.player;
      if (player?.id) {
        if (res.heroKey) localStorage.setItem('dnd_key_' + player.id,res.heroKey);
        state.playerId = player.id;
        localStorage.setItem(STORAGE_KEY, player.id);
      }

      state.unreadWhispers = 0;
      state.seenWhisperIds.clear();
      state.backstoryDirty = false;
      if (player?.whispers) {
        player.whispers.forEach((w) => state.seenWhisperIds.add(w.id));
      }

      if (res.state) {
        applyPlayerState(res.state);
      }
      showScreen('play');
      switchTab('action');
    });
  }

  function attemptReconnect() {
    if (!resume && !state.playerId) {
      showScreen('join');
      return;
    }

    const pin = (els.roomPinInput.value || getSavedPin()).trim();
    if (pin) sessionStorage.setItem(PIN_STORAGE_KEY, pin);

    showScreen('reconnect');
    const playerId = resume?.id || state.playerId;
    const heroKey = resume?.key || localStorage.getItem('dnd_key_' + playerId);
    socket.emit('player:reconnect', { playerId, pin, heroKey }, (res) => {
      if (res && res.ok && res.state) {
        if (res.heroKey) localStorage.setItem('dnd_key_' + playerId,res.heroKey);
        if (resume) {
          state.playerId = playerId;
          localStorage.setItem(STORAGE_KEY, playerId);
          localStorage.setItem('dnd_key_' + playerId, res.heroKey || heroKey);
          resume = null;
          history.replaceState({}, '', location.pathname + location.search);
        }
        state.pendingReconnectWithPin = false;
        const player = res.player || res.state.player;
        if (player?.whispers && state.seenWhisperIds.size === 0) {
          player.whispers.forEach((w) => state.seenWhisperIds.add(w.id));
        }
        applyPlayerState(res.state);
        showScreen('play');
      } else if (res?.code === 'SAVE_FAILED') {
        els.connBannerText.textContent = res.error;
        els.connBanner.classList.remove('hidden');
        setTimeout(() => { if ((resume || state.playerId) && socket.connected) attemptReconnect(); }, 5000);
      } else if (res && res.code === 'INVALID_PIN') {
        // Keep dnd_lite_player_id intact so player reconnects right back to their hero once PIN is entered!
        state.pinRequired = true;
        state.pendingReconnectWithPin = true;
        showScreen('join');
        renderRoomPinSection(
          'Dieser Raum ist mit einer PIN geschützt – bitte gib die Raum-PIN ein.',
          true
        );
        els.roomPinInput.focus();
      } else if (resume || res?.code === 'PERSONAL_LINK') {
        showScreen('join');
        showError(els.joinError, res?.error || 'Held nicht verfügbar.');
      } else {
        localStorage.removeItem(STORAGE_KEY);
        state.playerId = null;
        state.pendingReconnectWithPin = false;
        state.gameState = null;
        closeRollModal();
        closeLevelUpModal();
        showScreen('join');
      }
    });
  }

  // ==================== RENDER ACTIVE PLAY STATE ====================
  const roomChat = window.createRoomChat($('tab-chat'), async payload => {
    if (!socket.connected) throw new Error('Verbindung getrennt. Bitte nach dem Verbinden erneut senden.');
    try { return await socket.timeout(12000).emitWithAck('player:chat',payload); }
    catch { throw new Error('Keine Bestätigung erhalten. Bitte erneut senden.'); }
  }, $('chat-badge'), () => switchTab('chat'), (unread) => {
    state.unreadChat = unread;
    updateMessagesBadge();
  });

  const phone = window.createPhonePlay(socket, showToast, () => {
    switchTab('action');
    $('scene-card').scrollIntoView({block:'start'});
  });
  const renderPartyBar = window.createPartyBar(socket);
  const playerGm = window.createPlayerGm(socket, showToast);
  window.installAppearance(socket,playerGm,()=>state.gameState);
  const atlas = window.createAtlas({socket,
    preview: $('scene-map'),
    journal: $('tab-journal'),
    showJournal: () => switchTab('journal'),
    propose(text) {
      const draft = els.actionTextarea.value;
      const combined = draft ? draft + ' ' + text : text;
      if (combined.length > els.actionTextarea.maxLength) {
        switchTab('action');
        showToast({title: 'Bitte kürze deinen Entwurf', message: 'Das Ziel passt nicht mehr ins Aktionsfeld.'});
        return;
      }
      prefillActionAndSwitch(combined);
    }
  });
  $('gm-atlas').onclick = () => switchTab('journal');

  function applyPlayerState(newState) {
    if (!newState || !newState.player) return;

    if (newState.reuseWorld && state.gameState?.player.id === newState.player.id)
      newState.world = state.gameState.world;
    phone.update(newState);
    playerGm.update(newState);
    roomChat.update(newState.chat,newState.player.id,newState.activeSlot);
    const prevAction = state.gameState?.player?.pendingAction;
    const nextAction = newState.player.pendingAction;

    if (prevAction && !nextAction) {
      state.isEditingAction = false;
      els.actionTextarea.value = '';
      updateCharCounter();
    }

    const whispers = Array.isArray(newState.player.whispers) ? newState.player.whispers : [];
    for (const w of whispers) {
      if (w.id && !state.seenWhisperIds.has(w.id)) {
        state.seenWhisperIds.add(w.id);
        if (state.activeTab !== 'whispers') {
          state.unreadWhispers += 1;
        }
      }
    }

    state.gameState = newState;
    const hasJournal = atlas.update(newState.world, newState.player.id);
    document.querySelector('[data-tab="journal"]').hidden = $('gm-atlas').hidden = !hasJournal;
    if (!hasJournal && state.activeTab === 'journal') switchTab('action');
    window.renderBestiary(newState.bestiary);
    window.showArt($('scene-picture'),newState.scene?.imageUrl);
    if (state.inspectorModal.open) {
      const selected = state.inspectorModal.item;
      const updated = newState.player.inventoryDetailed?.find(it => it.artId && it.artId === selected?.artId);
      window.showArt($('loot-picture'),updated?.imageUrl);
    }
    renderHeader();
    renderActionTab();
    renderPartyStatus();
    renderPartyBar(state.gameState);
    renderHeroTab();
    renderWhispersTab();
    if (state.shopModal.open) renderShopModalItems();
    syncPendingRoll();
  }

  function hpProgress(p) {
    const pct = Math.max(0, Math.min(100, Math.round((p.hp / Math.max(1, p.maxHp || 1)) * 100)));
    return { pct, tone: pct <= 25 ? 'hp-low' : pct <= 55 ? 'hp-mid' : '' };
  }

  // XP add up over all levels. The bar only covers the current one.
  function xpProgress(p) {
    const xp = p.xp ?? 0;
    const next = p.xpToNextLevel || 100;
    const start = p.xpLevelStart ?? 0;
    const pct = Math.max(0, Math.min(100, Math.round(((xp - start) / Math.max(1, next - start)) * 100)));
    return { xp, next, pct, left: Math.max(0, next - xp) };
  }

  function renderBar(fill, { pct, tone }) {
    fill.style.width = `${pct}%`;
    fill.classList.toggle('hp-mid', tone === 'hp-mid');
    fill.classList.toggle('hp-low', tone === 'hp-low');
  }

  function renderHeader() {
    const p = state.gameState.player;
    els.hdrIcon.textContent = p.icon || '⚔️';
    els.hdrName.textContent = p.name || 'Held';
    els.hdrLevel.textContent = `Stufe ${p.level || 1}`;
    els.hdrHp.textContent = `${p.hp} / ${p.maxHp}`;
    renderBar(els.hdrHpFill, hpProgress(p));
    const xp = xpProgress(p);
    els.hdrXp.textContent = xp.left ? `noch ${xp.left}` : 'Aufstieg!';
    renderBar(els.hdrXpFill, xp);
    els.heroOpen.setAttribute('aria-label', `${p.name}, Stufe ${p.level || 1}, ${p.hp} von ${p.maxHp} Leben, ` +
      (xp.left ? `noch ${xp.left} XP bis Stufe ${(p.level || 1) + 1}` : 'Stufenaufstieg möglich') + '. Heldenansicht');

    const paused = Boolean(p.paused);
    els.pauseBtnIcon.textContent = paused ? '▶' : '⏸';
    els.pauseBtnLabel.textContent = paused ? 'Weiter' : 'Pause';
    els.pausedBanner.classList.toggle('hidden', !paused);

    // Level-Up Banners
    const canLevelUp = Boolean(p.pendingLevelUp);
    const nextLv = (p.level || 1) + 1;
    els.headerLevelupBanner.classList.toggle('hidden', !canLevelUp);
    els.headerLevelupText.textContent = `LEVEL UP! Aufleveln auf Stufe ${nextLv}`;
    els.heroTabBadge.classList.toggle('hidden', !canLevelUp);

    // Shop Banner
    const shopOpen = Boolean(state.gameState.shop?.open);
    els.headerShopBanner.classList.toggle('hidden', !shopOpen);
    if (shopOpen) {
      const shopName = state.gameState.shop.name || 'Händler';
      els.headerShopText.textContent = `${shopName} ist geöffnet! Tippen zum Handeln`;
    } else if (state.shopModal.open) {
      closeShopModal();
    }
  }

  function renderActionTab() {
    const { player, scene, enemies, questions } = state.gameState;

    // Scene
    const mood = scene?.mood || 'tavern';
    els.sceneCard.dataset.mood = mood;
    els.sceneMoodBadge.textContent = MOOD_LABELS[mood] || '📜 Szene';
    els.sceneTitle.textContent = scene?.title || 'Abenteuer';
    const intro = $('scene-intro');
    intro.hidden = !scene?.prologue;
    if (intro.querySelector('p').textContent !== (scene?.prologue || '')) {
      intro.querySelector('p').textContent = scene?.prologue || '';
      intro.open = true;
    }
    els.sceneDescription.textContent = state.gameState.campaign?.status === 'lobby' && !state.gameState.narrationId
      ? 'Du bist dabei. Sobald die Spielleitung beginnt, erscheint hier die erste Szene.'
      : scene?.description || '';

    // Enemies
    const enemyList = Array.isArray(enemies) ? enemies : [];
    if (enemyList.length > 0) {
      els.enemiesCard.classList.remove('hidden');
      els.enemiesList.innerHTML = enemyList
        .map((e) => {
          const maxHp = Math.max(1, e.maxHp || e.hp || 1);
          const pct = Math.max(0, Math.min(100, Math.round((e.hp / maxHp) * 100)));
          const defeated = e.hp <= 0 || e.status === 'besiegt';
          return `
            <div class="enemy-row ${defeated ? 'defeated' : ''}">
              <div class="enemy-top">
                <span class="enemy-name">${defeated ? '💀 ' : '👹 '}${escapeHtml(e.name)}</span>
                <span class="enemy-stats">${defeated ? 'Besiegt' : `❤️ ${e.hp}/${maxHp} • RK ${e.ac ?? 12}`}</span>
              </div>
              <div class="enemy-bar-track">
                <div class="enemy-bar-fill" style="width: ${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join('');
    } else {
      els.enemiesCard.classList.add('hidden');
    }

    // Questions & Answers
    renderQuestionsSection(Array.isArray(questions) ? questions : []);

    // Dynamic Suggested Options from GM
    const suggested = Array.isArray(scene?.suggestedOptions)
      ? scene.suggestedOptions.filter((o) => typeof o === 'string' && o.trim())
      : [];

    if (suggested.length > 0) {
      els.suggestedOptionsWrap.classList.remove('hidden');
      els.suggestedOptionsList.innerHTML = suggested
        .map(
          (opt, idx) => `
            <button type="button" class="suggested-option-btn" data-opt-idx="${idx}">
              <span class="suggested-option-arrow">▸</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `
        )
        .join('');

      els.suggestedOptionsList.querySelectorAll('.suggested-option-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const optText = suggested[Number(btn.dataset.optIdx)];
          if (!optText) return;
          els.actionTextarea.value = optText;
          updateCharCounter();
          els.actionTextarea.focus();
        });
      });
    } else {
      els.suggestedOptionsWrap.classList.add('hidden');
    }

    // Quick-action chips (compact fallback / hero shortcuts)
    renderQuickChips(player, enemyList.some((e) => e.hp > 0));

    // Action submitted vs input view
    const hasSubmitted = Boolean(player.pendingAction);
    const editing = hasSubmitted && state.isEditingAction;
    $('cancel-action-btn').classList.toggle('hidden', !editing);
    els.actionStatusPill.classList.toggle('hidden', !hasSubmitted || editing);
    els.submitActionBtn.textContent = editing ? 'Änderung senden' : '⚔️ Absenden';

    if (hasSubmitted && !state.isEditingAction) {
      els.actionSubmittedView.classList.remove('hidden');
      els.actionInputView.classList.add('hidden');
      els.submittedActionText.textContent = player.pendingAction;
    } else {
      els.actionSubmittedView.classList.add('hidden');
      els.actionInputView.classList.remove('hidden');
    }
  }

  function renderQuestionsSection(questions) {
    const recent = questions.filter(q => q.playerId === state.playerId).reverse().slice(0,8);
    if (recent.length > 0) {
      els.qaCountBadge.textContent = String(recent.length);
      els.qaCountBadge.classList.remove('hidden');
    } else {
      els.qaCountBadge.classList.add('hidden');
    }

    els.qaToggleBtn.setAttribute('aria-expanded', String(state.qaExpanded));
    els.qaBody.classList.toggle('hidden', !state.qaExpanded);

    if (recent.length === 0) {
      els.qaList.innerHTML = '<div class="qa-pending">Nur du und die Spielleitung sehen deine Fragen und Antworten.</div>';
      return;
    }

    els.qaList.innerHTML = recent
      .map((q) => {
        const answerHtml = q.answer
          ? `<div class="qa-a-line">🧙 <strong>Spielleiter:</strong> ${escapeHtml(q.answer)}</div>`
          : `<div class="qa-pending">⏳ Warte auf Antwort vom Spielleiter…</div>`;
        return `
          <div class="qa-item ${q.isPrivate ? 'is-private' : ''}">
            <div class="qa-q-line">Du: „${escapeHtml(q.text)}“</div>
            ${answerHtml}
          </div>
        `;
      })
      .join('');
  }

  function renderQuickChips(player, hasActiveEnemies) {
    const chips = [];
    if (player.ability?.name) {
      chips.push({
        label: `✨ ${player.ability.name}`,
        text: `Ich setze ${player.ability.name} ein! `,
        cls: 'ability-chip'
      });
    }
    const primaryWeapon = Array.isArray(player.weapons) && player.weapons[0];
    if (hasActiveEnemies && primaryWeapon) {
      chips.push({
        label: `⚔️ ${primaryWeapon.name}`,
        text: `Ich greife mit ${primaryWeapon.name} an: `
      });
    } else if (hasActiveEnemies) {
      chips.push({ label: '⚔️ Angreifen', text: 'Ich greife den Gegner an: ' });
    } else {
      chips.push({ label: '🔍 Untersuchen', text: 'Ich untersuche die Umgebung genau. ' });
      chips.push({ label: '💬 Reden', text: 'Ich spreche mit unserem Gegenüber: ' });
    }
    const hasPotion = (player.inventory || []).some((i) => /heiltrank/i.test(i));
    if (hasPotion) {
      chips.push({ label: '🧪 Heiltrank', text: 'Ich trinke meinen Heiltrank. ' });
    }

    els.quickChips.innerHTML = chips
      .map(
        (c, idx) =>
          `<button type="button" class="quick-chip ${c.cls || ''}" data-chip-idx="${idx}">${escapeHtml(c.label)}</button>`
      )
      .join('');

    els.quickChips.querySelectorAll('.quick-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chip = chips[Number(btn.dataset.chipIdx)];
        if (!chip) return;
        const current = els.actionTextarea.value.trim();
        const next = current ? current + ' ' + chip.text : chip.text;
        if (next.length > els.actionTextarea.maxLength) {
          showError(els.actionError, 'Die Schnellaktion passt nicht mehr ins Feld. Dein Text bleibt erhalten.');
          els.actionTextarea.focus();
          return;
        }
        els.actionTextarea.value = next;
        updateCharCounter();
        els.actionTextarea.focus();
      });
    });
  }

  let lastParty;
  function renderPartyStatus() {
    const { player, party } = state.gameState;
    const rank = m => m.paused ? 3 : m.hasPendingRoll ? 0 : m.hasPendingAction ? 2 : 1;
    const partyList = [...(party || [])].sort((a,b) => rank(a) - rank(b));
    const key = JSON.stringify([player.id, partyList]);
    if (key === lastParty) return;
    lastParty = key;
    els.partyCount.textContent = String(partyList.length);
    els.partyList.innerHTML = partyList
      .map((m) => {
        const isMe = m.id === player.id;
        const badges = [];
        if (m.paused) {
          badges.push('<span class="party-badge paused">⏸ Pause</span>');
        } else {
          if (m.connected === false) {
            badges.push('<span class="party-badge offline">Offline</span>');
          }
          if (m.hasPendingRoll) badges.push('<span class="party-badge open">🎲 Würfelt</span>');
          else if (m.hasPendingAction) badges.push('<span class="party-badge ready">✓ Eingereicht</span>');
          else badges.push('<span class="party-badge open">⏳ Noch offen</span>');
        }
        const sub = m.raceName
          ? `Lv ${m.level || 1} · ${m.raceName} · ${m.className || ''}`
          : `Lv ${m.level || 1} · ${m.className || ''}`;
        return `
          <div class="party-row ${isMe ? 'is-me' : ''}">
            <div class="party-left">
              <span class="party-icon">${escapeHtml(m.icon || '🛡️')}</span>
              <div>
                <div class="party-name">${escapeHtml(m.name)}${isMe ? ' (Du)' : ''}</div>
                <div class="party-class">${escapeHtml(sub)}</div>
              </div>
            </div>
            <div class="party-right">
              <span>❤️ ${m.hp}/${m.maxHp}</span>
              ${badges.join('')}
            </div>
            ${!isMe && !m.paused && m.connected === false
              ? `<button type="button" class="btn-chip-inline party-pause-btn" data-id="${escapeHtml(m.id)}">⏸ Ohne ${escapeHtml(m.name)} weiter</button>`
              : ''}
          </div>
        `;
      })
      .join('');
  }

  function pauseAbsentHero(targetId) {
    const hero = state.gameState?.party?.find((m) => m.id === targetId);
    if (!hero || !confirm(`${hero.name} pausieren? Die Gruppe wartet dann nicht mehr, bis ${hero.name} wieder mitspielt.`)) return;
    socket.emit('player:pause_absent', { targetId }, (res) => {
      if (!res?.ok) showToast({ icon: '⚠️', title: 'Nicht pausiert', message: res?.error || 'Bitte erneut versuchen.', type: 'error' });
    });
  }

  function renderHeroTab() {
    const { player, party } = state.gameState;

    // Level-Up CTA
    const canLevelUp = Boolean(player.pendingLevelUp);
    els.heroLevelupBtn.classList.toggle('hidden', !canLevelUp);
    els.heroLevelupBtnText.textContent = `Aufleveln auf Stufe ${(player.level || 1) + 1}!`;

    // Shop CTA inside Hero Tab
    const shopOpen = Boolean(state.gameState.shop?.open);
    els.heroShopBtn.classList.toggle('hidden', !shopOpen);
    if (shopOpen) {
      els.heroShopBtnText.textContent = `${state.gameState.shop.name || 'Händler'} besuchen (🪙 ${player.gold ?? 0})`;
    }

    const portrait=$('hero-portrait'), description=$('hero-description');
    const look=player.appearance || {};
    const url=/^\/api\/art\/[a-f0-9]{64}\.(jpg|webp|png)$/.test(look.image) ? look.image : '';
    if (!url) portrait.removeAttribute('src');
    else if (portrait.getAttribute('src')!==url) portrait.src=url;
    portrait.hidden=!url;
    portrait.alt='Charakterbild von '+player.name;
    description.textContent=look.description || '';
    description.hidden=!look.description;
    els.heroBigIcon.textContent = player.icon || '⚔️';
    els.heroFullName.textContent = player.name || 'Held';
    els.heroLevelBadge.textContent = `Stufe ${player.level || 1}`;
    els.heroClassSubtitle.textContent = player.raceName
      ? `${player.raceIcon || ''} ${player.raceName} · ${player.className || ''}`.trim()
      : (player.className || '');

    els.heroAc.textContent = `🛡️ ${player.ac ?? 12}`;
    els.heroProf.textContent = `⭐ ${formatMod(player.proficiencyBonus ?? 2)}`;
    els.heroGold.textContent = String(player.gold ?? 0);

    // HP Bar
    els.heroHpText.textContent = `${player.hp} / ${player.maxHp}`;
    renderBar(els.heroHpFill, hpProgress(player));

    // XP Bar
    const xp = xpProgress(player);
    els.heroXpText.textContent = `${xp.xp} / ${xp.next} XP` + (xp.left ? ` · noch ${xp.left}` : '');
    renderBar(els.heroXpFill, xp);

    // Racial Trait
    if (player.raceTrait) {
      els.heroRaceTraitBox.classList.remove('hidden');
      if (typeof player.raceTrait === 'object') {
        els.heroRaceTraitTitle.textContent = `${player.raceIcon || '✨'} ${player.raceTrait.name || 'Volksmerkmal'}:`;
        els.heroRaceTraitDesc.textContent = player.raceTrait.description || '';
      } else {
        els.heroRaceTraitTitle.textContent = `${player.raceIcon || '✨'} ${player.raceName || 'Volk'}:`;
        els.heroRaceTraitDesc.textContent = String(player.raceTrait);
      }
    } else {
      els.heroRaceTraitBox.classList.add('hidden');
    }

    // Conditions
    const conds = Array.isArray(player.conditions) ? player.conditions : [];
    if (conds.length > 0) {
      els.heroConditions.innerHTML = conds
        .map((c) => `<span class="condition-pill">${escapeHtml(c)}</span>`)
        .join('');
    } else {
      els.heroConditions.innerHTML = '<span class="condition-empty">Keine</span>';
    }

    // 6 Attributes Grid
    const stats = player.stats || {};
    const mods = player.modifiers || {};
    els.heroStatsGrid.innerHTML = STAT_KEYS.map((code) => {
      const score = stats[code] ?? 10;
      const mod = mods[code] !== undefined ? mods[code] : getModifier(score);
      const modClass = mod > 0 ? 'pos' : mod < 0 ? 'neg' : '';
      return `
        <div class="stat-card-5e">
          <div class="stat-code">${code}</div>
          <div class="stat-mod ${modClass}">${formatMod(mod)}</div>
          <div class="stat-score-pill">${score}</div>
        </div>
      `;
    }).join('');

    // Proficient Skills
    const profSkills = Array.isArray(player.proficientSkills) ? player.proficientSkills : [];
    const profBonus = player.proficiencyBonus ?? 2;
    if (profSkills.length > 0) {
      els.heroSkillsList.innerHTML = profSkills
        .map((skill) => {
          const statCode = state.skills[skill] || 'WEI';
          const statMod = mods[statCode] !== undefined ? mods[statCode] : getModifier(stats[statCode] ?? 10);
          const total = statMod + profBonus;
          return `<span class="skill-pill">${escapeHtml(skill)} <strong>${formatMod(total)}</strong></span>`;
        })
        .join('');
    } else {
      els.heroSkillsList.innerHTML = '<span class="condition-empty">Keine geübten Fertigkeiten</span>';
    }

    // Weapons & Attacks (tappable -> pre-fills Action tab)
    const weapons = Array.isArray(player.weapons) ? player.weapons : [];
    if (weapons.length > 0) {
      els.heroWeaponsList.innerHTML = weapons
        .map((w, idx) => {
          const statMod = mods[w.stat] !== undefined ? mods[w.stat] : getModifier(stats[w.stat] ?? 10);
          const atkBonus = statMod + profBonus;
          return `
            <button type="button" class="weapon-row" data-weapon-idx="${idx}">
              <div>
                <div class="weapon-name">${escapeHtml(w.name)}</div>
                <div class="weapon-type">Angriff ${formatMod(atkBonus)} · ${escapeHtml(w.type || w.stat || '')}</div>
              </div>
              <div class="weapon-right">
                <span class="weapon-dice">${escapeHtml(formatDiceDe(w.dice))} ${formatMod(statMod)}</span>
                <span class="tap-arrow">▶</span>
              </div>
            </button>
          `;
        })
        .join('');

      els.heroWeaponsList.querySelectorAll('.weapon-row').forEach((btn) => {
        btn.addEventListener('click', () => {
          const w = weapons[Number(btn.dataset.weaponIdx)];
          if (!w) return;
          prefillActionAndSwitch(`Ich greife mit ${w.name} (${formatDiceDe(w.dice)}) an! `);
        });
      });
    } else {
      els.heroWeaponsList.innerHTML = '<span class="condition-empty">Keine Waffen ausgerüstet</span>';
    }

    // Spellcasting (tappable spells -> pre-fills Action tab)
    const slots = player.spellSlots;
    const cantrips = Array.isArray(player.cantrips) ? player.cantrips : [];
    const spells = Array.isArray(player.spells) ? player.spells : [];
    if (slots || cantrips.length > 0 || spells.length > 0) {
      els.heroSpellsCard.classList.remove('hidden');
      if (slots && slots.max > 0) {
        els.heroSlotsText.textContent = `${slots.current ?? 0} / ${slots.max}`;
        let pipsHtml = '';
        for (let i = 0; i < slots.max; i++) {
          const filled = i < (slots.current ?? 0);
          pipsHtml += `<span class="slot-pip ${filled ? 'filled' : 'empty'}">${filled ? '✦' : '✧'}</span>`;
        }
        els.heroSlotsPips.innerHTML = pipsHtml;
        els.heroSlotsPips.classList.remove('hidden');
      } else {
        els.heroSlotsText.textContent = '';
        els.heroSlotsPips.classList.add('hidden');
      }

      renderSpellGroup(els.heroCantripsWrap, els.heroCantripsList, cantrips, true);
      renderSpellGroup(els.heroSpellsWrap, els.heroSpellsList, spells, false, slots?.current === 0);
    } else {
      els.heroSpellsCard.classList.add('hidden');
    }

    // Ability
    els.heroAbilityName.textContent = player.ability?.name || 'Klassenfähigkeit';
    els.heroAbilityDesc.textContent = player.ability?.description || '';

    syncStory(player);

    // Inventory & Equipped Slots (Diablo-Style)
    renderEquippedAndBackpack(player);

    // Adventure Chronicle
    renderChronicleSection(Array.isArray(state.gameState.chronicle) ? state.gameState.chronicle : []);
  }

  function lookupItemDetails(itemName) {
    if (!itemName) return null;
    const p = state.gameState?.player;
    const detailed = Array.isArray(p?.inventoryDetailed) ? p.inventoryDetailed : [];
    const found = detailed.find((it) => it.name.toLowerCase() === itemName.toLowerCase());
    if (found) return found;

    const cat = state.itemCatalog[itemName.toLowerCase()];
    if (cat) return { ...cat, name: cat.name || itemName };

    return {
      name: itemName,
      icon: '🎒',
      category: 'ausruestung',
      slot: null,
      rarity: 'common',
      price: 10,
      sellPrice: 5,
      description: 'Ein nützlicher Gegenstand für dein Abenteuer.'
    };
  }

  function getCompactItemStatPill(item) {
    if (item.damageDice) return formatDiceDe(item.damageDice);
    if (item.acBonus) return `+${item.acBonus} RK`;
    if (item.healDice) return `${formatDiceDe(item.healDice)} HP`;
    return '';
  }

  function renderEquippedAndBackpack(player) {
    const equipped = player.equipped || { weapon: null, armor: null, trinket: null };
    const slotDefs = [
      { key: 'weapon', label: 'Waffe', emptyIcon: '⚔️' },
      { key: 'armor', label: 'Rüstung', emptyIcon: '🛡️' },
      { key: 'trinket', label: 'Talisman', emptyIcon: '💍' }
    ];

    els.equippedSlotsGrid.innerHTML = slotDefs
      .map((s) => {
        const itemName = equipped[s.key];
        if (!itemName) {
          return `
            <button type="button" class="equipped-slot-btn" disabled>
              <span class="eq-slot-label">${s.label}</span>
              <span class="eq-slot-icon" style="opacity:0.35">${s.emptyIcon}</span>
              <span class="eq-slot-empty">Leer</span>
            </button>
          `;
        }
        const det = lookupItemDetails(itemName);
        const rarity = det.rarity || 'common';
        return `
          <button type="button" class="equipped-slot-btn filled rarity-${escapeHtml(rarity)}" data-eq-slot="${s.key}">
            <span class="eq-slot-label">${s.label}</span>
            <span class="eq-slot-icon">${escapeHtml(det.icon || s.emptyIcon)}</span>
            <span class="eq-slot-name">${escapeHtml(det.name)}</span>
          </button>
        `;
      })
      .join('');

    els.equippedSlotsGrid.querySelectorAll('.equipped-slot-btn.filled').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slotKey = btn.dataset.eqSlot;
        const itemName = equipped[slotKey];
        if (!itemName) return;
        const det = { ...lookupItemDetails(itemName), equippedSlot: slotKey };
        openItemInspector(det, 'backpack');
      });
    });

    // Backpack capacity
    const detailed = Array.isArray(player.inventoryDetailed) && player.inventoryDetailed.length
      ? player.inventoryDetailed
      : (Array.isArray(player.inventory) ? player.inventory.map((n, i) => ({ index: i, ...lookupItemDetails(n) })) : []);
    const count = Array.isArray(player.inventory) ? player.inventory.length : detailed.length;
    const maxInv = player.maxInventory || 12;
    const capPct = Math.min(100, Math.round((count / Math.max(1, maxInv)) * 100));

    els.inventoryCount.textContent = `${count} / ${maxInv} Plätze`;
    els.inventoryCapacityFill.style.width = `${capPct}%`;
    els.inventoryCapacityFill.classList.remove('cap-warn', 'cap-full');
    if (count >= maxInv) els.inventoryCapacityFill.classList.add('cap-full');
    else if (capPct >= 80) els.inventoryCapacityFill.classList.add('cap-warn');

    if (detailed.length === 0) {
      els.heroInventory.innerHTML = '<li class="condition-empty">Dein Rucksack ist leer.</li>';
      return;
    }

    els.heroInventory.innerHTML = detailed
      .map((item, idx) => {
        const rarity = item.rarity || 'common';
        const statPill = getCompactItemStatPill(item);
        const eqBadge = item.equippedSlot ? '<span class="inv-equipped-badge">✓ Aktiv</span>' : '';
        return `
          <li>
            <button type="button" class="inventory-row-btn rarity-${escapeHtml(rarity)}" data-inv-idx="${idx}">
              <span class="inv-left">
                <span class="inv-icon">${escapeHtml(item.icon || '🎒')}</span>
                <span class="inv-name-wrap">
                  <div class="inv-name rarity-${escapeHtml(rarity)}">${escapeHtml(item.name)}</div>
                </span>
              </span>
              <span class="inv-right">
                ${statPill ? `<span class="inv-stat-pill">${escapeHtml(statPill)}</span>` : ''}
                ${eqBadge}
                <span class="tap-arrow">›</span>
              </span>
            </button>
          </li>
        `;
      })
      .join('');

    els.heroInventory.querySelectorAll('.inventory-row-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = detailed[Number(btn.dataset.invIdx)];
        if (item) openItemInspector(item, 'backpack');
      });
    });
  }

  function calcDiceAverage(diceStr) {
    const m = String(diceStr || '').trim().toLowerCase().match(/^(\d+)d(\d+)([+-]\d+)?$/);
    if (!m) return 0;
    const count = Number(m[1]);
    const sides = Number(m[2]);
    const flat = m[3] ? Number(m[3]) : 0;
    return count * ((sides + 1) / 2) + flat;
  }

  function getWeaponStats(item, player) {
    const diceStr = item.damageDice || item.weapon?.dice;
    if (!diceStr) return null;
    const statCode = item.damageStat || item.weapon?.stat || 'STR';
    const statMod = player.modifiers?.[statCode] ?? getModifier(player.stats?.[statCode] ?? 10);
    const prof = player.proficiencyBonus ?? 2;
    const atkBonus = prof + statMod + (item.attackBonus || 0);
    const avgDmg = calcDiceAverage(diceStr) + statMod;
    return {
      diceStr,
      statCode,
      statMod,
      atkBonus,
      avgDmg,
      damageType: item.damageType || item.weapon?.type || ''
    };
  }

  function openItemInspector(item, source = 'backpack') {
    const player = state.gameState?.player;
    if (!item || !player) return;

    state.inspectorModal.open = true;
    state.inspectorModal.item = item;
    state.inspectorModal.source = source;
    state.inspectorModal.confirmDrop = false;

    const rarity = item.rarity || 'common';
    els.inspectorModalCard.className = `modal-card inspector-modal-card rarity-${rarity}`;
    els.inspectorItemIcon.textContent = item.icon || '🎒';
    els.inspectorItemName.textContent = item.name || 'Gegenstand';

    els.inspectorRarityBadge.className = `rarity-badge rarity-${rarity}`;
    els.inspectorRarityBadge.textContent = RARITY_LABELS[rarity] || 'Gewöhnlich';
    els.inspectorCategoryBadge.textContent = CATEGORY_LABELS[item.category] || 'Gegenstand';

    const isEquipped = source === 'backpack' && Boolean(item.equippedSlot);
    els.inspectorEquippedTag.classList.toggle('hidden', !isEquipped);
    window.showArt($('loot-picture'),item.imageUrl);
    els.inspectorItemDesc.textContent = item.description || '';
    showError(els.inspectorError, '');

    // Stats block
    const statBoxes = [];
    const wStats = getWeaponStats(item, player);
    if (wStats) {
      statBoxes.push({ lbl: 'Schadenswürfel', val: `${formatDiceDe(wStats.diceStr)} ${formatMod(wStats.statMod)}` });
      statBoxes.push({ lbl: 'Ø Schaden', val: `${wStats.avgDmg.toFixed(1)} ${wStats.damageType}`.trim() });
      statBoxes.push({ lbl: 'Trefferbonus', val: formatMod(wStats.atkBonus) });
      statBoxes.push({ lbl: 'Attribut', val: `${wStats.statCode} (${formatMod(wStats.statMod)})` });
    }
    if (item.acBonus) {
      statBoxes.push({ lbl: 'Rüstungsklasse', val: `+${item.acBonus} RK` });
    }
    if (item.healDice) {
      statBoxes.push({ lbl: 'Heilung', val: `${formatDiceDe(item.healDice)} HP` });
    }

    if (statBoxes.length > 0) {
      els.inspectorStatsBlock.innerHTML = statBoxes
        .map((b) => `<div class="inspector-stat-box"><span class="is-lbl">${escapeHtml(b.lbl)}</span><strong>${escapeHtml(b.val)}</strong></div>`)
        .join('');
      els.inspectorStatsBlock.classList.remove('hidden');
    } else {
      els.inspectorStatsBlock.classList.add('hidden');
    }

    // Diablo Stat Comparison Block
    const slot = item.slot;
    const equippedMap = player.equipped || {};
    const curEquippedName = slot ? equippedMap[slot] : null;
    const isSameEquipped = curEquippedName && curEquippedName.toLowerCase() === String(item.name || '').toLowerCase();

    if (slot && !isSameEquipped) {
      const deltas = [];
      if (!curEquippedName) {
        els.inspectorCompareTarget.textContent = 'Slot aktuell leer';
        if (wStats) deltas.push({ cls: 'up', txt: `▲ +${wStats.avgDmg.toFixed(1)} Ø Schaden` });
        if (item.acBonus) deltas.push({ cls: 'up', txt: `▲ +${item.acBonus} RK` });
      } else {
        const curItem = lookupItemDetails(curEquippedName);
        els.inspectorCompareTarget.textContent = `${curItem.icon || ''} ${curItem.name}`.trim();

        const curW = getWeaponStats(curItem, player);
        if (wStats && curW) {
          const dDmg = +(wStats.avgDmg - curW.avgDmg).toFixed(1);
          const dAtk = wStats.atkBonus - curW.atkBonus;
          deltas.push({
            cls: dDmg > 0 ? 'up' : dDmg < 0 ? 'down' : 'same',
            txt: `${dDmg > 0 ? '▲ +' : dDmg < 0 ? '▼ ' : '= '}${dDmg} Ø Schaden`
          });
          deltas.push({
            cls: dAtk > 0 ? 'up' : dAtk < 0 ? 'down' : 'same',
            txt: `${dAtk > 0 ? '▲ +' : dAtk < 0 ? '▼ ' : '= '}${dAtk} Treffer`
          });
        }
        if (item.acBonus || curItem.acBonus) {
          const dAc = (item.acBonus || 0) - (curItem.acBonus || 0);
          deltas.push({
            cls: dAc > 0 ? 'up' : dAc < 0 ? 'down' : 'same',
            txt: `${dAc > 0 ? '▲ +' : dAc < 0 ? '▼ ' : '= '}${dAc} RK`
          });
        }
      }

      if (deltas.length > 0) {
        els.inspectorCompareDeltas.innerHTML = deltas
          .map((d) => `<span class="delta-pill ${d.cls}">${escapeHtml(d.txt)}</span>`)
          .join('');
        els.inspectorCompareBlock.classList.remove('hidden');
      } else {
        els.inspectorCompareBlock.classList.add('hidden');
      }
    } else {
      els.inspectorCompareBlock.classList.add('hidden');
    }

    // Value row
    const sellPrice = Math.max(1, item.sellPrice || Math.floor((item.price || 10) * 0.5));
    if (source === 'shop') {
      els.inspectorValueRow.innerHTML = `<span>🪙 Kaufpreis: ${item.price ?? 0} Gold</span><span>Dein Gold: 🪙 ${player.gold ?? 0}</span>`;
    } else {
      els.inspectorValueRow.innerHTML = `<span>💰 Verkaufswert: ${sellPrice} Gold</span><span>${state.gameState?.shop?.open ? '🛒 Händler geöffnet' : ''}</span>`;
    }

    renderInspectorActions(item, source, isEquipped, sellPrice);
    els.itemInspectorModal.classList.remove('hidden');
  }

  function renderInspectorActions(item, source, isEquipped, sellPrice) {
    const player = state.gameState?.player;
    const shopOpen = Boolean(state.gameState?.shop?.open);
    els.inspectorActions.innerHTML = '';

    if (source === 'shop') {
      const gold = player?.gold ?? 0;
      const count = player?.inventory?.length ?? 0;
      const maxInv = player?.maxInventory || 12;
      const full = count >= maxInv;
      const poor = gold < (item.price ?? 0);

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'btn-primary btn-large';
      if (full) {
        buyBtn.disabled = true;
        buyBtn.textContent = `🎒 Rucksack voll (${count}/${maxInv})`;
      } else if (poor) {
        buyBtn.disabled = true;
        buyBtn.textContent = `🪙 Nicht genug Gold (${item.price} nötig)`;
      } else {
        buyBtn.textContent = `🛒 Kaufen (${item.price} Gold)`;
        buyBtn.addEventListener('click', () => {
          buyShopItem(item.id, buyBtn, true);
        });
      }
      els.inspectorActions.appendChild(buyBtn);
      return;
    }

    // Backpack actions
    if (item.slot && !isEquipped) {
      const eqBtn = document.createElement('button');
      eqBtn.type = 'button';
      eqBtn.className = 'btn-primary btn-large';
      eqBtn.textContent = '⚔️ Ausrüsten';
      eqBtn.addEventListener('click', () => equipBackpackItem(item.name, eqBtn));
      els.inspectorActions.appendChild(eqBtn);
    }

    const consumable = Boolean(item.consumable) || isConsumableItem(item.name);
    if (consumable) {
      const useBtn = document.createElement('button');
      useBtn.type = 'button';
      useBtn.className = 'btn-primary btn-large';
      useBtn.textContent = /gegengift/i.test(item.name) ? '🧪 Gegengift benutzen' : '🧪 Trinken / Benutzen';
      useBtn.addEventListener('click', () => {
        useConsumableItem(item.name, useBtn);
        closeItemInspector();
      });
      els.inspectorActions.appendChild(useBtn);
    } else {
      const actBtn = document.createElement('button');
      actBtn.type = 'button';
      actBtn.className = 'btn-secondary btn-large';
      actBtn.textContent = '▶ Als Aktion nutzen';
      actBtn.addEventListener('click', () => {
        closeItemInspector();
        prefillActionAndSwitch(`Ich benutze ${item.name}: `);
      });
      els.inspectorActions.appendChild(actBtn);
    }

    if (shopOpen) {
      const sellBtn = document.createElement('button');
      sellBtn.type = 'button';
      sellBtn.className = 'btn-secondary btn-large';
      sellBtn.style.borderColor = 'var(--border-gold)';
      sellBtn.style.color = 'var(--gold-bright)';
      sellBtn.textContent = `💰 Verkaufen (+${sellPrice} Gold)`;
      sellBtn.addEventListener('click', () => sellBackpackItem(item.name, sellBtn));
      els.inspectorActions.appendChild(sellBtn);
    }

    // 2-step inline drop confirmation
    const dropBtn = document.createElement('button');
    dropBtn.type = 'button';
    dropBtn.className = 'btn-secondary btn-large';
    dropBtn.style.color = '#fda4af';
    dropBtn.textContent = '🗑️ Ablegen / Aussondern';
    dropBtn.addEventListener('click', () => {
      if (!state.inspectorModal.confirmDrop) {
        state.inspectorModal.confirmDrop = true;
        dropBtn.className = 'btn-secondary btn-large btn-drop-confirm';
        dropBtn.textContent = '⚠️ Wirklich ablegen? (Nochmal tippen)';
      } else {
        dropBackpackItem(item.name, dropBtn);
      }
    });
    els.inspectorActions.appendChild(dropBtn);
  }

  function closeItemInspector() {
    state.inspectorModal.open = false;
    state.inspectorModal.item = null;
    state.inspectorModal.confirmDrop = false;
    els.itemInspectorModal.classList.add('hidden');
  }

  function equipBackpackItem(itemName, btnEl) {
    if (!state.playerId) return;
    if (btnEl) btnEl.disabled = true;
    showError(els.inspectorError, '');
    socket.emit('player:equip_item', { playerId: state.playerId, itemName }, (res) => {
      if (btnEl) btnEl.disabled = false;
      if (!res || !res.ok) {
        showError(els.inspectorError, res?.error || 'Konnte nicht ausgerüstet werden.');
        return;
      }
      closeItemInspector();
      showToast({ icon: '⚔️', title: 'Ausgerüstet!', message: itemName, type: 'success', duration: 3000 });
    });
  }

  function sellBackpackItem(itemName, btnEl, errorEl = els.inspectorError) {
    if (!state.playerId) return;
    if (btnEl) btnEl.disabled = true;
    showError(errorEl, '');
    socket.emit('player:sell_item', { playerId: state.playerId, itemName }, (res) => {
      if (btnEl) btnEl.disabled = false;
      if (!res || !res.ok) {
        showError(errorEl, res?.error || 'Verkauf fehlgeschlagen.');
        return;
      }
      closeItemInspector();
      showToast({
        icon: '💰',
        title: `Verkauft: ${itemName}`,
        message: `+${res.sellPrice ?? 0} Gold erhalten!`,
        type: 'gold',
        duration: 3500
      });
    });
  }

  function dropBackpackItem(itemName, btnEl) {
    if (!state.playerId) return;
    if (btnEl) btnEl.disabled = true;
    showError(els.inspectorError, '');
    socket.emit('player:drop_item', { playerId: state.playerId, itemName }, (res) => {
      if (btnEl) btnEl.disabled = false;
      if (!res || !res.ok) {
        showError(els.inspectorError, res?.error || 'Konnte nicht abgelegt werden.');
        return;
      }
      closeItemInspector();
      showToast({ icon: '🗑️', title: 'Abgelegt', message: `${itemName} wurde aus dem Rucksack entfernt.`, duration: 3000 });
    });
  }

  function isConsumableItem(name) {
    return /^(starker\s+)?heiltrank$|^gegengift$/i.test(String(name || '').trim());
  }

  function prefillActionAndSwitch(text) {
    if (state.gameState?.player?.pendingAction) {
      state.isEditingAction = true;
    }
    els.actionTextarea.value = text;
    updateCharCounter();
    switchTab('action');
    renderActionTab();
    els.actionTextarea.focus();
  }

  function useConsumableItem(itemName, btnEl) {
    if (!state.playerId) return;
    if (btnEl) btnEl.disabled = true;

    socket.emit('player:use_item', { playerId: state.playerId, itemName }, (res) => {
      if (btnEl) btnEl.disabled = false;
      if (!res || !res.ok) {
        showToast({
          icon: '⚠️',
          title: itemName,
          message: res?.error || res?.hint || 'Konnte nicht benutzt werden.',
          type: 'error'
        });
        return;
      }

      if (res.effect === 'heal') {
        const rollsStr = Array.isArray(res.rolls) ? ` (${res.rolls.join('+')})` : '';
        showToast({
          icon: '🧪',
          title: `${itemName}: +${res.total} HP geheilt!`,
          message: `Würfel${rollsStr} → ❤️ ${res.hp ?? res.player?.hp}/${res.maxHp ?? res.player?.maxHp} HP`,
          type: 'success',
          duration: 4500
        });
      } else if (res.effect === 'cure') {
        showToast({
          icon: '🧪',
          title: `${itemName} genutzt!`,
          message: 'Vergiftung wurde neutralisiert.',
          type: 'success',
          duration: 4000
        });
      } else if (res.hint) {
        prefillActionAndSwitch(`Ich benutze ${itemName}: `);
      }
    });
  }

  function renderChronicleSection(chronicle) {
    els.chronicleCountBadge.textContent = String(chronicle.length);
    els.chronicleToggleBtn.setAttribute('aria-expanded', String(state.chronicleExpanded));
    els.chronicleBody.classList.toggle('hidden', !state.chronicleExpanded);

    if (chronicle.length === 0) {
      els.chronicleList.innerHTML = '<div class="qa-pending">Noch keine abgeschlossenen Abenteuer in der Chronik.</div>';
      return;
    }

    const sorted = [...chronicle].sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
    els.chronicleList.innerHTML = sorted
      .map((c) => {
        const dateStr = c.completedAt
          ? new Date(c.completedAt).toLocaleDateString('de-DE')
          : '';
        const bossTags = (c.defeatedBosses || [])
          .map((b) => `<span class="chronicle-tag boss">💀 ${escapeHtml(b)}</span>`)
          .join('');
        const heroTags = (c.heroes || [])
          .map((h) => `<span class="chronicle-tag">🛡️ ${escapeHtml(h)}</span>`)
          .join('');
        return `
          <div class="chronicle-entry">
            <div class="chronicle-entry-head">
              <span class="chronicle-entry-title">${escapeHtml(c.title || 'Abenteuer')}</span>
              <span class="chronicle-entry-date">${escapeHtml(dateStr)}</span>
            </div>
            ${c.summary ? `<div class="chronicle-entry-summary">${escapeHtml(c.summary)}</div>` : ''}
            <div class="chronicle-tags">${bossTags}${heroTags}</div>
          </div>
        `;
      })
      .join('');
  }

  function renderWhispersTab() {
    const whispers = Array.isArray(state.gameState?.player?.whispers)
      ? [...state.gameState.player.whispers]
      : [];

    whispers.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    updateWhisperBadge();

    if (whispers.length === 0) {
      els.whispersList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🕯️</div>
          <p>Noch keine geheimen Nachrichten vom Spielleiter.</p>
        </div>
      `;
      return;
    }

    els.whispersList.innerHTML = whispers
      .map(
        (w) => `
          <article class="whisper-card">
            <div class="whisper-meta">
              <span>🤫 Spielleiter flüstert</span>
              <span>${escapeHtml(formatTime(w.timestamp))}</span>
            </div>
            <p class="whisper-text">${escapeHtml(w.text)}</p>
          </article>
        `
      )
      .join('');
  }

  function updateWhisperBadge() {
    if (state.unreadWhispers > 0) {
      els.whisperBadge.textContent = state.unreadWhispers > 9 ? '9+' : String(state.unreadWhispers);
      els.whisperBadge.classList.remove('hidden');
    } else {
      els.whisperBadge.classList.add('hidden');
    }
    updateMessagesBadge();
  }

  function updateMessagesBadge() {
    const unread = state.unreadChat + state.unreadWhispers;
    $('messages-badge').textContent = unread > 9 ? '9+' : String(unread);
    $('messages-badge').classList.toggle('hidden', !unread);
  }

  function toggleMenu(open) {
    if (open) {
      const badge = $('gm-status-badge');
      $('menu-gm-state').textContent = badge.dataset.state === 'free' ? '' : badge.textContent;
    }
    els.mainMenu.hidden = !open;
    els.menuBtn.setAttribute('aria-expanded', String(open));
  }

  // ==================== TABS ====================
  const tabOffsets = new Map();
  let tabBeforeHero = 'action';
  function switchTab(tabName) {
    const area = document.querySelector('.tab-content-area');
    tabOffsets.set(state.activeTab, area.scrollTop);
    if (tabName === 'hero' && state.activeTab !== 'hero') tabBeforeHero = state.activeTab;
    state.activeTab = tabName;
    toggleMenu(false);
    const messages = tabName === 'chat' || tabName === 'whispers';
    $('message-switch').hidden = !messages;
    document.querySelectorAll('[data-messages]').forEach((btn) =>
      btn.setAttribute('aria-pressed', String(btn.dataset.messages === tabName)));
    els.heroOpen.setAttribute('aria-expanded', String(tabName === 'hero'));
    $('menu-gm').classList.toggle('active', tabName === 'gm');

    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const active = btn.dataset.tab === (messages ? 'chat' : tabName);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    $('tab-chat').classList.toggle('active', tabName === 'chat');
    if(tabName==='chat') roomChat.read();
    $('tab-action').classList.toggle('active', tabName === 'action');
    $('tab-hero').classList.toggle('active', tabName === 'hero');
    $('tab-journal').classList.toggle('active', tabName === 'journal');
    $('tab-whispers').classList.toggle('active', tabName === 'whispers');
    $('tab-gm').classList.toggle('active', tabName === 'gm');
    if (tabName === 'gm') playerGm.onOpen();
    area.scrollTop = tabOffsets.get(tabName) || 0;

    if (tabName === 'whispers') {
      state.unreadWhispers = 0;
      updateWhisperBadge();
    }
  }

  // ==================== ASK QUESTION (NON-BINDING) ====================
  function sendQuestion() {
    const text = els.qaInput.value.trim();
    if (!text) {
      showError(els.qaError, 'Bitte gib eine Frage ein.');
      return;
    }
    if (!state.playerId) return;

    showError(els.qaError, '');
    els.qaSendBtn.disabled = true;

    socket.emit('player:ask', { playerId: state.playerId, text }, (res) => {
      els.qaSendBtn.disabled = false;
      if (!res || !res.ok) {
        showError(els.qaError, res?.error || 'Frage konnte nicht gesendet werden.');
        return;
      }
      els.qaInput.value = '';
      state.qaExpanded = true;
      showToast({
        icon: '❓',
        title: 'Privat an die Spielleitung gesendet',
        message: 'Der Spielleiter antwortet gleich – deine Aktion bleibt frei!',
        duration: 3000
      });
    });
  }

  // ==================== BACKSTORY SAVE ====================
  let storyKey, savingStory, storyBase;
  function storyStatus(message) {
    els.backstorySaveStatus.textContent = message;
    els.backstorySaveStatus.classList.toggle('draft', state.backstoryDirty);
    $('discard-story').classList.toggle('hidden', !state.backstoryDirty || !!savingStory);
    els.saveBackstoryBtn.disabled = !!savingStory || !state.backstoryDirty;
  }

  function syncStory(player) {
    const key = 'camel.story.' + JSON.stringify([state.gameState.activeSlot,player.id]);
    const saved = player.backstory || '';
    if (key !== storyKey) {
      storyKey = key;
      savingStory = null;
      let draft;
      try { draft = JSON.parse(localStorage.getItem(key)); } catch {}
      storyBase = draft?.base ?? saved;
      els.heroBackstoryTextarea.value = draft?.text ?? saved;
      storyChanged();
    } else if (!state.backstoryDirty && !savingStory && saved !== storyBase) {
      storyBase = saved;
      els.heroBackstoryTextarea.value = saved;
      storyStatus('Gespeichert');
    } else if (state.backstoryDirty && !savingStory && saved !== storyBase) {
      storyChanged();
    }
  }

  function storyChanged() {
    const text = els.heroBackstoryTextarea.value;
    const saved = state.gameState.player.backstory || '';
    state.backstoryDirty = !!savingStory || text.trim() !== saved;
    if (!state.backstoryDirty) storyBase = saved;
    let message = state.backstoryDirty ? 'Entwurf auf diesem Gerät' : 'Gespeichert';
    try {
      if (state.backstoryDirty) localStorage.setItem(storyKey,JSON.stringify({text,base:storyBase}));
      else localStorage.removeItem(storyKey);
    } catch { if (state.backstoryDirty) message = 'Ungespeichert'; }
    if (saved !== storyBase) message = 'Servertext geändert. Speichern überschreibt ihn.';
    storyStatus(savingStory ? 'Speichere…' : message);
  }

  async function saveBackstory() {
    if (!state.playerId || savingStory || !state.backstoryDirty) return;
    if (!socket.connected) return storyStatus('Offline · noch nicht gespeichert');
    const backstory = els.heroBackstoryTextarea.value.trim();
    const key = storyKey;
    const base = state.gameState.player.backstory || '';
    if (storyBase !== base && !confirm('Die Geschichte wurde anderswo geändert. Diesen Servertext überschreiben?')) return;
    const request = savingStory = {};
    storyStatus('Speichere…');
    let reply;
    try {
      reply = await socket.timeout(12000).emitWithAck('player:update_backstory',{
        playerId:state.playerId, backstory, base, slot:state.gameState.activeSlot
      });
    } catch {}
    if (key !== storyKey || request !== savingStory) return;
    savingStory = null;
    if (!reply?.ok || reply.player?.backstory !== backstory) {
      if (reply?.current !== undefined) state.gameState.player.backstory = reply.current;
      storyStatus(reply?.error || 'Speichern nicht bestätigt. Bitte erneut versuchen.');
      return;
    }
    state.gameState.player.backstory = storyBase = backstory;
    if (els.heroBackstoryTextarea.value.trim() === backstory) els.heroBackstoryTextarea.value = backstory;
    storyChanged();
  }

  // ==================== LEVEL-UP MODAL ====================
  function openLevelUpModal() {
    const p = state.gameState?.player;
    if (!p || !p.pendingLevelUp) return;

    state.levelUpModal.open = true;
    state.levelUpModal.selectedStat = null;
    showError(els.levelupError, '');

    const nextLv = (p.level || 1) + 1;
    els.levelupModalTitle.textContent = `Stufe ${p.level || 1} → Stufe ${nextLv}`;

    const stats = p.stats || {};
    els.levelupStatGrid.innerHTML = STAT_KEYS.map((code) => {
      const cur = stats[code] ?? 10;
      const next = Math.min(20, cur + 1);
      const curMod = getModifier(cur);
      const nextMod = getModifier(next);
      const maxed = cur >= 20;
      const modUp = nextMod > curMod;
      return `
        <button
          type="button"
          class="levelup-stat-option"
          data-stat="${code}"
          role="radio"
          aria-checked="false"
          ${maxed ? 'disabled' : ''}
        >
          <div class="lu-stat-top">
            <span class="lu-stat-code">${code}</span>
            <span class="lu-stat-name">${escapeHtml(state.statNames[code] || code)}</span>
          </div>
          <div class="lu-stat-change">
            ${cur}<span class="arrow">→</span>${next}
          </div>
          <div class="lu-mod-change">
            ${modUp ? `Mod: ${formatMod(curMod)} → ${formatMod(nextMod)} ✨` : `Mod: ${formatMod(curMod)}`}
          </div>
        </button>
      `;
    }).join('');

    els.levelupStatGrid.querySelectorAll('.levelup-stat-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.levelUpModal.selectedStat = btn.dataset.stat;
        els.levelupStatGrid.querySelectorAll('.levelup-stat-option').forEach((b) => {
          const sel = b.dataset.stat === state.levelUpModal.selectedStat;
          b.classList.toggle('selected', sel);
          b.setAttribute('aria-checked', String(sel));
        });
        els.levelupConfirmBtn.disabled = false;
      });
    });

    els.levelupConfirmBtn.disabled = true;
    els.levelupModal.classList.remove('hidden');
  }

  function confirmLevelUp() {
    if (!state.playerId || !state.levelUpModal.selectedStat) return;
    els.levelupConfirmBtn.disabled = true;
    showError(els.levelupError, '');

    socket.emit(
      'player:level_up',
      { playerId: state.playerId, statToBoost: state.levelUpModal.selectedStat },
      (res) => {
        if (!res || !res.ok) {
          els.levelupConfirmBtn.disabled = false;
          showError(els.levelupError, res?.error || 'Stufenaufstieg fehlgeschlagen.');
          return;
        }
        closeLevelUpModal();
        if (res.state) applyPlayerState(res.state);
        const lv = res.player?.level || state.gameState?.player?.level || '';
        showToast({
          icon: '🎉',
          title: `Stufe ${lv} erreicht!`,
          message: `${state.levelUpModal.selectedStat || 'Attribut'} +1 & neue Lebenspunkte erhalten!`,
          type: 'gold',
          duration: 5000
        });
      }
    );
  }

  function closeLevelUpModal() {
    state.levelUpModal.open = false;
    state.levelUpModal.selectedStat = null;
    els.levelupModal.classList.add('hidden');
  }

  // ==================== SHOP MODAL ====================
  function openShopModal() {
    const shop = state.gameState?.shop;
    if (!shop || !shop.open) return;

    state.shopModal.open = true;
    state.shopModal.mode = 'buy';
    state.shopModal.confirmSell = null;
    showError(els.shopError, '');
    els.shopModalTitle.textContent = shop.name || 'Wandernder Händler';
    if (shop.greeting) {
      els.shopGreeting.textContent = `„${shop.greeting}“`;
      els.shopGreeting.classList.remove('hidden');
    } else {
      els.shopGreeting.classList.add('hidden');
    }

    renderShopModalItems();
    els.shopModal.classList.remove('hidden');
  }

  function closeShopModal() {
    state.shopModal.open = false;
    els.shopModal.classList.add('hidden');
  }

  function renderShopModalItems() {
    const shop = state.gameState?.shop;
    const player = state.gameState?.player;
    if (!shop || !player) return;

    const gold = player.gold ?? 0;
    els.shopPlayerGold.textContent = String(gold);

    const selling = state.shopModal.mode === 'sell';
    els.shopModal.querySelectorAll('.shop-mode').forEach((btn) => {
      const active = btn.dataset.mode === state.shopModal.mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const allItems = selling
      ? player.inventoryDetailed || []
      : Array.isArray(shop.items) && shop.items.length ? shop.items : state.shopCatalog;
    const cat = state.shopModal.category;
    const filtered = cat === 'alle' ? allItems : allItems.filter((it) => it.category === cat);

    els.shopCategories.querySelectorAll('.shop-cat-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cat === cat);
    });

    if (filtered.length === 0) {
      els.shopItemsList.innerHTML = `<div class="qa-pending">${
        selling && !allItems.length ? 'Dein Rucksack ist leer.' : 'Keine Artikel in dieser Kategorie.'}</div>`;
      return;
    }

    if (selling) {
      renderSellItems(filtered);
      return;
    }

    els.shopItemsList.innerHTML = filtered
      .map((item, idx) => {
        const canAfford = gold >= (item.price ?? 0);
        const rarity = item.rarity || 'common';
        const extra = item.damageDice || item.weapon?.dice
          ? ` (${formatDiceDe(item.damageDice || item.weapon.dice)})`
          : item.acBonus
            ? ` (+${item.acBonus} RK)`
            : '';
        return `
          <div class="shop-item-card rarity-${escapeHtml(rarity)}">
            <button type="button" class="shop-item-info" data-shop-inspect-idx="${idx}">
              <div class="shop-item-name">${escapeHtml(item.icon || '🛒')} ${escapeHtml(item.name)}${escapeHtml(extra)}</div>
              <div class="shop-item-desc">${escapeHtml(item.description || '')}</div>
              <span class="shop-inspect-hint">🔍 Prüfen &amp; Vergleichen</span>
            </button>
            <div class="shop-item-action">
              <span class="shop-price">🪙 ${item.price}</span>
              <button type="button" class="shop-buy-btn" data-item-id="${escapeHtml(item.id)}" ${canAfford ? '' : 'disabled'}>
                Kaufen
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    els.shopItemsList.querySelectorAll('.shop-item-info').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = filtered[Number(btn.dataset.shopInspectIdx)];
        if (item) openItemInspector(item, 'shop');
      });
    });

    els.shopItemsList.querySelectorAll('.shop-buy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        buyShopItem(btn.dataset.itemId, btn, false);
      });
    });
  }

  function renderSellItems(items) {
    els.shopItemsList.innerHTML = items
      .map((item, idx) => {
        const price = Math.max(1, item.sellPrice || Math.floor((item.price || 10) * 0.5));
        const confirming = state.shopModal.confirmSell === item.index;
        return `
          <div class="shop-item-card rarity-${escapeHtml(item.rarity || 'common')}">
            <button type="button" class="shop-item-info" data-idx="${idx}">
              <div class="shop-item-name">${escapeHtml(item.icon || '🎒')} ${escapeHtml(item.name)}</div>
              <div class="shop-item-desc">${item.equippedSlot ? '<strong>Ausgerüstet</strong> · ' : ''}${escapeHtml(item.description || '')}</div>
            </button>
            <div class="shop-item-action">
              <span class="shop-price">+${price} 🪙</span>
              <button type="button" class="shop-buy-btn" data-idx="${idx}">${confirming ? 'Sicher?' : 'Verkaufen'}</button>
            </div>
          </div>
        `;
      })
      .join('');

    els.shopItemsList.querySelectorAll('.shop-item-info').forEach((btn) => {
      btn.addEventListener('click', () => openItemInspector(items[Number(btn.dataset.idx)], 'backpack'));
    });
    els.shopItemsList.querySelectorAll('.shop-buy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = items[Number(btn.dataset.idx)];
        if (state.shopModal.confirmSell !== item.index) {
          state.shopModal.confirmSell = item.index;
          renderShopModalItems();
          return;
        }
        state.shopModal.confirmSell = null;
        showError(els.shopError, '');
        sellBackpackItem(item.name, btn, els.shopError);
      });
    });
  }

  function buyShopItem(itemId, btnEl, closeInspectorAfter = false) {
    if (!state.playerId || !itemId) return;
    showError(els.shopError, '');
    showError(els.inspectorError, '');
    if (btnEl) btnEl.disabled = true;

    socket.emit('player:buy_item', { playerId: state.playerId, itemId }, (res) => {
      if (!res || !res.ok) {
        if (btnEl) btnEl.disabled = false;
        const msg = res?.error || 'Kauf fehlgeschlagen.';
        showError(closeInspectorAfter ? els.inspectorError : els.shopError, msg);
        return;
      }
      if (closeInspectorAfter) closeItemInspector();
      const boughtName = res.item?.name || 'Gegenstand';
      showToast({
        icon: '🛒',
        title: `Gekauft: ${boughtName}`,
        message: `Verbleibendes Gold: 🪙 ${res.player?.gold ?? ''}`,
        type: 'gold',
        duration: 3500
      });
    });
  }

  // ==================== CHARACTER EDITOR MODAL ====================
  const dieColours = {gold:'Gold',ruby:'Rubin',jade:'Jade',ice:'Eis',amethyst:'Amethyst',ember:'Glut'};
  $('dice-colours').innerHTML = Object.entries(dieColours).map(([id,label]) =>
    `<label title="${label}"><input type="radio" name="dieColor" value="${id}" aria-label="${label}"><span class="die-face" data-color="${id}" aria-hidden="true"><span>20</span></span></label>`
  ).join('');
  function previewDice() {
    const cut = document.querySelector('[name="cut"]:checked').value;
    $('die-colour-label').textContent = dieColours[document.querySelector('[name="dieColor"]:checked').value];
    $('dice-colours').querySelectorAll('.die-face').forEach(face => face.dataset.cut = cut);
  }
  els.editCharModal.addEventListener('change',previewDice);

  function openEditCharModal() {
    const p = state.gameState?.player;
    if (!p) return;

    state.editCharModal.open = true;
    state.editCharModal.selectedRaceId = p.raceId || 'mensch';
    state.editCharModal.selectedIcon = p.icon || '⚔️';

    for (const [name,value] of [['dieColor',p.diceStyle?.color],['cut',p.diceStyle?.cut]]) {
      const options = Array.from(els.editCharModal.querySelectorAll('input[name="'+name+'"]'));
      (options.find(opt => opt.value === value) || options[0]).checked = true;
    }
    previewDice();
    els.editCharName.value = p.name || '';
    showError(els.editCharError, '');

    // Render avatar icons
    const icons = state.avatarIcons.includes(p.icon) ? state.avatarIcons : [p.icon, ...state.avatarIcons];
    els.editIconGrid.innerHTML = icons
      .filter(Boolean)
      .map((ic) => {
        const sel = ic === state.editCharModal.selectedIcon;
        return `<button type="button" class="edit-icon-btn ${sel ? 'selected' : ''}" data-icon="${escapeHtml(ic)}" role="radio" aria-checked="${sel}">${escapeHtml(ic)}</button>`;
      })
      .join('');

    els.editIconGrid.querySelectorAll('.edit-icon-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editCharModal.selectedIcon = btn.dataset.icon;
        els.editIconGrid.querySelectorAll('.edit-icon-btn').forEach((b) => {
          const sel = b.dataset.icon === state.editCharModal.selectedIcon;
          b.classList.toggle('selected', sel);
          b.setAttribute('aria-checked', String(sel));
        });
      });
    });

    // Render races
    els.editRaceGrid.innerHTML = state.races
      .map((r) => {
        const sel = r.id === state.editCharModal.selectedRaceId;
        return `
          <button type="button" class="edit-race-btn ${sel ? 'selected' : ''}" data-race-id="${escapeHtml(r.id)}" role="radio" aria-checked="${sel}">
            <strong>${escapeHtml(r.icon)} ${escapeHtml(r.name)}</strong>
            <small>${escapeHtml(formatRaceBonuses(r.id === p.raceId ? p.raceBonuses ?? r.bonuses : r.bonuses))}</small>
          </button>
        `;
      })
      .join('');

    els.editRaceGrid.querySelectorAll('.edit-race-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editCharModal.selectedRaceId = btn.dataset.raceId;
        els.editRaceGrid.querySelectorAll('.edit-race-btn').forEach((b) => {
          const sel = b.dataset.raceId === state.editCharModal.selectedRaceId;
          b.classList.toggle('selected', sel);
          b.setAttribute('aria-checked', String(sel));
        });
      });
    });

    els.editCharSaveBtn.disabled = false;
    els.editCharModal.classList.remove('hidden');
  }

  function closeEditCharModal() {
    state.editCharModal.open = false;
    els.editCharModal.classList.add('hidden');
  }

  function saveEditChar() {
    if (!state.playerId) return;
    const name = els.editCharName.value.trim();
    if (!name) {
      showError(els.editCharError, 'Bitte gib einen Heldennamen ein.');
      return;
    }

    showError(els.editCharError, '');
    els.editCharSaveBtn.disabled = true;

    socket.emit(
      'player:edit_character',
      {
        playerId: state.playerId,
        name,
        raceId: state.editCharModal.selectedRaceId,
        icon: state.editCharModal.selectedIcon,
        diceStyle:{color:document.querySelector('[name="dieColor"]:checked').value,cut:document.querySelector('[name="cut"]:checked').value}
      },
      (res) => {
        els.editCharSaveBtn.disabled = false;
        if (!res || !res.ok) {
          showError(els.editCharError, res?.error || 'Änderungen konnten nicht gespeichert werden.');
          return;
        }
        closeEditCharModal();
        showToast({
          icon: '✏️',
          title: 'Charakter gespeichert',
          type: 'success',
          duration: 3000
        });
      }
    );
  }

  // ==================== ACTION SUBMISSION ====================
  function updateCharCounter() {
    const {value, maxLength} = els.actionTextarea;
    const over = value.length - maxLength;
    els.charCounter.textContent = value.length + ' / ' + maxLength;
    els.actionTextarea.setAttribute('aria-invalid', String(over > 0));
    showError(els.actionError, over > 0 ? 'Bitte um ' + over + ' Zeichen kürzen.' : '');
  }

  function submitAction() {
    if (els.actionTextarea.value.length > els.actionTextarea.maxLength) {
      updateCharCounter();
      els.actionTextarea.focus();
      return;
    }
    const text = els.actionTextarea.value.trim();
    if (!text) {
      showError(els.actionError, 'Bitte beschreibe zuerst deine Aktion.');
      return;
    }
    if (!state.playerId) return;

    stopSpeechRecognition();
    showError(els.actionError, '');
    els.submitActionBtn.disabled = true;
    $('cancel-action-btn').disabled = true;

    socket.emit('player:action', { playerId: state.playerId, text }, (res) => {
      els.submitActionBtn.disabled = false;
      $('cancel-action-btn').disabled = false;
      if (!res || !res.ok) {
        showError(els.actionError, res?.error || 'Aktion konnte nicht gesendet werden.');
        return;
      }

      state.isEditingAction = false;
      if (state.gameState?.player) {
        state.gameState.player.pendingAction = res.player.pendingAction;
        renderActionTab();
      }
      fitEditor();
      if (state.activeTab === 'action') els.actionSubmittedView.scrollIntoView({block:'nearest'});
    });
  }

  // ==================== SPEECH RECOGNITION (de-DE) ====================
  function initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      state.speech.supported = false;
      els.voiceBtn.classList.add('hidden');
      return;
    }

    state.speech.supported = true;
    els.voiceBtn.classList.remove('hidden');

    const recognition = new SpeechRecognition();
    recognition.lang = 'de-DE';
    recognition.interimResults = true;
    recognition.continuous = false;

    let baseText = '';

    recognition.onstart = () => {
      state.speech.listening = true;
      baseText = els.actionTextarea.value.trim();
      els.voiceBtn.classList.add('listening');
      els.voiceBtn.querySelector('.voice-label').textContent = 'Stopp';
      els.voiceStatus.textContent = '🔴 Höre zu…';
    };

    recognition.onresult = (event) => {
      if (!state.speech.listening) return;
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      const combined = baseText ? `${baseText} ${transcript}` : transcript;
      els.actionTextarea.value = combined;
      updateCharCounter();
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') {
        els.voiceStatus.textContent = 'Mikrofon-Zugriff verweigert';
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        els.voiceStatus.textContent = 'Spracheingabe unterbrochen';
      }
      resetVoiceUi();
    };

    recognition.onend = () => {
      resetVoiceUi();
    };

    state.speech.recognition = recognition;
  }

  function resetVoiceUi() {
    state.speech.listening = false;
    els.voiceBtn.classList.remove('listening');
    const lbl = els.voiceBtn.querySelector('.voice-label');
    if (lbl) lbl.textContent = 'Sprechen';
    setTimeout(() => {
      if (!state.speech.listening) els.voiceStatus.textContent = '';
    }, 1800);
  }

  function toggleSpeechRecognition() {
    if (!state.speech.supported || !state.speech.recognition) return;
    if (state.speech.listening) {
      stopSpeechRecognition();
    } else {
      try {
        phone.stop();
        state.speech.recognition.start();
      } catch {
        resetVoiceUi();
      }
    }
  }

  function stopSpeechRecognition() {
    if (state.speech.listening && state.speech.recognition) {
      try {
        state.speech.recognition.stop();
      } catch {
        // ignore
      }
    }
  }

  // ==================== PAUSE & LEAVE ====================
  function togglePause(targetPaused) {
    if (!state.playerId || !state.gameState?.player) return;
    const nextPaused = typeof targetPaused === 'boolean' ? targetPaused : !state.gameState.player.paused;

    socket.emit('player:pause', { playerId: state.playerId, paused: nextPaused }, (res) => {
      if (!res || !res.ok) {
        showToast({ icon: '⚠️', title: 'Fehler', message: res?.error || 'Status konnte nicht geändert werden.', type: 'error' });
        return;
      }
      if (state.gameState?.player) {
        state.gameState.player.paused = nextPaused;
        renderHeader();
      }
    });
  }

  function confirmLeave() {
    if (!state.playerId) return;
    els.leaveConfirmBtn.disabled = true;

    socket.timeout(15000).emit('player:leave', { playerId: state.playerId }, (err,reply) => {
      els.leaveConfirmBtn.disabled = false;
      if (err || !reply?.ok) {
        showToast({title:'Verlassen nicht bestätigt',message:reply?.error || 'Bitte die Verbindung prüfen.'});
        return;
      }
      atlas.update(null);
      els.leaveModal.classList.add('hidden');
      localStorage.removeItem(STORAGE_KEY);
      state.playerId = null;
      state.gameState = null;
      storyKey = undefined;
      state.unreadWhispers = 0;
      state.seenWhisperIds.clear();
      state.isEditingAction = false;
      state.backstoryDirty = false;
      closeRollModal();
      closeLevelUpModal();
      closeShopModal();
      closeEditCharModal();
      closeItemInspector();
      closeInviteModal();
      playerGm.stop();
      els.actionTextarea.value = '';
      updateCharCounter();
      showScreen('join');
    });
  }

  // ==================== DICE ROLL MODAL (W20 & W4-W12) ====================
  function syncPendingRoll() {
    const req = state.gameState?.player?.pendingRoll;

    if (req) {
      // A late update must not ask for a roll that was already made.
      if (req.id === state.rollModal.lastResolvedId) return;
      const diceLabel = formatDiceDe(req.dice || '1d20');
      const label = req.skill || req.statLabel || req.stat || diceLabel;
      const dcText = req.dc ? ` (SG ${req.dc})` : '';
      els.pendingRollBanner.classList.remove('hidden');
      els.pendingRollBannerText.textContent = `🎲 ${label}${dcText} – Tippen zum Würfeln`;

      // Let the player read the current result first, the next roll opens afterwards.
      const showingResult = state.rollModal.open && (state.rollModal.rolling || state.rollModal.resolved);
      if (state.rollModal.rollId !== req.id && !showingResult) {
        openRollModal(req);
      }
    } else {
      els.pendingRollBanner.classList.add('hidden');
      const { open, rolling, resolved } = state.rollModal;
      if (open && !rolling && !resolved) {
        // The scene moved on while this phone was asleep.
        closeRollModal();
        state.rollModal.rollId = null;
      }
    }
  }

  function openRollModal(req) {
    clearInterval(state.rollModal.tumbleTimer);
    state.rollModal.open = true;
    state.rollModal.rollId = req.id;
    state.rollModal.diceSides = parseDiceSides(req.dice || '1d20');
    state.rollModal.rolling = false;
    state.rollModal.resolved = false;

    const diceDe = formatDiceDe(req.dice || '1d20');
    const rollType = req.rollType || 'check';

    els.rollTypeTag.textContent = ROLL_TYPE_LABELS[rollType] || '🎲 Würfelwurf';
    els.rollModalTitle.textContent = req.reason || 'Würfelprobe';

    if (req.skill) {
      els.rollSkillPill.textContent = `🎯 Fertigkeit: ${req.skill}`;
      els.rollSkillPill.classList.remove('hidden');
    } else {
      els.rollSkillPill.classList.add('hidden');
    }

    // Meta boxes
    const totalMod = Number(req.modifier ?? 0);
    if (req.stat) {
      els.rollMeta1Label.textContent = 'Attribut & Bonus';
      const statName = req.statLabel || state.statNames[req.stat] || req.stat;
      els.rollStatDisplay.textContent = `${req.stat} (${statName}) ${formatMod(totalMod)}`;
    } else {
      els.rollMeta1Label.textContent = 'Würfel';
      els.rollStatDisplay.textContent = totalMod !== 0 ? `${diceDe} ${formatMod(totalMod)}` : diceDe;
    }

    if (req.dc !== null && req.dc !== undefined) {
      els.rollMeta2Label.textContent = 'Schwierigkeit';
      els.rollDcDisplay.textContent = `SG ${req.dc}`;
    } else {
      els.rollMeta2Label.textContent = 'Wurfart';
      els.rollDcDisplay.textContent =
        rollType === 'damage' ? 'Schaden' : rollType === 'heal' ? 'Heilung' : diceDe;
    }

    // Advantage / Disadvantage badge
    els.rollAdvantageBadge.classList.remove('hidden', 'advantage', 'disadvantage');
    if (req.advantage === 'advantage') {
      els.rollAdvantageBadge.textContent = '⬆️ Vorteil';
      els.rollAdvantageBadge.classList.add('advantage');
    } else if (req.advantage === 'disadvantage') {
      els.rollAdvantageBadge.textContent = '⬇️ Nachteil';
      els.rollAdvantageBadge.classList.add('disadvantage');
    } else {
      els.rollAdvantageBadge.classList.add('hidden');
    }

    const style = state.gameState.player.diceStyle;
    els.d20Die.className = 'd20-die die-face';
    els.d20Die.dataset.color = style?.color || 'gold';
    els.d20Die.dataset.cut = style?.cut || 'classic';
    els.d20Value.textContent = String(state.rollModal.diceSides);
    els.rollSubdice.classList.add('hidden');
    els.rollSubdice.textContent = '';
    els.rollResultBox.classList.add('hidden');
    showError(els.rollError, '');

    els.rollExecuteBtn.textContent = `🎲 ${diceDe} würfeln!`;
    els.rollExecuteBtn.classList.remove('hidden');
    els.rollExecuteBtn.disabled = false;
    els.rollCloseBtn.classList.add('hidden');

    els.rollModal.classList.remove('hidden');
  }

  function executeRoll() {
    if (state.rollModal.rolling || state.rollModal.resolved) return;
    if (!state.playerId || !state.rollModal.rollId) return;

    state.rollModal.rolling = true;
    els.rollExecuteBtn.disabled = true;
    showError(els.rollError, '');
    els.d20Die.classList.add('rolling');

    const sides = state.rollModal.diceSides || 20;
    state.rollModal.tumbleTimer = setInterval(() => {
      els.d20Value.textContent = String(Math.floor(Math.random() * sides) + 1);
    }, 65);

    const rollStart = Date.now();
    const currentRollId = state.rollModal.rollId;

    socket.emit('player:roll', { playerId: state.playerId, rollId: currentRollId }, (res) => {
      const elapsed = Date.now() - rollStart;
      const minAnimMs = 650;
      const delay = Math.max(0, minAnimMs - elapsed);

      setTimeout(() => {
        clearInterval(state.rollModal.tumbleTimer);
        els.d20Die.classList.remove('rolling');
        state.rollModal.rolling = false;

        if (!res || !res.ok || !res.result) {
          els.rollExecuteBtn.disabled = false;
          showError(els.rollError, res?.error || 'Würfeln fehlgeschlagen.');
          return;
        }

        displayRollResult(res.result);
      }, delay);
    });
  }

  function getOutcomeBannerText(result) {
    switch (result.outcome) {
      case 'crit_success':
        return '🌟 KRITISCHER ERFOLG!';
      case 'success':
        return '✅ ERFOLG!';
      case 'fail':
        return '❌ FEHLSCHLAG';
      case 'crit_fail':
        return '💀 KRITISCHER PATZER!';
      case 'damage':
        return `💥 ${result.total} SCHADEN!`;
      case 'heal':
        return `💚 +${result.total} HEILUNG!`;
      default:
        return `🎲 ERGEBNIS: ${result.total}`;
    }
  }

  function displayRollResult(result) {
    if (state.rollModal.resolved && state.rollModal.rollId === result.id) return;

    clearInterval(state.rollModal.tumbleTimer);
    state.rollModal.rolling = false;
    state.rollModal.resolved = true;
    state.rollModal.lastResolvedId = result.id;

    const outcome = result.outcome || 'roll';
    const diceDe = formatDiceDe(result.dice || '1d20');
    const isD20Check = (result.dice || '1d20').toLowerCase() === '1d20' && outcome !== 'damage' && outcome !== 'heal';

    els.d20Die.className = `d20-die die-face outcome-${outcome}`;
    els.d20Value.textContent = String(isD20Check ? (result.natural ?? result.total) : (result.total ?? result.natural));

    if (Array.isArray(result.rolls) && result.rolls.length > 1) {
      if (isD20Check) {
        els.rollSubdice.textContent = `Gewürfelt: ${result.rolls.join(' & ')} → ${result.natural} zählt`;
      } else {
        els.rollSubdice.textContent = `Einzelwürfe (${diceDe}): ${result.rolls.join(' + ')}`;
      }
      els.rollSubdice.classList.remove('hidden');
    } else {
      els.rollSubdice.classList.add('hidden');
    }

    const mod = Number(result.modifier ?? 0);
    const modPart = mod !== 0 ? ` ${formatMod(mod)}` : '';
    const dcPart = result.dc !== null && result.dc !== undefined ? `  gegen  SG ${result.dc}` : '';
    const baseVal = isD20Check ? (result.natural ?? 0) : (Array.isArray(result.rolls) ? result.rolls.reduce((a, b) => a + b, 0) : (result.natural ?? 0));

    els.rollEquation.textContent = `${diceDe} (${baseVal})${modPart} = ${result.total}${dcPart}`;

    els.rollOutcomeBanner.className = `roll-outcome-banner ${outcome}`;
    els.rollOutcomeBanner.textContent = getOutcomeBannerText(result);
    els.rollResultBox.classList.remove('hidden');

    els.rollExecuteBtn.classList.add('hidden');
    els.rollCloseBtn.classList.remove('hidden');
    els.pendingRollBanner.classList.add('hidden');
  }

  function closeRollModal() {
    clearInterval(state.rollModal.tumbleTimer);
    state.rollModal.open = false;
    state.rollModal.rolling = false;
    if (state.rollModal.resolved) {
      state.rollModal.rollId = null;
      state.rollModal.resolved = false;
    }
    els.rollModal.classList.add('hidden');
  }

  // ==================== WHAT'S NEW (CHANGELOG) ====================
  function compareSemver(a, b) {
    const pa = String(a || '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b || '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
  }

  async function loadChangelog() {
    try {
      const res = await fetch('/api/changelog');
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.version || !Array.isArray(data.changelog)) return;

      state.changelog.version = data.version;
      state.changelog.entries = data.changelog;

      els.joinVersionTag.textContent = `v${data.version}`;
      els.joinWhatsNewBtn.classList.remove('hidden');

      const seen = localStorage.getItem(SEEN_VERSION_KEY);
      for (const button of [els.joinWhatsNewBtn, els.hdrWhatsNewBtn])
        button.classList.toggle('has-update', seen !== data.version);
    } catch {
      // ignore silently if endpoint unavailable
    }
  }

  function renderReleaseHtml(rel, isNew) {
    const highlightsHtml = (rel.highlights || [])
      .map(
        (h) => `
          <li class="changelog-item">
            <span class="changelog-item-icon">${escapeHtml(h.icon || '✨')}</span>
            <div class="changelog-item-text">
              <strong>${escapeHtml(h.title || '')}</strong>
              <span>${escapeHtml(h.text || '')}</span>
            </div>
          </li>
        `
      )
      .join('');

    return `
      <section class="changelog-release ${isNew ? 'is-new' : ''}">
        <div class="changelog-release-head">
          <div class="changelog-release-title">${escapeHtml(rel.title || `Version ${rel.version}`)}</div>
          <div class="changelog-badges">
            ${isNew ? '<span class="changelog-new-pill">NEU</span>' : ''}
            <span class="changelog-ver-pill">v${escapeHtml(rel.version || '')}</span>
          </div>
        </div>
        <ul class="changelog-highlights">${highlightsHtml}</ul>
      </section>
    `;
  }

  function openWhatsNewModal() {
    const entries = state.changelog.entries;
    if (!entries.length) return;

    const seen = localStorage.getItem(SEEN_VERSION_KEY);
    els.whatsNewVersionTag.textContent = `✨ Version ${state.changelog.version || ''}`;

    const newReleases = [];
    const olderReleases = [];
    entries.forEach((rel, idx) => {
      const isNew = seen ? compareSemver(rel.version, seen) > 0 : idx === 0;
      if (isNew || (newReleases.length === 0 && idx === 0)) {
        newReleases.push(rel);
      } else {
        olderReleases.push(rel);
      }
    });

    let html = newReleases.map((r) => renderReleaseHtml(r, true)).join('');
    if (olderReleases.length > 0) {
      html += `
        <details class="changelog-older-details">
          <summary>
            <span>📜 Ältere Updates (${olderReleases.length})</span>
            <span>▾</span>
          </summary>
          <div class="changelog-older-list">
            ${olderReleases.map((r) => renderReleaseHtml(r, false)).join('')}
          </div>
        </details>
      `;
    }

    els.whatsNewBody.innerHTML = html;
    els.whatsNewModal.classList.remove('hidden');
  }

  function closeWhatsNewModal() {
    if (state.changelog.version) {
      els.joinWhatsNewBtn.classList.remove('has-update');
      els.hdrWhatsNewBtn.classList.remove('has-update');
      try { localStorage.setItem(SEEN_VERSION_KEY, state.changelog.version); } catch {}
    }
    els.whatsNewModal.classList.add('hidden');
  }

  // ==================== INVITE QR MODAL ====================
  const inviteState = { url: '', loading: false };

  async function openInviteModal() {
    if (!els.inviteModal) return;
    els.inviteModal.classList.remove('hidden');
    showError(els.inviteError, '');
    els.invitePinNote.classList.add('hidden');
    els.inviteCopyBtn.textContent = '📋 Link kopieren';
    els.inviteCopyBtn.disabled = !inviteState.url;
    els.inviteShareBtn.classList.toggle('hidden', typeof navigator.share !== 'function' || !inviteState.url);

    if (inviteState.loading) return;
    inviteState.loading = true;
    if (!inviteState.url) {
      els.inviteQrImage.classList.add('hidden');
      els.inviteQrStatus.classList.remove('hidden');
      els.inviteQrStatus.textContent = 'QR-Code wird geladen…';
      els.inviteUrlBox.classList.add('hidden');
    }

    try {
      const headers = {};
      const pin = getSavedPin();
      if (pin) headers['X-Room-Pin'] = pin;
      const res = await fetch(adventure.url('/api/join-info'), { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const inviteUrl = data.url || data.playUrl || data.localUrl || `${window.location.origin}${adventure.url('/play')}`;
      inviteState.url = inviteUrl;

      if (data.qrDataUrl) {
        els.inviteQrImage.src = data.qrDataUrl;
        els.inviteQrImage.classList.remove('hidden');
        els.inviteQrStatus.classList.add('hidden');
      } else {
        els.inviteQrStatus.textContent = 'QR-Code nicht verfügbar';
      }

      els.inviteUrlText.textContent = inviteUrl;
      els.inviteUrlBox.classList.remove('hidden');
      els.invitePinNote.classList.toggle('hidden', !(data.pinRequired && data.roomPinHint));
      els.inviteCopyBtn.disabled = false;
      els.inviteShareBtn.classList.toggle('hidden', typeof navigator.share !== 'function');
    } catch {
      els.inviteQrStatus.textContent = 'QR-Code konnte nicht geladen werden.';
      showError(els.inviteError, 'Einladungs-QR konnte nicht geladen werden. Bitte Verbindung prüfen.');
    } finally {
      inviteState.loading = false;
    }
  }

  function closeInviteModal() {
    els.inviteModal?.classList.add('hidden');
  }

  async function copyInviteUrl() {
    if (!inviteState.url) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteState.url);
      } else {
        const tmp = document.createElement('textarea');
        tmp.value = inviteState.url;
        tmp.setAttribute('readonly', '');
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
      }
      els.inviteCopyBtn.textContent = '✓ Kopiert!';
      showToast({ icon: '📋', title: 'Einladungslink kopiert', message: 'Einfach an Mitspieler senden.' });
      setTimeout(() => { els.inviteCopyBtn.textContent = '📋 Link kopieren'; }, 2000);
    } catch {
      showError(els.inviteError, 'Link konnte nicht kopiert werden.');
    }
  }

  async function shareInviteUrl() {
    if (!inviteState.url || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: 'Camelbob · Mitspielen',
        text: 'Tritt unserem Abenteuer bei!',
        url: inviteState.url
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        showError(els.inviteError, 'Teilen fehlgeschlagen.');
      }
    }
  }

  // ==================== SOCKET LISTENERS ====================
  socket.on('connect', () => {
    els.connBanner.classList.add('hidden');
    if (resume || state.playerId) {
      attemptReconnect();
    } else {
      showScreen('join');
    }
  });

  socket.on('disconnect', () => {
    els.connBannerText.textContent = 'Verbindung getrennt – verbinde neu…';
    els.connBanner.classList.remove('hidden');
  });

  socket.on('connect_error', (error) => {
    if (error?.message === 'Invalid namespace') return location.replace('/');
    if (error?.message === 'Raum-PIN erforderlich') {
      location.reload();
      return;
    }
    els.connBannerText.textContent = 'Server nicht erreichbar – versuche erneut…';
    els.connBanner.classList.remove('hidden');
  });

  socket.on('state:player', (playerState) => {
    if (!playerState || !playerState.player) return;
    applyPlayerState(playerState);
    if (els.playScreen.classList.contains('hidden')) {
      showScreen('play');
    }
  });

  socket.on('event:whisper', (payload) => {
    const whisper = payload?.whisper || payload;
    if (!whisper || !whisper.text) return;

    if (whisper.id) {
      if (state.seenWhisperIds.has(whisper.id)) return;
      state.seenWhisperIds.add(whisper.id);
    }

    if (state.gameState?.player) {
      const list = state.gameState.player.whispers || [];
      if (!whisper.id || !list.some((w) => w.id === whisper.id)) {
        list.unshift({
          id: whisper.id || `w_${Date.now()}`,
          text: whisper.text,
          timestamp: whisper.timestamp || Date.now()
        });
        state.gameState.player.whispers = list;
      }
    }

    if (state.activeTab !== 'whispers') {
      state.unreadWhispers += 1;
    }

    renderWhispersTab();

    showToast({
      icon: '🤫',
      title: 'Geheime Nachricht vom Spielleiter',
      message: whisper.text,
      type: 'whisper',
      duration: 6500,
      onClick: () => switchTab('whispers')
    });
  });

  socket.on('event:question_answered', (payload) => {
    const q = payload?.question || payload;
    if (!q || !q.answer) return;
    if (q.playerId !== state.playerId) return;

    state.qaExpanded = true;
    if (state.gameState) {
      renderQuestionsSection(state.gameState.questions || []);
    }

    showToast({
      icon: q.isPrivate ? '🔒' : '🧙',
      title: q.isPrivate ? 'Private Antwort vom Spielleiter' : 'Spielleiter antwortet',
      message: 'Tippen, um die Antwort zu lesen.',
      type: q.isPrivate ? 'whisper' : '',
      duration: 6000,
      onClick: () => { switchTab('action'); els.qaToggleBtn.scrollIntoView({block:'start'}); }
    });
  });

  socket.on('event:xp_awarded', (payload) => {
    if (!payload) return;
    if (payload.playerId && payload.playerId !== state.playerId) return;
    const reasonPart = payload.reason ? ` (${payload.reason})` : '';
    showToast({
      icon: '✨',
      title: `+${payload.amount ?? 0} XP erhalten!`,
      message: `Deine Erfahrung wächst${reasonPart}.`,
      type: 'gold',
      duration: 4500
    });
  });

  socket.on('event:player_leveled_up', (payload) => {
    if (!payload) return;
    if (payload.playerId === state.playerId) return; // Own toast already shown in confirmLevelUp
    showToast({
      icon: '🎉',
      title: `${payload.name || 'Ein Gefährte'} erreicht Stufe ${payload.level || ''}!`,
      message: 'Die Gruppe wird stärker!',
      type: 'gold',
      duration: 4500
    });
  });

  socket.on('event:shop_purchase', (payload) => {
    if (!payload || payload.playerId === state.playerId) return;
    showToast({
      icon: '🛒',
      title: `${payload.playerName || 'Ein Gefährte'} kauft ein`,
      message: payload.item?.name || 'Gegenstand erworben',
      duration: 3000
    });
  });

  socket.on('event:item_used', (payload) => {
    if (!payload || payload.playerId === state.playerId) return;
    const detail = payload.effect === 'heal'
      ? `heilt +${payload.total} HP (${payload.hp}/${payload.maxHp})`
      : 'nutzt einen Gegenstand';
    showToast({
      icon: '🧪',
      title: `${payload.playerName || 'Ein Gefährte'}: ${payload.itemName || ''}`,
      message: detail,
      duration: 3500
    });
  });

  socket.on('event:shop_sale', (payload) => {
    if (!payload || payload.playerId === state.playerId) return;
    showToast({
      icon: '💰',
      title: `${payload.playerName || 'Ein Gefährte'} verkauft`,
      message: `${payload.itemName || 'Gegenstand'} (+${payload.sellPrice ?? 0} Gold)`,
      duration: 3000
    });
  });

  socket.on('event:item_dropped', (payload) => {
    if (!payload || payload.playerId === state.playerId) return;
    showToast({
      icon: '🗑️',
      title: `${payload.playerName || 'Ein Gefährte'}`,
      message: `legt ${payload.itemName || 'einen Gegenstand'} ab.`,
      duration: 2800
    });
  });

  socket.on('event:roll_resolved', (result) => {
    if (!result || !state.playerId) return;
    if (result.playerId !== state.playerId) return;

    if (state.rollModal.open && state.rollModal.rollId === result.id && !state.rollModal.rolling) {
      displayRollResult(result);
    } else if (!state.rollModal.open) {
      showToast({
        icon: '🎲',
        title: getOutcomeBannerText(result),
        message: `${formatDiceDe(result.dice || '1d20')} → Ergebnis: ${result.total}`,
        type: result.outcome === 'crit_success' || result.outcome === 'success' || result.outcome === 'heal' ? 'success' : 'error',
        duration: 4500
      });
    }
  });

  // ==================== EVENT BINDINGS ====================
  els.roomPinInput.addEventListener('input', () => {
    const val = els.roomPinInput.value.trim();
    if (val) sessionStorage.setItem(PIN_STORAGE_KEY, val);
    els.roomPinSection.classList.remove('pin-highlight');
    updateJoinButtonState();
  });
  els.roomPinInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && state.pendingReconnectWithPin && (resume || state.playerId)) {
      attemptReconnect();
    }
  });
  els.pinReconnectBtn.addEventListener('click', () => {
    if (els.roomPinInput.value.trim()) {
      attemptReconnect();
    } else {
      els.roomPinInput.focus();
    }
  });

  els.heroNameInput.addEventListener('input', updateJoinButtonState);
  els.heroNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !els.joinSubmitBtn.disabled) {
      handleJoinSubmit();
    }
  });

  els.randomNameBtn.addEventListener('click', () => {
    const pick = FANTASY_NAMES[Math.floor(Math.random() * FANTASY_NAMES.length)];
    els.heroNameInput.value = pick;
    updateJoinButtonState();
  });

  els.randomBackstoryBtn.addEventListener('click', () => {
    const idea = pickRandomBackstory();
    if (idea) els.joinBackstoryInput.value = idea;
  });

  els.joinSubmitBtn.addEventListener('click', handleJoinSubmit);

  // Header controls
  els.pauseBtn.addEventListener('click', () => togglePause());
  els.resumeInlineBtn.addEventListener('click', () => togglePause(false));

  els.leaveBtn.addEventListener('click', () => {
    els.leaveModal.classList.remove('hidden');
  });
  els.leaveCancelBtn.addEventListener('click', () => {
    els.leaveModal.classList.add('hidden');
  });
  els.leaveConfirmBtn.addEventListener('click', confirmLeave);

  // Level-Up modal triggers
  els.headerLevelupBanner.addEventListener('click', openLevelUpModal);
  els.heroLevelupBtn.addEventListener('click', openLevelUpModal);
  els.levelupCancelBtn.addEventListener('click', closeLevelUpModal);
  els.levelupConfirmBtn.addEventListener('click', confirmLevelUp);

  // Shop modal triggers
  els.headerShopBanner.addEventListener('click', openShopModal);
  els.heroShopBtn.addEventListener('click', openShopModal);
  els.partyList.addEventListener('click', (e) => {
    const btn = e.target.closest('.party-pause-btn');
    if (btn) pauseAbsentHero(btn.dataset.id);
  });
  els.shopCloseBtn.addEventListener('click', closeShopModal);
  els.shopCategories.querySelectorAll('.shop-cat-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.shopModal.category = btn.dataset.cat;
      state.shopModal.confirmSell = null;
      renderShopModalItems();
    });
  });
  els.shopModal.querySelectorAll('.shop-mode').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.shopModal.mode = btn.dataset.mode;
      state.shopModal.confirmSell = null;
      showError(els.shopError, '');
      renderShopModalItems();
    });
  });

  // Character Editor & Backstory jump triggers
  els.scrollBackstoryBtn.addEventListener('click', () => {
    els.heroBackstoryCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => els.heroBackstoryTextarea.focus(), 250);
  });
  els.editCharBtn.addEventListener('click', openEditCharModal);
  els.editCharCloseBtn.addEventListener('click', closeEditCharModal);
  els.editCharCancelBtn.addEventListener('click', closeEditCharModal);
  els.editCharSaveBtn.addEventListener('click', saveEditChar);

  // Diablo Item Inspector modal close
  els.inspectorCloseBtn.addEventListener('click', closeItemInspector);

  // What's New (Changelog) modal triggers
  els.joinWhatsNewBtn.addEventListener('click', openWhatsNewModal);
  els.hdrWhatsNewBtn.addEventListener('click', openWhatsNewModal);
  els.whatsNewCloseBtn.addEventListener('click', closeWhatsNewModal);
  els.whatsNewAckBtn.addEventListener('click', closeWhatsNewModal);

  // Invite QR modal triggers
  els.hdrInviteBtn.addEventListener('click', openInviteModal);
  els.partyInviteBtn.addEventListener('click', openInviteModal);
  els.inviteCloseBtn.addEventListener('click', closeInviteModal);
  els.inviteDoneBtn.addEventListener('click', closeInviteModal);
  els.inviteCopyBtn.addEventListener('click', copyInviteUrl);
  els.inviteShareBtn.addEventListener('click', shareInviteUrl);
  els.inviteModal.addEventListener('click', (e) => {
    if (e.target === els.inviteModal) closeInviteModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.inviteModal.classList.contains('hidden')) {
      closeInviteModal();
    }
  });

  // Chronicle collapse toggle
  els.chronicleToggleBtn.addEventListener('click', () => {
    state.chronicleExpanded = !state.chronicleExpanded;
    els.chronicleToggleBtn.setAttribute('aria-expanded', String(state.chronicleExpanded));
    els.chronicleBody.classList.toggle('hidden', !state.chronicleExpanded);
  });

  // Pending roll banner reopen
  els.pendingRollBanner.addEventListener('click', () => {
    const req = state.gameState?.player?.pendingRoll;
    if (req) openRollModal(req);
  });

  // Q&A controls
  els.qaToggleBtn.addEventListener('click', () => {
    state.qaExpanded = !state.qaExpanded;
    els.qaToggleBtn.setAttribute('aria-expanded', String(state.qaExpanded));
    els.qaBody.classList.toggle('hidden', !state.qaExpanded);
    if (state.qaExpanded) els.qaInput.focus();
  });
  els.qaSendBtn.addEventListener('click', sendQuestion);
  els.qaInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendQuestion();
    }
  });

  // Action tab controls
  const partyDetails = $('party-details');
  document.addEventListener('click', event => {
    if (partyDetails.open && !partyDetails.contains(event.target)) partyDetails.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && partyDetails.open) {
      partyDetails.open = false;
      partyDetails.querySelector('summary').focus();
    }
  });

  // Mobile keyboards resize the visual viewport even when 100dvh stays unchanged.
  function fitEditor() {
    const focused = els.actionInputView.contains(document.activeElement) && !els.actionInputView.classList.contains('hidden');
    const height = window.visualViewport?.height || window.innerHeight;
    if (focused) els.playScreen.style.setProperty('--editor-height', height + 'px');
    else els.playScreen.style.removeProperty('--editor-height');
    els.playScreen.classList.toggle('compact-editor', focused && height < 510);
    if (focused) requestAnimationFrame(() => {
      if (els.actionInputView.contains(document.activeElement))
        els.submitActionBtn.scrollIntoView({block:'nearest'});
    });
  }
  window.visualViewport?.addEventListener('resize', fitEditor);
  els.actionInputView.addEventListener('focusin', fitEditor);
  els.actionInputView.addEventListener('focusout', () => requestAnimationFrame(fitEditor));
  els.actionTextarea.addEventListener('input', updateCharCounter);
  els.actionTextarea.addEventListener('paste', event => {
    const field = els.actionTextarea;
    const text = event.clipboardData?.getData('text/plain') || '';
    if (field.value.length + text.length - (field.selectionEnd - field.selectionStart) > field.maxLength) {
      event.preventDefault();
      showError(els.actionError, 'Der eingefügte Text wäre zu lang. Bitte zuerst kürzen.');
    }
  });
  $('cancel-action-btn').addEventListener('click', () => {
    if (state.speech.listening) {
      state.speech.listening = false;
      state.speech.recognition.abort();
    }
    state.isEditingAction = false;
    els.actionTextarea.value = state.gameState.player.pendingAction || '';
    updateCharCounter();
    renderActionTab();
    els.editActionBtn.focus();
  });
  els.submitActionBtn.addEventListener('click', submitAction);
  els.editActionBtn.addEventListener('click', () => {
    state.isEditingAction = true;
    els.actionTextarea.value = state.gameState?.player?.pendingAction || '';
    updateCharCounter();
    renderActionTab();
    els.actionTextarea.focus();
  });
  els.voiceBtn.addEventListener('click', toggleSpeechRecognition);

  // Backstory sheet controls
  els.heroBackstoryTextarea.addEventListener('input', storyChanged);
  $('discard-story').addEventListener('click', () => {
    if (!confirm('Entwurf verwerfen und die gespeicherte Geschichte anzeigen?')) return;
    els.heroBackstoryTextarea.value = state.gameState.player.backstory || '';
    storyChanged();
  });
  els.heroBackstoryRandomBtn.addEventListener('click', () => {
    const idea = pickRandomBackstory();
    if (!idea || (els.heroBackstoryTextarea.value.trim() && !confirm('Aktuellen Text durch eine Zufallsidee ersetzen?'))) return;
    els.heroBackstoryTextarea.value = idea;
    storyChanged();
  });
  els.saveBackstoryBtn.addEventListener('click', saveBackstory);

  // Bottom tabs
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const secretOnly = btn.dataset.tab === 'chat' && state.unreadWhispers && !state.unreadChat;
      switchTab(secretOnly ? 'whispers' : btn.dataset.tab);
    });
  });
  document.querySelectorAll('[data-messages]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.messages));
  });

  // The hero in the header opens the character sheet, a second tap leads back.
  els.heroOpen.addEventListener('click', () => {
    const back = document.querySelector('[data-tab="journal"]').hidden && tabBeforeHero === 'journal' ? 'action' : tabBeforeHero;
    switchTab(state.activeTab === 'hero' ? back : 'hero');
  });

  els.menuBtn.addEventListener('click', () => toggleMenu(els.mainMenu.hidden));
  $('menu-gm').addEventListener('click', () => switchTab('gm'));
  document.addEventListener('click', (e) => {
    if (!els.menuBtn.contains(e.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.mainMenu.hidden) {
      toggleMenu(false);
      els.menuBtn.focus();
    }
  });

  // Roll modal buttons
  els.rollExecuteBtn.addEventListener('click', executeRoll);
  els.rollCloseBtn.addEventListener('click', () => {
    closeRollModal();
    syncPendingRoll();
  });

  // ==================== INIT ====================
  fetch(adventure.url('/api/state?campaign=1')).then((res) => res.json()).then(({ campaign }) => {
    $('join-adventure').textContent = `Du trittst „${campaign.title}“ bei. Erstelle deinen Helden, Einstieg jederzeit möglich!`;
  }).catch(() => {});
  initSpeechRecognition();
  loadClasses();
  loadChangelog();
  if (state.playerId) {
    showScreen('reconnect');
  } else {
    showScreen('join');
  }
})();
