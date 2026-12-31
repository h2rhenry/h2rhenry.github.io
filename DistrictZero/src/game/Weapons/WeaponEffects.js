import * as THREE from 'three';
import { ObjectPool } from '../Core/ObjectPool.js';

/**
 * Handles muzzle flash glow/sprite and pooled tracer streaks with automatic lifecycle cleanup.
 */
export class WeaponEffects {
  constructor(scene) {
    this._scene = scene;

    // Brief muzzle light
    this._flashLight = new THREE.PointLight('#ffcf78', 0, 7.5, 2.0);
    this._scene.add(this._flashLight);
    this._flashTimer = 0;

    // Muzzle flash star geometry (reused across shots)
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#ffdf8e',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this._flashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), flashMat);
    this._flashMesh.scale.set(1.0, 1.0, 2.2);
    this._flashMesh.visible = false;
    this._scene.add(this._flashMesh);

    // Pooled tracer lines
    this._activeTracers = [];
    this._tracerPool = new ObjectPool(
      () => {
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(),
          new THREE.Vector3(0, 0, -1)
        ]);
        const mat = new THREE.LineBasicMaterial({
          color: '#ffd180',
          transparent: true,
          opacity: 0.9
        });
        const line = new THREE.Line(geo, mat);
        line.visible = false;
        line.frustumCulled = false;
        this._scene.add(line);
        return { line, life: 0, maxLife: 0.065 };
      },
      (item) => {
        item.line.visible = false;
        item.life = 0;
      },
      12
    );
  }

  triggerMuzzleFlash(muzzleWorldPos, cameraQuat, scale = 1.0) {
    this._flashMesh.position.copy(muzzleWorldPos);
    this._flashMesh.quaternion.copy(cameraQuat);
    this._flashMesh.rotateZ(Math.random() * Math.PI);
    this._flashMesh.scale.set(scale, scale, scale * 2.2);
    this._flashMesh.material.opacity = 0.95;
    this._flashMesh.visible = true;

    this._flashLight.position.copy(muzzleWorldPos);
    this._flashLight.intensity = 4.2 * scale;
    this._flashTimer = 0.055;
  }

  spawnTracer(startPos, endPos, colorHex = '#ffd180') {
    const tracer = this._tracerPool.acquire();
    const posAttr = tracer.line.geometry.attributes.position;
    posAttr.setXYZ(0, startPos.x, startPos.y, startPos.z);
    posAttr.setXYZ(1, endPos.x, endPos.y, endPos.z);
    posAttr.needsUpdate = true;

    tracer.line.material.color.set(colorHex);
    tracer.line.material.opacity = 0.85;
    tracer.maxLife = 0.06;
    tracer.life = tracer.maxLife;
    tracer.line.visible = true;
    this._activeTracers.push(tracer);
  }

  update(dt) {
    if (this._flashTimer > 0) {
      this._flashTimer -= dt;
      const ratio = Math.max(0, this._flashTimer / 0.055);
      this._flashLight.intensity = 4.2 * ratio;
      this._flashMesh.material.opacity = ratio;
      if (this._flashTimer <= 0) {
        this._flashMesh.visible = false;
        this._flashLight.intensity = 0;
      }
    }

    for (let i = this._activeTracers.length - 1; i >= 0; i -= 1) {
      const tr = this._activeTracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this._activeTracers.splice(i, 1);
        this._tracerPool.release(tr);
      } else {
        tr.line.material.opacity = (tr.life / tr.maxLife) * 0.85;
      }
    }
  }

  dispose() {
    this._flashMesh.geometry.dispose();
    this._flashMesh.material.dispose();
    this._scene.remove(this._flashMesh);
    this._scene.remove(this._flashLight);
    this._tracerPool.releaseAll();
  }
}
