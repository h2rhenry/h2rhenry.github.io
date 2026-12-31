import RAPIER from '@dimforge/rapier3d-compat';
import { COLLISION_GROUPS, makeInteractionGroup } from './../Core/Config.js';

/**
 * Wrapper around @dimforge/rapier3d-compat providing clean collider builders,
 * kinematic character controller helpers, and raycasting for camera/combat.
 */
export class PhysicsWorld {
  constructor() {
    this.rapier = RAPIER;
    this.world = null;
    this._controllers = [];
  }

  async init(gravityY = -24.0) {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: gravityY, z: 0 });
  }

  step() {
    if (!this.world) return;
    this.world.step();
  }

  createFixedBox(position, halfExtents, rotationQuat = null, group = COLLISION_GROUPS.WORLD) {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
      position.x,
      position.y,
      position.z
    );
    if (rotationQuat) {
      bodyDesc.setRotation(rotationQuat);
    }

    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(
      halfExtents.x,
      halfExtents.y,
      halfExtents.z
    ).setCollisionGroups(makeInteractionGroup(group, COLLISION_GROUPS.ALL));

    const collider = this.world.createCollider(colliderDesc, body);
    return { body, collider };
  }

  createKinematicCapsule(position, halfHeight, radius, group = COLLISION_GROUPS.PLAYER) {
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      position.x,
      position.y,
      position.z
    );
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.capsule(halfHeight, radius).setCollisionGroups(
      makeInteractionGroup(group, COLLISION_GROUPS.WORLD | COLLISION_GROUPS.VEHICLE | COLLISION_GROUPS.NPC)
    );
    const collider = this.world.createCollider(colliderDesc, body);
    return { body, collider };
  }

  createCharacterController({ offset = 0.04, stepHeight = 0.32, maxSlopeDeg = 45 } = {}) {
    const controller = this.world.createCharacterController(offset);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.enableAutostep(stepHeight, 0.2, true);
    controller.enableSnapToGround(0.35);
    controller.setMaxSlopeClimbAngle((maxSlopeDeg * Math.PI) / 180);
    controller.setMinSlopeSlideAngle(((maxSlopeDeg + 5) * Math.PI) / 180);
    controller.setApplyImpulsesToDynamicBodies(true);
    this._controllers.push(controller);
    return controller;
  }

  removeRigidBody(body) {
    if (!this.world || !body) return;
    this.world.removeRigidBody(body);
  }

  /**
   * Casts a ray against world colliders (excluding optional collider handle).
   * Returns hit distance and normal or null.
   */
  castRay(origin, direction, maxDistance, excludeCollider = null, filterGroups = null) {
    const ray = new RAPIER.Ray(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: direction.x, y: direction.y, z: direction.z }
    );

    const groups = filterGroups ?? makeInteractionGroup(COLLISION_GROUPS.PLAYER, COLLISION_GROUPS.WORLD);
    const hit = this.world.castRayAndGetNormal(
      ray,
      maxDistance,
      true,
      undefined,
      groups,
      excludeCollider ?? undefined
    );

    if (!hit) return null;
    return {
      distance: hit.timeOfImpact,
      normal: hit.normal,
      collider: hit.collider
    };
  }

  dispose() {
    if (this.world) {
      for (const ctrl of this._controllers) {
        this.world.removeCharacterController(ctrl);
      }
      this._controllers = [];
      this.world.free();
      this.world = null;
    }
  }
}
