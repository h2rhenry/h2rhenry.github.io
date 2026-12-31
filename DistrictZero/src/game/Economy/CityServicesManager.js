import { EVENTS } from '../Core/Config.js';

/**
 * Phase 5 City Services (Garage repair, Convenience Store purchase, Clinic heal).
 * Synchronized directly with player money and InventoryManager.
 */
export class CityServicesManager {
  constructor(eventBus, player, vehicleManager, inventoryManager) {
    this._eventBus = eventBus;
    this._player = player;
    this._vehicleManager = vehicleManager;
    this._inventory = inventoryManager;

    this.services = [
      { id: 'service_garage', label: 'Gara sửa xe ($80)', pos: { x: 26, z: -26 }, radius: 5.5, cost: 80, kind: 'garage' },
      { id: 'service_store', label: 'Cửa hàng: Hộp sơ cứu ($60)', pos: { x: 18, z: -18 }, radius: 4.5, cost: 60, kind: 'store' },
      { id: 'service_clinic', label: 'Trạm y tế: Hồi đầy HP ($50)', pos: { x: -24, z: -20 }, radius: 4.5, cost: 50, kind: 'clinic' }
    ];
  }

  findNearby(playerPos) {
    for (const s of this.services) {
      const dist = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      if (dist <= s.radius) return s;
    }
    return null;
  }

  useService(service) {
    if (!service || !this._player) return false;
    if (this._player.money < service.cost) {
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Không đủ tiền! Cần $${service.cost}.`
      });
      return false;
    }

    if (service.kind === 'garage') {
      const v =
        this._vehicleManager.activeVehicle ||
        this._vehicleManager.getNearestEnterable(this._player.position);
      if (!v) {
        this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
          message: 'Hãy mang xe đến gần Gara để sửa.'
        });
        return false;
      }
      this._player.addMoney(-service.cost);
      v.damage.health = v.damage.maxHealth;
      v.damage.destroyed = false;
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Đã sửa hoàn chỉnh ${v.name} (-$${service.cost})`
      });
      return true;
    }

    if (service.kind === 'store') {
      this._player.addMoney(-service.cost);
      this._inventory.addItem('medkit', 1, true);
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Đã mua 1 Hộp sơ cứu (-$${service.cost})`
      });
      return true;
    }

    if (service.kind === 'clinic') {
      this._player.addMoney(-service.cost);
      this._player.heal(this._player.maxHealth);
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Đã hồi đầy sức khỏe (-$${service.cost})`
      });
      return true;
    }

    return false;
  }
}
