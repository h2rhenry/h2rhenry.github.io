import combatConfig from '../../data/combatConfig.json';

/**
 * Manages dead NPC cleanup after corpseLifetimeSec and respawn away from player.
 */
export class NPCRespawnManager {
  constructor() {
    const cfg = combatConfig.npcLifecycle || {};
    this.corpseLifetimeSec = cfg.corpseLifetimeSec ?? 150;
    this.respawnDelaySec = cfg.respawnDelaySec ?? 35;
    this.minRespawnDistance = cfg.minRespawnDistanceFromPlayer ?? 28;
    this._queue = [];
  }

  scheduleRespawn(npcConfig) {
    if (!npcConfig) return;
    this._queue.push({
      config: npcConfig,
      remaining: this.respawnDelaySec
    });
  }

  update(dt, playerPos, spawnFn) {
    for (let i = this._queue.length - 1; i >= 0; i--) {
      const entry = this._queue[i];
      entry.remaining -= dt;
      if (entry.remaining > 0) continue;

      const wp = entry.config.waypoints?.[0] || [0, 0];
      const dx = wp[0] - playerPos.x;
      const dz = wp[1] - playerPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < this.minRespawnDistance) {
        // Wait until player is farther away so NPCs don't pop in directly in front
        entry.remaining = 4.0;
        continue;
      }

      spawnFn(entry.config);
      this._queue.splice(i, 1);
    }
  }
}
