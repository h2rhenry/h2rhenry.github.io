import * as THREE from 'three';
import destructionConfig from '../../data/destructionConfig.json';

/**
 * Lightweight pooled debris manager with bounded count, gravity,
 * ground bounce clamped to street level, and automatic lifetime cleanup.
 */
export class DebrisManager {
  constructor(scene) {
    this._scene = scene;
    this._maxActive = destructionConfig.maxActiveDebris ?? 90;
    this._active = [];
    this._geo = new THREE.BoxGeometry(0.16, 0.12, 0.16);
  }

  spawnBurst(origin, color = '#94a3b8', count = 6, lifetimeSec = 10) {
    for (let i = 0; i < count; i++) {
      if (this._active.length >= this._maxActive) {
        const oldest = this._active.shift();
        this._scene.remove(oldest.mesh);
        oldest.mesh.material.dispose();
      }
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.65,
        metalness: 0.15
      });
      const mesh = new THREE.Mesh(this._geo, mat);
      mesh.position.copy(origin);
      mesh.position.x += (Math.random() - 0.5) * 0.4;
      mesh.position.y += Math.random() * 0.5;
      mesh.position.z += (Math.random() - 0.5) * 0.4;
      const scale = 0.6 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      mesh.castShadow = false;
      mesh.userData.ignoreRaycast = true;
      this._scene.add(mesh);

      this._active.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6.5,
          2.2 + Math.random() * 4.5,
          (Math.random() - 0.5) * 6.5
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9
        ),
        age: 0,
        maxAge: lifetimeSec
      });
    }
  }

  get activeCount() {
    return this._active.length;
  }

  update(dt) {
    for (let i = this._active.length - 1; i >= 0; i--) {
      const p = this._active[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this._scene.remove(p.mesh);
        p.mesh.material.dispose();
        this._active.splice(i, 1);
        continue;
      }

      if (p.mesh.position.y > 0.2 || p.vel.y > 0) {
        p.vel.y -= 16 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;

        if (p.mesh.position.y < 0.2) {
          p.mesh.position.y = 0.2;
          p.vel.y *= -0.3;
          p.vel.x *= 0.6;
          p.vel.z *= 0.6;
          p.rotVel.multiplyScalar(0.5);
        }
      }
    }
  }

  dispose() {
    for (const p of this._active) {
      this._scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this._active = [];
    this._geo.dispose();
  }
}
