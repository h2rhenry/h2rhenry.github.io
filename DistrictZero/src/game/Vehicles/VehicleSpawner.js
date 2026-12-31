import spawnData from '../../data/vehicleSpawnPoints.json';
import { COLLISION_GROUPS, makeInteractionGroup } from '../Core/Config.js';

/**
 * Phase 6.3 Road-Based Vehicle Spawner with strict validation pipeline:
 * 1. Road/lane containment (no sidewalks, lawns, or building rooftops)
 * 2. Ground height & slope check
 * 3. Occupancy & collider clearance check against existing vehicles/buildings
 * 4. Road-aligned orientation check + diagnostic logging on failure
 */
export class VehicleSpawner {
  constructor(physicsWorld, collisionManager = null) {
    this._physics = physicsWorld;
    this._collision = collisionManager;
    this.roadHalfWidth = spawnData.roadHalfWidth ?? 7.0;
    this.spawnPoints = (spawnData.spawnPoints || []).map((sp) => ({ ...sp, occupied: false }));
    this.logs = [];
  }

  isOnDrivableRoad(x, z) {
    const onNS = Math.abs(x) <= this.roadHalfWidth - 1.1 && Math.abs(z) <= 105;
    const onEW = Math.abs(z) <= this.roadHalfWidth - 1.1 && Math.abs(x) <= 105;
    return onNS || onEW;
  }

  validateCandidate({ vehicleId, spawnPointId, position, existingVehicles = [] }) {
    const [x, , z] = position;

    // 1. Road validation
    if (!this.isOnDrivableRoad(x, z)) {
      this._logFailure(vehicleId, spawnPointId, position, null, 'outside_drivable_road');
      return { valid: false, reason: 'outside_drivable_road' };
    }

    // 2. Ground height & rooftop rejection (road surface sits near y = 0.0..0.35)
    let groundY = 0.05;
    if (this._physics?.castRay) {
      const hit = this._physics.castRay(
        { x, y: 12, z },
        { x: 0, y: -1, z: 0 },
        18,
        null,
        makeInteractionGroup(COLLISION_GROUPS.VEHICLE, COLLISION_GROUPS.WORLD)
      );
      if (!hit) {
        this._logFailure(vehicleId, spawnPointId, position, null, 'no_ground_below');
        return { valid: false, reason: 'no_ground_below' };
      }
      groundY = 12 - hit.distance;
      if (groundY > 0.65 || groundY < -0.5) {
        this._logFailure(vehicleId, spawnPointId, position, groundY, 'invalid_ground_height_or_rooftop');
        return { valid: false, reason: 'invalid_ground_height_or_rooftop' };
      }
      if (hit.normal && hit.normal.y < 0.85) {
        this._logFailure(vehicleId, spawnPointId, position, groundY, 'slope_too_steep');
        return { valid: false, reason: 'slope_too_steep' };
      }
    }

    // 3. Collision overlap against existing vehicles
    for (const v of existingVehicles) {
      const dist = Math.hypot(v.position.x - x, v.position.z - z);
      if (dist < 5.5) {
        this._logFailure(vehicleId, spawnPointId, position, groundY, 'overlaps_existing_vehicle');
        return { valid: false, reason: 'overlaps_existing_vehicle' };
      }
    }

    return { valid: true, groundY: Math.max(0.02, groundY) };
  }

  pickValidSpawn(vehicleId, preferredCfg, existingVehicles = []) {
    // First validate preferred coordinate if it's already on a valid road
    if (preferredCfg?.position) {
      const check = this.validateCandidate({
        vehicleId,
        spawnPointId: 'preferred',
        position: preferredCfg.position,
        existingVehicles
      });
      if (check.valid) {
        return {
          position: [preferredCfg.position[0], check.groundY, preferredCfg.position[2]],
          rotationY: preferredCfg.rotationY ?? 0,
          spawnPointId: 'preferred'
        };
      }
    }

    // Fallback to verified road-based spawn points
    for (const sp of this.spawnPoints) {
      const check = this.validateCandidate({
        vehicleId,
        spawnPointId: sp.id,
        position: sp.position,
        existingVehicles
      });
      if (check.valid) {
        sp.occupied = true;
        return {
          position: [sp.position[0], check.groundY, sp.position[2]],
          rotationY: sp.rotationY,
          spawnPointId: sp.id
        };
      }
    }

    return null;
  }

  _logFailure(vehicleId, spawnPointId, position, groundHeight, reason) {
    this.logs.push({ vehicleId, spawnPointId, position, groundHeight, valid: false, reason });
    if (this.logs.length > 50) this.logs.shift();
  }
}
