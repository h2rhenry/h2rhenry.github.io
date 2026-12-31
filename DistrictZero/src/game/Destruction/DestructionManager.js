import destructionConfig from '../../data/destructionConfig.json';
import { BreakableObject } from './BreakableObject.js';
import { DebrisManager } from './DebrisManager.js';

/**
 * Unified Phase 4.7 / Phase 5.1 Destruction Manager.
 * Manages breakable street lights, glass windows, trash bins, wooden boxes,
 * road signs, and store decorations with debris pooling and timed restoration.
 */
export class DestructionManager {
  constructor(scene, eventBus = null, audioManager = null) {
    this._scene = scene;
    this._eventBus = eventBus;
    this._audio = audioManager;
    this._objects = new Map();
    this._debris = new DebrisManager(scene);
    this._types = destructionConfig.types || {};
  }

  register({ id, type, object3D, colliderBody = null, onBreak = null, onRestore = null }) {
    const cfg = this._types[type] || {
      health: 40,
      debrisCount: 6,
      debrisColor: '#94a3b8',
      cleanupDelaySec: 10,
      respawnDelaySec: 150
    };
    const obj = new BreakableObject({
      id,
      type,
      object3D,
      colliderBody,
      config: cfg,
      onBreak,
      onRestore
    });
    this._objects.set(id, obj);
    return obj;
  }

  applyDamage(id, amount, hitPoint = null) {
    const obj = this._objects.get(id);
    if (!obj) return null;
    const res = obj.applyDamage(amount);
    if (res.justBroke) {
      const origin = hitPoint || obj.worldPosition;
      this._debris.spawnBurst(origin, obj.debrisColor, obj.debrisCount, obj.cleanupDelaySec);
      this._audio?.playImpact?.(obj.type === 'glass' ? 'metal' : 'concrete');
      this._eventBus?.emit('world:objectDestroyed', {
        id: obj.id,
        type: obj.type,
        position: obj.worldPosition.clone()
      });
    }
    return { ...res, type: obj.type };
  }

  applyRadialDamage(origin, radius, maxDamage) {
    for (const obj of this._objects.values()) {
      if (obj.broken) continue;
      const dist = obj.worldPosition.distanceTo(origin);
      if (dist <= radius) {
        const falloff = 1 - dist / radius;
        this.applyDamage(obj.id, Math.round(maxDamage * falloff), obj.worldPosition);
      }
    }
  }

  getStats() {
    let brokenCount = 0;
    for (const obj of this._objects.values()) {
      if (obj.broken) brokenCount++;
    }
    return {
      totalBreakables: this._objects.size,
      brokenCount,
      activeDebris: this._debris.activeCount
    };
  }

  serializeBrokenIds() {
    const list = [];
    for (const obj of this._objects.values()) {
      if (obj.broken) list.push(obj.id);
    }
    return list;
  }

  restoreBrokenIds(ids) {
    if (!Array.isArray(ids)) return;
    const set = new Set(ids);
    for (const obj of this._objects.values()) {
      if (set.has(obj.id) && !obj.broken) {
        obj.applyDamage(obj.maxHealth + 1);
      }
    }
  }

  update(dt) {
    this._debris.update(dt);
    for (const obj of this._objects.values()) {
      obj.update(dt);
    }
  }

  dispose() {
    this._debris.dispose();
    this._objects.clear();
  }
}
