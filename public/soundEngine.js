/* =========================================================
   Chroniken der Taverne — Pure Web Audio API Sound Engine
   Procedural SFX & Mood-based Ambient Soundscapes (zero files)
   ========================================================= */

(() => {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.ambientGain = null;

      this.unlocked = false;
      this.sfxEnabled = true;
      this.ambientEnabled = true;
      this.volume = 0.65;
      this.ducked = false;

      this.currentMood = null;
      this.ambientNodes = [];
      this.ambientTimers = [];
      this.noiseBuffer = null;
    }

    _ensureContext() {
      if (this.ctx) return this.ctx;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.9 : 0;
      this.sfxGain.connect(this.masterGain);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this._targetAmbientGain();
      this.ambientGain.connect(this.masterGain);

      this.noiseBuffer = this._createNoiseBuffer(2.0);
      return this.ctx;
    }

    _createNoiseBuffer(seconds) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buffer = this.ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink/brownish tint so it sounds warm, never harsh
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.8;
      }
      return buffer;
    }

    _targetAmbientGain() {
      if (!this.ambientEnabled) return 0;
      return this.ducked ? 0.045 : 0.22;
    }

    unlock() {
      const ctx = this._ensureContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      if (this.ambientEnabled && this.currentMood && this.ambientNodes.length === 0) {
        this._startAmbientForMood(this.currentMood);
      }
      return true;
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val) || 0));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
      }
    }

    setSfxEnabled(enabled) {
      this.sfxEnabled = Boolean(enabled);
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.9 : 0, this.ctx.currentTime, 0.04);
      }
    }

    setAmbientEnabled(enabled) {
      this.ambientEnabled = Boolean(enabled);
      if (!this.ambientEnabled) {
        this.stopAmbient();
      } else if (this.unlocked && this.currentMood) {
        this._startAmbientForMood(this.currentMood);
      }
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(this._targetAmbientGain(), this.ctx.currentTime, 0.25);
      }
    }

    setDucked(isDucked) {
      this.ducked = Boolean(isDucked);
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(this._targetAmbientGain(), this.ctx.currentTime, 0.22);
      }
    }

    setMood(mood) {
      const nextMood = mood || 'tavern';
      if (this.currentMood === nextMood && this.ambientNodes.length > 0) return;
      this.currentMood = nextMood;
      if (!this.unlocked || !this.ambientEnabled) return;
      this._startAmbientForMood(nextMood);
    }

    stopAmbient() {
      for (const id of this.ambientTimers) {
        clearInterval(id);
      }
      this.ambientTimers = [];

      const now = this.ctx ? this.ctx.currentTime : 0;
      for (const node of this.ambientNodes) {
        try {
          if (typeof node.stop === 'function') node.stop(now + 0.05);
          if (typeof node.disconnect === 'function') node.disconnect();
        } catch {
          // ignore
        }
      }
      this.ambientNodes = [];
    }

    _startAmbientForMood(mood) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      this.stopAmbient();

      if (this.ambientGain) {
        this.ambientGain.gain.cancelScheduledValues(ctx.currentTime);
        this.ambientGain.gain.setValueAtTime(0.001, ctx.currentTime);
        this.ambientGain.gain.linearRampToValueAtTime(this._targetAmbientGain(), ctx.currentTime + 1.0);
      }

      switch (mood) {
        case 'tavern':
          this._ambTavern(ctx);
          break;
        case 'dungeon':
          this._ambDungeon(ctx);
          break;
        case 'forest':
          this._ambForest(ctx);
          break;
        case 'combat':
          this._ambCombat(ctx, false);
          break;
        case 'boss':
          this._ambCombat(ctx, true);
          break;
        case 'mystery':
          this._ambMystery(ctx);
          break;
        case 'city':
          this._ambCity(ctx);
          break;
        case 'victory':
          this._ambVictory(ctx);
          break;
        default:
          this._ambTavern(ctx);
          break;
      }
    }

    _createLoopingNoise(ctx, filterType, freq, q, gainVal) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;

      const gain = ctx.createGain();
      gain.gain.value = gainVal;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambientGain);
      src.start();

      this.ambientNodes.push(src, filter, gain);
      return { src, filter, gain };
    }

    _createDroneOsc(ctx, type, freq, gainVal) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;

      const gain = ctx.createGain();
      gain.gain.value = gainVal;

      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start();

      this.ambientNodes.push(osc, gain);
      return { osc, gain };
    }

    _ambTavern(ctx) {
      // Warm fireplace rumble
      this._createLoopingNoise(ctx, 'lowpass', 240, 0.8, 0.55);
      // Soft crackle pops
      const timer = setInterval(() => {
        if (!this.ambientEnabled || !this.ctx || this.ctx.state !== 'running') return;
        if (Math.random() > 0.55) return;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1600 + Math.random() * 2400;
        bp.Q.value = 3;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.16 * Math.random(), now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.ambientGain);
        src.start(now, Math.random() * 1.4, 0.06);
      }, 320);
      this.ambientTimers.push(timer);
    }

    _ambDungeon(ctx) {
      this._createDroneOsc(ctx, 'sine', 55, 0.35);
      this._createDroneOsc(ctx, 'triangle', 82.4, 0.12);
      this._createLoopingNoise(ctx, 'lowpass', 180, 1.0, 0.25);

      // Occasional water drip
      const timer = setInterval(() => {
        if (!this.ambientEnabled || !this.ctx || this.ctx.state !== 'running') return;
        if (Math.random() > 0.35) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const base = 900 + Math.random() * 500;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.08);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
        osc.connect(g);
        g.connect(this.ambientGain);
        osc.start(now);
        osc.stop(now + 0.18);
      }, 1700);
      this.ambientTimers.push(timer);
    }

    _ambForest(ctx) {
      const wind = this._createLoopingNoise(ctx, 'bandpass', 480, 1.4, 0.32);
      // Gentle LFO swaying wind frequency
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(wind.filter.frequency);
      lfo.start();
      this.ambientNodes.push(lfo, lfoGain);
    }

    _ambCombat(ctx, isBoss) {
      this._createDroneOsc(ctx, 'sawtooth', isBoss ? 48 : 55, isBoss ? 0.11 : 0.07);
      this._createDroneOsc(ctx, 'sine', isBoss ? 51 : 82.4, 0.2);

      // Subtle rhythmic war-drum pulse
      const intervalMs = isBoss ? 620 : 740;
      let step = 0;
      const timer = setInterval(() => {
        if (!this.ambientEnabled || !this.ctx || this.ctx.state !== 'running') return;
        const now = ctx.currentTime;
        const accent = step % 4 === 0;
        step++;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(accent ? 92 : 76, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(accent ? 0.32 : 0.16, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        osc.connect(g);
        g.connect(this.ambientGain);
        osc.start(now);
        osc.stop(now + 0.24);
      }, intervalMs);
      this.ambientTimers.push(timer);
    }

    _ambMystery(ctx) {
      this._createDroneOsc(ctx, 'sine', 110, 0.14);
      this._createDroneOsc(ctx, 'sine', 164.8, 0.09);
      this._createDroneOsc(ctx, 'triangle', 196, 0.06);
      this._createLoopingNoise(ctx, 'bandpass', 820, 2.5, 0.1);
    }

    _ambCity(ctx) {
      // Soft rain patter
      this._createLoopingNoise(ctx, 'bandpass', 1200, 0.7, 0.24);
      this._createLoopingNoise(ctx, 'lowpass', 260, 0.8, 0.2);
    }

    _ambVictory(ctx) {
      // Warm shimmering major pad (C3, G3, B3, E4)
      this._createDroneOsc(ctx, 'sine', 130.8, 0.14);
      this._createDroneOsc(ctx, 'sine', 196.0, 0.11);
      this._createDroneOsc(ctx, 'triangle', 246.9, 0.06);
      this._createDroneOsc(ctx, 'sine', 329.6, 0.07);
    }

    // ---------- SFX Helpers ----------
    _canSfx() {
      if (!this.sfxEnabled) return false;
      const ctx = this._ensureContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return true;
    }

    _tone(freq, startOffset, duration, type = 'sine', peak = 0.22, endFreq = null) {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
      }

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.02, duration * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    _noiseBurst(startOffset, duration, filterFreq, q, peak = 0.18) {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + startOffset;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = q;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(t0, Math.random() * 1.2, duration + 0.02);
    }

    // ---------- Public SFX Methods ----------
    diceRoll() {
      if (!this._canSfx()) return;
      const hits = [0, 0.07, 0.15, 0.24, 0.34, 0.46, 0.6];
      hits.forEach((offset, idx) => {
        const freq = 900 + Math.random() * 900;
        this._noiseBurst(offset, 0.045, freq, 2.2, 0.22 - idx * 0.015);
        this._tone(240 + Math.random() * 160, offset, 0.035, 'triangle', 0.12);
      });
    }

    critSuccess() {
      if (!this._canSfx()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        this._tone(n, i * 0.075, 0.55, 'triangle', 0.22);
        this._tone(n * 2, i * 0.075, 0.45, 'sine', 0.08);
      });
    }

    critFail() {
      if (!this._canSfx()) return;
      this._tone(196, 0, 0.28, 'sawtooth', 0.16, 175);
      this._tone(138.6, 0.2, 0.55, 'sawtooth', 0.18, 92);
      this._noiseBurst(0.2, 0.22, 260, 1.0, 0.22);
    }

    success() {
      if (!this._canSfx()) return;
      this._tone(440, 0, 0.24, 'triangle', 0.2);
      this._tone(659.25, 0.11, 0.38, 'triangle', 0.22);
    }

    fail() {
      if (!this._canSfx()) return;
      this._tone(329.63, 0, 0.22, 'triangle', 0.16);
      this._tone(261.63, 0.13, 0.32, 'triangle', 0.15, 233);
    }

    levelUp() {
      if (!this._canSfx()) return;
      const notes = [293.66, 369.99, 440, 587.33, 739.99, 880];
      notes.forEach((n, i) => {
        this._tone(n, i * 0.08, 0.65, 'triangle', 0.2);
        this._tone(n * 1.5, i * 0.08 + 0.02, 0.5, 'sine', 0.07);
      });
    }

    xpGain() {
      if (!this._canSfx()) return;
      this._tone(698.46, 0, 0.18, 'sine', 0.15);
      this._tone(1046.5, 0.08, 0.3, 'sine', 0.18);
    }

    whisper() {
      if (!this._canSfx()) return;
      this._noiseBurst(0, 0.35, 2400, 1.6, 0.1);
      this._tone(987.77, 0.04, 0.32, 'sine', 0.07, 1174.66);
    }

    question() {
      if (!this._canSfx()) return;
      this._tone(493.88, 0, 0.18, 'sine', 0.15);
      this._tone(659.25, 0.1, 0.26, 'sine', 0.16);
    }

    coinBuy() {
      if (!this._canSfx()) return;
      this._tone(2637, 0, 0.16, 'sine', 0.16);
      this._tone(3951, 0.055, 0.24, 'sine', 0.14);
      this._tone(3136, 0.12, 0.26, 'triangle', 0.09);
    }

    potionHeal() {
      if (!this._canSfx()) return;
      const notes = [523.25, 659.25, 783.99, 987.77];
      notes.forEach((n, i) => {
        this._tone(n, i * 0.065, 0.32, 'sine', 0.14);
      });
    }

    damageHit() {
      if (!this._canSfx()) return;
      this._tone(130, 0, 0.22, 'sawtooth', 0.24, 42);
      this._noiseBurst(0, 0.14, 720, 1.2, 0.28);
    }
  }

  window.SoundEngine = SoundEngine;
})();
