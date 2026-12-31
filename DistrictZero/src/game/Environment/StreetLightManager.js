import * as THREE from 'three';
import envConfig from '../../data/environmentConfig.json';

/**
 * Pooled real street lighting system for District Zero (Phase 4.7 breakable-aware).
 * Keeps up to maxActiveLights (default 8) PointLights alive and assigns them
 * only to INTACT (non-destroyed) streetlamps closest to the player at dusk/night.
 */
export class StreetLightManager {
  constructor(scene, streetLightDefs = []) {
    const cfg = envConfig.streetLights || {};
    this._scene = scene;
    this._entries = streetLightDefs.map((d, idx) => {
      if (d instanceof THREE.Vector3) {
        return { id: `lamp_${idx}`, pos: d.clone(), destroyed: false, distSq: 0 };
      }
      return {
        id: d.id || `lamp_${idx}`,
        pos: d.position instanceof THREE.Vector3
          ? d.position.clone()
          : new THREE.Vector3(d.x ?? 0, d.y ?? 5.75, d.z ?? 0),
        destroyed: false,
        distSq: 0
      };
    });
    this._maxActive = cfg.maxActiveLights ?? 8;
    this._baseIntensity = cfg.intensity ?? 28;
    this._pool = [];
    this._activeFactor = 0;

    for (let i = 0; i < this._maxActive; i++) {
      const light = new THREE.PointLight(
        cfg.color || '#ffcf87',
        0,
        cfg.distance ?? 26,
        cfg.decay ?? 2.0
      );
      light.castShadow = false;
      light.visible = false;
      this._scene.add(light);
      this._pool.push(light);
    }
    this._updateTimer = 0;
  }

  setLampDestroyed(lampId, destroyed = true) {
    const entry = this._entries.find((e) => e.id === lampId);
    if (!entry) return;
    entry.destroyed = Boolean(destroyed);
    this._updateTimer = 0; // force immediate light reallocation
  }

  update(dt, playerPos, isNight) {
    const targetFactor = isNight ? 1 : 0;
    this._activeFactor += (targetFactor - this._activeFactor) * (1 - Math.exp(-3.0 * dt));

    if (this._activeFactor < 0.02) {
      for (const l of this._pool) {
        l.visible = false;
        l.intensity = 0;
      }
      return;
    }

    this._updateTimer -= dt;
    if (this._updateTimer <= 0 && playerPos) {
      this._updateTimer = 0.3;
      const aliveEntries = this._entries.filter((e) => !e.destroyed);
      for (const item of aliveEntries) {
        const dx = item.pos.x - playerPos.x;
        const dz = item.pos.z - playerPos.z;
        item.distSq = dx * dx + dz * dz;
      }
      aliveEntries.sort((a, b) => a.distSq - b.distSq);

      for (let i = 0; i < this._pool.length; i++) {
        const light = this._pool[i];
        const entry = aliveEntries[i];
        if (entry) {
          light.position.copy(entry.pos);
          light.visible = true;
        } else {
          light.visible = false;
          light.intensity = 0;
        }
      }
    }

    const intensity = this._baseIntensity * this._activeFactor;
    for (const l of this._pool) {
      if (l.visible) {
        l.intensity = intensity;
      }
    }
  }

  dispose() {
    for (const l of this._pool) {
      this._scene.remove(l);
    }
    this._pool = [];
  }
}
