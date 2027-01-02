window.createPlayerGm = function createPlayerGm(socket, toast) {
  'use strict';

  const el = (id) => document.getElementById(id);

  const PROVIDERS = {
    openai: {
      label: 'OpenAI (GPT)',
      format: 'openai',
      url: 'https://api.openai.com/v1/chat/completions',
      modelsUrl: 'https://api.openai.com/v1/models',
      defaultModel: 'gpt-6-luna',
    },
    gemini: {
      label: 'Google Gemini',
      format: 'openai',
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      modelsUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/models',
      defaultModel: 'gemini-3.8-flash',
    },
    anthropic: {
      label: 'Anthropic (Claude)',
      format: 'anthropic',
      url: 'https://api.anthropic.com/v1/messages',
      modelsUrl: 'https://api.anthropic.com/v1/models',
      defaultModel: 'claude-sonnet-5-6',
    },
    openrouter: {
      label: 'OpenRouter',
      format: 'openai',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      modelsUrl: 'https://openrouter.ai/api/v1/models',
      defaultModel: 'openai/gpt-6-luna',
    },
    custom: {
      label: 'Eigener Anbieter (OpenAI-kompatibel)',
      format: 'openai',
      url: '',
      modelsUrl: null,
      defaultModel: '',
      keyOptional: true
    }
  };

  // Former presets that their providers have switched off. Any other saved choice stays.
  const RETIRED = { 'claude-sonnet-4-5': 'anthropic', 'gemini-2.5-flash': 'gemini' };
  const currentModel = (provider, model) => RETIRED[model] === provider ? PROVIDERS[provider].defaultModel : model;

  const KEYS = {
    config: 'camelbob.gm.config',
    sessionKey: 'camelbob.gm.sessionKey',
    sessionEndpoint: 'camelbob.gm.sessionEndpoint',
    savedEndpoint: 'camelbob.gm.savedEndpoint',
    savedKey: 'camelbob.gm.savedKey',
    leaseId: window.adventure.key('camelbob.gm.leaseId'),
    active: window.adventure.key('camelbob.gm.active'),
    usage: window.adventure.key('camelbob.gm.usage')
  };

  const PRIORITY = { question: 4, rolls: 3, actions: 2, manual: 1 };

  const tabDotEl = el('gm-tab-dot');
  const statusBadgeEl = el('gm-status-badge');
  const statusEl = el('gm-status');
  const lockNoticeEl = el('gm-lock-notice');
  const activeControlsEl = el('gm-active-controls');
  const configCardEl = el('gm-config-card');
  const savesCardEl = el('gm-saves-card');
  const activeSlotBadgeEl = el('gm-active-slot-badge');
  const providerEl = el('gm-provider');
  const baseUrlWrap = el('gm-baseurl-wrap');
  const baseUrlEl = el('gm-baseurl');
  const effortEl = el('gm-effort');
  const modelEl = el('gm-model');
  const modelListEl = el('gm-model-list');
  const fetchModelsBtn = el('gm-fetch-models');
  const apiKeyEl = el('gm-api-key');
  const clearKeyBtn = el('gm-clear-key');
  const rememberKeyEl = el('gm-remember-key');
  const autoRunEl = el('gm-auto-run');
  const startBtn = el('gm-start');
  const runNowBtn = el('gm-run-now');
  // One in the leader's panel, one right below the scene.
  const artBtns = [el('gm-illustrate'), el('scene-illustrate')];
  const pauseBtn = el('gm-pause');
  const stopBtn = el('gm-stop');
  const feedbackEl = el('gm-feedback');
  const saveNameEl = el('gm-save-name');
  const saveBtn = el('gm-save-btn');
  const savesListEl = el('gm-saves-list');

  if (!statusEl || !startBtn) {
    return { update() {}, stop() {}, onOpen() {} };
  }

  let gameState = null;
  let active = false;
  let leaseId = sessionStorage.getItem(KEYS.leaseId) || null;
  let spec = null; // { prompt, tools }
  let running = false;
  let paused = false;
  let phase = 'idle';
  let pulse;
  function announce(code) {
    phase = code;
    clearInterval(pulse);
    const send = () => {
      if (active && leaseId && socket.connected)
        socket.emit('gm:activity', {leaseId,code});
    };
    send();
    if (active && code !== 'idle') pulse = setInterval(send, 20000);
  }
  let queuedReason = null;
  let autoTimer = null;
  let abortCtrl = null;
  let lastAutoKey = '';
  let prevPendingRollIds = new Set();
  let resumeAttempted = false;
  let claiming = false;
  let drawing = false;
  let seated = false; // This connection belongs to the hero again, not just any connection.
  let vaultLoadedFor = null;
  let vaultLoading = false;
  let vaultTimer = null;

  const mainConfig = () => ({
    providerId:providerEl.value, model:modelEl.value.trim(), effort:effortEl.value, apiKey:apiKeyEl.value.trim(), base:baseUrlEl.value.trim()
  });
  let roles;
  // A partial model ID or an expired provider catalogue must not erase a saved choice.
  let preferredEffort = '';
  configCardEl.querySelector('.gm-privacy-box').append(' Die Leitung ist eine Vertrauensrolle. Dieser Browser und die gewählten KI-Anbieter verarbeiten auch geheime Weltinformationen.');

  function getHeroKey(playerId) {
    if (!playerId) return '';
    return (localStorage.getItem('dnd_key_' + playerId) || '').trim();
  }

  function canE2ee(playerId) {
    return Boolean(window.crypto?.subtle && playerId && getHeroKey(playerId));
  }

  function b64FromBytes(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function bytesFromB64(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function deriveE2eeKey(playerId, heroKey) {
    const raw = new TextEncoder().encode(`camelbob-gm-vault:${playerId}:${heroKey}`);
    const digest = await crypto.subtle.digest('SHA-256', raw);
    return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }

  async function encryptForHero(playerId, data) {
    const key = await deriveE2eeKey(playerId, getHeroKey(playerId));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(JSON.stringify(data));
    const buf = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
    return { mode: 'e2ee', iv: b64FromBytes(iv), ct: b64FromBytes(buf) };
  }

  async function decryptForHero(playerId, ivB64, ctB64) {
    const key = await deriveE2eeKey(playerId, getHeroKey(playerId));
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytesFromB64(ivB64) },
      key,
      bytesFromB64(ctB64)
    );
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }

  async function syncVaultToHero(silent = true) {
    const playerId = gameState?.player?.id;
    if (!rememberKeyEl.checked || !socket.connected || !playerId) return;
    const providerId = providerEl.value;
    const apiKey = apiKeyEl.value.trim();
    if ((!apiKey && providerId !== 'custom') || !resolveChatUrl(providerId,baseUrlEl.value)) return;
    const data = {
      provider: providerId,
      model: modelEl.value.trim(),
      effort: preferredEffort,
      baseUrl: /[?#@]/.test(baseUrlEl.value) ? '' : baseUrlEl.value.trim(),
      apiKey,
      autoRun: autoRunEl.checked
    };
    try {
      const payload = canE2ee(playerId)
        ? await encryptForHero(playerId, data)
        : { mode: 'plain', data };
      const reply = await socket.timeout(12000).emitWithAck('gm:vault_save', payload);
      if (reply?.ok && !silent) {
        setFeedback('Mit deinem Helden verschlüsselt synchronisiert.');
      }
    } catch {
      if (!silent) setFeedback('Synchronisation mit dem Helden fehlgeschlagen.', true);
    }
  }

  function scheduleVaultSync() {
    clearTimeout(vaultTimer);
    if (!rememberKeyEl.checked) return;
    vaultTimer = setTimeout(() => {
      vaultTimer = null;
      syncVaultToHero(true);
    }, 700);
  }

  async function deleteHeroVault(silent = true) {
    clearTimeout(vaultTimer);
    vaultTimer = null;
    if (!socket.connected || !gameState?.player?.id) return;
    try {
      await socket.timeout(10000).emitWithAck('gm:vault_delete', {});
    } catch {
      if (!silent) setFeedback('Löschen im Helden-Profil fehlgeschlagen.', true);
    }
  }

  async function loadVaultFromHero() {
    const playerId = gameState?.player?.id;
    if (!socket.connected || !playerId || vaultLoading || vaultLoadedFor === playerId) return;
    vaultLoading = true;
    const startedConfig = JSON.stringify(mainConfig());
    const startedValue = apiKeyEl.value;
    const startedConfigKey = getStoredKey();
    try {
      const reply = await socket.timeout(12000).emitWithAck('gm:vault_load', {});
      if (gameState?.player?.id !== playerId) return;
      vaultLoadedFor = playerId;
      if (!reply?.ok) return;
      if (!reply.vault) {
        if (rememberKeyEl.checked && (apiKeyEl.value.trim() || providerEl.value === 'custom')) {
          syncVaultToHero(true);
        }
        return;
      }
      let data = null;
      if (reply.vault.mode === 'e2ee') {
        if (!canE2ee(playerId)) return;
        data = await decryptForHero(playerId, reply.vault.iv, reply.vault.ct);
      } else if (reply.vault.mode === 'plain' && reply.vault.data) {
        data = reply.vault.data;
      }
      if (!data || typeof data !== 'object' || gameState?.player?.id !== playerId) return;
      if (JSON.stringify(mainConfig()) !== startedConfig || (startedValue.trim() && startedValue !== startedConfigKey)) return;
      if (PROVIDERS[data.provider]) providerEl.value = data.provider;
      baseUrlEl.value = data.baseUrl || '';
      modelEl.value = currentModel(providerEl.value, data.model) || PROVIDERS[providerEl.value].defaultModel || '';
      autoRunEl.checked = data.autoRun !== false;
      rememberKeyEl.checked = true;
      apiKeyEl.value = data.apiKey || '';
      applyProviderUi(false, data.effort);
      persistKey(data.apiKey || '');
      saveConfig();
      renderStatus();
      if (data.apiKey) setFeedback('Spielleiter-Zugang aus deinem Helden-Profil geladen.');
    } catch {
      // keep local config intact if vault load or decrypt fails
    } finally {
      vaultLoading = false;
    }
  }

  function loadConfig() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEYS.config) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  function saveConfig() {
    const cfg = {
      provider: providerEl.value,
      model: modelEl.value.trim(),
      effort: preferredEffort,
      baseUrl: /[?#@]/.test(baseUrlEl.value) ? '' : baseUrlEl.value.trim(),
      rememberKey: rememberKeyEl.checked,
      autoRun: autoRunEl.checked
    };
    localStorage.setItem(KEYS.config, JSON.stringify(cfg));
  }

  function getStoredKey() {
    const url = resolveChatUrl(providerEl.value,baseUrlEl.value);
    if (!url) return '';
    // Legacy profiles predate endpoint bindings. Bind once when loading.
    for (const [storage,keyId,endpointId] of [[sessionStorage,KEYS.sessionKey,KEYS.sessionEndpoint],[localStorage,KEYS.savedKey,KEYS.savedEndpoint]]) {
      const key = storage.getItem(keyId);
      const endpoint = storage.getItem(endpointId);
      if (key && (!endpoint || endpoint === url)) {
        if (!endpoint) storage.setItem(endpointId,url);
        return key.trim();
      }
    }
    return '';
  }

  function persistKey(value) {
    const key = String(value || '').trim();
    const endpoint = resolveChatUrl(providerEl.value,baseUrlEl.value);
    for (const [storage,keyId,endpointId,keep] of [
      [sessionStorage,KEYS.sessionKey,KEYS.sessionEndpoint,true],
      [localStorage,KEYS.savedKey,KEYS.savedEndpoint,rememberKeyEl.checked]
    ]) {
      if (key && endpoint && keep) {
        storage.setItem(endpointId,endpoint);
        storage.setItem(keyId,key);
      } else {
        storage.removeItem(keyId);
        storage.removeItem(endpointId);
      }
    }
  }

  function setFeedback(text, isError = false) {
    roles.feedback(text,isError);
    feedbackEl.textContent = text || '';
    feedbackEl.dataset.error = isError ? 'true' : 'false';
  }

  function turnError(err) {
    setFeedback(formatFetchError(err), true);
    if (err?.status !== 402) return;
    if (err.providerId === 'gemini') {
      const link = document.createElement('a');
      link.href = 'https://ai.studio/projects';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Google AI Studio öffnen';
      feedbackEl.append(' ', link);
    }
    if (!feedbackEl.getClientRects().length || feedbackEl.getBoundingClientRect().bottom > innerHeight ||
        feedbackEl.getBoundingClientRect().top < 0) {
      toast?.({icon:'⚠️', title:'KI-Anfrage abgelehnt', message:err.message});
    }
  }

  function normalizeBaseUrl(raw) {
    return String(raw || '').trim().replace(/\/+$/, '');
  }

  function resolveChatUrl(providerId, customBase) {
    const p = PROVIDERS[providerId] || PROVIDERS.openai;
    if (providerId !== 'custom') return p.url;
    const base = normalizeBaseUrl(customBase);
    if (!/^https?:\/\//i.test(base) || /[?#@]/.test(base)) return '';
    if (base.endsWith('/chat/completions')) return base;
    return base + '/chat/completions';
  }

  function resolveModelsUrl(providerId, customBase) {
    const p = PROVIDERS[providerId] || PROVIDERS.openai;
    if (providerId !== 'custom') return p.modelsUrl;
    const base = normalizeBaseUrl(customBase);
    if (!/^https?:\/\//i.test(base) || /[?#@]/.test(base)) return '';
    if (base.endsWith('/chat/completions')) return base.slice(0, -'/chat/completions'.length) + '/models';
    if (base.endsWith('/models')) return base;
    return base + '/models';
  }

  function populateModelSuggestions(items) {
    modelListEl.replaceChildren();
    for (const id of items) {
      const opt = document.createElement('option');
      opt.value = id;
      modelListEl.appendChild(opt);
    }
  }

  function refreshEfforts() {
    window.CamelbobRoles.effortOptions(effortEl,mainConfig(),preferredEffort);
    roles.refreshEfforts();
  }

  function applyProviderUi(resetModel, effort) {
    const p = PROVIDERS[providerEl.value] || PROVIDERS.openai;
    baseUrlWrap.hidden = providerEl.value !== 'custom';
    fetchModelsBtn.hidden = false;
    apiKeyEl.placeholder = p.keyOptional ? 'Optionaler API-Schlüssel …' : 'API-Schlüssel (bleibt nur hier) …';
    if (resetModel) {
      modelEl.value = p.defaultModel || '';
    } else if (!modelEl.value.trim() && p.defaultModel) {
      modelEl.value = p.defaultModel;
    }
    preferredEffort = effort || '';
    refreshEfforts();
    populateModelSuggestions([]);
    saveConfig();
  }

  function initForm() {
    providerEl.replaceChildren();
    for (const [id, info] of Object.entries(PROVIDERS)) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = info.label;
      providerEl.appendChild(opt);
    }
    const cfg = loadConfig();
    providerEl.value = PROVIDERS[cfg.provider] ? cfg.provider : 'openai';
    baseUrlEl.value = cfg.baseUrl || '';
    modelEl.value = currentModel(providerEl.value, cfg.model) || PROVIDERS[providerEl.value].defaultModel || '';
    rememberKeyEl.checked = cfg.rememberKey !== false;
    autoRunEl.checked = cfg.autoRun !== false;
    apiKeyEl.value = getStoredKey();
    roles = window.CamelbobRoles.panel({
      providers:PROVIDERS, main:mainConfig, urlFor:resolveChatUrl, modelsUrl:resolveModelsUrl, run:runGmTurn, onModels:refreshEfforts
    });
    applyProviderUi(false, cfg.effort);
    renderStatus();
  }

  function renderStatus() {
    const host = gameState?.gmHost || null;
    const myId = gameState?.player?.id;
    const isMe = active && (!host || host.playerId === myId);
    const sameHeroOtherDevice = !isMe && Boolean(host && host.playerId === myId);
    const otherOnline = !isMe && !sameHeroOtherDevice && Boolean(host && (host.online || host.reserved));
    const otherOffline = !isMe && !sameHeroOtherDevice && Boolean(host && !host.online && !host.reserved);

    roles.refresh(gameState,isMe,running);
    activeControlsEl.hidden = !isMe;
    savesCardEl.hidden = !isMe;
    startBtn.hidden = isMe;
    startBtn.disabled = otherOnline || claiming;
    pauseBtn.textContent = paused ? '▶ Automatik fortsetzen' : '⏸ Automatik pausieren';
    runNowBtn.disabled = running;
    for (const btn of artBtns) {
      btn.hidden = !isMe || !gameState?.narrationId;
      btn.disabled = running;
      btn.textContent = drawing ? '🎨 Bild entsteht …' : '🎨 Szene illustrieren';
    }
    activeSlotBadgeEl.textContent = gameState?.activeSlot || 'default';

    if (tabDotEl) {
      if (!host && !active) {
        tabDotEl.classList.add('hidden');
      } else {
        tabDotEl.classList.remove('hidden');
        tabDotEl.dataset.state = isMe
          ? (running ? 'thinking' : 'active')
          : sameHeroOtherDevice
            ? 'active'
            : (host.online ? 'other' : 'offline');
      }
    }

    if (otherOnline) {
      lockNoticeEl.hidden = false;
      lockNoticeEl.textContent = !host.playerId ? 'Die externe Spielleitung kann einem Helden die Leitung übergeben.' : host.reserved ? 'Bei aktiver Welt muss die bisherige Leitung zuerst freigeben.' : `🔒 ${host.name} stellt aktuell die Spielleitung. Du kannst übernehmen, sobald ${host.name} die Rolle freigibt oder offline geht.`;
    } else {
      lockNoticeEl.hidden = true;
      lockNoticeEl.textContent = '';
    }

    if (isMe) {
      const pName = PROVIDERS[providerEl.value]?.label || providerEl.value;
      if (running) {
        statusBadgeEl.dataset.state = 'thinking';
        statusBadgeEl.textContent = 'Denkt nach…';
        statusEl.textContent = `Du leitest die Runde (${pName}) und verarbeitest gerade den Spielzug.`;
      } else if (paused) {
        statusBadgeEl.dataset.state = 'paused';
        statusBadgeEl.textContent = 'Pausiert';
        statusEl.textContent = `Du leitest die Runde (${pName}). Die Automatik ist vorübergehend pausiert.`;
      } else {
        statusBadgeEl.dataset.state = 'active';
        statusBadgeEl.textContent = 'Aktiv (Du)';
        statusEl.textContent = `Du leitest die Runde (${pName}). Dein Schlüssel wird direkt an den Anbieter gesendet.`;
      }
    } else if (sameHeroOtherDevice) {
      statusBadgeEl.dataset.state = 'active';
      statusBadgeEl.textContent = 'Anderes Gerät';
      statusEl.textContent = 'Dein Held leitet die Runde aktuell auf einem anderen Gerät (z. B. PC). Du kannst die Leitung direkt hierher holen.';
      startBtn.textContent = '📱 Leitung auf dieses Gerät holen';
    } else if (otherOnline) {
      statusBadgeEl.dataset.state = 'busy';
      statusBadgeEl.textContent = 'Belegt';
      statusEl.textContent = `Aktuelle Spielleitung: ${host.name}${host.provider ? ' · ' + (PROVIDERS[host.provider]?.label || host.provider) : ''}.`;
      startBtn.textContent = '🔒 Derzeit vergeben';
    } else if (otherOffline) {
      statusBadgeEl.dataset.state = 'offline';
      statusBadgeEl.textContent = 'Offline';
      statusEl.textContent = `${host.name} ist derzeit offline. Du kannst die verwaiste Spielleitung jetzt übernehmen.`;
      startBtn.textContent = '🧙 Verwaiste Leitung übernehmen';
    } else {
      statusBadgeEl.dataset.state = 'free';
      statusBadgeEl.textContent = 'Frei';
      statusEl.textContent = 'Noch kein Spieler stellt den Spielleiter. Ein externer MCP-Client bleibt parallel weiter nutzbar.';
      startBtn.textContent = '🧙 Als Spielleiter starten';
    }
    configCardEl.dataset.active = isMe ? 'true' : 'false';
  }

  function onOpen() {
    renderStatus();
    if (active) loadSaves();
  }

  providerEl.addEventListener('change', () => {
    apiKeyEl.value = '';
    persistKey('');
    applyProviderUi(true);
    renderStatus();
    scheduleVaultSync();
  });
  baseUrlEl.addEventListener('input', () => {
    preferredEffort = '';
    refreshEfforts();
    populateModelSuggestions([]);
    apiKeyEl.value = '';
    persistKey('');
  });
  baseUrlEl.addEventListener('change', () => {
    refreshEfforts();
    renderStatus();
    saveConfig();
    scheduleVaultSync();
  });
  modelEl.addEventListener('input', refreshEfforts);
  for (const field of [modelEl, effortEl]) field.addEventListener('change', () => {
    if (field === effortEl) preferredEffort = effortEl.value;
    refreshEfforts();
    saveConfig();
    scheduleVaultSync();
  });
  apiKeyEl.addEventListener('input', () => {
    persistKey(apiKeyEl.value);
    scheduleVaultSync();
  });
  rememberKeyEl.addEventListener('change', () => {
    saveConfig();
    persistKey(apiKeyEl.value);
    if (rememberKeyEl.checked) syncVaultToHero(false);
    else deleteHeroVault(true);
  });
  autoRunEl.addEventListener('change', () => {
    saveConfig();
    scheduleVaultSync();
    if (autoRunEl.checked && active && !paused) maybeAutoTrigger();
  });

  clearKeyBtn.addEventListener('click', async () => {
    apiKeyEl.value = '';
    persistKey('');
    await deleteHeroVault(true);
    setFeedback('API-Schlüssel lokal und im Helden-Profil gelöscht.');
  });

  fetchModelsBtn.addEventListener('click', async () => {
    const providerId = providerEl.value;
    const url = resolveModelsUrl(providerId, baseUrlEl.value);
    if (!url) return setFeedback('Bitte zuerst eine gültige Basis-URL eingeben.', true);
    const key = apiKeyEl.value.trim();
    const p = PROVIDERS[providerId];
    if (!key && !p?.keyOptional) return setFeedback('Bitte zuerst einen API-Schlüssel eingeben.', true);
    fetchModelsBtn.disabled = true;
    setFeedback('Lade verfügbare Modelle …');
    try {
      const ids = await window.CamelbobRoles.models(mainConfig(),url);
      if (providerEl.value !== providerId || resolveModelsUrl(providerId,baseUrlEl.value) !== url) return;
      refreshEfforts();
      if (!ids.length) {
        setFeedback('Verbindung OK, aber keine Modelle in der Antwort gefunden.');
      } else {
        populateModelSuggestions(ids);
        if (!modelEl.value.trim()) modelEl.value = ids[0];
        refreshEfforts();
        saveConfig();
        scheduleVaultSync();
        modelEl.focus();
        setFeedback(`Verbindung OK · ${ids.length} Modelle geladen.`);
      }
    } catch (err) {
      setFeedback(formatFetchError(err), true);
    } finally {
      fetchModelsBtn.disabled = false;
    }
  });

  function formatHttpError(status) {
    // Upstream errors can echo API keys. Only expose the status code.
    if (status === 401 || status === 403) return 'API-Schlüssel ungültig oder ohne Berechtigung.';
    if (status === 429) return 'Anfragenlimit oder Guthaben erschöpft (HTTP 429).';
    if (status === 404) return 'Modell oder Endpunkt nicht gefunden (HTTP 404).';
    return `Anbieter-Fehler (HTTP ${status}).`;
  }

  function formatFetchError(err) {
    if (err?.name === 'AbortError') return 'Anfrage abgebrochen.';
    const msg = String(err?.message || err || 'Unbekannter Fehler.');
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
      return 'Anbieter nicht erreichbar oder CORS blockiert. Prüfe Internetverbindung, URL und Anbieter.';
    }
    return msg;
  }

  function deactivateLocal(message, isError = false) {
    announce('idle');
    active = false;
    running = false;
    paused = false;
    queuedReason = null;
    clearTimeout(autoTimer);
    autoTimer = null;
    abortCtrl?.abort();
    abortCtrl = null;
    leaseId = null;
    spec = null;
    sessionStorage.removeItem(KEYS.leaseId);
    sessionStorage.removeItem(KEYS.active);
    renderStatus();
    if (message) setFeedback(message, isError);
  }

  async function claimHost({ silent = false } = {}) {
    if (claiming) return;
    if (!socket.connected) {
      if (!silent) setFeedback('Keine Verbindung zum Spielserver.', true);
      return;
    }
    const providerId = providerEl.value;
    const p = PROVIDERS[providerId] || PROVIDERS.openai;
    const key = apiKeyEl.value.trim();
    const model = modelEl.value.trim();
    if (!key && !p.keyOptional) {
      if (!silent) setFeedback('Bitte zuerst einen API-Schlüssel eingeben.', true);
      return;
    }
    if (!model) {
      if (!silent) setFeedback('Bitte ein Modell wählen oder eingeben.', true);
      return;
    }
    if (providerId === 'custom' && !resolveChatUrl(providerId, baseUrlEl.value)) {
      if (!silent) setFeedback('Bitte eine Basis-URL für den eigenen Anbieter eingeben.', true);
      return;
    }
    saveConfig();
    persistKey(key);
    syncVaultToHero(true);
    claiming = true;
    renderStatus();
    try {
      const reply = await socket.timeout(15000).emitWithAck('gm:claim', {
        provider: providerId,
        leaseId
      });
      if (!reply?.ok) {
        if (!silent) {
          setFeedback(reply?.error || 'Spielleitung konnte nicht gestartet werden.', reply?.code !== 'HOST_ACTIVE');
        }
        return;
      }
      active = true;
      paused = false;
      leaseId = reply.leaseId;
      spec = { prompt: reply.prompt, tools: reply.tools, guides: reply.guides };
      sessionStorage.setItem(KEYS.leaseId, leaseId);
      sessionStorage.setItem(KEYS.active, '1');
      renderStatus();
      setFeedback('Spielleitung bereit.');
      loadSaves();
      if (reply.hasPendingQuestions) {
        scheduleTurn('question', 200);
      } else if (!silent && autoRunEl.checked) {
        maybeAutoTrigger(true);
      }
    } catch {
      if (!silent) setFeedback('Keine Antwort vom Spielserver.', true);
    } finally {
      claiming = false;
      renderStatus();
    }
  }

  async function releaseHost() {
    const oldLease = leaseId;
    if (!oldLease || !socket.connected) return setFeedback('Zum Freigeben bitte wieder verbinden.',true);
    abortCtrl?.abort();
    try {
      const result = await socket.timeout(10000).emitWithAck('gm:release', { leaseId: oldLease });
      if (!result?.ok) throw new Error();
      deactivateLocal('Spielleitung freigegeben. Ein anderer Spieler kann jetzt übernehmen.');
    } catch {
      setFeedback('Freigabe nicht bestätigt. Bitte erneut versuchen.',true);
    }
  }

  startBtn.addEventListener('click', () => claimHost({ silent: false }));
  stopBtn.addEventListener('click', () => releaseHost());
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    if (!running) announce(paused ? 'paused' : 'idle');
    renderStatus();
    if (!paused && autoRunEl.checked) maybeAutoTrigger();
  });
  runNowBtn.addEventListener('click', () => {
    if (!active) return;
    const missing = gameState?.campaign?.status === 'lobby' ? [] : (gameState?.party || [])
      .filter((p) => p.awaited && (p.hasPendingRoll || !p.hasPendingAction));
    const skipWaiting = missing.length > 0;
    if (skipWaiting && !confirm(`Noch nicht fertig: ${missing.map((p) => p.name).join(', ')}. Trotzdem weitererzählen?`)) return;
    runGmTurn('manual', skipWaiting);
  });

  for (const btn of artBtns) btn.addEventListener('click', async () => {
    if (!active || running) return;
    if (!roles.illustrate()) {
      const hint = 'Wähle zuerst unter Leitung → KI-Rollen & Verbrauch → Illustrator einen Anbieter und ein Bildmodell.';
      setFeedback(hint, true);
      toast?.({ icon: '🎨', title: 'Noch kein Illustrator', message: hint });
      return;
    }
    if (gameState?.scene?.imageUrl && !confirm('Diese Szene hat schon ein Bild. Durch ein neues ersetzen?')) return;
    await runGmTurn('illustrate');
  });

  // Only what everyone at the table can see goes to the image provider.
  async function drawScene(execute, signal, count) {
    const {scene, narrationId} = gameState;
    drawing = true;
    announce('art');
    renderStatus();
    setFeedback('Illustrator arbeitet …');
    try {
      const imageBase64 = await window.CamelbobRoles.illustrate({
        config: roles.config('art'), scene, signal, usage: u => count('art', u),
        ...window.CamelbobRoles.sceneCast(gameState,scene)
      });
      const result = await execute('attach_artwork', {narrationId, imageBase64});
      if (!result?.ok) throw new Error(result?.error || 'Bild konnte nicht gespeichert werden.');
      setFeedback('Das neue Bild ist bei allen zu sehen.');
      toast?.({ icon: '🎨', title: 'Bild fertig', message: 'Es ist jetzt bei allen in der Szene zu sehen.' });
    } catch (err) {
      if (active) toast?.({ icon: '🎨', title: 'Kein neues Bild', message: formatFetchError(err) });
      throw err;
    } finally { drawing = false; }
  }

  function scheduleTurn(reason, delay = 800) {
    if (!active || paused || !autoRunEl.checked) return;
    if (running) {
      if (!queuedReason || PRIORITY[reason] > PRIORITY[queuedReason]) queuedReason = reason;
      return;
    }
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      autoTimer = null;
      if (active && !paused && autoRunEl.checked) runGmTurn(reason);
    }, delay);
  }

  // Requests that repeat known text are cheaper, so show what a turn really used.
  const usageEl = el('gm-usage');
  const formatTokens = (n) => n.toLocaleString('de-DE');

  function addUsage(turn, usage) {
    turn.requests++;
    if (!usage) return;
    const anthropic = usage.input_tokens !== undefined;
    const cached = anthropic
      ? usage.cache_read_input_tokens || 0
      : usage.prompt_tokens_details?.cached_tokens || 0;
    turn.sent += anthropic
      ? usage.input_tokens + cached + (usage.cache_creation_input_tokens || 0)
      : usage.prompt_tokens || 0;
    turn.cached += cached;
    turn.received += (anthropic ? usage.output_tokens : usage.completion_tokens) || 0;
  }

  function showUsage(turn) {
    if (!usageEl || !turn.requests) return;
    if (!turn.sent) {
      usageEl.textContent = 'Dieser Anbieter meldet keinen Tokenverbrauch.';
      return;
    }
    const total = Number(sessionStorage.getItem(KEYS.usage) || 0) + turn.sent + turn.received;
    sessionStorage.setItem(KEYS.usage, String(total));
    usageEl.textContent =
      `Letzter Zug: ${formatTokens(turn.sent)} Tokens gesendet` +
      (turn.cached ? ` (${formatTokens(turn.cached)} davon vergünstigt aus dem Zwischenspeicher)` : '') +
      `, ${formatTokens(turn.received)} erhalten, ${turn.requests} ${turn.requests === 1 ? 'Anfrage' : 'Anfragen'}. ` +
      `Seit dem Öffnen: ${formatTokens(total)}.`;
  }

  // Narrating, requesting rolls or answering the last question completes the turn.
  // Another request would only fetch a closing remark that nobody sees.
  function turnComplete(turn, results) {
    if (turn.narrated) return true;
    if (results.some((r) => !r.ok)) return false;
    if (turn.openQuestions > 0) return turn.answered >= turn.openQuestions;
    return turn.narrated || results.some((r) => r.name === 'request_roll');
  }

  function turnDirective(task, s) {
    if (task === 'question') {
      return `Es gibt ${s.pendingQuestions.length} offene private Spielerfrage(n) in pendingQuestions. Beantworte JEDE einzelne ausschließlich mit answer_question. Rufe narrate in diesem Zug NICHT auf und verrate nichts öffentlich.`;
    }
    if (task === 'rolls') {
      return 'Alle angeforderten Würfelproben wurden abgeschlossen (siehe lastRoll bei den Helden). Wende die Ergebnisse mit den passenden Werkzeugen an (z. B. update_player, manage_enemies, award_xp, whisper_player) und erzähle die nächste Szene mit narrate (inkl. recap und 3–4 suggestedOptions).';
    }
    if (task === 'actions') {
      return 'Alle aktiven Spieler haben ihre verbindliche Aktion eingereicht (pendingAction). Wurde seit der letzten Szene schon gewürfelt, gilt lastRoll. Prüfe, ob weitere Proben nötig sind (dann request_roll und NICHT auflösen), oder wende die Konsequenzen an und erzähle die nächste Szene mit narrate (inkl. recap und 3–4 suggestedOptions).';
    }
    if (s.campaign?.status === 'lobby') {
      return 'Die Partie ist noch in der Lobby. Prüfe den Zustand, setze ggf. Kampagnentitel und Setting mit set_campaign und eröffne das Abenteuer mit narrate (inkl. prologue, recap, mood und 3–4 suggestedOptions).';
    }
    return 'Prüfe den aktuellen Spielstand und führe den nächsten sinnvollen Spielleiter-Schritt ausschließlich über die Werkzeuge aus (z. B. offene Fragen mit answer_question klären, Proben mit request_roll anfordern oder Szene mit narrate fortführen).';
  }

  async function callOpenAiFormat({ url, providerId, apiKey, model, base, effort, messages, tools, signal }) {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    if (providerId === 'openrouter') {
      headers['HTTP-Referer'] = location.origin;
      headers['X-Title'] = 'Camelbob';
    }
    const res = await window.CamelbobRoles.post(url, headers, { ...window.CamelbobRoles.effortParams({providerId,model,base,effort}), model, messages, tools, tool_choice: 'auto' }, signal);
    if (res.status === 402) throw await window.CamelbobRoles.paymentError(providerId,res,apiKey);
    await window.CamelbobRoles.checkEffort(res, effort);
    if (!res.ok) throw new Error(formatHttpError(res.status));
    return res.json();
  }

  async function callAnthropicFormat({ url, apiKey, model, effort, system, messages, tools, signal }) {
    const res = await fetch(url, {
      method: 'POST', redirect:'error',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      signal,
      body: JSON.stringify({
        model,
        ...window.CamelbobRoles.effortParams({providerId:'anthropic',model,effort}),
        max_tokens: 16000,
        // Rules and tools never change, so keep them cached between turns.
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral', ttl: '1h' } }],
        messages,
        tools
      })
    });
    if (res.status === 402) throw await window.CamelbobRoles.paymentError('anthropic',res,apiKey);
    await window.CamelbobRoles.checkEffort(res, effort);
    if (!res.ok) throw new Error(formatHttpError(res.status));
    return res.json();
  }

  const READ_ONLY = new Set(['get_game_state', 'look_up']);

  function safeParseArgs(raw) {
    if (raw && typeof raw === 'object') return raw;
    try {
      return raw ? JSON.parse(raw) : {};
    } catch {
      return null;
    }
  }

  async function execTool(name, args, turn) {
    if (['narrate','expand_map'].includes(name) && turn.narrated) {
      return { ok: false, error: 'In diesem Zug wurde bereits erzählt. Beende den Zug und warte auf die Spieler.' };
    }
    if (name === 'expand_map') return turn.workflow.expand(args);
    if (name === 'narrate' && turn.sceneFailures >= 2)
      throw new Error('Szene noch nicht veröffentlicht. ' + turn.sceneError);
    if (name === 'narrate') announce('scene');
    const payload = { leaseId, name, args, skipWaiting: turn.skipWaiting };
    const transactional = name === 'prepare_world' || name === 'narrate';
    if (transactional) {
      payload.world_revision = turn.revision;
      payload.request_id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('.');
    }
    // A stored picture is recognised again, so it may be sent twice as well.
    const reply = transactional || name === 'attach_artwork'
      ? await window.CamelbobRoles.deliver(socket,payload,{seated:()=>seated,alive:()=>active && leaseId === payload.leaseId})
      : await socket.timeout(20000).emitWithAck('gm:tool',payload);
    if (reply?.code === 'STALE_WORLD') throw Object.assign(new Error('Spielstand inzwischen geändert. Bitte nochmals reagieren.'), {code:reply.code});
    if (transactional && reply?.ok) turn.revision = reply.result.worldRevision;
    if (name === 'narrate' && !reply?.ok) {
      turn.sceneFailures = (turn.sceneFailures || 0) + 1;
      turn.sceneError = reply?.error || 'Ungültige Weltänderungen.';
    }
    if (name === 'narrate' && reply?.ok && reply.result.illustrate && reply.result.artId) {
      turn.art = {artId:reply.result.artId, scene:args};
    }
    if (name === 'narrate' && reply?.ok) turn.narrated = true;
    if (name === 'answer_question' && reply?.ok) turn.answered++;
    if (reply?.code === 'WAITING') {
      // Someone joined or came back meanwhile. The next complete round starts a new turn.
      lastAutoKey = '';
      turn.waiting = reply.error;
    }
    if (reply?.code === 'NOT_HOST') {
      deactivateLocal(reply.error || 'Spielleitung wurde übernommen.', false);
      return { aborted: true };
    }
    return reply;
  }

  async function runGmTurn(reason, skipWaiting = false) {
    if (!active || !leaseId || !spec || running) return;
    if (!socket.connected) {
      setFeedback('Keine Verbindung zum Spielserver.', true);
      return;
    }
    const providerId = providerEl.value;
    const provider = PROVIDERS[providerId] || PROVIDERS.openai;
    const apiKey = apiKeyEl.value.trim();
    const model = modelEl.value.trim();
    const url = resolveChatUrl(providerId, baseUrlEl.value);
    const effort = effortEl.value;
    const base = baseUrlEl.value.trim();
    if (!['prepare','illustrate'].includes(reason) && (!url || !model || (!apiKey && !provider.keyOptional))) {
      setFeedback('Bitte Anbieter, Modell und API-Schlüssel prüfen.', true);
      return;
    }

    const turn = { skipWaiting, narrated: false, waiting: '', openQuestions: 0, answered: 0, requests: 0, sent: 0, cached: 0, received: 0 };
    running = true;
    announce('load');
    queuedReason = null;
    abortCtrl = new AbortController();
    renderStatus();
    setFeedback('Lade Spielstand …');
    // A sleeping phone would cut off the answer of the AI.
    const awake = await navigator.wakeLock?.request('screen').catch(() => null);

    try {
      const stateReply = await socket.timeout(15000).emitWithAck('gm:state', { leaseId });
      if (stateReply?.code === 'NOT_HOST') {
        deactivateLocal(stateReply.error || 'Spielleitung wurde übernommen.', false);
        return;
      }
      if (!stateReply?.ok || !stateReply.state) {
        setFeedback(stateReply?.error || 'Spielstand nicht verfügbar.', true);
        return;
      }

      const s = stateReply.state;
      turn.revision = s.worldRevision;
      const signal = abortCtrl.signal;
      const execute = (name,args) => {
        signal.throwIfAborted();
        return execTool(name,args,turn);
      };
      const count = (role,usage) => {
        const used = {sent:0,received:0,requests:0,cached:0};
        addUsage(used,usage);
        roles.usage(role,used.sent+used.received,1);
      };
      turn.workflow = window.CamelbobRoles.workflow({ui:roles,state:s,guides:spec.guides,signal,
        usage:count,execute,feedback:setFeedback,activity:announce});
      if (reason === 'illustrate') return await drawScene(execute, signal, count);
      if (reason === 'prepare') {
        await turn.workflow.prepare(true);
        return setFeedback('Welt gespeichert. Der Rundenzähler bleibt unverändert.');
      }
      const pendingQuestions = Array.isArray(s.pendingQuestions) ? s.pendingQuestions : [];
      const activePlayers = (s.players || []).filter((p) => p.awaited);
      const pendingRolls = activePlayers.filter((p) => p.pendingRoll);
      const allActed = activePlayers.length > 0 && activePlayers.every((p) => p.pendingAction !== null);

      let task = null;
      if (pendingQuestions.length > 0) task = 'question';
      else if (reason === 'rolls') task = pendingRolls.length === 0 && allActed ? 'rolls' : null;
      else if (reason === 'actions') task = pendingRolls.length === 0 && allActed ? 'actions' : null;
      else task = 'manual';

      if (!task) {
        setFeedback('Warte noch auf Aktionen oder Würfe der Gruppe.');
        return;
      }

      let warning = '';
      if (task !== 'question') {
        await turn.workflow.prepare();
        try { await turn.workflow.digest(); }
        catch (e) {
          signal.throwIfAborted();
          if (e.code === 'STALE_WORLD') throw e;
          warning = ' Chronik ausstehend. ' + formatFetchError(e);
        }
      }
      if (s.world) delete s.world.chapter;
      const tools = task === 'question' ? spec.tools.filter(t=>['look_up','get_game_state','answer_question'].includes(t.function.name)) :
        s.world?.settings.enabled ? [...spec.tools,window.CamelbobRoles.expandTool] : spec.tools;
      const allowed = new Set(tools.map(t=>t.function.name));
      const invoke = (name,args) => allowed.has(name) ? execute(name,args) : {ok:false,error:'Unbekanntes Werkzeug.'};
      setFeedback(task === 'question' ? 'Beantworte private Rückfrage …' : 'Spielleiter überlegt …');

      const userText =
        turnDirective(task, s) +
        '\n\nAktueller Spielstand (JSON):\n' +
        JSON.stringify(s);
      if (task === 'question') turn.openQuestions = pendingQuestions.length;

      let didMutate = false;
      let nudged = false;
      let toolCount = 0;

      if (provider.format === 'anthropic') {
        const anthropicTools = tools.map((t) => ({
          name: t.function.name,
          description: t.function.description,
          input_schema: t.function.parameters
        }));
        const messages = [{ role: 'user', content: userText }];
        for (let step = 0; step < 8; step++) {
          announce(task === 'question' ? 'work' : 'turn');
          const data = await callAnthropicFormat({
            url,
            apiKey,
            model, effort,
            system: spec.prompt,
            messages,
            tools: anthropicTools,
            signal: abortCtrl.signal
          });
          addUsage(turn, data?.usage);
          const content = Array.isArray(data?.content) ? data.content : [];
          messages.push({ role: 'assistant', content });
          const uses = content.filter((b) => b?.type === 'tool_use');
          if (!uses.length) {
            if (!didMutate && !nudged) {
              nudged = true;
              messages.push({
                role: 'user',
                content: 'Bitte führe deine Entscheidung über die bereitgestellten Werkzeuge aus (z. B. narrate, answer_question oder request_roll). Reiner Text erreicht die Spieler nicht.'
              });
              continue;
            }
            break;
          }
          const toolResults = [];
          const results = [];
          for (const use of uses) {
            const reply = await invoke(use.name, use.input || {});
            if (reply?.aborted) return;
            if (turn.waiting) return setFeedback(turn.waiting);
            toolCount++;
            results.push({ name: use.name, ok: Boolean(reply?.ok) });
            if (reply?.ok && !READ_ONLY.has(use.name)) didMutate = true;
            toolResults.push({
              type: 'tool_result',
              tool_use_id: use.id,
              is_error: !reply?.ok,
              content: JSON.stringify(reply?.ok ? reply.result : { error: reply?.error || 'Fehler' })
            });
          }
          if (turnComplete(turn, results)) break;
          messages.push({ role: 'user', content: toolResults });
        }
      } else {
        const messages = [
          { role: 'system', content: spec.prompt },
          { role: 'user', content: userText }
        ];
        for (let step = 0; step < 8; step++) {
          announce(task === 'question' ? 'work' : 'turn');
          const data = await callOpenAiFormat({
            url,
            providerId,
            apiKey,
            model, base, effort,
            messages,
            tools,
            signal: abortCtrl.signal
          });
          addUsage(turn, data?.usage);
          const choiceMsg = data?.choices?.[0]?.message;
          if (!choiceMsg) break;
          // Push verbatim so Gemini's extra_content.google.thought_signature stays intact.
          messages.push(choiceMsg);
          const calls = Array.isArray(choiceMsg.tool_calls) ? choiceMsg.tool_calls : [];
          if (!calls.length) {
            if (!didMutate && !nudged) {
              nudged = true;
              messages.push({
                role: 'user',
                content: 'Bitte führe deine Entscheidung über die bereitgestellten Werkzeuge aus (z. B. narrate, answer_question oder request_roll). Reiner Text erreicht die Spieler nicht.'
              });
              continue;
            }
            break;
          }
          const results = [];
          for (const tc of calls) {
            const name = tc?.function?.name;
            const parsedArgs = safeParseArgs(tc?.function?.arguments);
            if (!parsedArgs) {
              results.push({ name, ok: false });
              messages.push({
                role: 'tool',
                tool_call_id: tc.id,
                content: JSON.stringify({ error: 'Ungültige JSON-Argumente.' })
              });
              continue;
            }
            const reply = await invoke(name, parsedArgs);
            if (reply?.aborted) return;
            if (turn.waiting) return setFeedback(turn.waiting);
            toolCount++;
            results.push({ name, ok: Boolean(reply?.ok) });
            if (reply?.ok && !READ_ONLY.has(name)) didMutate = true;
            messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: JSON.stringify(reply?.ok ? reply.result : { error: reply?.error || 'Fehler' })
            });
          }
          if (turnComplete(turn, results)) break;
        }
      }

      if (turn.sceneError && !turn.narrated) throw new Error('Szene noch nicht veröffentlicht. ' + turn.sceneError);
      if (task === 'question' && turn.answered >= turn.openQuestions && allActed && !pendingRolls.length) {
        lastAutoKey = '';
        maybeAutoTrigger();
      }
      if (turn.art && roles.illustrate()) {
        announce('art');
        setFeedback('Szene veröffentlicht. Illustrator arbeitet …');
        try {
          const imageBase64 = await window.CamelbobRoles.illustrate({
            config:roles.config('art'),scene:turn.art.scene,...window.CamelbobRoles.sceneCast(gameState,turn.art.scene),signal,usage:u=>count('art',u)
          });
          const result = await execute('attach_artwork',{artId:turn.art.artId,imageBase64,mimeType:'image/jpeg'});
          if (!result?.ok) throw new Error(result?.error || 'Bild konnte nicht gespeichert werden.');
        } catch (e) {
          warning += ' Ohne Bild. ' + formatFetchError(e);
        }
      }
      const when = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      setFeedback(
        (didMutate
          ? `Zug ausgeführt (${when} · ${toolCount} Aktion${toolCount === 1 ? '' : 'en'}).`
          : `Fertig (${when}) – keine Spieländerung.`) + warning, Boolean(warning)
      );
    } catch (err) {
      turnError(err);
    } finally {
      roles.usage('gm',turn.sent + turn.received,turn.requests);
      showUsage(turn);
      abortCtrl = null;
      running = false;
      announce(paused ? 'paused' : 'idle');
      awake?.release().catch(() => {});
      renderStatus();
      if (queuedReason && active && !paused && autoRunEl.checked) {
        const next = queuedReason;
        queuedReason = null;
        scheduleTurn(next, 500);
      }
    }
  }

  function maybeAutoTrigger(forceResetKey = false) {
    if (!active || paused || !autoRunEl.checked || !gameState) return;
    if (forceResetKey) lastAutoKey = '';
    const party = (gameState.party || []).filter((p) => p.awaited);
    const nowRollIds = new Set(party.filter((p) => p.hasPendingRoll).map((p) => p.pendingRollId));
    const allActed = party.length > 0 && party.every((p) => p.hasPendingAction);

    const rolled = [...prevPendingRollIds].sort().join(',');
    prevPendingRollIds = nowRollIds;

    if (rolled && nowRollIds.size === 0 && allActed) {
      const key = `rolls:${gameState.activeSlot}:${gameState.round}:${gameState.narrationId || ''}:${rolled}`;
      if (key !== lastAutoKey) {
        lastAutoKey = key;
        scheduleTurn('rolls');
      }
      return;
    }

    if (allActed && nowRollIds.size === 0) {
      const key = `actions:${gameState.activeSlot}:${gameState.round}:${gameState.narrationId || ''}:${party.map((p) => p.id + ':' + p.pendingActionAt).sort().join(',')}`;
      if (key !== lastAutoKey) {
        lastAutoKey = key;
        scheduleTurn('actions');
      }
    }
  }

  async function loadSaves() {
    if (!active || !leaseId) return;
    savesListEl.replaceChildren();
    const loading = document.createElement('p');
    loading.textContent = 'Lade Spielstände …';
    savesListEl.appendChild(loading);
    try {
      const reply = await socket.timeout(15000).emitWithAck('gm:saves', { leaseId });
      if (reply?.code === 'NOT_HOST') return deactivateLocal(reply.error, false);
      if (!reply?.ok) throw new Error(reply?.error || 'Fehler');
      renderSaves(reply.slots || [], reply.activeSlot);
    } catch (err) {
      savesListEl.replaceChildren();
      const p = document.createElement('p');
      p.textContent = err?.message || 'Spielstände nicht verfügbar.';
      savesListEl.appendChild(p);
    }
  }

  function renderSaves(slots, activeSlot) {
    savesListEl.replaceChildren();
    if (!slots.length) {
      const p = document.createElement('p');
      p.textContent = 'Noch keine gespeicherten Spielstände.';
      savesListEl.appendChild(p);
      return;
    }
    for (const s of slots) {
      const row = document.createElement('div');
      row.className = 'gm-save-row';
      const meta = document.createElement('div');
      meta.className = 'gm-save-meta';
      const title = document.createElement('strong');
      title.textContent = s.slot + (s.slot === activeSlot ? ' (aktiv)' : '');
      const sub = document.createElement('span');
      const date = s.savedAt ? new Date(s.savedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '';
      sub.textContent = `${s.campaignTitle || 'Abenteuer'} · ${s.heroCount ?? 0} Helden${date ? ' · ' + date : ''}`;
      meta.append(title, sub);
      row.appendChild(meta);
      if (s.slot !== activeSlot) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-secondary gm-inline-btn';
        btn.textContent = 'Laden';
        btn.onclick = () => loadSlot(s.slot);
        row.appendChild(btn);
      }
      savesListEl.appendChild(row);
    }
  }

  async function saveSlot() {
    const name = saveNameEl.value.trim();
    if (!name || !active || !leaseId) return;
    saveBtn.disabled = true;
    try {
      const reply = await socket.timeout(15000).emitWithAck('gm:save_slot', { leaseId, slot: name });
      if (reply?.code === 'NOT_HOST') return deactivateLocal(reply.error, false);
      if (!reply?.ok) return setFeedback(reply?.error || 'Speichern fehlgeschlagen.', true);
      saveNameEl.value = '';
      renderSaves(reply.slots || [], reply.activeSlot);
      setFeedback(`Spielstand „${reply.slot}“ gespeichert.`);
    } catch {
      setFeedback('Speichern fehlgeschlagen.', true);
    } finally {
      saveBtn.disabled = false;
    }
  }

  async function loadSlot(slot) {
    if (!active || !leaseId) return;
    if (running) return setFeedback('Bitte warte, bis der aktuelle Schritt abgeschlossen ist.',true);
    if (!confirm(`Spielstand „${slot}“ wirklich laden? Ungespeicherter Fortschritt im aktiven Stand könnte verloren gehen.`)) return;
    try {
      const reply = await socket.timeout(15000).emitWithAck('gm:load_slot', { leaseId, slot });
      if (reply?.code === 'NOT_HOST') return deactivateLocal(reply.error, false);
      if (!reply?.ok) return setFeedback(reply?.error || 'Laden fehlgeschlagen.', true);
      lastAutoKey = '';
      if (reply.heroMissing) {
        deactivateLocal(`Spielstand „${reply.slot}“ geladen. Dein Held ist darin nicht enthalten – bitte neu beitreten.`, false);
        return;
      }
      renderSaves(reply.slots || [], reply.activeSlot);
      setFeedback(`Spielstand „${reply.slot}“ geladen.`);
    } catch {
      setFeedback('Laden fehlgeschlagen.', true);
    }
  }

  saveBtn.addEventListener('click', saveSlot);
  saveNameEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveSlot();
    }
  });

  socket.on('gm:wakeup', ({ reason } = {}) => {
    if (reason === 'question' && active && !paused && autoRunEl.checked) {
      scheduleTurn('question', 400);
    }
  });

  socket.on('gm:revoked', ({ by, sameHero } = {}) => {
    const msg = sameHero
      ? 'Spielleitung läuft jetzt auf einem anderen deiner Geräte.'
      : `${by || 'Ein anderer Spieler'} hat die Spielleitung übernommen.`;
    deactivateLocal(msg, false);
    toast?.({ icon: '🧙', title: sameHero ? 'Gerät gewechselt' : 'Spielleitung übergeben', message: msg });
  });

  socket.on('connect', () => {
    vaultLoadedFor = null;
    if (sessionStorage.getItem(KEYS.active) === '1' && !active) {
      resumeAttempted = false;
    }
  });

  socket.on('disconnect', () => { seated = false; });

  function update(game) {
    gameState = game;
    if (!seated && active && socket.connected) announce(phase);
    seated = Boolean(socket.connected && game?.player?.id);
    if (active && game?.gmHost && game.gmHost.playerId !== game.player?.id) {
      deactivateLocal(`${game.gmHost.name} hat die Spielleitung übernommen.`, false);
    }
    if (game?.player?.id && socket.connected && vaultLoadedFor !== game.player.id) {
      loadVaultFromHero();
    }
    if (!resumeAttempted && !active && game?.player?.id && sessionStorage.getItem(KEYS.active) === '1') {
      resumeAttempted = true;
      const p = PROVIDERS[providerEl.value];
      if (getStoredKey() || p?.keyOptional) {
        claimHost({ silent: true });
      }
    }
    renderStatus();
    maybeAutoTrigger();
  }

  function stop() {
    clearTimeout(vaultTimer);
    gameState = null;
    vaultLoadedFor = null;
    roles.clearSecrets();
    apiKeyEl.value = '';
    persistKey('');
    deactivateLocal('');
  }

  initForm();

  async function portrait(method,data) {
    if (method==='describe' && (!mainConfig().model || (!mainConfig().apiKey && mainConfig().providerId!=='custom')))
      throw Error('Unter „Leitung“ ein bildfähiges Modell mit eigenem Schlüssel wählen oder die Spielleitung um die Beschreibung bitten.');
    if (method!=='describe' && !active) throw Error('Dafür muss die Spielleitung aktiv sein.');
    const role=method==='describe'?'gm':'art';
    if (role==='art' && !roles.illustrate()) throw Error('Bitte zuerst einen Illustrator wählen.');
    return window.CamelbobRoles[method]({...data,config:roles.config(role),usage:u=>{
      const totals={sent:0,received:0,requests:0,cached:0};
      addUsage(totals,u);
      roles.usage(role,totals.sent+totals.received,1);
    }});
  }
  return { update, stop, onOpen, portrait, lookLease:()=>active ? leaseId : null };
};
