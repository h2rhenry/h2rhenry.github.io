import * as THREE from 'three';
import envConfig from '../../data/environmentConfig.json';
import { EVENTS } from '../Core/Config.js';

/**
 * Day/Night cycle manager with separate configurable dayDurationSec (600s)
 * and nightDurationSec (360s) controlling sun elevation, colors, ambient light,
 * fog tint, and streetlight/headlight night toggle.
 */
export class TimeManager {
  constructor(sceneManager, lampMaterial, eventBus) {
    this._sceneManager = sceneManager;
    this._lampMat = lampMaterial;
    this._eventBus = eventBus;

    this.hour = envConfig.initialHour ?? 10.5;
    this.dayDurationSec = envConfig.dayDurationSec ?? 600;
    this.nightDurationSec = envConfig.nightDurationSec ?? 360;
    this.isNight = false;
    this._lastEmitNight = null;

    this._dayColor = new THREE.Color('#9ec4e6');
    this._sunsetColor = new THREE.Color('#d98e62');
    this._nightColor = new THREE.Color('#141d2e');
    this._tmpColor = new THREE.Color();

    this._eventBus.on(EVENTS.TIME_JUMP, () => this.jumpNextPreset());
    this._applyLighting();
  }

  jumpNextPreset() {
    if (this.hour < 11) this.hour = 13.0;
    else if (this.hour < 16) this.hour = 18.0;
    else if (this.hour < 20) this.hour = 22.0;
    else this.hour = 7.5;
    this._applyLighting();
    this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
      message: `Thời gian: ${this.formattedTime}`
    });
  }

  get formattedTime() {
    const h = Math.floor(this.hour) % 24;
    const m = Math.floor((this.hour - Math.floor(this.hour)) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  update(dt) {
    // 12 hours of day (6:00-18:00) over dayDurationSec; 12 hours of night over nightDurationSec
    const isDayClock = this.hour >= 6 && this.hour < 18;
    const hoursPerSec = isDayClock
      ? 12 / Math.max(10, this.dayDurationSec)
      : 12 / Math.max(10, this.nightDurationSec);

    this.hour = (this.hour + dt * hoursPerSec) % 24;
    this._applyLighting();
  }

  setHour(hour) {
    if (typeof hour !== 'number' || Number.isNaN(hour)) return;
    this.hour = ((hour % 24) + 24) % 24;
    this._applyLighting();
  }

  _applyLighting() {
    const sunAngle = ((this.hour - 6) / 12) * Math.PI;
    const elevation = Math.sin(sunAngle);
    const isNightNow = elevation < 0.08;
    this.isNight = isNightNow;

    const sun = this._sceneManager.sunLight;
    const hemi = this._sceneManager.hemiLight;

    if (elevation >= 0.25) {
      this._tmpColor.copy(this._dayColor);
      sun.intensity = 2.5;
      sun.color.set('#fff1d6');
      hemi.intensity = 0.95;
    } else if (elevation >= -0.05) {
      const t = (elevation + 0.05) / 0.3;
      this._tmpColor.lerpColors(this._nightColor, this._sunsetColor, Math.max(0, Math.min(1, t)));
      sun.intensity = 0.6 + t * 1.4;
      sun.color.set('#ffbc80');
      hemi.intensity = 0.45 + t * 0.4;
    } else {
      this._tmpColor.copy(this._nightColor);
      sun.intensity = 0.32;
      sun.color.set('#8ab4f8');
      hemi.intensity = 0.38;
    }

    this._sceneManager.scene.background.copy(this._tmpColor);
    this._sceneManager.scene.fog.color.copy(this._tmpColor);

    if (this._lampMat) {
      this._lampMat.emissiveIntensity = isNightNow ? 2.6 : 0.2;
    }

    if (this._lastEmitNight !== isNightNow) {
      this._lastEmitNight = isNightNow;
      this._eventBus.emit(EVENTS.TIME_CHANGED, {
        hour: this.hour,
        formatted: this.formattedTime,
        isNight: isNightNow
      });
    }
  }
}
