import * as THREE from 'three';
import { buildVehicleModel } from './VehicleModels.js';
import { VehicleDamage } from './VehicleDamage.js';

/**
 * AI traffic vehicle following a lane route, stopping at red traffic lights,
 * yielding to player/other traffic, synced with a real Rapier kinematic collider
 * and VehicleDamage wreck state.
 */
export class VehicleAI {
  constructor(routeCfg, scene, physicsWorld = null, collisionManager = null) {
    this.id = routeCfg.id;
    this.baseSpeed = routeCfg.speed || 9.0;
    this.speed = this.baseSpeed;
    this.points = routeCfg.points.map(([x, z]) => new THREE.Vector3(x, 0.05, z));
    this._ptIndex = 1;
    this._scene = scene;
    this._physicsWorld = physicsWorld;
    this._collision = collisionManager;

    const model = buildVehicleModel(routeCfg.color || '#dc2626');
    this.root = model.root;
    this._wheels = model.wheels;
    this._headlightMat = model.headlightMat;
    this._brakeMat = model.brakeMat;

    this.position = this.root.position;
    this.prevPosition = this.position.clone();
    this.lowerHalfExtents = { x: 1.02, y: 0.42, z: 2.2 };
    this.upperHalfExtents = { x: 0.92, y: 0.34, z: 1.05 };
    this.position.copy(this.points[0]);
    this.yaw = 0;

    this.root.traverse((obj) => {
      obj.userData.vehicleId = this.id;
      obj.userData.surfaceType = 'metal';
    });

    this.damage = new VehicleDamage(this.root, scene, routeCfg.maxHealth);
    this.colliderRef = this._collision
      ? this._collision.createVehicleCollider(this.position, { x: 1.02, y: 0.72, z: 2.2 }, this.yaw)
      : null;

    scene.add(this.root);
  }

  get destroyed() {
    return this.damage.destroyed;
  }

  setHeadlights(on) {
    if (this.destroyed) {
      this._headlightMat.emissiveIntensity = 0;
      return;
    }
    this._headlightMat.emissiveIntensity = on ? 1.5 : 0.2;
  }

  applyDamage(amount, hitPoint = null) {
    const res = this.damage.applyDamage(amount, hitPoint);
    if (res.destroyed) {
      this.speed = 0;
      this.setHeadlights(false);
    }
    return res;
  }

  update(dt, trafficLightState, playerPos, otherVehicles = []) {
    this.prevPosition.copy(this.position);
    if (this.destroyed) {
      this.damage.update(dt);
      this.syncColliderImmediate();
      return;
    }

    const target = this.points[this._ptIndex];
    const dir = target.clone().sub(this.position);
    dir.y = 0;
    const dist = dir.length();

    if (dist < 1.5) {
      this.position.copy(this.points[0]);
      this._ptIndex = 1 % this.points.length;
      this.syncColliderImmediate();
      return;
    }

    dir.divideScalar(dist);
    this.yaw = Math.atan2(dir.x, dir.z);
    this.root.rotation.y = this.yaw;

    let shouldStop = false;
    const isNS = Math.abs(dir.z) > Math.abs(dir.x);
    if (trafficLightState) {
      if (isNS && !trafficLightState.nsGo && Math.abs(this.position.z) < 16 && Math.abs(this.position.z) > 8.5) {
        shouldStop = Math.sign(dir.z) === -Math.sign(this.position.z);
      } else if (!isNS && trafficLightState.nsGo && Math.abs(this.position.x) < 16 && Math.abs(this.position.x) > 8.5) {
        shouldStop = Math.sign(dir.x) === -Math.sign(this.position.x);
      }
    }

    // Yield to player
    const toPlayer = playerPos.clone().sub(this.position);
    toPlayer.y = 0;
    const pDist = toPlayer.length();
    if (pDist < 7.5 && pDist > 0.01 && toPlayer.divideScalar(pDist).dot(dir) > 0.72) {
      shouldStop = true;
    }

    // Yield to other vehicles ahead
    if (!shouldStop) {
      for (const other of otherVehicles) {
        if (!other || other === this) continue;
        const toOther = other.position.clone().sub(this.position);
        toOther.y = 0;
        const oDist = toOther.length();
        if (oDist < 7.2 && oDist > 0.01 && toOther.divideScalar(oDist).dot(dir) > 0.75) {
          shouldStop = true;
          break;
        }
      }
    }

    const desiredSpeed = shouldStop ? 0 : this.baseSpeed;
    this.speed += (desiredSpeed - this.speed) * (1 - Math.exp(-5.0 * dt));
    this._brakeMat.emissiveIntensity = shouldStop ? 2.0 : 0.2;

    const step = this.speed * dt;
    this.position.addScaledVector(dir, step);

    if (this._collision) {
      const groundY = this._collision.sampleGroundHeight(
        this.position.x,
        this.position.z,
        0.04,
        this.colliderRef?.collider || null
      );
      this.position.y = Math.max(0.02, groundY + 0.02);
    }

    this.syncColliderImmediate();
    for (const w of this._wheels) {
      w.rotation.x += step / 0.36;
    }
    this.damage.update(dt);
  }

  syncColliderImmediate() {
    if (this._collision && this.colliderRef?.body) {
      this._collision.syncKinematicBody(
        this.colliderRef.body,
        this.position,
        this.colliderRef.halfExtents.y,
        this.yaw
      );
    }
  }

  dispose() {
    this.damage.dispose();
    if (this.colliderRef?.body && this._physicsWorld?.world) {
      this._physicsWorld.world.removeRigidBody(this.colliderRef.body);
      this.colliderRef = null;
    }
    this._scene.remove(this.root);
  }
}
