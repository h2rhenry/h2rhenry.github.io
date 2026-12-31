import vehiclesConfig from '../../data/vehiclesConfig.json';
import { EVENTS } from '../Core/Config.js';
import { VehicleController } from './VehicleController.js';
import { VehicleAI } from './VehicleAI.js';
import { VehicleInteraction } from './VehicleInteraction.js';
import { VehicleAudio } from './VehicleAudio.js';
import { VehicleCamera } from './VehicleCamera.js';
import { VehicleSpawner } from './VehicleSpawner.js';

/**
 * Owns all player-drivable vehicles, AI traffic cars, enter/exit flow,
 * engine audio, driving chase camera, damage lookup, and vehicle-to-vehicle separation.
 */
export class VehicleManager {
  constructor(scene, physicsWorld, camera, eventBus, collisionManager = null) {
    this._eventBus = eventBus;
    this._collision = collisionManager;
    this._audio = new VehicleAudio();
    this._interaction = new VehicleInteraction(vehiclesConfig.enterDistance || 3.8);
    this._vehicleCamera = new VehicleCamera(camera);

    this.spawner = new VehicleSpawner(physicsWorld, collisionManager);
    this.playerVehicles = [];
    for (const rawCfg of vehiclesConfig.playerVehicles) {
      const valid = this.spawner.pickValidSpawn(rawCfg.id, rawCfg, this.playerVehicles);
      const safeCfg = valid
        ? { ...rawCfg, position: valid.position, rotationY: valid.rotationY }
        : rawCfg;
      this.playerVehicles.push(new VehicleController(safeCfg, scene, physicsWorld, collisionManager));
    }
    this.trafficVehicles = vehiclesConfig.trafficRoutes.map(
      (cfg) => new VehicleAI(cfg, scene, physicsWorld, collisionManager)
    );

    this.activeVehicle = null;

    this._eventBus.on(EVENTS.HORN_TRIGGER, () => {
      if (this.activeVehicle) this._audio.playHorn();
    });

    this._eventBus.on(EVENTS.TIME_CHANGED, ({ isNight }) => {
      for (const v of this.playerVehicles) v.setHeadlights(isNight);
      for (const ai of this.trafficVehicles) ai.setHeadlights(isNight);
    });
  }

  setExplosionManager(explosionManager) {
    this._explosionManager = explosionManager;
  }

  getAllVehicles() {
    return [...this.playerVehicles, ...this.trafficVehicles];
  }

  getVehicleById(id) {
    return this.getAllVehicles().find((v) => v.id === id) || null;
  }

  applyDamage(vehicleId, amount, damageType = 'bullet', hitPoint = null) {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return null;
    const result = vehicle.applyDamage(amount, hitPoint);
    if (result.destroyed) {
      this._explosionManager?.triggerExplosion({
        sourceId: vehicle.id,
        position: vehicle.position.clone(),
        radius: 10.5,
        maxDamage: 120
      });
    }
    if (result.destroyed && this.activeVehicle === vehicle) {
      // Force player out of wrecked vehicle on next tick via event
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: 'Phương tiện đã bị phá hủy!'
      });
    }
    return result;
  }

  getNearestEnterable(playerPos) {
    if (this.activeVehicle) return null;
    const drivable = this.playerVehicles.filter((v) => !v.destroyed);
    return this._interaction.findNearestVehicle(playerPos, drivable);
  }

  enterVehicle(vehicle, player) {
    if (!vehicle || vehicle.destroyed || this.activeVehicle) return;
    this.activeVehicle = vehicle;
    vehicle.occupied = true;
    player.root.visible = false;
    this._vehicleCamera.snapBehind(vehicle);
    this._audio.startEngine();
    this._eventBus.emit(EVENTS.VEHICLE_ENTERED, {
      id: vehicle.id,
      name: vehicle.name
    });
  }

  exitVehicle(player) {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    v.occupied = false;
    this.activeVehicle = null;
    const exitPos = v.getExitPosition();
    player.teleportTo?.(exitPos);
    player.root.visible = true;
    this._audio.stopEngine();
    this._eventBus.emit(EVENTS.VEHICLE_EXITED, { id: v.id });
  }

  _resolveVehicleSeparation() {
    const all = this.getAllVehicles();
    const minDist = 3.2;
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > 0.0001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;

          // Push non-destroyed vehicles gently apart so they never clip through each other
          if (!a.destroyed) {
            a.position.x -= nx * overlap;
            a.position.z -= nz * overlap;
            a.speed *= 0.85;
            a.syncColliderImmediate?.();
          }
          if (!b.destroyed) {
            b.position.x += nx * overlap;
            b.position.z += nz * overlap;
            b.speed *= 0.85;
            b.syncColliderImmediate?.();
          }
        }
      }
    }
  }

  update(dt, inputManager, player, trafficLightState) {
    const all = this.getAllVehicles();

    for (const v of this.playerVehicles) {
      v.update(dt, inputManager);
    }

    if (this.activeVehicle) {
      if (this.activeVehicle.destroyed) {
        this.exitVehicle(player);
      } else {
        player.position.copy(this.activeVehicle.position);
        this._vehicleCamera.update(dt, this.activeVehicle);
        this._audio.updateSpeed(this.activeVehicle.speed / this.activeVehicle.maxSpeed);
      }
    }

    for (const ai of this.trafficVehicles) {
      ai.update(dt, trafficLightState, player.position, all);
    }

    this._resolveVehicleSeparation();
  }

  serializeState() {
    return this.playerVehicles.map((v) => ({
      id: v.id,
      position: [v.position.x, v.position.y, v.position.z],
      yaw: v.yaw,
      health: v.damage.health,
      destroyed: v.destroyed,
      paintColor: v.paintColor
    }));
  }

  restoreState(items) {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      const v = this.playerVehicles.find((pv) => pv.id === item.id);
      if (!v) continue;
      if (Array.isArray(item.position) && item.position.length === 3) {
        v.position.set(item.position[0], item.position[1], item.position[2]);
      }
      if (typeof item.yaw === 'number') {
        v.yaw = item.yaw;
        v.root.rotation.y = item.yaw;
      }
      if (typeof item.paintColor === 'string') {
        v.setPaintColor?.(item.paintColor);
      }
      v.damage.restoreState(item.health, item.destroyed);
      v.syncColliderImmediate?.();
    }
  }

  dispose() {
    this._audio.dispose();
    for (const v of this.playerVehicles) v.dispose();
    for (const ai of this.trafficVehicles) ai.dispose();
  }
}
