import * as THREE from 'three';

/**
 * Lightweight articulated ragdoll-style fall & corpse lifecycle manager.
 * Provides convincing limb-tumble death reactions clamped to ground height
 * without risking unstable multi-constraint physics explosions in WebGL.
 */
export class RagdollManager {
  constructor(collisionManager = null) {
    this._collision = collisionManager;
    this._active = [];
    this._tmpDir = new THREE.Vector3();
  }

  triggerDeath(npc, hitDirection = null, bodyPart = 'torso') {
    if (!npc || npc._ragdollActive) return;
    npc._ragdollActive = true;

    const dir = hitDirection ? this._tmpDir.copy(hitDirection).setY(0).normalize() : new THREE.Vector3(0, 0, -1);
    const force = bodyPart === 'head' ? 2.6 : 1.7;
    const groundY = this._collision
      ? this._collision.sampleGroundHeight(npc.group.position.x, npc.group.position.z, 0.16)
      : 0.16;

    this._active.push({
      npc,
      elapsed: 0,
      duration: 0.72,
      startPos: npc.group.position.clone(),
      vel: new THREE.Vector3(dir.x * force, 0.5, dir.z * force),
      groundY,
      fallSign: Math.random() > 0.5 ? 1 : -1,
      twist: (Math.random() - 0.5) * 0.65,
      settled: false,
      corpseAge: 0
    });
  }

  update(dt, corpseLifetimeSec = 150) {
    const expired = [];

    for (let i = this._active.length - 1; i >= 0; i--) {
      const entry = this._active[i];
      const { npc } = entry;
      if (!npc || npc.removed) {
        this._active.splice(i, 1);
        continue;
      }

      if (!entry.settled) {
        entry.elapsed += dt;
        const t = Math.min(1, entry.elapsed / entry.duration);
        const ease = 1 - Math.pow(1 - t, 3);

        // Apply damped horizontal impulse and gravity drop
        const drag = Math.exp(-entry.elapsed * 4.5);
        npc.group.position.x += entry.vel.x * drag * dt;
        npc.group.position.z += entry.vel.z * drag * dt;
        npc.group.position.y = THREE.MathUtils.lerp(entry.startPos.y, entry.groundY + 0.14, ease);

        // Pitch body backward/forward with slight twist
        npc.group.rotation.x = ease * (Math.PI * 0.48) * entry.fallSign;
        npc.group.rotation.z = ease * entry.twist * 0.5;

        // Relax limbs into slumped pose
        if (npc.parts) {
          if (npc.parts.leftArm) {
            npc.parts.leftArm.rotation.x = THREE.MathUtils.lerp(npc.parts.leftArm.rotation.x, -1.1, dt * 6);
            npc.parts.leftArm.rotation.z = THREE.MathUtils.lerp(npc.parts.leftArm.rotation.z, 0.45, dt * 6);
          }
          if (npc.parts.rightArm) {
            npc.parts.rightArm.rotation.x = THREE.MathUtils.lerp(npc.parts.rightArm.rotation.x, -0.8, dt * 6);
            npc.parts.rightArm.rotation.z = THREE.MathUtils.lerp(npc.parts.rightArm.rotation.z, -0.45, dt * 6);
          }
          if (npc.parts.leftLeg) {
            npc.parts.leftLeg.rotation.x = THREE.MathUtils.lerp(npc.parts.leftLeg.rotation.x, 0.25, dt * 6);
          }
          if (npc.parts.rightLeg) {
            npc.parts.rightLeg.rotation.x = THREE.MathUtils.lerp(npc.parts.rightLeg.rotation.x, -0.22, dt * 6);
          }
        }

        if (t >= 1) {
          entry.settled = true;
        }
      } else {
        entry.corpseAge += dt;
        if (entry.corpseAge >= corpseLifetimeSec) {
          expired.push(npc);
          this._active.splice(i, 1);
        }
      }
    }

    return expired;
  }

  removeForNpc(npc) {
    for (let i = this._active.length - 1; i >= 0; i--) {
      if (this._active[i].npc === npc) {
        this._active.splice(i, 1);
      }
    }
  }
}
