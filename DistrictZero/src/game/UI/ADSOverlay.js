/**
 * Renders dedicated ADS overlays aligned to screen center:
 * - AKM: clean red-dot sight frame
 * - M700: tactical circular sniper scope with mil-dot reticle
 */
export class ADSOverlay {
  constructor() {
    this._root = document.createElement('div');
    this._root.className = 'ads-overlay hidden';
    this._root.innerHTML = `
      <div class="ads-scope-m700 hidden" id="ads-m700">
        <div class="scope-ring">
          <div class="scope-line-h"></div>
          <div class="scope-line-v"></div>
          <div class="scope-center-dot"></div>
        </div>
      </div>
      <div class="ads-sight-akm hidden" id="ads-akm">
        <div class="akm-ring">
          <div class="akm-dot"></div>
        </div>
      </div>
    `;
    document.body.appendChild(this._root);
    this._m700 = this._root.querySelector('#ads-m700');
    this._akm = this._root.querySelector('#ads-akm');
  }

  update(active, weaponId) {
    if (!active || !weaponId || weaponId === 'unarmed') {
      this._root.classList.add('hidden');
      this._m700.classList.add('hidden');
      this._akm.classList.add('hidden');
      return;
    }

    const id = weaponId.toLowerCase();
    if (id.includes('m700') || id.includes('sniper')) {
      this._root.classList.remove('hidden');
      this._m700.classList.remove('hidden');
      this._akm.classList.add('hidden');
    } else if (id.includes('akm') || id.includes('rifle')) {
      this._root.classList.remove('hidden');
      this._akm.classList.remove('hidden');
      this._m700.classList.add('hidden');
    } else {
      this._root.classList.add('hidden');
    }
  }

  dispose() {
    this._root.remove();
  }
}
