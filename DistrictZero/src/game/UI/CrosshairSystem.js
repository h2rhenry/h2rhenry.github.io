import { EVENTS } from '../Core/Config.js';

const STYLES = ['dot', 'cross', 'circle'];

/**
 * Independent Crosshair UI system supporting Dot (default), Cross, and Minimal Circle.
 * Includes subtle firing bloom and hit confirmation flash.
 */
export class CrosshairSystem {
  constructor(eventBus) {
    this._eventBus = eventBus;
    this._container = document.getElementById('crosshair');
    this._hitMarker = document.getElementById('hit-marker');
    this._styleIndex = 0;
    this._bloomTimer = null;
    this._hitTimer = null;

    this._applyStyle();

    this._eventBus.on(EVENTS.CROSSHAIR_CYCLE, () => {
      this._styleIndex = (this._styleIndex + 1) % STYLES.length;
      this._applyStyle();
    });

    this._eventBus.on(EVENTS.WEAPON_FIRED, () => this.triggerFireBloom());
    this._eventBus.on(EVENTS.WEAPON_HIT, ({ killed }) => this.triggerHitConfirm(killed));
  }

  setActive(active) {
    this._container?.classList.toggle('active', active);
  }

  _applyStyle() {
    if (!this._container) return;
    this._container.dataset.style = STYLES[this._styleIndex];
  }

  triggerFireBloom() {
    if (!this._container) return;
    this._container.classList.add('bloom');
    clearTimeout(this._bloomTimer);
    this._bloomTimer = setTimeout(() => {
      this._container?.classList.remove('bloom');
    }, 90);
  }

  triggerHitConfirm(killed = false) {
    if (!this._hitMarker) return;
    this._hitMarker.classList.toggle('kill', Boolean(killed));
    this._hitMarker.classList.add('visible');
    clearTimeout(this._hitTimer);
    this._hitTimer = setTimeout(() => {
      this._hitMarker?.classList.remove('visible');
    }, 150);
  }

  get currentStyle() {
    return STYLES[this._styleIndex];
  }
}
