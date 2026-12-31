import * as THREE from 'three';

/**
 * Separates Vehicle Impact into 4 clear stages:
 * 1. Collision Detection (speed threshold + horizontal proximity vs vehicle heading)
 * 2. Impact Response (vehicle retains momentum; never hard-stops on hitting player/NPC)
 * 3. Damage Calculation (clamped, speed-scaled, per-target cooldown)
 * 4. Character Reaction (knockback push outside vehicle bounds so no clipping/trapping)
 */
export class VehicleImpactSystem {
  constructor(damageManager = null) {
    this._damageManager = damageManager;
    this._cooldowns = new Map();
    this._minImpactSpeed = 3.2;
    this._hitCooldownSec = 0.65;
    this._tmpFwd = new THREE.Vector3();
    this._tmpTo = new THREE.Vector3();
  }

  setDamageManager(dm) {
    this._damageManager = dm;
  }

  update(dt, vehicles, player, activeVehicle, npcManager) {
    // Tick cooldowns
    for (const [key, val] of this._cooldowns.entries()) {
      const next = val - dt;
      if (next <= 0) this._cooldowns.delete(key);
      else this._cooldowns.set(key, next);
    }

    for (const v of vehicles) {
      if (!v || v.destroyed) continue;
      const absSpeed = Math.abs(v.speed);
      if (absSpeed < this._minImpactSpeed) continue;

      this._tmpFwd.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
      const moveSign = v.speed >= 0 ? 1 : -1;

      // 1. Check Player (only when player is on foot)
      if (player && activeVehicle !== v && !activeVehicle) {
        this._checkEntityImpact({
          vehicle: v,
          absSpeed,
          moveSign,
          targetKey: `player_${v.id}`,
          pos: player.position,
          verticalClearance: player.position.y - v.position.y,
          onImpact: (damage, pushVec) => {
            this._damageManager?.applyDamage({
              targetType: 'player',
              baseDamage: damage,
              damageType: 'vehicle',
              sourcePos: v.position.clone()
            });
            player.applyImpactImpulse?.(pushVec);
            // Retain momentum: slight realistic slowdown only
            v.speed *= 0.9;
          }
        });
      }

      // 2. Check NPCs
      if (npcManager) {
        const npcs = npcManager.getAllNPCs?.() || [];
        for (const npc of npcs) {
          if (!npc || !npc.alive) continue;
          this._checkEntityImpact({
            vehicle: v,
            absSpeed,
            moveSign,
            targetKey: `npc_${npc.id}_${v.id}`,
            pos: npc.position,
            verticalClearance: npc.position.y - v.position.y,
            onImpact: (damage, pushVec) => {
              this._damageManager?.applyDamage({
                targetType: 'npc',
                targetId: npc.id,
                baseDamage: damage,
                bodyPart: 'torso',
                damageType: 'vehicle',
                sourcePos: v.position.clone()
              });
              npc.applyKnockback?.(pushVec);
              // Retain vehicle momentum
              v.speed *= 0.93;
            }
          });
        }
      }
    }
  }

  _checkEntityImpact({ vehicle, absSpeed, moveSign, targetKey, pos, verticalClearance, onImpact }) {
    // Player standing cleanly on top of hood/roof should NOT be hit as a frontal crash
    if (verticalClearance > 0.72) return;

    this._tmpTo.set(pos.x - vehicle.position.x, 0, pos.z - vehicle.position.z);
    const dist = this._tmpTo.length();
    if (dist > 2.45 || dist < 0.01) return;

    if (this._cooldowns.has(targetKey)) return;

    const dirToTarget = this._tmpTo.clone().divideScalar(dist);
    const align = dirToTarget.dot(this._tmpFwd) * moveSign;
    if (align < -0.25) return; // Behind moving bumper

    this._cooldowns.set(targetKey, this._hitCooldownSec);

    // Clamped gameplay damage proportional to speed
    const rawDamage = (absSpeed - 1.5) * 3.8;
    const damage = Math.round(THREE.MathUtils.clamp(rawDamage, 8, 68));

    // Lateral + forward push so target clears the bumper and never gets stuck inside
    const side = new THREE.Vector3(-this._tmpFwd.z, 0, this._tmpFwd.x);
    const sideSign = dirToTarget.dot(side) >= 0 ? 1 : -1;
    const pushVec = this._tmpFwd
      .clone()
      .multiplyScalar(moveSign * Math.min(10, absSpeed * 0.65))
      .addScaledVector(side, sideSign * 4.2);
    pushVec.y = Math.min(5.2, 2.2 + absSpeed * 0.14);

    onImpact(damage, pushVec);
  }
}
