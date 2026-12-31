import * as THREE from 'three';

/**
 * Toggleable wireframe collision debugger (OFF by default).
 * Shows player capsule, vehicle colliders, and grounded status.
 */
export class CollisionDebugRenderer {
  constructor(scene) {
    this._scene = scene;
    this.enabled = false;
    this._group = new THREE.Group();
    this._group.name = 'collision_debug_group';
    this._group.visible = false;
    this._group.userData.ignoreRaycast = true;
    this._scene.add(this._group);

    this._playerMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.35, 1.1, 4, 8),
      new THREE.MeshBasicMaterial({ color: '#22c55e', wireframe: true, depthTest: false })
    );
    this._playerMesh.userData.ignoreRaycast = true;
    this._group.add(this._playerMesh);

    this._vehicleBoxes = [];
    this._matVeh = new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, depthTest: false });
    this._matVehCab = new THREE.MeshBasicMaterial({ color: '#f59e0b', wireframe: true, depthTest: false });
    this._boxGeo = new THREE.BoxGeometry(1, 1, 1);
  }

  toggle() {
    this.enabled = !this.enabled;
    this._group.visible = this.enabled;
    return this.enabled;
  }

  update(player, vehicles = []) {
    if (!this.enabled) return;

    if (player) {
      this._playerMesh.position.set(
        player.position.x,
        player.position.y + 0.9,
        player.position.z
      );
      this._playerMesh.material.color.set(player.grounded ? '#22c55e' : '#ef4444');
    }

    // Ensure enough pooled wireframe boxes (2 per vehicle: lower chassis + cabin roof)
    const needed = vehicles.length * 2;
    while (this._vehicleBoxes.length < needed) {
      const m = new THREE.Mesh(this._boxGeo, this._matVeh);
      m.userData.ignoreRaycast = true;
      this._group.add(m);
      this._vehicleBoxes.push(m);
    }

    for (let i = 0; i < this._vehicleBoxes.length; i++) {
      this._vehicleBoxes[i].visible = i < needed;
    }

    vehicles.forEach((v, idx) => {
      const lower = this._vehicleBoxes[idx * 2];
      const upper = this._vehicleBoxes[idx * 2 + 1];
      const lowerExt = v.lowerHalfExtents || { x: 1.02, y: 0.42, z: 2.2 };
      const upperExt = v.upperHalfExtents || { x: 0.92, y: 0.34, z: 1.05 };

      lower.material = this._matVeh;
      lower.position.set(v.position.x, v.position.y + lowerExt.y, v.position.z);
      lower.rotation.set(0, v.yaw, 0);
      lower.scale.set(lowerExt.x * 2, lowerExt.y * 2, lowerExt.z * 2);

      const cabOffsetZ = -0.15;
      const ox = Math.sin(v.yaw) * cabOffsetZ;
      const oz = Math.cos(v.yaw) * cabOffsetZ;
      upper.material = this._matVehCab;
      upper.position.set(
        v.position.x + ox,
        v.position.y + lowerExt.y * 2 + upperExt.y,
        v.position.z + oz
      );
      upper.rotation.set(0, v.yaw, 0);
      upper.scale.set(upperExt.x * 2, upperExt.y * 2, upperExt.z * 2);
    });
  }

  dispose() {
    this._boxGeo.dispose();
    this._matVeh.dispose();
    this._matVehCab.dispose();
    this._playerMesh.geometry.dispose();
    this._playerMesh.material.dispose();
    this._scene.remove(this._group);
  }
}
