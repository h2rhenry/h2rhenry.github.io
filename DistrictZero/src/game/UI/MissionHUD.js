import { EVENTS } from '../Core/Config.js';

/**
 * Displays active mission title, current objective, and completion progress.
 */
export class MissionHUD {
  constructor(eventBus) {
    this._panel = document.getElementById('mission-panel');
    this._titleEl = document.getElementById('mission-title');
    this._objEl = document.getElementById('mission-objective');
    this._districtEl = document.getElementById('hud-district-name');
    this._envEl = document.getElementById('hud-env-status');

    eventBus.on(EVENTS.MISSION_UPDATED, (data) => {
      if (!this._panel) return;
      if (!data) {
        this._titleEl.textContent = 'Tất cả nhiệm vụ hoàn thành!';
        this._objEl.textContent = 'Tự do khám phá thành phố District Zero.';
        return;
      }
      this._titleEl.textContent = data.title;
      this._objEl.textContent = data.objectiveLabel;
    });

    eventBus.on(EVENTS.DISTRICT_CHANGED, ({ name }) => {
      if (this._districtEl) this._districtEl.textContent = name;
    });

    eventBus.on(EVENTS.WEATHER_CHANGED, ({ weather }) => {
      if (!this._envEl) return;
      const map = { clear: 'CLEAR', cloudy: 'CLOUDY', rain: 'RAIN' };
      this._envEl.textContent = map[weather] || weather.toUpperCase();
    });
  }
}
