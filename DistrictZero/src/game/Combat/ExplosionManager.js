import * as THREE from 'three';

/**
 * Handles gameplay vehicle explosions:
 * - Single-fire guard per sourceId (prevents duplicate damage & infinite chain loops)
 * - Distance-falloff damage to Player, NPCs, other Vehicles, and Breakable objects
 * - Visual flash, expanding shockwave ring, smoke burst, audio, and subtle camera shake
 */
export class ExplosionManager {
  constructor(scene, eventBus, audioManager = null) {
    this._scene = scene;
    this._eventBus = eventBus;
    this._audio = audioManager;
    this._damageManager = null;
    this._destructionManager = null;
    this._npcManager = null;
    this._vehicleManager = null;
    this._player = null;
    this._cameraRig = null;

    this._explodedIds = new Set();
    this._effects = [];

    this._flashGeo = new THREE.SphereGeometry(1, 14, 12);
    this._ringGeo = new THREE.RingGeometry(0.8, 1.25, 24);
  }

  bindSystems({ damageManager, destructionManager, npcManager, vehicleManager, player, cameraRig }) {
    if (damageManager) this._damageManager = damageManager;
    if (destructionManager) this._destructionManager = destructionManager;
    if (npcManager) this._npcManager = npcManager;
    if (vehicleManager) this._vehicleManager = vehicleManager;
    if (player) this._player = player;
    if (cameraRig) this._cameraRig = cameraRig;
  }

  triggerExplosion({ sourceId, position, radius = 10.5, maxDamage = 120 }) {
    if (!sourceId || this._explodedIds.has(sourceId)) return;
    this._explodedIds.add(sourceId);

    const origin = position instanceof THREE.Vector3
      ? position.clone()
      : new THREE.Vector3(position.x, position.y, position.z);

    this._spawnVisual(origin, radius);
    this._audio?.playWeaponFire?.('m700');

    // Subtle camera shake if player is nearby
    if (this._player && this._cameraRig) {
      const dist = this._player.position.distanceTo(origin);
      if (dist < radius * 2.1) {
        const strength = (1 - dist / (radius * 2.1)) * 0.085;
        this._cameraRig.addRecoil?.(strength, strength * 0.8, 10);
      }

      // Player explosion damage (falloff)
      if (dist <= radius) {
        const falloff = 1 - Math.pow(dist / radius, 1.35);
        const dmg = Math.round(Math.max(8, maxDamage * 0.72 * falloff));
        this._damageManager?.applyDamage({
          targetType: 'player',
          baseDamage: dmg,
          damageType: 'explosion',
          sourcePos: origin
        });
      }
    }

    // NPC explosion damage (Protected/Quest NPCs are blocked inside DamageManager/NPC)
    if (this._npcManager) {
      const npcs = this._npcManager.getAllNPCs?.() || [];
      for (const npc of npcs) {
        if (!npc || !npc.alive) continue;
        const dist = npc.position.distanceTo(origin);
        if (dist <= radius) {
          const falloff = 1 - dist / radius;
          const dmg = Math.round(maxDamage * falloff);
          this._damageManager?.applyDamage({
            targetType: 'npc',
            targetId: npc.id,
            baseDamage: dmg,
            bodyPart: 'torso',
            damageType: 'explosion',
            sourcePos: origin
          });
        }
      }
    }

    // Nearby vehicle splash damage (skip self; chain-safe because _explodedIds guards)
    if (this._vehicleManager) {
      const all = this._vehicleManager.getAllVehicles?.() || [];
      for (const v of all) {
        if (!v || v.id === sourceId || v.destroyed) continue;
        const dist = v.position.distanceTo(origin);
        if (dist <= radius * 1.1) {
          const falloff = 1 - dist / (radius * 1.1);
          const dmg = Math.round(maxDamage * 0.78 * falloff);
          this._damageManager?.applyDamage({
            targetType: 'vehicle',
            targetId: v.id,
            baseDamage: dmg,
            damageType: 'explosion',
            sourcePos: origin
          });
        }
      }
    }

    // Breakable environment objects (street lights, bins, glass, boxes, signs)
    if (this._destructionManager) {
      this._destructionManager.applyRadialDamage(origin, radius, maxDamage * 1.2);
    }

    this._eventBus?.emit('combat:explosion', { sourceId, position: origin, radius });
  }

  _spawnVisual(origin, radius) {
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#ff922b',
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const flash = new THREE.Mesh(this._flashGeo, flashMat);
    flash.position.copy(origin).add(new THREE.Vector3(0, 1.0, 0));
    flash.scale.setScalar(0.8);
    flash.userData.ignoreRaycast = true;
    this._scene.add(flash);

    const ringMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthWrite: false
    });
    const ring = new THREE.Mesh(this._ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(origin.x, origin.y + 0.2, origin.z);
    ring.userData.ignoreRaycast = true;
    this._scene.add(ring);

    this._effects.push({ flash, ring, age: 0, maxAge: 0.55, radius });
  }

  update(dt) {
    for (let i = this._effects.length - 1; i >= 0; i--) {
      const fx = this._effects[i];
      fx.age += dt;
      const t = Math.min(1, fx.age / fx.maxAge);
      if (t >= 1) {
        this._scene.remove(fx.flash);
        this._scene.remove(fx.ring);
        fx.flash.material.dispose();
        fx.ring.material.dispose();
        this._effects.splice(i, 1);
        continue;
      }

      fx.flash.scale.setScalar(0.8 + t * fx.radius * 0.45);
      fx.flash.material.opacity = (1 - t) * 0.9;
      fx.ring.scale.setScalar(1 + t * fx.radius * 0.95);
      fx.ring.material.opacity = (1 - t) * 0.75;
    }
  }

  dispose() {
    for (const fx of this._effects) {
      this._scene.remove(fx.flash);
      this._scene.remove(fx.ring);
      fx.flash.material.dispose();
      fx.ring.material.dispose();
    }
    this._effects = [];
    this._flashGeo.dispose();
    this._ringGeo.dispose();
  }
}
