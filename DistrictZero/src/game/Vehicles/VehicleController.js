import * as THREE from 'three';
import { COLLISION_GROUPS, makeInteractionGroup } from '../Core/Config.js';
import { buildVehicleModel } from './VehicleModels.js';
import { VehicleDamage } from './VehicleDamage.js';

/**
 * Arcade-physics player-drivable vehicle controller with:
 * - Real Rapier kinematic collider synced 1:1 with the mesh
 * - Ground height clamping (never sinks through roads/terrain)
 * - World & vehicle collision guards
 * - Vehicle health, smoke, and destroyed wreck state
 * - Phase 8 live paint customization via setPaintColor(hex)
 */
export class VehicleController {
  constructor(cfg, scene, physicsWorld, collisionManager = null) {
    this.id = cfg.id;
    this.name = cfg.name;
    this.type = cfg.type || 'sedan';
    this.paintColor = cfg.bodyColor || '#2563eb';
    this.maxSpeed = cfg.maxSpeed || 26;
    this.reverseSpeed = cfg.reverseSpeed || 10;
    this.acceleration = cfg.acceleration || 16;
    this.braking = cfg.braking || 26;
    this.turnSpeed = cfg.turnSpeed || 2.3;

    this.speed = 0;
    this.yaw = cfg.rotationY || 0;
    this.occupied = false;

    const model = buildVehicleModel(this.paintColor, this.type);
    this.root = model.root;
    this._wheels = model.wheels;
    this._headlightMat = model.headlightMat;
    this._brakeMat = model.brakeMat;
    this._paintMat = model.paintMat;

    this.position = this.root.position;
    this.prevPosition = this.position.clone();
    this.lowerHalfExtents = { x: 1.02, y: 0.42, z: 2.2 };
    this.upperHalfExtents = { x: 0.92, y: 0.34, z: 1.05 };
    this.position.set(...cfg.position);
    this.root.rotation.y = this.yaw;

    this.root.traverse((obj) => {
      obj.userData.vehicleId = this.id;
      obj.userData.surfaceType = 'metal';
    });

    this._scene = scene;
    this._physicsWorld = physicsWorld;
    this._collision = collisionManager;
    this._forward = new THREE.Vector3();

    this.damage = new VehicleDamage(this.root, scene, cfg.maxHealth);
    this.colliderRef = this._collision
      ? this._collision.createVehicleCollider(this.position, { x: 1.02, y: 0.72, z: 2.2 }, this.yaw)
      : null;

    scene.add(this.root);
  }

  get destroyed() {
    return this.damage.destroyed;
  }

  setPaintColor(hex) {
    if (!hex || typeof hex !== 'string') return;
    this.paintColor = hex;
    if (this._paintMat) {
      this._paintMat.color.set(hex);
    }
  }

  setHeadlights(on) {
    if (this.destroyed) {
      this._headlightMat.emissiveIntensity = 0;
      return;
    }
    this._headlightMat.emissiveIntensity = on ? 1.8 : 0.25;
  }

  applyDamage(amount, hitPoint = null) {
    const res = this.damage.applyDamage(amount, hitPoint);
    if (res.destroyed) {
      this.speed = 0;
      this.setHeadlights(false);
    }
    return res;
  }

  update(dt, inputManager) {
    this.prevPosition.copy(this.position);
    let braking = false;

    if (this.occupied && !this.destroyed) {
      const move = inputManager.getMoveInput();
      if (move.forward > 0) {
        this.speed += this.acceleration * dt;
      } else if (move.forward < 0) {
        if (this.speed > 0.5) {
          this.speed -= this.braking * dt;
          braking = true;
        } else {
          this.speed -= this.acceleration * 0.65 * dt;
        }
      } else {
        this.speed *= Math.exp(-2.8 * dt);
        if (Math.abs(this.speed) < 0.08) this.speed = 0;
      }

      if (move.handbrake) {
        this.speed *= Math.exp(-8.5 * dt);
        braking = true;
      }

      this.speed = THREE.MathUtils.clamp(this.speed, -this.reverseSpeed, this.maxSpeed);

      if (Math.abs(this.speed) > 0.35) {
        const dirSign = this.speed >= 0 ? 1 : -1;
        const speedFactor = Math.min(1, Math.abs(this.speed) / 8.0);
        this.yaw += -move.right * this.turnSpeed * dirSign * speedFactor * dt;
      }
    } else {
      this.speed *= Math.exp(-4.0 * dt);
      if (Math.abs(this.speed) < 0.05) this.speed = 0;
    }

    this._brakeMat.emissiveIntensity = !this.destroyed && braking ? 2.2 : 0.2;

    if (Math.abs(this.speed) > 0.01) {
      this._forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      const stepDist = this.speed * dt;
      const rayDir = this.speed >= 0 ? this._forward : this._forward.clone().negate();

      // Prevent driving through buildings or other vehicles via Rapier raycast (excluding self)
      const probeOrigin = new THREE.Vector3(this.position.x, this.position.y + 0.85, this.position.z);
      const mask = makeInteractionGroup(
        COLLISION_GROUPS.VEHICLE,
        COLLISION_GROUPS.WORLD
      );
      const hit = this._physicsWorld.castRay(
        probeOrigin,
        rayDir,
        Math.abs(stepDist) + 2.45,
        this.colliderRef?.collider || null,
        mask
      );

      if (!hit || hit.distance > Math.abs(stepDist) + 2.3) {
        this.position.addScaledVector(this._forward, stepDist);
      } else {
        this.speed *= -0.18;
      }

      // Clamp inside city perimeter
      this.position.x = THREE.MathUtils.clamp(this.position.x, -112, 112);
      this.position.z = THREE.MathUtils.clamp(this.position.z, -112, 112);

      // Spin wheels
      for (const w of this._wheels) {
        w.rotation.x += stepDist / 0.36;
      }
    }

    // Ground height clamp so vehicle never sinks through terrain
    if (this._collision) {
      const groundY = this._collision.sampleGroundHeight(
        this.position.x,
        this.position.z,
        0.04,
        this.colliderRef?.collider || null
      );
      this.position.y = Math.max(0.02, groundY + 0.02);
      this._collision.syncKinematicBody(
        this.colliderRef?.body,
        this.position,
        this.colliderRef?.halfExtents.y ?? 0.72,
        this.yaw
      );
    }

    this.root.rotation.y = this.yaw;
    this.damage.update(dt);
  }

  getExitPosition() {
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const exit = this.position.clone().addScaledVector(side, 2.55);
    const groundY = this._collision
      ? this._collision.sampleGroundHeight(exit.x, exit.z, 0.16)
      : 0.16;
    exit.y = groundY + 0.05;
    return exit;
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
