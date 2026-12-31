import { EVENTS } from '../Core/Config.js';

/**
 * Tracks which of the 4 city districts the player is currently inside.
 */
export class DistrictManager {
  constructor(cityLayout, eventBus) {
    this._districts = cityLayout.districts || [];
    this._eventBus = eventBus;
    this.currentDistrict = null;
  }

  getDistrictAt(x, z) {
    for (const d of this._districts) {
      const b = d.bounds;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        return d;
      }
    }
    return this._districts[0] || { id: 'city', name: 'District Zero' };
  }

  update(playerPos) {
    const d = this.getDistrictAt(playerPos.x, playerPos.z);
    if (d && d.id !== this.currentDistrict?.id) {
      this.currentDistrict = d;
      this._eventBus.emit(EVENTS.DISTRICT_CHANGED, { id: d.id, name: d.name });
    }
  }
}
