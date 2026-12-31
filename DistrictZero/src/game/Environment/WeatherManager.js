import * as THREE from 'three';
import envConfig from '../../data/environmentConfig.json';
import { EVENTS } from '../Core/Config.js';

/**
 * Phase 8.3 Dynamic Weather Manager supporting 5 states:
 * Clear, Cloudy, Overcast, Rain, Fog.
 * Features smooth fog/roughness transitions and optional auto-cycling
 * that stays compatible with TimeManager's Day/Night cycle.
 */
export class WeatherManager {
  constructor(scene, roadMaterial, eventBus) {
    this._scene = scene;
    this._roadMat = roadMaterial;
    this._eventBus = eventBus;

    this._weathers = envConfig.weathers || ['clear', 'cloudy', 'overcast', 'rain', 'fog'];
    this._index = Math.max(0, this._weathers.indexOf(envConfig.initialWeather || 'clear'));
    this.current = this._weathers[this._index];
    this._autoCycle = envConfig.weatherAutoCycle !== false;
    this._durationSec = envConfig.weatherDurationSec ?? 180;
    this._cycleTimer = this._durationSec;

    this._targetFogFar = 215;
    this._targetRoughness = 0.86;
    this._targetMetalness = 0.05;

    this._count = envConfig.rainParticleCount || 650;
    this._rainVolume = this._createRainParticles();
    this._scene.add(this._rainVolume);

    this._eventBus.on(EVENTS.WEATHER_CYCLE, () => this.cycleWeather());
    this._applyWeather(false);
  }

  _createRainParticles() {
    const positions = new Float32Array(this._count * 3);
    for (let i = 0; i < this._count; i += 1) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#cbd5e1',
      size: 0.14,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.visible = false;
    pts.frustumCulled = false;
    pts.userData.ignoreRaycast = true;
    return pts;
  }

  cycleWeather() {
    this._index = (this._index + 1) % this._weathers.length;
    this.current = this._weathers[this._index];
    this._cycleTimer = this._durationSec;
    this._applyWeather(true);
  }

  setWeather(name, notify = false) {
    const idx = this._weathers.indexOf(name);
    if (idx === -1) return;
    this._index = idx;
    this.current = name;
    this._applyWeather(notify);
  }

  _applyWeather(notify) {
    const isRain = this.current === 'rain';
    const isFog = this.current === 'fog';
    const isOvercast = this.current === 'overcast';
    const isCloudy = this.current === 'cloudy';

    this._rainVolume.visible = isRain;
    this._targetFogFar = isFog ? 78 : isRain ? 125 : isOvercast ? 160 : isCloudy ? 195 : 225;
    this._targetRoughness = isRain ? 0.28 : isOvercast ? 0.68 : isCloudy ? 0.78 : 0.86;
    this._targetMetalness = isRain ? 0.28 : 0.05;

    this._eventBus.emit(EVENTS.WEATHER_CHANGED, { weather: this.current });
    if (notify) {
      const labelMap = {
        clear: 'Trời quang',
        cloudy: 'Nhiều mây',
        overcast: 'Trời âm u',
        rain: 'Đang mưa',
        fog: 'Sương mù dày'
      };
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Thời tiết: ${labelMap[this.current] || this.current}`
      });
    }
  }

  update(dt, focusPos) {
    if (this._autoCycle) {
      this._cycleTimer -= dt;
      if (this._cycleTimer <= 0) {
        this.cycleWeather();
      }
    }

    // Smooth atmospheric transitions
    const damp = 1 - Math.exp(-0.9 * dt);
    if (this._scene.fog && typeof this._scene.fog.far === 'number') {
      this._scene.fog.far += (this._targetFogFar - this._scene.fog.far) * damp;
    }
    if (this._roadMat) {
      this._roadMat.roughness += (this._targetRoughness - this._roadMat.roughness) * damp;
      this._roadMat.metalness += (this._targetMetalness - this._roadMat.metalness) * damp;
    }

    if (this.current !== 'rain') return;

    this._rainVolume.position.set(focusPos.x, 0, focusPos.z);
    const pos = this._rainVolume.geometry.attributes.position;
    for (let i = 0; i < this._count; i += 1) {
      let y = pos.getY(i) - 22 * dt;
      if (y < 0) y = 24;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  dispose() {
    this._scene.remove(this._rainVolume);
    this._rainVolume.geometry.dispose();
    this._rainVolume.material.dispose();
  }
}
