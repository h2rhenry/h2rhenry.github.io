/**
 * Displays compact vehicle health bar while player is driving.
 */
export class VehicleDamageUI {
  constructor() {
    this._root = document.createElement('div');
    this._root.className = 'vehicle-hp-bar hidden';
    this._root.innerHTML = `
      <span class="vhp-label">XE</span>
      <div class="vhp-track"><div class="vhp-fill" id="vhp-fill"></div></div>
      <span class="vhp-pct" id="vhp-pct">100%</span>
    `;
    document.body.appendChild(this._root);
    this._fill = this._root.querySelector('#vhp-fill');
    this._pct = this._root.querySelector('#vhp-pct');
  }

  update(activeVehicle) {
    if (!activeVehicle || !activeVehicle.damage) {
      this._root.classList.add('hidden');
      return;
    }
    const pct = Math.round(activeVehicle.damage.ratio * 100);
    this._root.classList.remove('hidden');
    this._fill.style.width = `${pct}%`;
    this._fill.style.background = pct <= 40 ? '#ef4444' : pct <= 70 ? '#f59e0b' : '#22c55e';
    this._pct.textContent = `${pct}%`;
  }

  dispose() {
    this._root.remove();
  }
}
