import combatConfig from '../../data/combatConfig.json';
import { EVENTS } from '../Core/Config.js';

/**
 * Unified Phase 4 Damage Manager for Player, NPCs, and Vehicles.
 * Centralizes body-part multipliers, damage types, and event notifications.
 */
export class DamageManager {
  constructor(eventBus, npcManager = null, vehicleManager = null, playerController = null) {
    this._eventBus = eventBus;
    this._npcManager = npcManager;
    this._vehicleManager = vehicleManager;
    this._player = playerController;
    this._multipliers = combatConfig.bodyPartMultipliers || {
      head: 3.5,
      torso: 1.0,
      left_arm: 0.7,
      right_arm: 0.7,
      left_leg: 0.75,
      right_leg: 0.75
    };
    this._vehicleCfg = combatConfig.vehicleDamage || {
      bulletMultiplier: 1.0,
      meleeMultiplier: 0.35
    };
  }

  setTargets({ npcManager, vehicleManager, playerController }) {
    if (npcManager !== undefined) this._npcManager = npcManager;
    if (vehicleManager !== undefined) this._vehicleManager = vehicleManager;
    if (playerController !== undefined) this._player = playerController;
  }

  getBodyPartMultiplier(bodyPart) {
    return this._multipliers[bodyPart] ?? 1.0;
  }

  applyDamage({ targetType, targetId = null, baseDamage, bodyPart = 'torso', damageType = 'bullet', sourcePos = null, hitPoint = null }) {
    const safeBase = Math.max(0, Number(baseDamage) || 0);
    if (safeBase <= 0) return null;

    if (targetType === 'npc' && this._npcManager && targetId) {
      const mult = this.getBodyPartMultiplier(bodyPart);
      const finalDamage = Math.round(safeBase * mult);
      const result = this._npcManager.applyDamage(targetId, finalDamage, sourcePos, {
        bodyPart,
        damageType,
        hitPoint
      });
      return result
        ? { ...result, finalDamage, bodyPart, isHeadshot: bodyPart === 'head' }
        : null;
    }

    if (targetType === 'vehicle' && this._vehicleManager && targetId) {
      const mult = damageType === 'melee'
        ? this._vehicleCfg.meleeMultiplier
        : this._vehicleCfg.bulletMultiplier;
      const finalDamage = Math.round(safeBase * mult);
      const result = this._vehicleManager.applyDamage(targetId, finalDamage, damageType, hitPoint);
      if (result) {
        this._eventBus?.emit(EVENTS.VEHICLE_DAMAGED, {
          vehicleId: targetId,
          health: result.health,
          maxHealth: result.maxHealth,
          destroyed: result.destroyed
        });
      }
      return result ? { ...result, finalDamage } : null;
    }

    if (targetType === 'player' && this._player) {
      const result = this._player.takeDamage?.(safeBase, sourcePos, damageType);
      if (result) {
        this._eventBus?.emit(EVENTS.PLAYER_DAMAGED, {
          amount: safeBase,
          health: result.health,
          maxHealth: result.maxHealth,
          sourcePos
        });
      }
      return result;
    }

    return null;
  }
}
