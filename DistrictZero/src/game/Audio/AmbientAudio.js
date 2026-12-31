/**
 * Procedural Web Audio ambient bed: city wind + rain loop scaled by WeatherManager
 * across all 5 Phase 8/9 weather states (clear, cloudy, overcast, rain, fog).
 * Includes real-time master/ambient volume multiplier and clean disposal.
 */
export class AmbientAudio {
  constructor() {
    this._ctx = null;
    this._masterGain = null;
    this._rainGain = null;
    this._windGain = null;
    this._windSrc = null;
    this._rainSrc = null;
    this._started = false;
    this._currentWeather = 'clear';
    this.volume = 1.0;

    try {
      const saved = JSON.parse(localStorage.getItem('district_zero_audio_settings') || 'null');
      if (saved) {
        const master = typeof saved.master === 'number' ? saved.master : 1.0;
        const ambient = typeof saved.ambient === 'number' ? saved.ambient : 1.0;
        this.volume = Math.max(0, Math.min(1, master * ambient));
      }
    } catch {}
  }

  start() {
    if (this._started) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this._ctx = new AudioCtx();
    this._masterGain = this._ctx.createGain();
    this._masterGain.gain.value = this.volume;
    this._masterGain.connect(this._ctx.destination);

    const bufferSize = this._ctx.sampleRate * 2;
    const buffer = this._ctx.createBuffer(1, bufferSize, this._ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    // Gentle city wind bed
    this._windSrc = this._ctx.createBufferSource();
    this._windSrc.buffer = buffer;
    this._windSrc.loop = true;
    const windFilter = this._ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 210;
    this._windGain = this._ctx.createGain();
    this._windGain.gain.value = 0.022;
    this._windSrc.connect(windFilter).connect(this._windGain).connect(this._masterGain);
    this._windSrc.start();

    // Rain bed (muted unless raining)
    this._rainSrc = this._ctx.createBufferSource();
    this._rainSrc.buffer = buffer;
    this._rainSrc.loop = true;
    const rainFilter = this._ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1800;
    rainFilter.Q.value = 0.5;
    this._rainGain = this._ctx.createGain();
    this._rainGain.gain.value = 0.0;
    this._rainSrc.connect(rainFilter).connect(this._rainGain).connect(this._masterGain);
    this._rainSrc.start();

    this._started = true;
    this.setWeather(this._currentWeather);
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this._masterGain && this._ctx) {
      this._masterGain.gain.setTargetAtTime(this.volume, this._ctx.currentTime, 0.08);
    }
  }

  setWeather(weather) {
    this._currentWeather = weather || 'clear';
    if (!this._started || !this._rainGain || !this._windGain || !this._ctx) return;
    const t = this._ctx.currentTime;
    const rainTarget = this._currentWeather === 'rain' ? 0.068 : 0.0;
    const windTargets = {
      clear: 0.018,
      cloudy: 0.028,
      overcast: 0.036,
      rain: 0.045,
      fog: 0.014
    };
    const windTarget = windTargets[this._currentWeather] ?? 0.02;
    this._rainGain.gain.setTargetAtTime(rainTarget, t, 0.45);
    this._windGain.gain.setTargetAtTime(windTarget, t, 0.45);
  }

  dispose() {
    try { this._windSrc?.stop(); } catch {}
    try { this._rainSrc?.stop(); } catch {}
    this._windSrc = null;
    this._rainSrc = null;
    this._ctx?.close().catch(() => {});
    this._ctx = null;
    this._started = false;
  }
}
