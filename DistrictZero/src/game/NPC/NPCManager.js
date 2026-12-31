import * as THREE from 'three';
import npcsConfig from '../../data/npcsConfig.json';
import { EVENTS } from '../Core/Config.js';
import { RagdollManager } from '../Combat/RagdollManager.js';
import { NPC } from './NPC.js';
import { NPCSchedule } from './NPCSchedule.js';
import { NPCCombatAI } from './NPCCombatAI.js';
import { NPCRespawnManager } from './NPCRespawnManager.js';

/**
 * Manages NPC spawning, Rapier collision integration, role-based combat AI,
 * ragdoll death reactions, corpse cleanup, and safe respawning.
 */
export class NPCManager {
  constructor(scene, eventBus = null, collisionManager = null, physicsWorld = null) {
    this._scene = scene;
    this._eventBus = eventBus;
    this._collision = collisionManager;
    this._physicsWorld = physicsWorld;
    this._npcs = new Map();
    this._alertRadius = npcsConfig.alertRadius || 28;
    this._schedule = new NPCSchedule();
    this._combatAI = new NPCCombatAI();
    this._ragdoll = new RagdollManager(collisionManager);
    this._respawn = new NPCRespawnManager();
    this._frameCount = 0;

    for (const cfg of npcsConfig.npcs) {
      this._spawnNPC(cfg);
    }

    if (this._eventBus) {
      this._eventBus.on(EVENTS.TIME_CHANGED, (t) => this._schedule.setTimeState(t));
    }
  }

  setDamageManager(damageManager) {
    this._combatAI.setDamageManager(damageManager);
  }

  _spawnNPC(cfg) {
    const existing = this._npcs.get(cfg.id);
    if (existing) {
      this._ragdoll.removeForNpc(existing);
      existing.dispose();
    }
    const npc = new NPC(cfg, this._scene, this._collision, this._physicsWorld);
    this._npcs.set(npc.id, npc);
    return npc;
  }

  alertGunfire(originPos) {
    for (const npc of this._npcs.values()) {
      if (!npc.alive) continue;
      if (npc.position.distanceTo(originPos) <= this._alertRadius) {
        if (!this._combatAI.isCombatCapable(npc)) {
          npc.reactToDanger(originPos);
        }
      }
    }
  }

  applyDamage(npcId, amount, sourcePos, meta = {}) {
    const npc = this._npcs.get(npcId);
    if (!npc || !npc.alive) return null;

    const result = npc.takeDamage(amount, sourcePos, meta);
    if (!result) return null;

    if (result.killed) {
      const hitDir = sourcePos
        ? npc.position.clone().sub(sourcePos).setY(0).normalize()
        : new THREE.Vector3(0, 0, -1);
      this._ragdoll.triggerDeath(npc, hitDir, meta.bodyPart || 'torso');
      if (npc.canRespawn && !npc.isProtected) this._respawn.scheduleRespawn(npc.config);
    } else {
      this._combatAI.onDamaged(npc, sourcePos);
    }

    return result;
  }

  getAllNPCs() {
    return Array.from(this._npcs.values());
  }

  getNPCById(npcId) {
    return this._npcs.get(npcId) || null;
  }

  update(dt, playerPos, activeVehicle = null) {
    this._frameCount += 1;

    for (const npc of this._npcs.values()) {
      if (!npc.alive) continue;

      const dist = npc.position.distanceTo(playerPos);

      if (dist > 90) {
        if (this._frameCount % 6 !== 0) continue;
        npc.update(dt * 6, playerPos, this._combatAI);
        continue;
      }
      if (dist > 45) {
        if (this._frameCount % 2 !== 0) continue;
        npc.update(dt * 2, playerPos, this._combatAI);
        continue;
      }

      if (activeVehicle && Math.abs(activeVehicle.speed) > 6.5) {
        if (npc.position.distanceTo(activeVehicle.position) < 8.5) {
          npc.reactToDanger(activeVehicle.position);
        }
      }

      const mult = this._schedule.getSpeedMultiplier(npc);
      npc.update(dt * mult, playerPos, this._combatAI);
    }

    // Update ragdolls and remove corpses after lifetime expires
    const expired = this._ragdoll.update(dt, this._respawn.corpseLifetimeSec);
    for (const deadNpc of expired) {
      deadNpc.dispose();
      this._npcs.delete(deadNpc.id);
    }

    // Respawn safely away from player
    this._respawn.update(dt, playerPos, (cfg) => this._spawnNPC(cfg));
  }

  dispose() {
    for (const npc of this._npcs.values()) {
      npc.dispose();
    }
    this._npcs.clear();
  }
}
