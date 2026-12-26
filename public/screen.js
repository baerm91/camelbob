/* =========================================================
   Chroniken der Taverne — Shared Screen Controller (D&D 5e Kompakt)
   Socket.io + Web Speech API (TTS) + Multi-Dice Overlay + Test-GM
   ========================================================= */

(() => {
  'use strict';

  // ---------- Constants & Dictionaries ----------
  const MOODS = {
    tavern: { label: 'Taverne', icon: '🍺' },
    dungeon: { label: 'Verlies', icon: '🕯️' },
    forest: { label: 'Wald', icon: '🌲' },
    combat: { label: 'Kampf', icon: '⚔️' },
    mystery: { label: 'Mysterium', icon: '🔮' },
    city: { label: 'Stadt', icon: '🏰' },
    boss: { label: 'Bosskampf', icon: '🐉' },
    victory: { label: 'Triumph', icon: '🏆' }
  };

  const STATUS_LABELS = {
    lobby: 'Lobby',
    exploring: 'Erkundung',
    combat: 'Kampf',
    ended: 'Beendet'
  };

  const OUTCOME_INFO = {
    crit_success: { label: '🌟 KRITISCHER ERFOLG!', cls: 'crit_success' },
    success: { label: '✅ ERFOLG!', cls: 'success' },
    fail: { label: '❌ FEHLSCHLAG', cls: 'fail' },
    crit_fail: { label: '💀 KRITISCHER PATZER!', cls: 'crit_fail' },
    damage: { label: '💥 SCHADEN!', cls: 'damage' },
    heal: { label: '💚 HEILUNG!', cls: 'heal' },
    roll: { label: '🎲 WURFERGEBNIS', cls: 'roll' }
  };

  const STAT_KEYS = ['STR', 'GES', 'KON', 'INT', 'WEI', 'CHA'];

  // ---------- State ----------
  let currentState = null;
  let lastSceneKey = '';
  let joinInfo = null;
  let changelogData = null;
  const SEEN_VERSION_KEY = 'dnd_screen_seen_version';
  const GM_SECRET_KEY = 'dnd_gm_secret';
  const auth = {
    gmProtected: false,
    pinRequired: false,
    unlocked: false,
    secret: ''
  };
  const soundEngine = typeof window.SoundEngine === 'function' ? new window.SoundEngine() : null;

  // TTS State
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const tts = {
    autoSpeak: true,
    rate: 1.0,
    voiceURI: '',
    manualVoice: false,
    voices: [],
    unlocked: false,
    pendingText: null,
    speaking: false
  };

  // Roll Overlay State
  let rollHideTimer = null;
  let rollTickTimer = null;
  let rollRevealTimer = null;

  // ---------- DOM References ----------
  const el = {
    body: document.body,
    toastContainer: document.getElementById('toast-container'),
    campaignTitle: document.getElementById('campaign-title'),
    campaignSetting: document.getElementById('campaign-setting'),
    campaignAct: document.getElementById('campaign-act'),
    campaignRound: document.getElementById('campaign-round'),
    campaignStatus: document.getElementById('campaign-status'),
    connectionDot: document.getElementById('connection-dot'),

    // TTS
    ttsAutoBtn: document.getElementById('tts-auto-btn'),
    ttsUnlockBtn: document.getElementById('tts-unlock-btn'),
    ttsVoiceSelect: document.getElementById('tts-voice-select'),
    ttsRateSlider: document.getElementById('tts-rate-slider'),
    ttsRateValue: document.getElementById('tts-rate-value'),
    ttsReplayBtn: document.getElementById('tts-replay-btn'),
    ttsStopBtn: document.getElementById('tts-stop-btn'),
    speakingIndicator: document.getElementById('speaking-indicator'),

    // Web Audio Controls
    audioAtmoBtn: document.getElementById('audio-atmo-btn'),
    audioSfxBtn: document.getElementById('audio-sfx-btn'),
    audioVolumeSlider: document.getElementById('audio-volume-slider'),

    // Story Stage & Suggested Options
    storyStage: document.getElementById('story-stage'),
    sceneArtBackdrop: document.getElementById('scene-art-backdrop'),
    moodBadge: document.getElementById('mood-badge'),
    moodIcon: document.getElementById('mood-icon'),
    moodLabel: document.getElementById('mood-label'),
    sceneTimestamp: document.getElementById('scene-timestamp'),
    sceneTitle: document.getElementById('scene-title'),
    sceneDescription: document.getElementById('scene-description'),
    suggestedOptionsWrap: document.getElementById('suggested-options-wrap'),
    suggestedOptionsList: document.getElementById('suggested-options-list'),

    // Merchant Shop Banner
    shopBanner: document.getElementById('shop-banner'),
    shopBannerTitle: document.getElementById('shop-banner-title'),
    shopBannerSub: document.getElementById('shop-banner-sub'),
    shopBannerCount: document.getElementById('shop-banner-count'),

    // Chronicle & Saves Modal
    chronicleModalBtn: document.getElementById('chronicle-modal-btn'),
    chronicleModal: document.getElementById('chronicle-modal'),
    chronicleModalClose: document.getElementById('chronicle-modal-close'),
    tabBtnChronicle: document.getElementById('tab-btn-chronicle'),
    tabBtnSaves: document.getElementById('tab-btn-saves'),
    tabPanelChronicle: document.getElementById('tab-panel-chronicle'),
    tabPanelSaves: document.getElementById('tab-panel-saves'),
    chronicleList: document.getElementById('chronicle-list'),
    savesActiveBadge: document.getElementById('saves-active-badge'),
    savesAuthGate: document.getElementById('saves-auth-gate'),
    savesAuthForm: document.getElementById('saves-auth-form'),
    savesAuthInput: document.getElementById('saves-auth-input'),
    savesContent: document.getElementById('saves-content'),
    saveSlotForm: document.getElementById('save-slot-form'),
    saveSlotName: document.getElementById('save-slot-name'),
    savesFeedback: document.getElementById('saves-feedback'),
    savesList: document.getElementById('saves-list'),

    // Changelog Modal
    changelogModalBtn: document.getElementById('changelog-modal-btn'),
    changelogBtnLabel: document.getElementById('changelog-btn-label'),
    changelogDot: document.getElementById('changelog-dot'),
    changelogModal: document.getElementById('changelog-modal'),
    changelogModalClose: document.getElementById('changelog-modal-close'),
    changelogVersionSub: document.getElementById('changelog-version-sub'),
    changelogBody: document.getElementById('changelog-body'),

    // Q&A Section
    qaSection: document.getElementById('qa-section'),
    qaBadge: document.getElementById('qa-badge'),
    qaList: document.getElementById('qa-list'),

    // Enemies
    enemiesSection: document.getElementById('enemies-section'),
    enemiesCount: document.getElementById('enemies-count'),
    enemiesGrid: document.getElementById('enemies-grid'),

    // Party
    partyReadyBadge: document.getElementById('party-ready-badge'),
    partyCount: document.getElementById('party-count'),
    partyEmpty: document.getElementById('party-empty'),
    partyGrid: document.getElementById('party-grid'),

    // QR & Join
    qrCard: document.getElementById('qr-card'),
    joinModeBadge: document.getElementById('join-mode-badge'),
    joinPinBadge: document.getElementById('join-pin-badge'),
    qrFrameClick: document.getElementById('qr-frame-click'),
    qrExpandBtn: document.getElementById('qr-expand-btn'),
    qrImage: document.getElementById('qr-image'),
    qrLoading: document.getElementById('qr-loading'),
    joinUrl: document.getElementById('join-url'),
    copyInviteCardBtn: document.getElementById('copy-invite-card-btn'),
    mcpUrl: document.getElementById('mcp-url'),

    qrModalBtn: document.getElementById('qr-modal-btn'),
    qrModal: document.getElementById('qr-modal'),
    qrModalClose: document.getElementById('qr-modal-close'),
    modalModeBadge: document.getElementById('modal-mode-badge'),
    modalPinBadge: document.getElementById('modal-pin-badge'),
    qrModalImage: document.getElementById('qr-modal-image'),
    modalJoinUrl: document.getElementById('modal-join-url'),
    copyInviteModalBtn: document.getElementById('copy-invite-modal-btn'),
    modalLocalUrl: document.getElementById('modal-local-url'),
    modalMcpUrl: document.getElementById('modal-mcp-url'),

    // Log
    logCount: document.getElementById('log-count'),
    activityLog: document.getElementById('activity-log'),

    // Roll Overlay
    rollOverlay: document.getElementById('roll-overlay'),
    rollCard: document.getElementById('roll-card'),
    rollPlayerName: document.getElementById('roll-player-name'),
    rollDiceBadge: document.getElementById('roll-dice-badge'),
    rollAdvBadge: document.getElementById('roll-adv-badge'),
    rollReason: document.getElementById('roll-reason'),
    d20Die: document.getElementById('d20-die'),
    d20Number: document.getElementById('d20-number'),
    rollSecondaryDice: document.getElementById('roll-secondary-dice'),
    rollMath: document.getElementById('roll-math'),
    rollNaturalPill: document.getElementById('roll-natural-pill'),
    rollModPill: document.getElementById('roll-mod-pill'),
    rollTotalPill: document.getElementById('roll-total-pill'),
    rollVsLabel: document.getElementById('roll-vs-label'),
    rollDcPill: document.getElementById('roll-dc-pill'),
    rollOutcomeBanner: document.getElementById('roll-outcome-banner'),

    // GM Drawer
    gmDrawerBtn: document.getElementById('gm-drawer-btn'),
    gmDrawerBackdrop: document.getElementById('gm-drawer-backdrop'),
    gmDrawer: document.getElementById('gm-drawer'),
    gmDrawerClose: document.getElementById('gm-drawer-close'),
    gmFeedback: document.getElementById('gm-feedback'),
    gmAuthGate: document.getElementById('gm-auth-gate'),
    gmAuthForm: document.getElementById('gm-auth-form'),
    gmAuthInput: document.getElementById('gm-auth-input'),
    gmUnlockedBar: document.getElementById('gm-unlocked-bar'),
    gmLogoutBtn: document.getElementById('gm-logout-btn'),
    gmDrawerBody: document.getElementById('gm-drawer-body'),

    gmNarrateForm: document.getElementById('gm-narrate-form'),
    gmNarTitle: document.getElementById('gm-nar-title'),
    gmNarDesc: document.getElementById('gm-nar-desc'),
    gmNarOptions: document.getElementById('gm-nar-options'),
    gmNarImage: document.getElementById('gm-nar-image'),
    gmNarMood: document.getElementById('gm-nar-mood'),
    gmNarStatus: document.getElementById('gm-nar-status'),
    gmNarSpeak: document.getElementById('gm-nar-speak'),
    gmNarClear: document.getElementById('gm-nar-clear'),

    gmAnswerForm: document.getElementById('gm-answer-form'),
    gmAnsQuestion: document.getElementById('gm-ans-question'),
    gmAnsText: document.getElementById('gm-ans-text'),
    gmAnsPrivate: document.getElementById('gm-ans-private'),
    gmAnsSpeak: document.getElementById('gm-ans-speak'),

    gmRollForm: document.getElementById('gm-roll-form'),
    gmRollPlayer: document.getElementById('gm-roll-player'),
    gmRollStat: document.getElementById('gm-roll-stat'),
    gmRollDice: document.getElementById('gm-roll-dice'),
    gmRollType: document.getElementById('gm-roll-type'),
    gmRollDc: document.getElementById('gm-roll-dc'),
    gmRollAdv: document.getElementById('gm-roll-adv'),
    gmRollReason: document.getElementById('gm-roll-reason'),

    gmXpForm: document.getElementById('gm-xp-form'),
    gmXpPlayer: document.getElementById('gm-xp-player'),
    gmXpAmount: document.getElementById('gm-xp-amount'),
    gmXpReason: document.getElementById('gm-xp-reason'),
    gmRestPlayer: document.getElementById('gm-rest-player'),
    gmShortRestBtn: document.getElementById('gm-short-rest-btn'),
    gmLongRestBtn: document.getElementById('gm-long-rest-btn'),

    gmShopName: document.getElementById('gm-shop-name'),
    gmShopGreeting: document.getElementById('gm-shop-greeting'),
    gmShopOpenBtn: document.getElementById('gm-shop-open-btn'),
    gmShopCloseBtn: document.getElementById('gm-shop-close-btn'),

    gmWhisperForm: document.getElementById('gm-whisper-form'),
    gmWhisperPlayer: document.getElementById('gm-whisper-player'),
    gmWhisperText: document.getElementById('gm-whisper-text'),

    gmEnemyAddForm: document.getElementById('gm-enemy-add-form'),
    gmEnemyName: document.getElementById('gm-enemy-name'),
    gmEnemyHp: document.getElementById('gm-enemy-hp'),
    gmEnemyAc: document.getElementById('gm-enemy-ac'),
    gmEnemyDesc: document.getElementById('gm-enemy-desc'),
    gmEnemySelect: document.getElementById('gm-enemy-select'),
    gmEnemyDelta: document.getElementById('gm-enemy-delta'),
    gmEnemyDmgBtn: document.getElementById('gm-enemy-dmg-btn'),
    gmEnemyHealBtn: document.getElementById('gm-enemy-heal-btn'),
    gmEnemyDelBtn: document.getElementById('gm-enemy-del-btn'),
    gmEnemyClearBtn: document.getElementById('gm-enemy-clear-btn'),

    gmPlayerForm: document.getElementById('gm-player-form'),
    gmUpdPlayer: document.getElementById('gm-upd-player'),
    gmUpdHp: document.getElementById('gm-upd-hp'),
    gmUpdGold: document.getElementById('gm-upd-gold'),
    gmUpdItem: document.getElementById('gm-upd-item'),

    gmNewAdventureBtn: document.getElementById('gm-new-adventure-btn'),
    gmResetBtn: document.getElementById('gm-reset-btn')
  };

  // ---------- Helpers ----------
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMod(val) {
    const num = Number(val) || 0;
    return num >= 0 ? `+${num}` : `${num}`;
  }

  function formatDiceGerman(diceStr) {
    const clean = String(diceStr || '1d20').trim().toUpperCase();
    if (clean === '1D20' || clean === 'D20') return 'W20';
    return clean.replace(/D/g, 'W');
  }

  function parseDieSides(diceStr) {
    const m = String(diceStr || '1d20').match(/^\d*d(\d+)/i);
    return m ? Math.max(2, parseInt(m[1], 10)) : 20;
  }

  function formatTime(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return '';
    }
  }

  function showToast(message, variant = 'info', durationMs = 4500) {
    const node = document.createElement('div');
    node.className = `toast toast-${variant}`;
    node.textContent = message;
    el.toastContainer.appendChild(node);

    setTimeout(() => {
      node.classList.add('toast-out');
      setTimeout(() => node.remove(), 340);
    }, durationMs);
  }

  // ---------- Web Speech API (TTS) ----------
  function initTTS() {
    if (!ttsSupported) {
      el.ttsAutoBtn.disabled = true;
      el.ttsReplayBtn.disabled = true;
      el.ttsStopBtn.disabled = true;
      el.ttsVoiceSelect.innerHTML = '<option value="">TTS nicht unterstützt</option>';
      return;
    }

    updateUnlockNotice();

    const unlockOnce = () => {
      if (tts.unlocked) return;
      tts.unlocked = true;
      updateUnlockNotice();
      if (tts.pendingText && tts.autoSpeak) {
        const text = tts.pendingText;
        tts.pendingText = null;
        speakText(text);
      }
    };

    window.addEventListener('click', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    el.ttsUnlockBtn.addEventListener('click', () => {
      tts.unlocked = true;
      updateUnlockNotice();
      if (tts.pendingText) {
        const text = tts.pendingText;
        tts.pendingText = null;
        speakText(text);
      } else if (currentState?.scene) {
        speakScene(currentState.scene);
      }
    });

    el.ttsAutoBtn.addEventListener('click', () => {
      tts.autoSpeak = !tts.autoSpeak;
      el.ttsAutoBtn.classList.toggle('active', tts.autoSpeak);
      el.ttsAutoBtn.innerHTML = tts.autoSpeak
        ? '<span class="btn-icon">🔊</span><span class="btn-label">Auto: AN</span>'
        : '<span class="btn-icon">🔇</span><span class="btn-label">Auto: AUS</span>';
      updateUnlockNotice();
      if (!tts.autoSpeak) {
        stopSpeaking();
      }
    });

    el.ttsRateSlider.addEventListener('input', () => {
      tts.rate = parseFloat(el.ttsRateSlider.value) || 1.0;
      el.ttsRateValue.textContent = `${tts.rate.toFixed(2).replace(/0$/, '')}×`;
    });

    el.ttsVoiceSelect.addEventListener('change', () => {
      tts.voiceURI = el.ttsVoiceSelect.value;
      tts.manualVoice = true;
    });

    el.ttsReplayBtn.addEventListener('click', () => {
      tts.unlocked = true;
      updateUnlockNotice();
      if (currentState?.scene) {
        speakScene(currentState.scene);
      }
    });

    el.ttsStopBtn.addEventListener('click', () => {
      stopSpeaking();
    });

    loadVoices();
    if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  function updateUnlockNotice() {
    if (!ttsSupported) {
      el.ttsUnlockBtn.classList.add('hidden');
      return;
    }
    const shouldShow = tts.autoSpeak && !tts.unlocked;
    el.ttsUnlockBtn.classList.toggle('hidden', !shouldShow);
  }

  function loadVoices() {
    if (!ttsSupported) return;
    const allVoices = window.speechSynthesis.getVoices() || [];
    if (!allVoices.length) return;

    const sorted = [...allVoices].sort((a, b) => {
      const aDe = /^de(-|_|$)/i.test(a.lang) ? 0 : 1;
      const bDe = /^de(-|_|$)/i.test(b.lang) ? 0 : 1;
      if (aDe !== bDe) return aDe - bDe;
      const aExact = a.lang.toLowerCase() === 'de-de' ? 0 : 1;
      const bExact = b.lang.toLowerCase() === 'de-de' ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      return a.name.localeCompare(b.name);
    });

    tts.voices = sorted;

    const prevSelection = tts.voiceURI;
    el.ttsVoiceSelect.innerHTML = '';

    for (const v of sorted) {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      const isDe = /^de(-|_|$)/i.test(v.lang);
      opt.textContent = `${isDe ? '🇩🇪 ' : ''}${v.name} (${v.lang})`;
      el.ttsVoiceSelect.appendChild(opt);
    }

    if (tts.manualVoice && prevSelection && sorted.some((v) => v.voiceURI === prevSelection)) {
      tts.voiceURI = prevSelection;
    } else {
      // Voice lists can arrive in batches. Only pin an explicit user choice.
      const german = sorted.filter(v => /^de(-|_|$)/i.test(v.lang));
      const preferred =
        german.find(v => /\bStefan\b/i.test(v.name)) ||
        german.find(v => /\b(Conrad|Killian|Florian|Bernd|Christoph|Klaus|Ralf|Felix|Jan|Jonas|Markus|Hans|Yannick|Martin|Male)\b/i.test(v.name)) ||
        german[0] || sorted[0];
      tts.voiceURI = preferred ? preferred.voiceURI : '';
    }
    el.ttsVoiceSelect.value = tts.voiceURI;
  }

  function setSpeakingUI(active) {
    tts.speaking = active;
    el.speakingIndicator.classList.toggle('hidden', !active);
    if (soundEngine) soundEngine.setDucked(active);
  }

  let speechRun = 0;
  function stopSpeaking() {
    speechRun++;
    if (!ttsSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    tts.pendingText = null;
    setSpeakingUI(false);
  }

  function speakScene(scene) {
    if (!scene) return;
    const parts = [scene.title, scene.prologue, scene.description].filter(Boolean);
    const fullText = parts.join('\n\n').trim();
    if (!fullText) return;
    speakText(fullText);
  }

  function speakText(text) {
    if (!ttsSupported || !text) return;

    if (!tts.unlocked) {
      tts.pendingText = text;
      updateUnlockNotice();
    }

    const run = ++speechRun;
    window.speechSynthesis.cancel();
    const sentences = Intl.Segmenter
      ? new Intl.Segmenter('de', {granularity:'sentence'}).segment(text)
      : text.split(/\n+/).map(segment => ({segment}));
    const chunks = [];
    for (const {segment} of sentences) {
      let line = segment.trim();
      while (line.length > 200) {
        const pos = line.lastIndexOf(' ',200);
        const cut = pos > 0 ? pos : 200;
        chunks.push(line.slice(0,cut));
        line = line.slice(cut).trim();
      }
      if (line) chunks.push(line);
    }
    const voice = tts.voices.find(v => v.voiceURI === tts.voiceURI);
    function play(index) {
      if (run !== speechRun) return;
      if (index >= chunks.length) return setSpeakingUI(false);
      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = voice?.lang || 'de-DE';
      utterance.rate = tts.rate;
      if (voice) utterance.voice = voice;
      utterance.onstart = () => {
        if (run !== speechRun) return;
        tts.unlocked = true;
        tts.pendingText = null;
        updateUnlockNotice();
        setSpeakingUI(true);
      };
      utterance.onend = () => play(index+1);
      utterance.onerror = evt => {
        if (run !== speechRun) return;
        setSpeakingUI(false);
        if (evt.error === 'not-allowed') {
          tts.unlocked = false;
          tts.pendingText = chunks.slice(index).join(' ');
          updateUnlockNotice();
        }
      };
      try { window.speechSynthesis.speak(utterance); }
      catch { utterance.onerror({error:'not-allowed'}); }
    }
    play(0);
  }

  // ---------- GM Auth & Online Helpers ----------
  function getGmHeaders(extra = {}) {
    const headers = { ...extra };
    if (auth.secret) {
      headers['X-GM-Secret'] = auth.secret;
    }
    return headers;
  }

  const roomChat = window.createRoomChat(document.getElementById('screen-chat'), async payload => {
    const response=await fetch('/api/gm/chat',{method:'POST',headers:getGmHeaders({'Content-Type':'application/json'}),body:JSON.stringify(payload)});
    if(response.status===401) throw new Error('Bitte die Spielleitung erneut entsperren.');
    return response.json();
  });
  function updateAuthUI() {
    const locked = auth.gmProtected && !auth.unlocked;
    roomChat.allow(!locked);
    el.gmAuthGate.classList.toggle('hidden', !locked);
    el.gmDrawerBody.classList.toggle('hidden', locked);
    el.gmUnlockedBar.classList.toggle('hidden', !(auth.gmProtected && auth.unlocked));

    el.savesAuthGate.classList.toggle('hidden', !locked);
    el.savesContent.classList.toggle('hidden', locked);
  }

  function clearGmUnlock(showNotice = false) {
    auth.unlocked = false;
    auth.secret = '';
    try {
      localStorage.removeItem(GM_SECRET_KEY);
    } catch {
      // ignore
    }
    updateAuthUI();
    if (showNotice) {
      showGmFeedback('GM-Schlüssel abgelaufen oder ungültig — bitte erneut freischalten.', true);
    }
  }

  async function verifyAndSaveGmSecret(candidate) {
    const trimmed = String(candidate || '').trim();
    if (!trimmed) throw new Error('Bitte einen GM-Schlüssel eingeben.');
    const res = await fetch('/api/auth/verify-gm', {
      method: 'POST',
      headers: { 'X-GM-Secret': trimmed }
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Ungültiger GM-Schlüssel.');
    }
    auth.secret = trimmed;
    auth.unlocked = true;
    try {
      localStorage.setItem(GM_SECRET_KEY, trimmed);
    } catch {
      // ignore
    }
    updateAuthUI();
    await loadJoinInfo();
  }

  async function initAuthStatus() {
    try {
      auth.secret = localStorage.getItem(GM_SECRET_KEY) || '';
    } catch {
      auth.secret = '';
    }

    try {
      const res = await fetch('/api/auth-status');
      if (res.ok) {
        const data = await res.json();
        auth.gmProtected = Boolean(data.gmProtected);
        auth.pinRequired = Boolean(data.pinRequired);
      }
    } catch {
      // ignore
    }

    if (!auth.gmProtected) {
      auth.unlocked = true;
    } else if (auth.secret) {
      try {
        const verifyRes = await fetch('/api/auth/verify-gm', {
          method: 'POST',
          headers: { 'X-GM-Secret': auth.secret }
        });
        auth.unlocked = verifyRes.ok;
        if (!verifyRes.ok) {
          auth.secret = '';
          try {
            localStorage.removeItem(GM_SECRET_KEY);
          } catch {
            // ignore
          }
        }
      } catch {
        auth.unlocked = false;
      }
    } else {
      auth.unlocked = false;
    }

    updateAuthUI();

    el.gmAuthForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await verifyAndSaveGmSecret(el.gmAuthInput.value);
        el.gmAuthInput.value = '';
        showGmFeedback('GM-Schlüssel erfolgreich freigeschaltet!');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    el.savesAuthForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await verifyAndSaveGmSecret(el.savesAuthInput.value);
        el.savesAuthInput.value = '';
        showSavesFeedback('GM-Schlüssel freigeschaltet!');
        loadSaveSlots();
      } catch (err) {
        showSavesFeedback(err.message, true);
      }
    });

    el.gmLogoutBtn.addEventListener('click', () => {
      clearGmUnlock(false);
      loadJoinInfo();
      showGmFeedback('Abgemeldet.');
    });
  }

  // ---------- Join Info & QR Modal ----------
  async function loadJoinInfo() {
    try {
      const res = await fetch('/api/join-info', { headers: getGmHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      joinInfo = await res.json();

      if (joinInfo.qrDataUrl) {
        el.qrImage.src = joinInfo.qrDataUrl;
        el.qrImage.classList.remove('hidden');
        el.qrLoading.classList.add('hidden');
        el.qrModalImage.src = joinInfo.qrDataUrl;
      }

      const inviteUrl = joinInfo.url || joinInfo.playUrl || joinInfo.localUrl || window.location.origin + '/play';
      const localUrl = joinInfo.localUrl || inviteUrl;
      const mcpUrl = joinInfo.mcpUrl || `${window.location.origin}/mcp`;

      el.joinUrl.textContent = inviteUrl;
      el.mcpUrl.textContent = mcpUrl;
      el.modalJoinUrl.textContent = inviteUrl;
      el.modalLocalUrl.textContent = localUrl;
      el.modalMcpUrl.textContent = mcpUrl;

      // Online vs Local badge
      const isPublic = Boolean(joinInfo.isPublic);
      const modeText = isPublic ? '🌐 Online' : '📶 Lokal';
      const modeCls = `count-badge ${isPublic ? 'mode-online' : 'mode-local'}`;
      el.joinModeBadge.textContent = modeText;
      el.joinModeBadge.className = modeCls;
      el.modalModeBadge.textContent = modeText;
      el.modalModeBadge.className = modeCls;

      // Room PIN badge
      if (joinInfo.pinRequired) {
        const pinText = joinInfo.roomPinHint ? `🔑 PIN: ${joinInfo.roomPinHint}` : '🔑 PIN geschützt';
        el.joinPinBadge.textContent = pinText;
        el.joinPinBadge.classList.remove('hidden');
        el.modalPinBadge.textContent = pinText;
        el.modalPinBadge.classList.remove('hidden');
      } else {
        el.joinPinBadge.classList.add('hidden');
        el.modalPinBadge.classList.add('hidden');
      }
    } catch (err) {
      el.qrLoading.textContent = 'QR nicht verfügbar';
      console.error('Fehler beim Laden von /api/join-info:', err);
    }
  }

  function openQrModal() {
    el.qrModal.classList.remove('hidden');
  }

  function closeQrModal() {
    el.qrModal.classList.add('hidden');
  }

  function initQrAndCopy() {
    el.qrModalBtn.addEventListener('click', openQrModal);
    el.qrExpandBtn.addEventListener('click', openQrModal);
    el.qrFrameClick.addEventListener('click', openQrModal);
    el.qrModalClose.addEventListener('click', closeQrModal);
    el.qrModal.addEventListener('click', (e) => {
      if (e.target === el.qrModal) closeQrModal();
    });

    const copyInviteLink = async (btn) => {
      const link = joinInfo?.url || el.joinUrl.textContent.trim();
      if (!link || link === 'Lädt…') return;
      try {
        await navigator.clipboard.writeText(link);
        const old = btn.textContent;
        btn.textContent = '✓ Einladungslink kopiert!';
        setTimeout(() => {
          btn.textContent = old;
        }, 1600);
      } catch {
        showToast('Kopieren nicht möglich — bitte URL manuell markieren.', 'info', 2500);
      }
    };

    el.copyInviteCardBtn.addEventListener('click', () => copyInviteLink(el.copyInviteCardBtn));
    el.copyInviteModalBtn.addEventListener('click', () => copyInviteLink(el.copyInviteModalBtn));

    document.querySelectorAll('.btn-copy').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const targetId = btn.getAttribute('data-copy-target');
        const targetEl = document.getElementById(targetId);
        const value = targetEl ? targetEl.textContent.trim() : '';
        if (!value) return;
        try {
          await navigator.clipboard.writeText(value);
          const old = btn.textContent;
          btn.textContent = '✓';
          setTimeout(() => {
            btn.textContent = old;
          }, 1300);
        } catch {
          showToast('Kopieren nicht möglich — bitte manuell markieren.', 'info', 2500);
        }
      });
    });
  }

  // ---------- Web Audio Controls ----------
  function initAudioControls() {
    if (!soundEngine) return;

    const unlockAudio = () => {
      soundEngine.unlock();
      if (currentState?.scene?.mood) {
        soundEngine.setMood(currentState.scene.mood);
      } else {
        soundEngine.setMood('tavern');
      }
    };

    window.addEventListener('click', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    el.audioAtmoBtn.addEventListener('click', () => {
      soundEngine.unlock();
      const next = !soundEngine.ambientEnabled;
      soundEngine.setAmbientEnabled(next);
      el.audioAtmoBtn.classList.toggle('active', next);
    });

    el.audioSfxBtn.addEventListener('click', () => {
      soundEngine.unlock();
      const next = !soundEngine.sfxEnabled;
      soundEngine.setSfxEnabled(next);
      el.audioSfxBtn.classList.toggle('active', next);
    });

    el.audioVolumeSlider.addEventListener('input', () => {
      soundEngine.setVolume(parseFloat(el.audioVolumeSlider.value));
    });
  }

  // ---------- Chronicle & Save Slots Modal ----------
  function openChronicleModal(tab = 'chronicle') {
    el.chronicleModal.classList.remove('hidden');
    switchChronicleTab(tab);
  }

  function closeChronicleModal() {
    el.chronicleModal.classList.add('hidden');
  }

  function switchChronicleTab(tab) {
    for (const key of ['chronicle','bestiary','saves']) {
      const button = document.getElementById('tab-btn-'+key);
      button.classList.toggle('active',key===tab);
      button.setAttribute('aria-selected',String(key===tab));
      document.getElementById('tab-panel-'+key).classList.toggle('hidden',key!==tab);
    }
    if (tab==='saves') loadSaveSlots();
  }

  function showSavesFeedback(msg, isError = false) {
    el.savesFeedback.textContent = msg;
    el.savesFeedback.className = `gm-feedback ${isError ? 'err' : 'ok'}`;
    setTimeout(() => el.savesFeedback.classList.add('hidden'), 3500);
  }

  function renderChronicle(chronicle) {
    const list = Array.isArray(chronicle) ? chronicle : [];
    if (!list.length) {
      el.chronicleList.innerHTML =
        '<p class="chronicle-empty">Noch keine abgeschlossenen Abenteuer in der Chronik. Beendet eine Quest, um sie hier zu verewigen!</p>';
      return;
    }

    el.chronicleList.innerHTML = [...list]
      .reverse()
      .map((entry) => {
        const dateStr = entry.completedAt
          ? new Date(entry.completedAt).toLocaleDateString('de-DE', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric'
            })
          : '';
        const heroes = Array.isArray(entry.heroes) ? entry.heroes : [];
        const bosses = Array.isArray(entry.defeatedBosses) ? entry.defeatedBosses : [];

        return `
          <article class="chronicle-entry">
            <div class="chronicle-entry-head">
              <div class="chronicle-entry-title">🏆 ${escapeHtml(entry.title || 'Unbekannte Quest')}</div>
              <div class="chronicle-tags">
                ${entry.setting ? `<span class="meta-pill">${escapeHtml(entry.setting)}</span>` : ''}
                ${dateStr ? `<span class="meta-pill">${escapeHtml(dateStr)}</span>` : ''}
              </div>
            </div>
            ${entry.summary ? `<p class="chronicle-entry-summary">${escapeHtml(entry.summary)}</p>` : ''}
            <div class="chronicle-tags">
              ${heroes.map((h) => `<span class="count-badge">🛡️ ${escapeHtml(h)}</span>`).join('')}
              ${bosses.map((b) => `<span class="count-badge count-danger">💀 ${escapeHtml(b)}</span>`).join('')}
            </div>
          </article>
        `;
      })
      .join('');
  }

  async function loadSaveSlots() {
    if (auth.gmProtected && !auth.unlocked) {
      updateAuthUI();
      return;
    }
    try {
      const res = await fetch('/api/saves', { headers: getGmHeaders() });
      if (res.status === 401) {
        clearGmUnlock(false);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const activeSlot = data.activeSlot || 'default';
      const slots = Array.isArray(data.slots) ? data.slots : [];

      el.savesActiveBadge.textContent = activeSlot;

      if (!slots.length) {
        el.savesList.innerHTML = '<p class="chronicle-empty">Keine Spielstände gefunden.</p>';
        return;
      }

      el.savesList.innerHTML = slots
        .map((s) => {
          const isActive = s.active || s.slot === activeSlot;
          const isDefault = s.slot === 'default';
          const heroesText =
            Array.isArray(s.heroNames) && s.heroNames.length
              ? s.heroNames.join(', ')
              : `${s.heroCount ?? 0} Helden`;
          const dateText = s.savedAt
            ? new Date(s.savedAt).toLocaleString('de-DE', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
              })
            : '—';

          return `
            <div class="save-slot-card ${isActive ? 'is-active' : ''}">
              <div class="save-slot-info">
                <div class="save-slot-title">
                  <span>💾 ${escapeHtml(s.slot)}</span>
                  ${isActive ? '<span class="count-badge count-gold">Aktiv</span>' : ''}
                </div>
                <div class="save-slot-meta">
                  ${escapeHtml(s.campaignTitle || 'Unbenannte Kampagne')} · ${escapeHtml(heroesText)} · ${escapeHtml(dateText)}
                </div>
              </div>
              <div class="save-slot-actions">
                <button class="btn btn-xs btn-gold-outline" data-load-slot="${escapeHtml(s.slot)}" type="button">Laden</button>
                ${
                  isDefault
                    ? ''
                    : `<button class="btn btn-xs btn-danger-outline" data-del-slot="${escapeHtml(s.slot)}" type="button">🗑️</button>`
                }
              </div>
            </div>
          `;
        })
        .join('');

      el.savesList.querySelectorAll('[data-load-slot]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const slot = btn.getAttribute('data-load-slot');
          try {
            await postGmApi('/api/saves/load', { slot });
            showSavesFeedback(`Spielstand „${slot}“ geladen!`);
            loadSaveSlots();
          } catch (err) {
            showSavesFeedback(err.message, true);
          }
        });
      });

      el.savesList.querySelectorAll('[data-del-slot]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const slot = btn.getAttribute('data-del-slot');
          try {
            const r = await fetch(`/api/saves/${encodeURIComponent(slot)}`, {
              method: 'DELETE',
              headers: getGmHeaders()
            });
            if (r.status === 401) {
              clearGmUnlock(false);
              return;
            }
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.error || `Fehler (${r.status})`);
            showSavesFeedback(`Spielstand „${slot}“ gelöscht.`);
            loadSaveSlots();
          } catch (err) {
            showSavesFeedback(err.message, true);
          }
        });
      });
    } catch (err) {
      el.savesList.innerHTML = `<p class="chronicle-empty">Fehler beim Laden: ${escapeHtml(err.message)}</p>`;
    }
  }

  // ---------- Changelog ("Was ist neu?") Modal ----------
  async function loadChangelog() {
    try {
      const res = await fetch('/api/changelog');
      if (!res.ok) return;
      changelogData = await res.json();
      const version = changelogData?.version || '';
      if (version) {
        const shortVer = version.replace(/\.0$/, '');
        el.changelogBtnLabel.textContent = `v${shortVer}`;
        el.changelogVersionSub.textContent = `Version ${version}`;
        const seen = localStorage.getItem(SEEN_VERSION_KEY);
        el.changelogDot.classList.toggle('hidden', seen === version);
      }
      renderChangelog(changelogData);
    } catch {
      // ignore offline/unavailable
    }
  }

  function renderChangelog(data) {
    const releases = Array.isArray(data?.changelog) ? data.changelog : [];
    if (!releases.length) {
      el.changelogBody.innerHTML = '<p class="chronicle-empty">Keine Update-Einträge vorhanden.</p>';
      return;
    }

    el.changelogBody.innerHTML = releases
      .map((rel, idx) => {
        const isLatest = idx === 0;
        const highlights = Array.isArray(rel.highlights) ? rel.highlights : [];
        return `
          <section class="changelog-release ${isLatest ? 'is-latest' : ''}">
            <div class="changelog-release-head">
              <div class="changelog-release-title">
                <span class="count-badge ${isLatest ? 'count-gold' : ''}">v${escapeHtml(rel.version)}</span>
                <span>${escapeHtml(rel.title || '')}</span>
                ${isLatest ? '<span class="count-badge count-ready">NEU</span>' : ''}
              </div>
              ${rel.date ? `<span class="meta-pill">${escapeHtml(rel.date)}</span>` : ''}
            </div>
            <ul class="changelog-highlights">
              ${highlights
                .map(
                  (h) => `
                <li class="changelog-highlight-item">
                  <span class="changelog-hi-icon">${escapeHtml(h.icon || '✦')}</span>
                  <div>
                    ${h.title ? `<span class="changelog-hi-title">${escapeHtml(h.title)}:</span> ` : ''}
                    <span>${escapeHtml(h.text || '')}</span>
                  </div>
                </li>
              `
                )
                .join('')}
            </ul>
          </section>
        `;
      })
      .join('');
  }

  function openChangelogModal() {
    el.changelogModal.classList.remove('hidden');
    if (changelogData?.version) {
      try {
        localStorage.setItem(SEEN_VERSION_KEY, changelogData.version);
      } catch {
        // ignore storage errors
      }
      el.changelogDot.classList.add('hidden');
    } else {
      loadChangelog();
    }
  }

  function closeChangelogModal() {
    el.changelogModal.classList.add('hidden');
  }

  function initChangelogModal() {
    el.changelogModalBtn.addEventListener('click', openChangelogModal);
    el.changelogModalClose.addEventListener('click', closeChangelogModal);
    el.changelogModal.addEventListener('click', (e) => {
      if (e.target === el.changelogModal) closeChangelogModal();
    });
  }

  function initChronicleModal() {
    el.chronicleModalBtn.addEventListener('click', () => openChronicleModal('chronicle'));
    el.chronicleModalClose.addEventListener('click', closeChronicleModal);
    el.chronicleModal.addEventListener('click', (e) => {
      if (e.target === el.chronicleModal) closeChronicleModal();
    });
    el.tabBtnChronicle.addEventListener('click', () => switchChronicleTab('chronicle'));
    document.getElementById('tab-btn-bestiary').addEventListener('click',()=>switchChronicleTab('bestiary'));
    el.tabBtnSaves.addEventListener('click', () => switchChronicleTab('saves'));

    el.saveSlotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const slot = el.saveSlotName.value.trim();
      if (!slot) return;
      try {
        await postGmApi('/api/saves/save', { slot });
        el.saveSlotName.value = '';
        showSavesFeedback(`Spielstand unter „${slot}“ gespeichert!`);
        loadSaveSlots();
      } catch (err) {
        showSavesFeedback(err.message, true);
      }
    });
  }

  function renderShopBanner(shop) {
    if (!shop || !shop.open) {
      el.shopBanner.classList.add('hidden');
      return;
    }
    el.shopBanner.classList.remove('hidden');
    el.shopBannerTitle.textContent = `${shop.name || 'Wandernder Händler'} hat geöffnet!`;
    el.shopBannerSub.textContent = shop.greeting
      ? `„${shop.greeting}“ — Kauft direkt auf euren Handys ein!`
      : 'Kauft direkt auf euren Handys ein!';
    const count = Array.isArray(shop.items) ? shop.items.length : 0;
    el.shopBannerCount.textContent = `${count} Waren`;
  }

  // ---------- Rendering: Public State ----------
  function renderState(state) {
    if (!state) return;
    currentState = state;

    renderCampaign(state);
    renderScene(state.scene);
    renderShopBanner(state.shop);
    renderChronicle(state.chronicle);
    if (state.activeSlot) el.savesActiveBadge.textContent = state.activeSlot;
    renderQuestions(state.questions || [], state.unansweredQuestionCount);
    window.renderBestiary(state.bestiary);
    renderEnemies(state.enemies || [],state.bestiary);
    renderParty(state.players || []);
    roomChat.update(state.chat, auth.unlocked ? "gm" : null, state.activeSlot);
    renderLog(state.activityLog || []);
    updateQrCompactMode(state);
    syncGmConsoleSelects(state);
  }

  function renderCampaign(state) {
    const camp = state.campaign || {};
    const status = camp.status || 'lobby';

    el.campaignTitle.textContent = camp.title || 'Chroniken der Taverne';
    el.campaignSetting.textContent = camp.setting || 'D&D 5e Kompakt';
    el.campaignAct.textContent = `Akt ${camp.act ?? 1}`;
    el.campaignRound.textContent = `Runde ${state.round ?? 1}`;

    el.campaignStatus.textContent = STATUS_LABELS[status] || status;
    el.campaignStatus.className = `meta-pill status-pill status-${status}`;
    el.body.dataset.status = status;
  }

  function renderScene(scene) {
    if (!scene) return;
    const moodKey = MOODS[scene.mood] ? scene.mood : 'tavern';
    const moodInfo = MOODS[moodKey];

    el.body.dataset.mood = moodKey;
    el.moodIcon.textContent = moodInfo.icon;
    el.moodLabel.textContent = moodInfo.label;

    // Update SVG / Image scene backdrop & ambient soundscape
    if (window.SceneArt) {
      window.SceneArt.renderBackdrop(el.sceneArtBackdrop, moodKey, scene.imageUrl);
    }
    if (soundEngine) {
      soundEngine.setMood(moodKey);
    }

    const sceneKey = `${scene.prologue || ''}::${scene.title || ''}::${scene.description || ''}::${scene.updatedAt || ''}`;
    if (sceneKey !== lastSceneKey) {
      lastSceneKey = sceneKey;
      el.sceneTitle.textContent = scene.title || 'Unbenannte Szene';

      const rawDesc = [scene.prologue,scene.description].filter(Boolean).join('\n\n').trim();
      const paragraphs = rawDesc
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);

      if (paragraphs.length > 0) {
        el.sceneDescription.innerHTML = paragraphs
          .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
          .join('');
      } else {
        el.sceneDescription.innerHTML = '<p>…</p>';
      }

      el.sceneTimestamp.textContent = scene.updatedAt ? formatTime(scene.updatedAt) : '';

      el.storyStage.classList.remove('scene-animate');
      void el.storyStage.offsetWidth;
      el.storyStage.classList.add('scene-animate');
    }

    // Suggested Options (updated independently even if only options changed via answerQuestion)
    const options = Array.isArray(scene.suggestedOptions)
      ? scene.suggestedOptions.filter((o) => typeof o === 'string' && o.trim())
      : [];
    if (options.length > 0) {
      el.suggestedOptionsWrap.classList.remove('hidden');
      el.suggestedOptionsList.innerHTML = options
        .map((opt) => `<span class="suggested-option-chip">✦ ${escapeHtml(opt)}</span>`)
        .join('');
    } else {
      el.suggestedOptionsWrap.classList.add('hidden');
      el.suggestedOptionsList.innerHTML = '';
    }
  }

  function renderQuestions(questions, unansweredCount) {
    const publicQuestions = (questions || []).filter((q) => !q.isPrivate);
    if (!publicQuestions.length) {
      el.qaSection.classList.add('hidden');
      el.qaList.innerHTML = '';
      return;
    }

    el.qaSection.classList.remove('hidden');
    const openCount =
      typeof unansweredCount === 'number'
        ? unansweredCount
        : publicQuestions.filter((q) => !q.answer).length;
    el.qaBadge.textContent = openCount > 0 ? `${openCount} offen` : `${publicQuestions.length} beantwortet`;

    // Show up to 5 most recent questions
    const visible = publicQuestions.slice(0, 5);
    el.qaList.innerHTML = visible
      .map((q) => {
        const isOpen = !q.answer;
        return `
          <div class="qa-item ${isOpen ? 'unanswered' : ''}">
            <div class="qa-question-row">
              <div>
                <span class="qa-asker">${escapeHtml(q.playerIcon || '❓')} ${escapeHtml(q.playerName || 'Held')}:</span>
                <span class="qa-question-text"> „${escapeHtml(q.text)}“</span>
              </div>
              <span class="qa-time">${formatTime(q.askedAt)}</span>
            </div>
            ${
              isOpen
                ? '<div class="qa-pending-tag">⏳ Wartet auf Antwort vom Spielleiter…</div>'
                : `<div class="qa-answer-box">🗣️ ${escapeHtml(q.answer)}</div>`
            }
          </div>
        `;
      })
      .join('');
  }

  function renderEnemies(enemies, bestiary=[]) {
    if (!enemies.length) {
      el.enemiesSection.classList.add('hidden');
      el.enemiesGrid.innerHTML = '';
      el.enemiesCount.textContent = '0';
      return;
    }

    el.enemiesSection.classList.remove('hidden');
    const activeCount = enemies.filter((e) => e.hp > 0 && e.status !== 'besiegt').length;
    el.enemiesCount.textContent = `${activeCount}/${enemies.length} aktiv`;

    el.enemiesGrid.innerHTML = enemies
      .map((enemy) => {
        const maxHp = Math.max(1, Number(enemy.maxHp) || 1);
        const hp = Math.max(0, Number(enemy.hp) || 0);
        const pct = Math.min(100, Math.round((hp / maxHp) * 100));
        const portrait = window.artPath(bestiary.find(b=>b.artId===enemy.artId)?.imageUrl);
        const defeated = hp <= 0 || enemy.status === 'besiegt';

        return `
          <div class="enemy-card ${defeated ? 'defeated' : ''}">
            ${portrait ? `<img class="enemy-portrait" src="${portrait}" alt="">` : ''}
            <div class="enemy-top">
              <div class="enemy-name">${escapeHtml(enemy.name)}</div>
              <span class="enemy-ac">🛡️ RK ${escapeHtml(enemy.ac ?? 12)}</span>
            </div>
            ${enemy.description ? `<p class="enemy-desc">${escapeHtml(enemy.description)}</p>` : ''}
            <div class="hp-block">
              <div class="hp-label-row">
                <span>Trefferpunkte</span>
                <span class="hp-numbers">${hp} / ${maxHp}</span>
              </div>
              <div class="hp-track">
                <div class="hp-fill hp-enemy" style="width: ${pct}%"></div>
              </div>
            </div>
            ${defeated ? '<span class="enemy-defeated-tag">💀 Besiegt</span>' : ''}
          </div>
        `;
      })
      .join('');
  }

  function renderParty(players) {
    el.partyCount.textContent = players.length === 1 ? '1 Held' : `${players.length} Helden`;

    if (!players.length) {
      el.partyEmpty.classList.remove('hidden');
      el.partyGrid.classList.add('hidden');
      el.partyReadyBadge.classList.add('hidden');
      el.partyGrid.innerHTML = '';
      return;
    }

    el.partyEmpty.classList.add('hidden');
    el.partyGrid.classList.remove('hidden');

    const activePlayers = players.filter((p) => p.connected && !p.paused);
    const readyCount = activePlayers.filter((p) => p.hasPendingAction).length;
    if (activePlayers.length > 0 && readyCount > 0) {
      el.partyReadyBadge.textContent = `${readyCount}/${activePlayers.length} Bereit`;
      el.partyReadyBadge.classList.remove('hidden');
    } else {
      el.partyReadyBadge.classList.add('hidden');
    }

    el.partyGrid.innerHTML = players
      .map((p) => {
        const maxHp = Math.max(1, Number(p.maxHp) || 1);
        const hp = Math.max(0, Number(p.hp) || 0);
        const pct = Math.min(100, Math.round((hp / maxHp) * 100));
        const hpClass = pct > 50 ? 'hp-high' : pct > 25 ? 'hp-mid' : 'hp-low';

        const level = Number(p.level) || 1;
        const xp = Math.max(0, Number(p.xp) || 0);
        const xpNext = Math.max(1, Number(p.xpToNextLevel) || 100);
        const xpPct = Math.min(100, Math.round((xp / xpNext) * 100));
        const ac = p.ac ?? 12;

        const isDimmed = Boolean(p.paused) || !p.connected;
        const cardClasses = [
          'hero-card',
          p.hasPendingAction ? 'is-ready' : '',
          p.pendingRoll ? 'is-rolling' : '',
          p.pendingLevelUp ? 'has-level-up' : '',
          isDimmed ? 'is-dimmed' : ''
        ]
          .filter(Boolean)
          .join(' ');

        const badges = [];
        if (p.pendingLevelUp) {
          badges.push('<span class="hero-badge badge-levelup">✨ LEVEL UP!</span>');
        }
        if (p.pendingRoll) {
          badges.push('<span class="hero-badge badge-rolling">🎲 Würfelt…</span>');
        }
        if (p.hasPendingAction) {
          badges.push('<span class="hero-badge badge-ready">Bereit ✓</span>');
        }
        if (p.paused) {
          badges.push('<span class="hero-badge badge-paused">⏸ Pause</span>');
        } else if (!p.connected) {
          badges.push('<span class="hero-badge badge-offline">Offline</span>');
        }
        if (p.whisperCount > 0) {
          badges.push(`<span class="hero-badge badge-whisper" title="Geheime Nachrichten">🤫 ${p.whisperCount}</span>`);
        }

        const raceLabel = p.raceName ? `${p.raceIcon ? p.raceIcon + ' ' : ''}${p.raceName} · ` : '';
        const subtitle = `${raceLabel}${p.className || 'Abenteurer'}`;

        // 6-stat modifiers
        const stats = p.stats || {};
        const mods = p.modifiers || {};
        const statsHtml = STAT_KEYS.map((key) => {
          let mod;
          if (typeof mods[key] === 'number') {
            mod = mods[key];
          } else if (typeof stats[key] === 'number') {
            mod = Math.floor((stats[key] - 10) / 2);
          } else {
            mod = 0;
          }
          const scoreTitle = typeof stats[key] === 'number' ? `Wert ${stats[key]}` : '';
          const valCls = mod > 0 ? 'pos' : mod < 0 ? 'neg' : '';
          return `
            <div class="stat-pill" title="${escapeHtml(scoreTitle)}">
              <span class="stat-key">${key}</span>
              <span class="stat-val ${valCls}">${formatMod(mod)}</span>
            </div>
          `;
        }).join('');

        // Spell slots dots (for spellcasters)
        let spellSlotsHtml = '';
        if (p.spellSlots && p.spellSlots.max > 0) {
          const cur = Math.max(0, Math.min(p.spellSlots.max, Number(p.spellSlots.current) || 0));
          const dots = '✦'.repeat(cur) + '✧'.repeat(Math.max(0, p.spellSlots.max - cur));
          spellSlotsHtml = `
            <div class="spell-slots-row" title="Zauberplätze: ${cur} von ${p.spellSlots.max}">
              <span>✨ Zauberplätze</span>
              <span class="spell-dots">${dots}</span>
            </div>
          `;
        }

        const conditions = Array.isArray(p.conditions) ? p.conditions : [];
        const condHtml = conditions.length
          ? `<div class="hero-conditions">${conditions
              .map((c) => `<span class="condition-pill">${escapeHtml(c)}</span>`)
              .join('')}</div>`
          : '';

        return `
          <article class="${cardClasses}">
            <div class="hero-top">
              <div class="hero-avatar">${escapeHtml(p.icon || '⚔️')}</div>
              <div class="hero-identity">
                <div class="hero-name-row">
                  <div class="hero-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
                  <span class="hero-level-pill">Lv ${level}</span>
                </div>
                <div class="hero-class" title="${escapeHtml(subtitle)}">${escapeHtml(subtitle)}</div>
              </div>
              <span class="hero-ac-pill" title="Rüstungsklasse">🛡️ ${escapeHtml(ac)}</span>
            </div>

            ${badges.length ? `<div class="hero-badges">${badges.join('')}</div>` : ''}

            <div class="hp-block">
              <div class="hp-label-row">
                <span>${hp === 0 ? '💀 Bewusstlos' : '❤️ Lebenspunkte'}</span>
                <span class="hp-numbers">${hp} / ${maxHp}</span>
              </div>
              <div class="hp-track">
                <div class="hp-fill ${hpClass}" style="width: ${pct}%"></div>
              </div>
            </div>

            <div class="xp-block">
              <div class="xp-label-row">
                <span>Erfahrung</span>
                <span>${xp} / ${xpNext} XP</span>
              </div>
              <div class="xp-track">
                <div class="xp-fill" style="width: ${xpPct}%"></div>
              </div>
            </div>

            ${spellSlotsHtml}

            <div class="stats-row">${statsHtml}</div>

            ${condHtml}

            <div class="hero-footer">
              <div class="hero-resources">
                <span title="Gold">🪙 ${Number(p.gold) || 0}</span>
                <span title="Inventar">🎒 ${Number(p.inventoryCount) || 0}${p.maxInventory ? `/${Number(p.maxInventory)}` : ''}</span>
              </div>
              ${
                p.lastRoll
                  ? `<span title="Letzter Wurf">🎲 ${escapeHtml(p.lastRoll.total)}${p.lastRoll.stat ? ` (${escapeHtml(p.lastRoll.stat)})` : ''}</span>`
                  : ''
              }
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderLog(entries) {
    el.logCount.textContent = String(entries.length);
    if (!entries.length) {
      el.activityLog.innerHTML = '<li class="log-empty">Die Chronik wartet auf den ersten Eintrag…</li>';
      return;
    }

    el.activityLog.innerHTML = entries
      .map(
        (entry) => `
        <li class="log-item type-${escapeHtml(entry.type || 'info')}">
          <span>${escapeHtml(entry.text)}</span>
          <span class="log-time">${formatTime(entry.timestamp)}</span>
        </li>
      `
      )
      .join('');
  }

  function updateQrCompactMode(state) {
    const inLobby = !state.campaign || state.campaign.status === 'lobby';
    const hasPlayers = (state.players || []).length > 0;
    const compact = !inLobby && hasPlayers;
    el.qrCard.classList.toggle('qr-compact', compact);
    el.qrCard.classList.toggle('qr-expanded', !compact);
  }

  // ---------- Dramatic Multi-Dice / D20 Roll Overlay ----------
  function showRollOverlay(roll) {
    if (!roll) return;

    clearTimeout(rollHideTimer);
    clearTimeout(rollRevealTimer);
    clearInterval(rollTickTimer);

    const diceStr = roll.dice || '1d20';
    const diceGerman = formatDiceGerman(diceStr);
    const dieSides = parseDieSides(diceStr);
    const isD20Check =
      diceStr.toLowerCase() === '1d20' &&
      !['damage', 'heal'].includes(roll.rollType) &&
      !['damage', 'heal'].includes(roll.outcome);

    const outcomeKey = roll.outcome || (isD20Check ? 'fail' : 'roll');
    const baseOutcome = OUTCOME_INFO[outcomeKey] || OUTCOME_INFO.roll;
    let bannerText = baseOutcome.label;
    if (outcomeKey === 'damage') bannerText = `💥 ${roll.total} SCHADEN!`;
    if (outcomeKey === 'heal') bannerText = `💚 +${roll.total} HEILUNG!`;
    if (outcomeKey === 'roll') bannerText = `🎲 ERGEBNIS: ${roll.total}`;

    const rolls = Array.isArray(roll.rolls) && roll.rolls.length ? roll.rolls : [roll.natural ?? roll.total];
    const diceSum =
      typeof roll.natural === 'number'
        ? roll.natural
        : rolls.reduce((acc, n) => acc + (Number(n) || 0), 0);

    // Reset card classes & reveal states
    el.rollCard.className = 'roll-card';
    el.rollMath.classList.remove('revealed');
    el.rollOutcomeBanner.className = 'roll-outcome-banner';
    el.rollOutcomeBanner.textContent = bannerText;

    el.rollPlayerName.textContent = roll.playerName || 'Held';
    el.rollDiceBadge.textContent = diceGerman;

    // Reason + optional Skill
    const skillPart = roll.skill
      ? `${roll.skill}${roll.stat ? ` (${roll.stat})` : ''}`
      : roll.statLabel || roll.stat || (outcomeKey === 'damage' ? 'Schadenswurf' : outcomeKey === 'heal' ? 'Heilwurf' : 'Wurf');
    el.rollReason.textContent = roll.reason ? `${skillPart}: ${roll.reason}` : skillPart;

    // Advantage / Disadvantage badge (only relevant for d20 checks)
    if (isD20Check && roll.advantage === 'advantage') {
      el.rollAdvBadge.textContent = 'Vorteil (2W20)';
      el.rollAdvBadge.className = 'roll-adv-badge advantage';
    } else if (isD20Check && roll.advantage === 'disadvantage') {
      el.rollAdvBadge.textContent = 'Nachteil (2W20)';
      el.rollAdvBadge.className = 'roll-adv-badge disadvantage';
    } else {
      el.rollAdvBadge.className = 'roll-adv-badge hidden';
    }

    // Secondary dice chips
    if (rolls.length > 1) {
      if (isD20Check && (roll.advantage === 'advantage' || roll.advantage === 'disadvantage')) {
        let chosenMarked = false;
        el.rollSecondaryDice.innerHTML = rolls
          .map((r) => {
            const isChosen = !chosenMarked && r === roll.natural;
            if (isChosen) chosenMarked = true;
            return `<span class="die-chip ${isChosen ? 'chosen' : 'discarded'}">W20: ${r}</span>`;
          })
          .join('');
      } else {
        // Multi-dice sum (e.g. 2W6)
        el.rollSecondaryDice.innerHTML = rolls
          .map((r) => `<span class="die-chip chosen">W${dieSides}: ${r}</span>`)
          .join('');
      }
      el.rollSecondaryDice.classList.remove('hidden');
    } else {
      el.rollSecondaryDice.classList.add('hidden');
      el.rollSecondaryDice.innerHTML = '';
    }

    // Math pills
    const totalMod = (Number(roll.modifier) || 0) + (Number(roll.proficiencyApplied) || 0) + (Number(roll.flatBonus) || 0);
    el.rollNaturalPill.textContent = `${diceGerman}: ${diceSum}`;

    if (totalMod !== 0 || roll.stat) {
      const modParts = [];
      if (roll.stat) modParts.push(roll.stat);
      if (roll.proficiencyApplied) modParts.push('ÜB');
      const suffix = modParts.length ? ` (${modParts.join('+')})` : '';
      el.rollModPill.textContent = `${formatMod(totalMod)}${suffix}`;
      el.rollModPill.classList.remove('hidden');
    } else {
      el.rollModPill.classList.add('hidden');
    }

    el.rollTotalPill.textContent = String(roll.total);

    if (roll.dc !== null && roll.dc !== undefined && roll.dc !== '') {
      el.rollVsLabel.classList.remove('hidden');
      el.rollDcPill.classList.remove('hidden');
      el.rollDcPill.textContent = roll.rollType === 'attack' ? `RK ${roll.dc}` : `SG ${roll.dc}`;
    } else {
      el.rollVsLabel.classList.add('hidden');
      el.rollDcPill.classList.add('hidden');
    }

    // Show overlay and animate tumble
    el.d20Die.classList.add('die-face');
    el.d20Die.dataset.color = roll.diceStyle?.color || 'gold';
    el.d20Die.dataset.cut = roll.diceStyle?.cut || 'classic';
    el.rollOverlay.classList.remove('hidden');
    el.d20Die.classList.remove('landed', 'rolling');
    void el.d20Die.offsetWidth;
    el.d20Die.classList.add('rolling');
    if (soundEngine) soundEngine.diceRoll();

    const centerTarget = isD20Check ? diceSum : roll.total;

    rollTickTimer = setInterval(() => {
      el.d20Number.textContent = String(Math.floor(Math.random() * dieSides) + 1);
    }, 65);

    rollRevealTimer = setTimeout(() => {
      clearInterval(rollTickTimer);
      el.d20Number.textContent = String(centerTarget);
      el.d20Die.classList.remove('rolling');
      el.d20Die.classList.add('landed');

      el.rollCard.classList.add(`outcome-${baseOutcome.cls}`);
      el.rollMath.classList.add('revealed');
      el.rollOutcomeBanner.classList.add(baseOutcome.cls, 'revealed');

      if (soundEngine) {
        if (outcomeKey === 'crit_success') soundEngine.critSuccess();
        else if (outcomeKey === 'crit_fail') soundEngine.critFail();
        else if (outcomeKey === 'success') soundEngine.success();
        else if (outcomeKey === 'fail') soundEngine.fail();
        else if (outcomeKey === 'damage') soundEngine.damageHit();
        else if (outcomeKey === 'heal') soundEngine.potionHeal();
      }
    }, 850);

    rollHideTimer = setTimeout(() => {
      hideRollOverlay();
    }, 4600);
  }

  function hideRollOverlay() {
    clearTimeout(rollHideTimer);
    clearTimeout(rollRevealTimer);
    clearInterval(rollTickTimer);
    el.rollOverlay.classList.add('hidden');
  }

  // ---------- GM Test Console Drawer ----------
  function openGmDrawer() {
    el.gmDrawer.classList.remove('hidden');
    el.gmDrawerBackdrop.classList.remove('hidden');
  }

  function closeGmDrawer() {
    el.gmDrawer.classList.add('hidden');
    el.gmDrawerBackdrop.classList.add('hidden');
  }

  let gmFeedbackTimer = null;
  function showGmFeedback(msg, isError = false) {
    clearTimeout(gmFeedbackTimer);
    el.gmFeedback.textContent = msg;
    el.gmFeedback.className = `gm-feedback ${isError ? 'err' : 'ok'}`;
    gmFeedbackTimer = setTimeout(() => {
      el.gmFeedback.classList.add('hidden');
    }, 3500);
  }

  async function postGmApi(endpoint, payload = {}) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: getGmHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload)
    });
    if (res.status === 401) {
      clearGmUnlock(true);
      throw new Error('Ungültiger oder fehlender GM-Schlüssel.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || data.message || `Fehler (${res.status})`);
    }
    return data;
  }

  function syncGmConsoleSelects(state) {
    const players = state.players || [];
    const enemies = state.enemies || [];
    const openQuestions = (state.questions || []).filter((q) => !q.answer);

    // Single-player selects
    const playerSelects = [el.gmRollPlayer, el.gmWhisperPlayer, el.gmUpdPlayer];
    for (const sel of playerSelects) {
      const prev = sel.value;
      sel.innerHTML = '';
      if (!players.length) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = '— Keine Helden verbunden —';
        sel.appendChild(opt);
      } else {
        for (const p of players) {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = `${p.icon || '⚔️'} ${p.name} (Lv ${p.level || 1} ${p.className})`;
          sel.appendChild(opt);
        }
        if (prev && players.some((p) => p.id === prev)) {
          sel.value = prev;
        }
      }
    }

    // All-or-one player selects (XP & Rest)
    const allSelects = [el.gmXpPlayer, el.gmRestPlayer];
    for (const sel of allSelects) {
      const prev = sel.value;
      sel.innerHTML = '';
      const allOpt = document.createElement('option');
      allOpt.value = '';
      allOpt.textContent = '✨ Alle Helden';
      sel.appendChild(allOpt);
      for (const p of players) {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = `${p.icon || '⚔️'} ${p.name}`;
        sel.appendChild(opt);
      }
      if (prev && players.some((p) => p.id === prev)) {
        sel.value = prev;
      }
    }

    // Open questions select
    const prevQ = el.gmAnsQuestion.value;
    el.gmAnsQuestion.innerHTML = '';
    if (!openQuestions.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '— Keine offenen Fragen —';
      el.gmAnsQuestion.appendChild(opt);
    } else {
      for (const q of openQuestions) {
        const opt = document.createElement('option');
        opt.value = q.id;
        const snippet = q.text.length > 42 ? `${q.text.slice(0, 42)}…` : q.text;
        opt.textContent = `${q.playerName}: „${snippet}“`;
        el.gmAnsQuestion.appendChild(opt);
      }
      if (prevQ && openQuestions.some((q) => q.id === prevQ)) {
        el.gmAnsQuestion.value = prevQ;
      }
    }

    // Enemies select
    const prevEnemy = el.gmEnemySelect.value;
    el.gmEnemySelect.innerHTML = '';
    if (!enemies.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '— Keine aktiven Gegner —';
      el.gmEnemySelect.appendChild(opt);
    } else {
      for (const e of enemies) {
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = `${e.name} (${e.hp}/${e.maxHp} HP)`;
        el.gmEnemySelect.appendChild(opt);
      }
      if (prevEnemy && enemies.some((e) => e.id === prevEnemy)) {
        el.gmEnemySelect.value = prevEnemy;
      }
    }
  }

  function initGmConsole() {
    el.gmDrawerBtn.addEventListener('click', openGmDrawer);
    el.gmDrawerClose.addEventListener('click', closeGmDrawer);
    el.gmDrawerBackdrop.addEventListener('click', closeGmDrawer);

    // 1. Narrate (with optional suggestedOptions)
    el.gmNarrateForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const suggestedOptions = el.gmNarOptions.value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 5);

      try {
        const imageUrl = el.gmNarImage.value.trim();
        await postGmApi('/api/gm/narrate', {
          title: el.gmNarTitle.value.trim(),
          description: el.gmNarDesc.value.trim(),
          mood: el.gmNarMood.value,
          status: el.gmNarStatus.value,
          speak: el.gmNarSpeak.checked,
          clearActions: el.gmNarClear.checked,
          suggestedOptions,
          imageUrl: imageUrl || undefined
        });
        showGmFeedback('Szene erfolgreich gesendet.');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    // 2. Answer Open Question
    el.gmAnswerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const answer = el.gmAnsText.value.trim();
      if (!answer) return showGmFeedback('Bitte eine Antwort eingeben.', true);
      try {
        await postGmApi('/api/gm/answer-question', {
          questionId: el.gmAnsQuestion.value || undefined,
          answer,
          isPrivate: el.gmAnsPrivate.checked,
          speak: el.gmAnsSpeak.checked
        });
        el.gmAnsText.value = '';
        showGmFeedback('Frage beantwortet.');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    // 3. Request Roll (5e: 6 stats + dice + rollType)
    el.gmRollForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const playerId = el.gmRollPlayer.value;
      if (!playerId) return showGmFeedback('Bitte zuerst einen Helden wählen.', true);
      const dcRaw = el.gmRollDc.value.trim();
      const payload = {
        playerId,
        dice: el.gmRollDice.value.trim() || '1d20',
        rollType: el.gmRollType.value,
        advantage: el.gmRollAdv.value,
        reason: el.gmRollReason.value.trim() || 'Würfelprobe'
      };
      if (el.gmRollStat.value) payload.stat = el.gmRollStat.value;
      if (dcRaw !== '') payload.dc = Number(dcRaw);

      try {
        await postGmApi('/api/gm/request-roll', payload);
        showGmFeedback('Wurf an den Helden gesendet.');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    // 4a. Award XP
    el.gmXpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amount = Math.max(1, Number(el.gmXpAmount.value) || 0);
      const payload = {
        amount,
        reason: el.gmXpReason.value.trim() || 'Abenteuer-Fortschritt'
      };
      if (el.gmXpPlayer.value) payload.playerId = el.gmXpPlayer.value;

      try {
        await postGmApi('/api/gm/award-xp', payload);
        showGmFeedback(`+${amount} XP vergeben!`);
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    // 4b. Short / Long Rest
    const triggerRest = async (type) => {
      const payload = { type };
      if (el.gmRestPlayer.value) payload.playerId = el.gmRestPlayer.value;
      try {
        await postGmApi('/api/gm/rest', payload);
        showGmFeedback(type === 'long' ? 'Lange Rast abgeschlossen!' : 'Kurze Rast abgeschlossen!');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    };
    el.gmShortRestBtn.addEventListener('click', () => triggerRest('short'));
    el.gmLongRestBtn.addEventListener('click', () => triggerRest('long'));

    // 4c. Merchant Shop Open / Close
    el.gmShopOpenBtn.addEventListener('click', async () => {
      try {
        await postGmApi('/api/gm/shop', {
          action: 'open',
          name: el.gmShopName.value.trim() || 'Wandernder Händler',
          greeting: el.gmShopGreeting.value.trim()
        });
        showGmFeedback('Händler wurde geöffnet!');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    el.gmShopCloseBtn.addEventListener('click', async () => {
      try {
        await postGmApi('/api/gm/shop', { action: 'close' });
        showGmFeedback('Händler wurde geschlossen.');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    // 5. Whisper
    el.gmWhisperForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const playerId = el.gmWhisperPlayer.value;
      const text = el.gmWhisperText.value.trim();
      if (!playerId || !text) return showGmFeedback('Held und Geheimtext erforderlich.', true);
      try {
        await postGmApi('/api/gm/whisper', { playerId, text });
        el.gmWhisperText.value = '';
        showGmFeedback('Geheime Nachricht zugeflüstert.');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    // 6. Enemy Add & Actions
    el.gmEnemyAddForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const hp = Math.max(1, Number(el.gmEnemyHp.value) || 12);
      try {
        await postGmApi('/api/gm/enemy', {
          action: 'add',
          name: el.gmEnemyName.value.trim(),
          hp,
          maxHp: hp,
          ac: Number(el.gmEnemyAc.value) || 12,
          description: el.gmEnemyDesc.value.trim()
        });
        el.gmEnemyName.value = '';
        el.gmEnemyDesc.value = '';
        showGmFeedback('Gegner beschworen!');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    const runEnemyAction = async (action) => {
      const enemyId = el.gmEnemySelect.value;
      if (action !== 'clear' && !enemyId) {
        return showGmFeedback('Kein Gegner ausgewählt.', true);
      }
      try {
        await postGmApi('/api/gm/enemy', {
          action,
          enemyId: action === 'clear' ? undefined : enemyId,
          delta: Math.abs(Number(el.gmEnemyDelta.value) || 1)
        });
        showGmFeedback('Gegner aktualisiert.');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    };

    el.gmEnemyDmgBtn.addEventListener('click', () => runEnemyAction('damage'));
    el.gmEnemyHealBtn.addEventListener('click', () => runEnemyAction('heal'));
    el.gmEnemyDelBtn.addEventListener('click', () => runEnemyAction('remove'));
    el.gmEnemyClearBtn.addEventListener('click', () => runEnemyAction('clear'));

    // 7. Update Player
    el.gmPlayerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const playerId = el.gmUpdPlayer.value;
      if (!playerId) return showGmFeedback('Kein Held ausgewählt.', true);
      const hpDelta = Number(el.gmUpdHp.value) || 0;
      const goldDelta = Number(el.gmUpdGold.value) || 0;
      const item = el.gmUpdItem.value.trim();

      try {
        await postGmApi('/api/gm/update-player', {
          playerId,
          hpDelta,
          goldDelta,
          addItems: item ? [item] : []
        });
        el.gmUpdHp.value = '0';
        el.gmUpdGold.value = '0';
        el.gmUpdItem.value = '';
        showGmFeedback('Held erfolgreich aktualisiert.');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    // 8a. New Adventure (Keep Heroes)
    el.gmNewAdventureBtn.addEventListener('click', async () => {
      try {
        await postGmApi('/api/gm/reset', { keepHeroes: true });
        stopSpeaking();
        showGmFeedback('Neues Abenteuer gestartet — Helden bleiben erhalten!');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });

    // 8b. Full Reset (2-click safety confirmation)
    let resetArmed = false;
    let resetArmTimer = null;
    el.gmResetBtn.addEventListener('click', async () => {
      if (!resetArmed) {
        resetArmed = true;
        el.gmResetBtn.textContent = '⚠️ Wirklich alles löschen? (Nochmal klicken)';
        resetArmTimer = setTimeout(() => {
          resetArmed = false;
          el.gmResetBtn.textContent = 'Komplett zurücksetzen';
        }, 4000);
        return;
      }

      clearTimeout(resetArmTimer);
      resetArmed = false;
      el.gmResetBtn.textContent = 'Komplett zurücksetzen';
      try {
        await postGmApi('/api/gm/reset', { keepHeroes: false });
        stopSpeaking();
        showGmFeedback('Spiel wurde komplett auf die Lobby zurückgesetzt.');
      } catch (err) {
        showGmFeedback(err.message, true);
      }
    });
  }

  // ---------- Socket.io Connection ----------
  function initSocket() {
    if (typeof window.io !== 'function') {
      console.error('Socket.io Client nicht geladen.');
      el.connectionDot.className = 'connection-dot disconnected';
      return;
    }

    const socket = window.io({transports:['websocket']});

    socket.on('connect', () => {
      el.connectionDot.className = 'connection-dot connected';
      el.connectionDot.title = 'Verbunden';
      socket.emit('screen:register');
    });

    socket.on('disconnect', () => {
      el.connectionDot.className = 'connection-dot disconnected';
      el.connectionDot.title = 'Verbindung getrennt';
    });

    socket.on('connect_error', () => {
      el.connectionDot.className = 'connection-dot disconnected';
      el.connectionDot.title = 'Verbindungsfehler';
    });

    socket.on('state:public', (state) => {
      renderState(state);
    });

    socket.on('event:narration', (entry) => {
      if (!entry) return;
      renderScene(entry);
      if (entry.speak !== false && tts.autoSpeak) {
        speakScene(entry);
      }
    });

    socket.on('event:question_asked', (q) => {
      if (!q) return;
      const snippet = q.text && q.text.length > 90 ? `${q.text.slice(0, 90)}…` : q.text || '';
      showToast(`❓ ${q.playerName || 'Ein Held'} fragt: ${snippet}`, 'question', 5500);
      if (soundEngine) soundEngine.question();
    });

    socket.on('event:question_answered', (q) => {
      if (!q || q.isPrivate) return;
      if (q.speak !== false && tts.autoSpeak && q.answer) {
        speakText(q.answer);
      }
    });

    socket.on('event:xp_awarded', (info) => {
      if (!info) return;
      const amt = Number(info.amount) || 0;
      const reason = info.reason ? ` (${info.reason})` : '';
      showToast(`✨ +${amt} XP${reason}`, 'xp', 5000);
      if (soundEngine) soundEngine.xpGain();
    });

    socket.on('event:player_leveled_up', (info) => {
      if (!info) return;
      const name = info.name || info.playerName || info.player?.name || 'Ein Held';
      const level = info.level || info.player?.level || '?';
      showToast(`🎉 ${name} erreicht Stufe ${level}!`, 'levelup', 6000);
      if (soundEngine) soundEngine.levelUp();
    });

    socket.on('event:shop_purchase', (info) => {
      if (!info) return;
      const itemName = info.item?.name || 'einen Gegenstand';
      const price = info.item?.price != null ? ` (${info.item.price} Gold)` : '';
      showToast(`🛒 ${info.playerName || 'Ein Held'} kauft ${itemName}${price}!`, 'shop', 5000);
      if (soundEngine) soundEngine.coinBuy();
    });

    socket.on('event:shop_sale', (info) => {
      if (!info) return;
      const itemName = info.itemName || 'einen Gegenstand';
      const sellPrice = Number(info.sellPrice) || 0;
      showToast(`💰 ${info.playerName || 'Ein Held'} verkauft ${itemName} für +${sellPrice} Gold!`, 'shop', 4800);
      if (soundEngine) soundEngine.coinBuy();
    });

    socket.on('event:item_dropped', (info) => {
      if (!info) return;
      const itemName = info.itemName || 'einen Gegenstand';
      showToast(`🗑️ ${info.playerName || 'Ein Held'} legt ${itemName} ab.`, 'leave', 3800);
    });

    socket.on('event:item_used', (info) => {
      if (!info) return;
      const name = info.playerName || 'Ein Held';
      const item = info.itemName || 'einen Gegenstand';
      if (info.effect === 'heal') {
        showToast(`🧪 ${name} trinkt ${item}: +${info.total} HP (${info.hp}/${info.maxHp})!`, 'heal', 5000);
      } else if (info.effect === 'cure') {
        showToast(`🧪 ${name} nutzt ${item} — Vergiftung geheilt!`, 'heal', 5000);
      } else {
        showToast(`🧪 ${name} nutzt ${item}!`, 'heal', 4500);
      }
      if (soundEngine) soundEngine.potionHeal();
    });

    socket.on('event:roll_resolved', (roll) => {
      showRollOverlay(roll);
    });

    socket.on('event:player_joined', (info) => {
      if (!info) return;
      const icon = info.icon || '⚔️';
      const cls = info.className ? ` (${info.className})` : '';
      showToast(`${icon} ${info.name || 'Ein Held'}${cls} stößt zur Gruppe!`, 'join');
    });

    socket.on('event:player_left', (info) => {
      if (!info) return;
      showToast(`👋 ${info.name || 'Ein Held'} hat die Gruppe verlassen`, 'leave');
    });
  }

  // ---------- Global Keyboard & Overlay Listeners ----------
  function initGlobalInteractions() {
    el.rollOverlay.addEventListener('click', hideRollOverlay);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeQrModal();
        closeChronicleModal();
        closeChangelogModal();
        closeGmDrawer();
        hideRollOverlay();
      }
    });
  }

  // ---------- Bootstrap ----------
  initTTS();
  initAudioControls();
  initQrAndCopy();
  initChronicleModal();
  initChangelogModal();
  initGmConsole();
  initGlobalInteractions();
  if (window.SceneArt) {
    window.SceneArt.renderBackdrop(el.sceneArtBackdrop, 'tavern', null);
  }
  initAuthStatus().then(() => {
    loadJoinInfo();
  });
  loadChangelog();
  initSocket();
})();
