import * as THREE from 'three';

/**
 * Smooth arcade follow camera for driving with speed-based FOV and wall clearance.
 */
export class VehicleCamera {
  constructor(camera) {
    this._camera = camera;
    this._currentPos = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();
  }

  snapBehind(vehicle) {
    const back = new THREE.Vector3(-Math.sin(vehicle.yaw), 0, -Math.cos(vehicle.yaw));
    this._currentPos.copy(vehicle.position).addScaledVector(back, 8.2);
    this._currentPos.y += 3.4;
  }

  update(dt, vehicle) {
    const back = new THREE.Vector3(-Math.sin(vehicle.yaw), 0, -Math.cos(vehicle.yaw));
    const speedFactor = Math.min(1, Math.abs(vehicle.speed) / vehicle.maxSpeed);

    const dist = 7.8 + speedFactor * 1.6;
    this._desiredPos.copy(vehicle.position).addScaledVector(back, dist);
    this._desiredPos.y = Math.max(1.2, vehicle.position.y + 3.25 + speedFactor * 0.45);

    const blend = 1 - Math.exp(-7.5 * dt);
    this._currentPos.lerp(this._desiredPos, blend);
    this._camera.position.copy(this._currentPos);

    this._lookTarget.copy(vehicle.position);
    this._lookTarget.y += 1.25;
    this._camera.lookAt(this._lookTarget);

    const targetFov = 62 + speedFactor * 14;
    if (Math.abs(this._camera.fov - targetFov) > 0.1) {
      this._camera.fov += (targetFov - this._camera.fov) * (1 - Math.exp(-6 * dt));
      this._camera.updateProjectionMatrix();
    }
  }
}
