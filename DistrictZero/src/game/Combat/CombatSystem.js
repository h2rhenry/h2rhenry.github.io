import { EVENTS } from '../Core/Config.js';
import { ImpactManager } from './ImpactManager.js';

/**
 * Coordinates combat outcomes: surface impact effects, unified DamageManager routing
 * (NPC body-part hits, vehicle damage, range targets), hit confirmation, and gunfire alerts.
 */
export class CombatSystem {
  constructor(scene, eventBus, audioManager, npcManager, rangeTargets = null, damageManager = null) {
    this._eventBus = eventBus;
    this._audio = audioManager;
    this._npcManager = npcManager;
    this._rangeTargets = rangeTargets;
    this._damageManager = damageManager;
    this._impactManager = new ImpactManager(scene);
  }

  setDamageManager(damageManager) {
    this._damageManager = damageManager;
  }

  setDestructionManager(destructionManager) {
    this._destructionManager = destructionManager;
  }

  processShot(hit, damage, shooterPos) {
    const damageType = hit.damageType || 'bullet';
    if (damageType === 'bullet') {
      this._npcManager?.alertGunfire(shooterPos);
      this._eventBus.emit(EVENTS.COMBAT_GUNFIRE_ALERT, { origin: shooterPos });
    }

    if (!hit.surfaceType) return;

    this._impactManager.spawnImpact(hit.point, hit.normal, hit.surfaceType);
    this._audio.playImpact(hit.surfaceType);

    if (hit.breakableId && this._destructionManager) {
      const bRes = this._destructionManager.applyDamage(hit.breakableId, damage, hit.point);
      if (bRes) {
        this._audio.playHitConfirm();
        this._eventBus.emit(EVENTS.WEAPON_HIT, {
          breakableId: hit.breakableId,
          killed: bRes.justBroke,
          surfaceType: hit.surfaceType
        });
      }
      return;
    }

    if (hit.rangeTargetId && this._rangeTargets?.has(hit.rangeTargetId)) {
      const target = this._rangeTargets.get(hit.rangeTargetId);
      if (!target.hit) {
        target.hit = true;
        target.plate.material.color.set('#22c55e');
        target.plate.material.emissive.set('#22c55e');
        target.plate.material.emissiveIntensity = 0.6;
        this._audio.playHitConfirm();
        this._eventBus.emit(EVENTS.WEAPON_HIT, { killed: false, surfaceType: 'metal' });
        this._eventBus.emit(EVENTS.RANGE_TARGET_HIT, { targetId: hit.rangeTargetId });
      }
      return;
    }

    if (hit.npcId && this._npcManager) {
      const hitResult = this._damageManager
        ? this._damageManager.applyDamage({
            targetType: 'npc',
            targetId: hit.npcId,
            baseDamage: damage,
            bodyPart: hit.bodyPart || 'torso',
            damageType,
            sourcePos: shooterPos,
            hitPoint: hit.point
          })
        : this._npcManager.applyDamage(hit.npcId, damage, shooterPos, {
            bodyPart: hit.bodyPart || 'torso',
            damageType,
            hitPoint: hit.point
          });

      if (hitResult) {
        this._audio.playHitConfirm();
        this._eventBus.emit(EVENTS.WEAPON_HIT, {
          npcId: hit.npcId,
          killed: hitResult.killed,
          bodyPart: hit.bodyPart || 'torso',
          isHeadshot: hitResult.isHeadshot || false,
          damage: hitResult.finalDamage ?? damage,
          surfaceType: hit.surfaceType
        });
      }
      return;
    }

    if (hit.vehicleId && this._damageManager) {
      const hitResult = this._damageManager.applyDamage({
        targetType: 'vehicle',
        targetId: hit.vehicleId,
        baseDamage: damage,
        damageType,
        sourcePos: shooterPos,
        hitPoint: hit.point
      });
      if (hitResult) {
        this._audio.playHitConfirm();
        this._eventBus.emit(EVENTS.WEAPON_HIT, {
          vehicleId: hit.vehicleId,
          killed: hitResult.destroyed || false,
          damage: hitResult.finalDamage ?? damage,
          surfaceType: 'metal'
        });
      }
    }
  }

  update(dt) {
    this._impactManager.update(dt);
  }

  dispose() {
    this._impactManager.dispose();
  }
}
