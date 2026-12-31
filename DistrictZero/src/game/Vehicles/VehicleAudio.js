/**
 * Web Audio engine hum & horn synthesizer for player-driven vehicles.
 */
export class VehicleAudio {
  constructor() {
    this._ctx = null;
    this._osc = null;
    this._gain = null;
    this._running = false;
  }

  startEngine() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this._ctx) {
      this._ctx = new AudioCtx();
    }
    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    if (this._running) return;

    this._osc = this._ctx.createOscillator();
    this._gain = this._ctx.createGain();
    const filter = this._ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    this._osc.type = 'sawtooth';
    this._osc.frequency.value = 52;
    this._gain.gain.value = 0.055;

    this._osc.connect(filter).connect(this._gain).connect(this._ctx.destination);
    this._osc.start();
    this._running = true;
  }

  updateSpeed(speedRatio) {
    if (!this._running || !this._osc || !this._gain) return;
    const clamped = Math.min(1, Math.max(0, Math.abs(speedRatio)));
    const targetFreq = 48 + clamped * 115;
    const targetGain = 0.045 + clamped * 0.065;
    this._osc.frequency.setTargetAtTime(targetFreq, this._ctx.currentTime, 0.06);
    this._gain.gain.setTargetAtTime(targetGain, this._ctx.currentTime, 0.08);
  }

  playHorn() {
    if (!this._ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this._ctx = new AudioCtx();
    }
    if (this._ctx.state === 'suspended') this._ctx.resume().catch(() => {});
    const t = this._ctx.currentTime;
    [390, 490].forEach((freq) => {
      const osc = this._ctx.createOscillator();
      const gain = this._ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(this._ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  stopEngine() {
    if (!this._running) return;
    try {
      this._osc.stop();
    } catch {
      // ignore if already stopped
    }
    this._osc = null;
    this._gain = null;
    this._running = false;
  }

  dispose() {
    this.stopEngine();
    this._ctx?.close().catch(() => {});
    this._ctx = null;
  }
}
