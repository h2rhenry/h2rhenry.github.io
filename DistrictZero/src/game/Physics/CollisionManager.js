import { COLLISION_GROUPS, makeInteractionGroup } from '../Core/Config.js';

/**
 * Centralized Phase 4 collision helper ensuring Players, Vehicles, NPCs,
 * and World geometry share consistent Rapier collision groups and colliders.
 */
export class CollisionManager {
  constructor(physicsWorld) {
    this._physics = physicsWorld;
  }

  createVehicleCollider(position, halfExtents = { x: 1.02, y: 0.72, z: 2.2 }, yaw = 0) {
    const R = this._physics.rapier;
    const world = this._physics.world;
    const q = this._yawToQuat(yaw);

    const bodyDesc = R.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(position.x, position.y + halfExtents.y, position.z)
      .setRotation(q);
    const body = world.createRigidBody(bodyDesc);

    const colliderDesc = R.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z)
      .setCollisionGroups(
        makeInteractionGroup(
          COLLISION_GROUPS.VEHICLE,
          COLLISION_GROUPS.WORLD | COLLISION_GROUPS.PLAYER | COLLISION_GROUPS.NPC | COLLISION_GROUPS.VEHICLE
        )
      );
    const collider = world.createCollider(colliderDesc, body);
    return { body, collider, halfExtents };
  }

  createNPCCollider(position, halfHeight = 0.56, radius = 0.34) {
    const R = this._physics.rapier;
    const world = this._physics.world;
    const yCenter = position.y + halfHeight + radius;

    const bodyDesc = R.RigidBodyDesc.kinematicPositionBased().setTranslation(
      position.x,
      yCenter,
      position.z
    );
    const body = world.createRigidBody(bodyDesc);

    const colliderDesc = R.ColliderDesc.capsule(halfHeight, radius).setCollisionGroups(
      makeInteractionGroup(
        COLLISION_GROUPS.NPC,
        COLLISION_GROUPS.WORLD | COLLISION_GROUPS.PLAYER | COLLISION_GROUPS.VEHICLE
      )
    );
    const collider = world.createCollider(colliderDesc, body);
    return { body, collider, centerOffset: halfHeight + radius };
  }

  syncKinematicBody(body, position, yOffset = 0, yaw = null) {
    if (!body) return;
    body.setNextKinematicTranslation({
      x: position.x,
      y: position.y + yOffset,
      z: position.z
    });
    if (yaw !== null) {
      body.setNextKinematicRotation(this._yawToQuat(yaw));
    }
  }

  sampleGroundHeight(x, z, fallbackY = 0.16, excludeCollider = null) {
    const hit = this._physics.castRay(
      { x, y: 12, z },
      { x: 0, y: -1, z: 0 },
      18,
      excludeCollider,
      makeInteractionGroup(COLLISION_GROUPS.PLAYER, COLLISION_GROUPS.WORLD)
    );
    if (!hit) return fallbackY;
    return Math.max(0.0, 12 - hit.distance);
  }

  _yawToQuat(yaw) {
    const half = yaw * 0.5;
    return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
  }
}
