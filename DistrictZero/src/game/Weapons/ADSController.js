import { EVENTS } from '../Core/Config.js';

/**
 * Controls Toggle ADS state cleanly:
 * - Click Right Mouse Button once to enter ADS
 * - Release mouse button: ADS stays active
 * - Click Right Mouse Button again to exit ADS
 * - Automatically cancels on weapon switch, unarmed slot, driving, or sprinting
 */
export class ADSController {
  constructor(eventBus) {
    this._eventBus = eventBus;
    this.isADS = false;
  }

  toggle(canADS = true) {
    if (!canADS) {
      this.setADS(false);
      return;
    }
    this.setADS(!this.isADS);
  }

  setADS(active, weaponId = null) {
    const next = Boolean(active);
    if (this.isADS === next) return;
    this.isADS = next;
    this._eventBus.emit('ads:changed', { active: this.isADS, weaponId });
  }

  forceExit() {
    this.setADS(false);
  }
}
