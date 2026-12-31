import * as THREE from 'three';
import { ENGINE_CONFIG } from './Config.js';

/**
 * Main game loop driving fixed-timestep physics and variable-timestep rendering.
 * Uses THREE.Timer (recommended replacement for deprecated THREE.Clock in r183+).
 */
export class Engine {
  constructor({ onFixedUpdate, onUpdate, onRender }) {
    this._onFixedUpdate = onFixedUpdate;
    this._onUpdate = onUpdate;
    this._onRender = onRender;

    this._timer = new THREE.Timer();
    this._accumulator = 0;
    this._running = false;
    this._rafId = null;

    this._fpsFrames = 0;
    this._fpsElapsed = 0;
    this.fps = 60;

    this._boundTick = this._tick.bind(this);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._timer.reset();
    this._rafId = requestAnimationFrame(this._boundTick);
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _tick(timestamp) {
    if (!this._running) return;
    this._rafId = requestAnimationFrame(this._boundTick);

    this._timer.update(timestamp);
    const rawDelta = this._timer.getDelta();
    const dt = Math.min(Math.max(rawDelta, 0), ENGINE_CONFIG.maxFrameDelta);

    // FPS rolling readout (~0.4s window)
    this._fpsFrames += 1;
    this._fpsElapsed += rawDelta;
    if (this._fpsElapsed >= 0.4) {
      this.fps = Math.round(this._fpsFrames / this._fpsElapsed);
      this._fpsFrames = 0;
      this._fpsElapsed = 0;
    }

    // Fixed-timestep simulation accumulator
    this._accumulator += dt;
    let subSteps = 0;
    while (
      this._accumulator >= ENGINE_CONFIG.fixedTimeStep &&
      subSteps < ENGINE_CONFIG.maxSubSteps
    ) {
      this._onFixedUpdate?.(ENGINE_CONFIG.fixedTimeStep);
      this._accumulator -= ENGINE_CONFIG.fixedTimeStep;
      subSteps += 1;
    }

    const alpha = this._accumulator / ENGINE_CONFIG.fixedTimeStep;
    this._onUpdate?.(dt, alpha);
    this._onRender?.();
  }

  dispose() {
    this.stop();
  }
}
