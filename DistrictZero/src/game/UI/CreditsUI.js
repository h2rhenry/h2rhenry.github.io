/**
 * Phase 10 Credits Modal displaying project title, architecture,
 * and open-source library attributions (no unconfirmed personal names).
 */
export class CreditsUI {
  constructor() {
    this.isOpen = false;
    this._root = document.createElement('div');
    this._root.className = 'dz-panel hidden';
    this._root.style.maxWidth = '420px';
    this._root.innerHTML = `
      <div class="dz-panel-head">
        <span>CREDITS — DISTRICT ZERO</span>
        <button class="dz-btn-close" id="cred-close">✕</button>
      </div>
      <div class="dz-inv-list" style="display:flex;flex-direction:column;gap:8px;font-size:13px;line-height:1.5;">
        <div><strong>District Zero</strong> — v1.0.0-rc.1</div>
        <div>Thể loại: Single-player Stylized Realism Open-World Action</div>
        <hr style="border:0;border-top:1px solid rgba(255,255,255,0.12);margin:4px 0;" />
        <div><strong>Thư viện &amp; Công nghệ:</strong></div>
        <div>• Three.js (^0.188.0) — MIT License</div>
        <div>• Rapier.js / @dimforge/rapier3d-compat (^0.21.0) — Apache-2.0 License</div>
        <div>• Vite (^8.4.6) — MIT License</div>
        <div>• Web Audio API (âm thanh procedural cục bộ)</div>
        <div>• Geometry &amp; PBR materials procedural (không sử dụng asset không rõ giấy phép)</div>
      </div>
    `;
    document.body.appendChild(this._root);
    this._root.querySelector('#cred-close').addEventListener('click', () => this.close());
  }

  open() {
    this.isOpen = true;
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
