/**
 * Zero-asset procedural Web Audio API sound synthesizer with master gain,
 * dynamics compressor, multi-layer squish air-hiss, pentatonic combos,
 * fidget switch profiles, and optional Lo-Fi Kawaii Music Box.
 */

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.muted = false;
    this.volume = 0.85;
    this.musicEnabled = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    this._syncGain();
    if (this.muted) this._stopMusicLoop();
    else if (this.musicEnabled) this._startMusicLoop();
  }

  isMuted() {
    return this.muted;
  }

  setVolume(val) {
    const n = Number(val);
    this.volume = Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.85;
    this._syncGain();
  }

  setMusicEnabled(flag) {
    this.musicEnabled = Boolean(flag);
    if (this.musicEnabled && !this.muted) this._startMusicLoop();
    else this._stopMusicLoop();
  }

  _syncGain() {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this.muted) this._startMusicLoop();
  }

  _ready() {
    if (this.muted || this.volume <= 0.001) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state === 'suspended') return null;
    return this.ctx;
  }

  _dest() {
    return this.compressor || this.ctx.destination;
  }

  _noiseBurst(duration = 0.06, freq = 1400, gainAmt = 0.06, q = 1.6) {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this._dest());
    src.start(now);
  }

  playClick(pitch = 1) {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(220 * pitch, now + 0.045);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this._dest());
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playFidget(kind = 'plus') {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'x') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(640, now);
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this._dest());
      osc.start(now);
      osc.stop(now + 0.13);
      this._noiseBurst(0.04, 800, 0.05, 1.2);
    } else if (kind === 'check') {
      [523.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(gain);
        gain.connect(this._dest());
        osc.start(t);
        osc.stop(t + 0.19);
      });
      this._noiseBurst(0.03, 2200, 0.04, 2.2);
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.055);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this._dest());
      osc.start(now);
      osc.stop(now + 0.075);
      this._noiseBurst(0.025, 1900, 0.045, 2.0);
    }
  }

  playPop(pitch = 1) {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(760 * pitch, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(320 * pitch, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this._dest());
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playComboPop(step = 0) {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, step % PENTATONIC.length))];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this._dest());
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playSquishDown(intensity = 0.6, material = 'matte') {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = material === 'fake' ? 0.09 : 0.17;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = material === 'fake' ? 'square' : 'sine';

    if (material === 'fake') {
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(860 + intensity * 260, now + dur * 0.7);
      gain.gain.setValueAtTime(0.08 * Math.max(0.4, intensity), now);
    } else if (material === 'jelly' || material === 'holo') {
      osc.frequency.setValueAtTime(245 + intensity * 65, now);
      osc.frequency.exponentialRampToValueAtTime(108, now + dur);
      gain.gain.setValueAtTime(0.17 * Math.max(0.4, intensity), now);
    } else {
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(74, now + dur);
      gain.gain.setValueAtTime(0.15 * Math.max(0.4, intensity), now);
    }

    gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(material === 'fake' ? 1900 : 720, now);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this._dest());
    osc.start(now);
    osc.stop(now + dur + 0.03);

    // Subtle slow-rise foam air hiss
    if (material !== 'fake') {
      this._noiseBurst(0.09, material === 'velvet' ? 950 : 1450, 0.042 * intensity, 1.3);
    }
  }

  playSquishRelease(material = 'matte') {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = material === 'jelly' ? 'sine' : 'triangle';

    const startFreq = material === 'fake' ? 320 : material === 'jelly' ? 180 : 135;
    const endFreq = material === 'fake' ? 540 : material === 'jelly' ? 430 : 275;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(endFreq * 0.78, now + 0.16);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this._dest());
    osc.start(now);
    osc.stop(now + 0.19);
    if (material !== 'fake') {
      this._noiseBurst(0.12, 1100, 0.03, 1.1);
    }
  }

  playBagCrinkle() {
    this._noiseBurst(0.055, 2900, 0.09, 2.2);
    setTimeout(() => this._noiseBurst(0.045, 3600, 0.07, 2.6), 45);
  }

  playBagTear() {
    this._noiseBurst(0.16, 2400, 0.14, 1.4);
    this.playPop(1.3);
  }

  playShopBell() {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this._dest());
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  playSpray() {
    this._noiseBurst(0.18, 3200, 0.11, 1.2);
    this.playPop(1.4);
  }

  playCash() {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880, 1174.66, 1567.98];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this._dest());
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playSuccess() {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this._dest());
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playLevelUp() {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(gain);
      gain.connect(this._dest());
      osc.start(t);
      osc.stop(t + 0.42);
    });
  }

  playFanfare(rarity = 'Common') {
    const ctx = this._ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sequences = {
      Common: [523.25, 659.25],
      Uncommon: [523.25, 659.25, 783.99],
      Rare: [523.25, 659.25, 783.99, 1046.5],
      Ultra: [587.33, 739.99, 880, 1174.66, 1479.98],
      Secret: [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98],
    };
    const notes = sequences[rarity] || sequences.Common;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = rarity === 'Secret' || rarity === 'Ultra' ? 'triangle' : 'sine';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(this._dest());
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  playDecline() {
    this.playFidget('x');
  }

  playScrub() {
    this._noiseBurst(0.06, 1600 + Math.random() * 800, 0.09, 1.5);
  }

  /* Optional cozy procedural Lo-Fi music box loop */
  _startMusicLoop() {
    if (this.musicTimer || this.muted || !this.musicEnabled) return;
    const melody = [0, 2, 4, 5, 4, 2, 1, 3, 5, 7, 5, 4, 2, 4, 1, 0];
    this.musicTimer = setInterval(() => {
      const ctx = this._ready();
      if (!ctx || !this.musicEnabled || this.muted) return;
      const now = ctx.currentTime;
      const note = PENTATONIC[melody[this.musicStep % melody.length]];
      this.musicStep += 1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note * 1.0, now);
      gain.gain.setValueAtTime(0.028, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.52);
      osc.connect(gain);
      gain.connect(this._dest());
      osc.start(now);
      osc.stop(now + 0.55);
    }, 620);
  }

  _stopMusicLoop() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const sound = new SoundEngine();
