/**
 * Phase 9 Settings UI panel (toggle via KeyO).
 * Controls persistent Graphics Preset (Low / Medium / High) and live Audio mixer
 * (Master, SFX, Ambient) backed by localStorage.
 */
export class SettingsUI {
  constructor(sceneManager, audioManager, ambientAudio) {
    this._sceneManager = sceneManager;
    this._audio = audioManager;
    this._ambient = ambientAudio;
    this.isOpen = false;

    const defaults = { master: 1.0, sfx: 0.55, ambient: 1.0 };
    try {
      const saved = JSON.parse(localStorage.getItem('district_zero_audio_settings') || 'null');
      if (saved) Object.assign(defaults, saved);
    } catch {}
    this._audioState = defaults;

    this._root = document.createElement('div');
    this._root.className = 'dz-panel hidden';
    this._root.style.maxWidth = '380px';
    this._root.innerHTML = `
      <div class="dz-panel-head">
        <span>CÀI ĐẶT (O)</span>
        <button class="dz-btn-close" id="set-close">✕</button>
      </div>
      <div class="dz-inv-list" style="display:flex;flex-direction:column;gap:12px;">
        <div class="dz-inv-row" style="flex-direction:column;align-items:stretch;gap:6px;">
          <div class="dz-inv-name">Đồ họa (Graphics Preset)</div>
          <div style="display:flex;gap:8px;">
            <button class="dz-btn-sm" data-preset="low">LOW</button>
            <button class="dz-btn-sm" data-preset="medium">MEDIUM</button>
            <button class="dz-btn-sm" data-preset="high">HIGH</button>
          </div>
        </div>
        <label class="dz-inv-row" style="flex-direction:column;align-items:stretch;gap:4px;">
          <div class="dz-inv-name">Master Volume <span id="lbl-master">${Math.round(this._audioState.master * 100)}%</span></div>
          <input id="rng-master" type="range" min="0" max="100" value="${Math.round(this._audioState.master * 100)}" />
        </label>
        <label class="dz-inv-row" style="flex-direction:column;align-items:stretch;gap:4px;">
          <div class="dz-inv-name">SFX Volume <span id="lbl-sfx">${Math.round(this._audioState.sfx * 100)}%</span></div>
          <input id="rng-sfx" type="range" min="0" max="100" value="${Math.round(this._audioState.sfx * 100)}" />
        </label>
        <label class="dz-inv-row" style="flex-direction:column;align-items:stretch;gap:4px;">
          <div class="dz-inv-name">Ambient Volume <span id="lbl-ambient">${Math.round(this._audioState.ambient * 100)}%</span></div>
          <input id="rng-ambient" type="range" min="0" max="100" value="${Math.round(this._audioState.ambient * 100)}" />
        </label>
      </div>
    `;
    document.body.appendChild(this._root);

    this._root.querySelector('#set-close').addEventListener('click', () => this.close());
    this._root.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._sceneManager?.setGraphicsPreset(btn.dataset.preset, true);
        this._highlightPreset();
      });
    });

    const bindSlider = (id, key, lblId) => {
      const el = this._root.querySelector(id);
      const lbl = this._root.querySelector(lblId);
      el.addEventListener('input', () => {
        const val = Number(el.value) / 100;
        this._audioState[key] = val;
        lbl.textContent = `${Math.round(val * 100)}%`;
        this._applyAudio();
      });
    };
    bindSlider('#rng-master', 'master', '#lbl-master');
    bindSlider('#rng-sfx', 'sfx', '#lbl-sfx');
    bindSlider('#rng-ambient', 'ambient', '#lbl-ambient');
    this._highlightPreset();
  }

  _highlightPreset() {
    const active = this._sceneManager?.currentPresetId;
    this._root.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.style.opacity = btn.dataset.preset === active ? '1' : '0.55';
    });
  }

  _applyAudio() {
    try {
      localStorage.setItem('district_zero_audio_settings', JSON.stringify(this._audioState));
    } catch {}
    this._audio?.setVolumes?.({ master: this._audioState.master, sfx: this._audioState.sfx });
    this._ambient?.setVolume?.(this._audioState.master * this._audioState.ambient);
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    this.isOpen = true;
    this._highlightPreset();
    this._root.classList.remove('hidden');
    document.exitPointerLock?.();
  }

  close() {
    this.isOpen = false;
    this._root.classList.add('hidden');
  }

  dispose() {
    this._root.remove();
  }
}
