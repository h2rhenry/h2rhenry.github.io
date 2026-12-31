import * as THREE from 'three';
import { ObjectPool } from '../Core/ObjectPool.js';

const SURFACE_COLORS = {
  metal: '#ffd166',
  concrete: '#cbd5e1',
  dirt: '#9c7a54',
  npc: '#ef4444'
};

/**
 * Pooled impact particles & ring-buffered bullet decals per surface type.
 * Ensures zero unbounded allocations during automatic AKM gunfire.
 */
export class ImpactManager {
  constructor(scene) {
    this._scene = scene;
    this._activeParticles = [];
    this._decalRing = [];
    this._maxDecals = 48;

    this._particleGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    this._particlePool = new ObjectPool(
      () => {
        const mat = new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.9 });
        const mesh = new THREE.Mesh(this._particleGeo, mat);
        mesh.visible = false;
        mesh.userData.ignoreRaycast = true;
        this._scene.add(mesh);
        return {
          mesh,
          velocity: new THREE.Vector3(),
          life: 0,
          maxLife: 0.35
        };
      },
      (item) => {
        item.mesh.visible = false;
        item.life = 0;
      },
      48
    );

    this._decalGeo = new THREE.CircleGeometry(0.065, 8);
    this._decalMat = new THREE.MeshBasicMaterial({
      color: '#1e242b',
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    this._up = new THREE.Vector3(0, 0, 1);
  }

  spawnImpact(point, normal, surfaceType = 'concrete') {
    const colorHex = SURFACE_COLORS[surfaceType] || SURFACE_COLORS.concrete;
    const count = surfaceType === 'metal' ? 7 : 5;

    for (let i = 0; i < count; i += 1) {
      const p = this._particlePool.acquire();
      p.mesh.position.copy(point).addScaledVector(normal, 0.04);
      p.mesh.material.color.set(colorHex);
      p.mesh.material.opacity = 0.95;
      p.mesh.scale.setScalar(0.6 + Math.random() * 0.8);
      p.mesh.visible = true;

      const spread = surfaceType === 'metal' ? 4.2 : 2.6;
      p.velocity
        .copy(normal)
        .multiplyScalar(1.8 + Math.random() * 2.2)
        .add(new THREE.Vector3(
          (Math.random() - 0.5) * spread,
          Math.random() * spread * 0.7,
          (Math.random() - 0.5) * spread
        ));
      p.maxLife = surfaceType === 'metal' ? 0.22 + Math.random() * 0.14 : 0.32 + Math.random() * 0.18;
      p.life = p.maxLife;
      this._activeParticles.push(p);
    }

    // Place small surface decal (skip on moving NPCs)
    if (surfaceType !== 'npc') {
      this._placeDecal(point, normal);
    }
  }

  _placeDecal(point, normal) {
    let decal;
    if (this._decalRing.length < this._maxDecals) {
      decal = new THREE.Mesh(this._decalGeo, this._decalMat);
      decal.userData.ignoreRaycast = true;
      this._scene.add(decal);
    } else {
      decal = this._decalRing.shift();
    }
    decal.position.copy(point).addScaledVector(normal, 0.015);
    decal.quaternion.setFromUnitVectors(this._up, normal);
    this._decalRing.push(decal);
  }

  update(dt) {
    for (let i = this._activeParticles.length - 1; i >= 0; i -= 1) {
      const p = this._activeParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._activeParticles.splice(i, 1);
        this._particlePool.release(p);
      } else {
        p.velocity.y -= 9.8 * dt;
        p.mesh.position.addScaledVector(p.velocity, dt);
        p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
      }
    }
  }

  dispose() {
    this._particlePool.releaseAll();
    this._particleGeo.dispose();
    for (const d of this._decalRing) {
      this._scene.remove(d);
    }
    this._decalRing = [];
    this._decalGeo.dispose();
    this._decalMat.dispose();
  }
}
