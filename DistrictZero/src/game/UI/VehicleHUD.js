import { EVENTS } from '../Core/Config.js';

/**
 * Speedometer & vehicle name panel shown only while driving a vehicle.
 */
export class VehicleHUD {
  constructor(eventBus) {
    this._panel = document.getElementById('vehicle-hud');
    this._nameEl = document.getElementById('veh-name');
    this._speedEl = document.getElementById('veh-speed');

    eventBus.on(EVENTS.VEHICLE_ENTERED, ({ name }) => {
      if (this._nameEl) this._nameEl.textContent = name;
      this._panel?.classList.add('visible');
    });

    eventBus.on(EVENTS.VEHICLE_EXITED, () => {
      this._panel?.classList.remove('visible');
    });
  }

  update(activeVehicle) {
    if (!activeVehicle || !this._speedEl) return;
    const kmh = Math.round(Math.abs(activeVehicle.speed) * 3.6);
    this._speedEl.textContent = `${kmh}`;
  }
}
