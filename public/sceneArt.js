/* =========================================================
   Chroniken der Taverne — Cinematic Dark-Fantasy SVG Scene Art
   8 Layered Mood Backdrops + Custom Image Support
   ========================================================= */

(() => {
  'use strict';

  const ARTWORKS = {
    tavern: `
      <svg class="scene-art-svg" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tav-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2c1608"/>
            <stop offset="55%" stop-color="#451f0a"/>
            <stop offset="100%" stop-color="#140b06"/>
          </linearGradient>
          <radialGradient id="tav-fire" cx="50%" cy="85%" r="55%">
            <stop offset="0%" stop-color="#fb923c" stop-opacity="0.72"/>
            <stop offset="45%" stop-color="#d97706" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="300" fill="url(#tav-bg)"/>
        <rect width="1200" height="300" fill="url(#tav-fire)"/>
        <!-- Timber beams -->
        <rect x="0" y="0" width="1200" height="24" fill="#1a0d05" opacity="0.85"/>
        <rect x="110" y="0" width="32" height="300" fill="#180c04" opacity="0.75"/>
        <rect x="1058" y="0" width="32" height="300" fill="#180c04" opacity="0.75"/>
        <!-- Glowing arched tavern windows -->
        <path d="M260,240 L260,115 Q310,60 360,115 L360,240 Z" fill="#f59e0b" opacity="0.2"/>
        <path d="M840,240 L840,115 Q890,60 940,115 L940,240 Z" fill="#f59e0b" opacity="0.2"/>
        <!-- Hanging chandelier -->
        <line x1="600" y1="0" x2="600" y2="82" stroke="#140a04" stroke-width="6"/>
        <ellipse cx="600" cy="92" rx="120" ry="18" fill="none" stroke="#1c1008" stroke-width="8"/>
        <circle cx="510" cy="78" r="16" fill="#fde047" opacity="0.45"/>
        <circle cx="600" cy="74" r="20" fill="#fde047" opacity="0.55"/>
        <circle cx="690" cy="78" r="16" fill="#fde047" opacity="0.45"/>
        <!-- Floating embers -->
        <circle cx="480" cy="210" r="2.5" fill="#fed7aa" opacity="0.8"/>
        <circle cx="540" cy="170" r="2" fill="#fde047" opacity="0.7"/>
        <circle cx="655" cy="195" r="2.8" fill="#fb923c" opacity="0.85"/>
        <circle cx="720" cy="145" r="2" fill="#fed7aa" opacity="0.65"/>
      </svg>
    `,

    dungeon: `
      <svg class="scene-art-svg" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="dun-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0f1526"/>
            <stop offset="60%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#090d16"/>
          </linearGradient>
          <radialGradient id="dun-torch-l" cx="22%" cy="50%" r="28%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.52"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="dun-torch-r" cx="78%" cy="50%" r="28%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.52"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="300" fill="url(#dun-bg)"/>
        <!-- Distant vault arches -->
        <path d="M0,300 L0,0 L1200,0 L1200,300 L960,300 L960,120 Q600,-20 240,120 L240,300 Z" fill="#0b101d" opacity="0.85"/>
        <path d="M360,300 L360,155 Q600,45 840,155 L840,300 Z" fill="#0f172a" stroke="#334155" stroke-width="3" opacity="0.9"/>
        <!-- Iron portcullis bars -->
        <g stroke="#1e293b" stroke-width="6" opacity="0.85">
          <line x1="450" y1="115" x2="450" y2="300"/>
          <line x1="525" y1="95" x2="525" y2="300"/>
          <line x1="600" y1="90" x2="600" y2="300"/>
          <line x1="675" y1="95" x2="675" y2="300"/>
          <line x1="750" y1="115" x2="750" y2="300"/>
          <line x1="380" y1="190" x2="820" y2="190"/>
        </g>
        <!-- Torch halos -->
        <rect width="1200" height="300" fill="url(#dun-torch-l)"/>
        <rect width="1200" height="300" fill="url(#dun-torch-r)"/>
        <circle cx="264" cy="148" r="7" fill="#fef08a" opacity="0.9"/>
        <circle cx="936" cy="148" r="7" fill="#fef08a" opacity="0.9"/>
      </svg>
    `,

    forest: `
      <svg class="scene-art-svg" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="for-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#052e2b"/>
            <stop offset="55%" stop-color="#064e3b"/>
            <stop offset="100%" stop-color="#051714"/>
          </linearGradient>
          <radialGradient id="for-moon" cx="68%" cy="28%" r="34%">
            <stop offset="0%" stop-color="#a7f3d0" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="300" fill="url(#for-bg)"/>
        <rect width="1200" height="300" fill="url(#for-moon)"/>
        <circle cx="815" cy="78" r="34" fill="#d1fae5" opacity="0.72"/>
        <!-- Layered pine silhouettes -->
        <path d="M0,300 L70,130 L130,240 L210,90 L290,235 L380,120 L460,255 L560,110 L650,245 L740,135 L830,245 L930,95 L1030,230 L1120,120 L1200,250 L1200,300 Z" fill="#04261f" opacity="0.75"/>
        <path d="M0,300 L40,175 L120,270 L185,155 L265,275 L350,185 L430,285 L520,165 L615,280 L710,190 L800,285 L900,155 L995,270 L1085,175 L1200,285 L1200,300 Z" fill="#021512" opacity="0.92"/>
        <!-- Fireflies -->
        <circle cx="290" cy="180" r="3" fill="#6ee7b7" opacity="0.85"/>
        <circle cx="510" cy="145" r="2.5" fill="#a7f3d0" opacity="0.8"/>
        <circle cx="670" cy="205" r="3.2" fill="#34d399" opacity="0.85"/>
        <circle cx="960" cy="165" r="2.5" fill="#a7f3d0" opacity="0.75"/>
      </svg>
    `,

    combat: `
      <svg class="scene-art-svg" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="com-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3b0a0a"/>
            <stop offset="55%" stop-color="#7f1d1d"/>
            <stop offset="100%" stop-color="#14070a"/>
          </linearGradient>
          <radialGradient id="com-glow" cx="50%" cy="65%" r="55%">
            <stop offset="0%" stop-color="#ef4444" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="300" fill="url(#com-bg)"/>
        <rect width="1200" height="300" fill="url(#com-glow)"/>
        <!-- Jagged battlefield ridge -->
        <path d="M0,300 L0,210 L180,175 L340,220 L510,165 L690,215 L860,160 L1040,205 L1200,175 L1200,300 Z" fill="#18080a" opacity="0.88"/>
        <!-- Crossed blades emblem -->
        <g stroke="#fca5a5" stroke-width="5" stroke-linecap="round" opacity="0.32">
          <line x1="520" y1="55" x2="680" y2="195"/>
          <line x1="680" y1="55" x2="520" y2="195"/>
        </g>
        <!-- Sparks -->
        <circle cx="340" cy="120" r="3" fill="#fdba74" opacity="0.85"/>
        <circle cx="585" cy="95" r="3.5" fill="#fef08a" opacity="0.9"/>
        <circle cx="635" cy="145" r="2.5" fill="#fb923c" opacity="0.85"/>
        <circle cx="870" cy="110" r="3" fill="#fca5a5" opacity="0.8"/>
      </svg>
    `,

    mystery: `
      <svg class="scene-art-svg" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="mys-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e0936"/>
            <stop offset="55%" stop-color="#3b0764"/>
            <stop offset="100%" stop-color="#0c0618"/>
          </linearGradient>
          <radialGradient id="mys-orb" cx="50%" cy="48%" r="40%">
            <stop offset="0%" stop-color="#c084fc" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="300" fill="url(#mys-bg)"/>
        <rect width="1200" height="300" fill="url(#mys-orb)"/>
        <!-- Arcane rune circles -->
        <circle cx="600" cy="145" r="92" fill="none" stroke="#d8b4fe" stroke-width="2" stroke-dasharray="10 8" opacity="0.45"/>
        <circle cx="600" cy="145" r="64" fill="none" stroke="#a855f7" stroke-width="1.5" opacity="0.55"/>
        <polygon points="600,62 672,188 528,188" fill="none" stroke="#e9d5ff" stroke-width="1.5" opacity="0.35"/>
        <!-- Crystal monoliths -->
        <polygon points="180,300 220,120 265,300" fill="#130824" opacity="0.85"/>
        <polygon points="940,300 985,105 1030,300" fill="#130824" opacity="0.85"/>
        <!-- Stars -->
        <circle cx="310" cy="65" r="2" fill="#f3e8ff" opacity="0.85"/>
        <circle cx="445" cy="45" r="2.5" fill="#e9d5ff" opacity="0.8"/>
        <circle cx="775" cy="58" r="2" fill="#f3e8ff" opacity="0.85"/>
        <circle cx="885" cy="92" r="2.5" fill="#d8b4fe" opacity="0.75"/>
      </svg>
    `,

    city: `
      <svg class="scene-art-svg" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="cit-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0f1d3d"/>
            <stop offset="55%" stop-color="#1e3a8a"/>
            <stop offset="100%" stop-color="#0c1222"/>
          </linearGradient>
        </defs>
        <rect width="1200" height="300" fill="url(#cit-bg)"/>
        <circle cx="240" cy="72" r="28" fill="#fef08a" opacity="0.55"/>
        <!-- Medieval skyline & castle spires -->
        <path d="M0,300 L0,185 L85,185 L85,140 L125,95 L165,140 L165,190 L260,190 L260,130 L340,130 L340,180 L450,180 L450,105 L495,55 L540,105 L540,170 L660,170 L660,120 L740,120 L740,185 L860,185 L860,110 L905,65 L950,110 L950,185 L1080,185 L1080,145 L1200,145 L1200,300 Z" fill="#0b1326" opacity="0.92"/>
        <!-- Warm lantern windows -->
        <g fill="#facc15" opacity="0.78">
          <rect x="118" y="152" width="12" height="18" rx="2"/>
          <rect x="288" y="154" width="12" height="16" rx="2"/>
          <rect x="488" y="120" width="14" height="22" rx="2"/>
          <rect x="692" y="148" width="12" height="16" rx="2"/>
          <rect x="898" y="132" width="14" height="20" rx="2"/>
        </g>
      </svg>
    `,

    boss: `
      <svg class="scene-art-svg" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="bos-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2e0619"/>
            <stop offset="55%" stop-color="#881337"/>
            <stop offset="100%" stop-color="#12040a"/>
          </linearGradient>
          <radialGradient id="bos-core" cx="50%" cy="72%" r="52%">
            <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.65"/>
            <stop offset="55%" stop-color="#9f1239" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="300" fill="url(#bos-bg)"/>
        <rect width="1200" height="300" fill="url(#bos-core)"/>
        <!-- Dragon wing / volcanic silhouette -->
        <path d="M0,300 L140,140 L310,205 L460,95 L600,165 L740,95 L890,205 L1060,140 L1200,300 Z" fill="#17040b" opacity="0.88"/>
        <!-- Glowing boss eyes -->
        <ellipse cx="574" cy="142" rx="10" ry="4" fill="#fde047" opacity="0.9"/>
        <ellipse cx="626" cy="142" rx="10" ry="4" fill="#fde047" opacity="0.9"/>
        <!-- Ash embers -->
        <circle cx="420" cy="85" r="3" fill="#fda4af" opacity="0.85"/>
        <circle cx="600" cy="60" r="3.5" fill="#fde047" opacity="0.8"/>
        <circle cx="790" cy="95" r="3" fill="#fb7185" opacity="0.85"/>
      </svg>
    `,

    victory: `
      <svg class="scene-art-svg" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="vic-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#422006"/>
            <stop offset="50%" stop-color="#854d0e"/>
            <stop offset="100%" stop-color="#171209"/>
          </linearGradient>
          <radialGradient id="vic-sun" cx="50%" cy="22%" r="60%">
            <stop offset="0%" stop-color="#fef08a" stop-opacity="0.65"/>
            <stop offset="50%" stop-color="#eab308" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="300" fill="url(#vic-bg)"/>
        <rect width="1200" height="300" fill="url(#vic-sun)"/>
        <!-- Sunburst rays -->
        <g fill="#fef9c3" opacity="0.12">
          <polygon points="600,35 420,300 500,300"/>
          <polygon points="600,35 555,300 645,300"/>
          <polygon points="600,35 700,300 780,300"/>
        </g>
        <!-- Golden horizon peaks -->
        <path d="M0,300 L210,165 L410,245 L600,150 L800,240 L1010,165 L1200,255 L1200,300 Z" fill="#1c1408" opacity="0.86"/>
        <!-- Light motes -->
        <circle cx="470" cy="110" r="3" fill="#fef08a" opacity="0.9"/>
        <circle cx="600" cy="85" r="4" fill="#fef9c3" opacity="0.95"/>
        <circle cx="730" cy="120" r="3" fill="#fde047" opacity="0.9"/>
      </svg>
    `
  };

  function getSvg(mood) {
    return ARTWORKS[mood] || ARTWORKS.tavern;
  }

  function renderBackdrop(containerEl, mood, imageUrl) {
    if (!containerEl) return;
    const key = `${mood || 'tavern'}::${imageUrl || ''}`;
    if (containerEl.dataset.artKey === key) return;
    containerEl.dataset.artKey = key;

    const cleanUrl = typeof imageUrl === 'string' ? imageUrl.trim() : '';
    if (cleanUrl) {
      containerEl.innerHTML = '';
      const img = document.createElement('img');
      img.className = 'scene-art-img';
      img.alt = '';
      img.src = cleanUrl;
      img.onerror = () => {
        if (containerEl.dataset.artKey === key) containerEl.innerHTML = getSvg(mood);
      };
      containerEl.appendChild(img);
    } else {
      containerEl.innerHTML = getSvg(mood);
    }
  }

  window.SceneArt = {
    getSvg,
    renderBackdrop
  };
})();
