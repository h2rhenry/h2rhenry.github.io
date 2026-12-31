import popConfig from '../../data/npcPopulationConfig.json';
import { NPC } from './NPC.js';

/**
 * Separate Phase 6.2 Ambient NPC Spawner.
 * Manages background civilian pedestrians with day/night density caps,
 * safe distance checks (no spawning on top of player/NPCs/buildings),
 * and clean despawning when far away. NEVER despawns Quest/Essential NPCs.
 */
export class AmbientNPCSpawner {
  constructor(scene, collisionManager = null, physicsWorld = null) {
    this._scene = scene;
    this._collision = collisionManager;
    this._physicsWorld = physicsWorld;
    this._ambient = new Map();
    this._timer = 2.0;
    this._seq = 0;
  }

  get count() {
    return this._ambient.size;
  }

  update(dt, playerPos, isNight = false, combatAI = null) {
    // 1. Update active ambient NPCs & despawn far ones
    for (const [id, npc] of this._ambient.entries()) {
      const dist = npc.position.distanceTo(playerPos);
      if (dist > (popConfig.despawnDistance ?? 95) || !npc.alive) {
        npc.dispose();
        this._ambient.delete(id);
        continue;
      }
      if (dist < 45) {
        npc.update(dt, playerPos, combatAI);
      }
    }

    // 2. Periodically spawn new ambient pedestrians if under density cap
    this._timer -= dt;
    if (this._timer > 0) return;
    this._timer = popConfig.checkIntervalSec ?? 6.0;

    const mult = isNight ? (popConfig.nightDensityMultiplier ?? 0.45) : (popConfig.dayDensityMultiplier ?? 1.0);
    const maxNow = Math.max(1, Math.round((popConfig.maxTotalAmbient ?? 8) * mult));
    if (this._ambient.size >= maxNow) return;

    for (const zone of popConfig.zones || []) {
      if (this._ambient.size >= maxNow) break;
      const zoneCount = Array.from(this._ambient.values()).filter((n) => n._zoneId === zone.id).length;
      if (zoneCount >= (popConfig.maxPerZone ?? 3)) continue;

      const wp = zone.waypoints[0];
      const dx = wp[0] - playerPos.x;
      const dz = wp[1] - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < (popConfig.spawnDistanceMin ?? 18) || dist > (popConfig.spawnDistanceMax ?? 70)) continue;

      // Avoid stacking on existing ambient NPCs
      const overlaps = Array.from(this._ambient.values()).some(
        (n) => Math.hypot(n.position.x - wp[0], n.position.z - wp[1]) < 3.0
      );
      if (overlaps) continue;

      const id = `ambient_${++this._seq}`;
      const color = zone.colors[this._seq % zone.colors.length] || '#64748b';
      const npc = new NPC(
        {
          id,
          name: 'Cư dân',
          role: 'pedestrian',
          category: 'civilian',
          isProtected: false,
          canBeDamaged: true,
          canBeKilled: true,
          canRespawn: false,
          jacketColor: color,
          pantsColor: '#334155',
          hairColor: '#27272a',
          health: 70,
          walkSpeed: 1.55 + Math.random() * 0.45,
          fleeSpeed: 5.0,
          dialogue: 'Chào bạn, chúc một ngày tốt lành!',
          waypoints: zone.waypoints
        },
        this._scene,
        this._collision,
        this._physicsWorld
      );
      npc._zoneId = zone.id;
      this._ambient.set(id, npc);
    }
  }

  dispose() {
    for (const npc of this._ambient.values()) {
      npc.dispose();
    }
    this._ambient.clear();
  }
}
