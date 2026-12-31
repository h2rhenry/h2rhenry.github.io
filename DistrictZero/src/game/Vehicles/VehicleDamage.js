import * as THREE from 'three';
import combatConfig from '../../data/combatConfig.json';

/**
 * Handles vehicle health, sparks, rising engine smoke under smokeThreshold,
 * and charred un-drivable wreck state when destroyed (retaining its collider).
 */
export class VehicleDamage {
  constructor(root, scene, maxHealth = null) {
    this._root = root;
    this._scene = scene;
    const cfg = combatConfig.vehicleDamage || {};
    this.maxHealth = maxHealth ?? cfg.defaultMaxHealth ?? 240;
    this.health = this.maxHealth;
    this.smokeThreshold = cfg.smokeThreshold ?? 0.45;
    this.destroyed = false;

    this._smokeParticles = [];
    this._sparkParticles = [];
    this._smokeTimer = 0;

    this._smokeGeo = new THREE.SphereGeometry(0.28, 7, 7);
    this._smokeMat = new THREE.MeshBasicMaterial({
      color: '#475569',
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    this._wreckSmokeMat = new THREE.MeshBasicMaterial({
      color: '#1e293b',
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    this._sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    this._sparkMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  }

  get ratio() {
    return this.maxHealth > 0 ? this.health / this.maxHealth : 0;
  }

  applyDamage(amount, hitPoint = null) {
    if (this.destroyed || amount <= 0) {
      return { health: this.health, maxHealth: this.maxHealth, destroyed: this.destroyed };
    }

    this.health = Math.max(0, this.health - amount);
    if (hitPoint) {
      this._spawnSparks(hitPoint);
    }

    if (this.health <= 0 && !this.destroyed) {
      this.destroyed = true;
      this._applyWreckVisuals();
      this._spawnSparks(this._root.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 10);
    }

    return { health: this.health, maxHealth: this.maxHealth, destroyed: this.destroyed };
  }

  _applyWreckVisuals() {
    this._root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if (obj.material.color) {
        obj.material = obj.material.clone();
        obj.material.color.multiplyScalar(0.28);
      }
      if (obj.material.emissiveIntensity !== undefined) {
        obj.material.emissiveIntensity = 0;
      }
    });
  }

  _spawnSparks(origin, count = 4) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this._sparkGeo, this._sparkMat);
      m.position.copy(origin);
      m.userData.ignoreRaycast = true;
      this._scene.add(m);
      this._sparkParticles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          2.0 + Math.random() * 4.0,
          (Math.random() - 0.5) * 6
        ),
        life: 0.25 + Math.random() * 0.2
      });
    }
  }

  _spawnSmoke() {
    const hoodOffset = new THREE.Vector3(0, 1.1, 1.35).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this._root.rotation.y
    );
    const mat = this.destroyed ? this._wreckSmokeMat : this._smokeMat;
    const m = new THREE.Mesh(this._smokeGeo, mat);
    m.position.copy(this._root.position).add(hoodOffset);
    m.position.x += (Math.random() - 0.5) * 0.35;
    m.position.z += (Math.random() - 0.5) * 0.35;
    m.userData.ignoreRaycast = true;
    this._scene.add(m);
    this._smokeParticles.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.8 + Math.random() * 1.1, (Math.random() - 0.5) * 0.5),
      age: 0,
      maxAge: this.destroyed ? 2.4 : 1.5
    });
  }

  update(dt) {
    const shouldSmoke = this.destroyed || this.ratio <= this.smokeThreshold;
    if (shouldSmoke) {
      this._smokeTimer -= dt;
      if (this._smokeTimer <= 0) {
        this._spawnSmoke();
        this._smokeTimer = this.destroyed ? 0.16 : 0.28;
      }
    }

    for (let i = this._smokeParticles.length - 1; i >= 0; i--) {
      const p = this._smokeParticles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this._scene.remove(p.mesh);
        this._smokeParticles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      const s = 0.7 + (p.age / p.maxAge) * 2.1;
      p.mesh.scale.setScalar(s);
    }

    for (let i = this._sparkParticles.length - 1; i >= 0; i--) {
      const s = this._sparkParticles[i];
      s.life -= dt;
      if (s.life <= 0) {
        this._scene.remove(s.mesh);
        this._sparkParticles.splice(i, 1);
        continue;
      }
      s.vel.y -= 12 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
    }
  }

  restoreState(health, destroyed) {
    this.health = THREE.MathUtils.clamp(health ?? this.maxHealth, 0, this.maxHealth);
    if (destroyed && !this.destroyed) {
      this.destroyed = true;
      this._applyWreckVisuals();
    }
  }

  dispose() {
    for (const p of this._smokeParticles) this._scene.remove(p.mesh);
    for (const s of this._sparkParticles) this._scene.remove(s.mesh);
    this._smokeParticles = [];
    this._sparkParticles = [];
    this._smokeGeo.dispose();
    this._smokeMat.dispose();
    this._wreckSmokeMat.dispose();
    this._sparkGeo.dispose();
    this._sparkMat.dispose();
  }
}
