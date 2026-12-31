/**
 * Web Audio API sound manager with procedural fallback SFX so Phase 2 weapons,
 * switching, reloading, impacts, hit markers, and interactions work out-of-the-box.
 * Includes simple voice-rate throttling to prevent harsh overlapping audio.
 */
export class AudioManager {
  constructor() {
    this._ctx = null;
    this._masterGain = null;
    this._noiseBuffer = null;
    this._lastPlayed = new Map();
    this._buffers = new Map();
    this.masterVolume = 1.0;
    this.sfxVolume = 0.55;
    try {
      const saved = JSON.parse(localStorage.getItem('district_zero_audio_settings') || 'null');
      if (saved) {
        if (typeof saved.master === 'number') this.masterVolume = saved.master;
        if (typeof saved.sfx === 'number') this.sfxVolume = saved.sfx;
      }
    } catch {}
    this.volume = this.masterVolume * this.sfxVolume;
  }

  unlock() {
    if (!this._ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this._ctx = new AudioCtx();
      this._masterGain = this._ctx.createGain();
      this._masterGain.gain.value = this.volume;
      this._masterGain.connect(this._ctx.destination);
      this._noiseBuffer = this._createNoiseBuffer(1.0);
    }
    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
  }

  _createNoiseBuffer(durationSec) {
    const sampleRate = this._ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this._ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _canPlay(key, minGapMs = 35) {
    if (!this._ctx || this._ctx.state !== 'running') return false;
    const now = performance.now();
    const last = this._lastPlayed.get(key) || 0;
    if (now - last < minGapMs) return false;
    this._lastPlayed.set(key, now);
    return true;
  }

  playWeaponFire(audioKey) {
    this.unlock();
    if (!this._canPlay(audioKey, audioKey === 'akm_fire' ? 65 : 220)) return;
    if (audioKey === 'm700_fire') {
      this._playM700Shot();
    } else {
      this._playAKMShot();
    }
  }

  _playAKMShot() {
    const t = this._ctx.currentTime;
    // Punchy mid-low transient
    const osc = this._ctx.createOscillator();
    const oscGain = this._ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165 + (Math.random() - 0.5) * 18, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.085);
    oscGain.gain.setValueAtTime(0.32, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(oscGain).connect(this._masterGain);
    osc.start(t);
    osc.stop(t + 0.1);

    // Filtered crack noise burst
    const noise = this._ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;
    const filter = this._ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.Q.value = 0.7;
    const nGain = this._ctx.createGain();
    nGain.gain.setValueAtTime(0.55, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    noise.connect(filter).connect(nGain).connect(this._masterGain);
    noise.start(t);
    noise.stop(t + 0.14);
  }

  _playM700Shot() {
    const t = this._ctx.currentTime;
    // Deep heavy boom
    const osc = this._ctx.createOscillator();
    const oscGain = this._ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(128, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.24);
    oscGain.gain.setValueAtTime(0.65, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(oscGain).connect(this._masterGain);
    osc.start(t);
    osc.stop(t + 0.3);

    // High supersonic crack + tail
    const noise = this._ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;
    const filter = this._ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 0.42);
    const nGain = this._ctx.createGain();
    nGain.gain.setValueAtTime(0.85, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
    noise.connect(filter).connect(nGain).connect(this._masterGain);
    noise.start(t);
    noise.stop(t + 0.48);
  }

  playWeaponSwitch() {
    this.unlock();
    if (!this._canPlay('switch', 100)) return;
    const t = this._ctx.currentTime;
    const osc = this._ctx.createOscillator();
    const gain = this._ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.045);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain).connect(this._masterGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  playReloadHandling() {
    this.unlock();
    if (!this._canPlay('reload', 200)) return;
    const t = this._ctx.currentTime;
    [0, 0.26].forEach((offset, i) => {
      const osc = this._ctx.createOscillator();
      const gain = this._ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 280 : 420, t + offset);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 150 : 240, t + offset + 0.055);
      gain.gain.setValueAtTime(0.16, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.065);
      osc.connect(gain).connect(this._masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.07);
    });
  }

  playImpact(surfaceType = 'concrete') {
    if (!this._canPlay(`impact_${surfaceType}`, 50)) return;
    const t = this._ctx.currentTime;
    if (surfaceType === 'metal') {
      const osc = this._ctx.createOscillator();
      const gain = this._ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1850 + Math.random() * 500, t);
      osc.frequency.exponentialRampToValueAtTime(720, t + 0.09);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain).connect(this._masterGain);
      osc.start(t);
      osc.stop(t + 0.11);
    } else {
      const noise = this._ctx.createBufferSource();
      noise.buffer = this._noiseBuffer;
      const filter = this._ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = surfaceType === 'dirt' ? 480 : 920;
      const gain = this._ctx.createGain();
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      noise.connect(filter).connect(gain).connect(this._masterGain);
      noise.start(t);
      noise.stop(t + 0.07);
    }
  }

  playHitConfirm() {
    if (!this._canPlay('hit_confirm', 55)) return;
    const t = this._ctx.currentTime;
    const osc = this._ctx.createOscillator();
    const gain = this._ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1250, t);
    osc.frequency.exponentialRampToValueAtTime(1650, t + 0.035);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain).connect(this._masterGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  playInteract() {
    this.unlock();
    if (!this._canPlay('interact', 120)) return;
    const t = this._ctx.currentTime;
    const osc = this._ctx.createOscillator();
    const gain = this._ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(780, t + 0.09);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(this._masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  setVolumes({ master, sfx }) {
    if (typeof master === 'number') this.masterVolume = Math.max(0, Math.min(1, master));
    if (typeof sfx === 'number') this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.volume = this.masterVolume * this.sfxVolume;
    if (this._masterGain) {
      this._masterGain.gain.value = this.volume;
    }
  }

  dispose() {
    this._buffers.clear();
    if (this._ctx) {
      this._ctx.close().catch(() => {});
      this._ctx = null;
    }
  }
}
