/**
 * Full-screen interactive World Map (toggle with M key).
 * Click anywhere to place/move waypoint; right-click or button to clear.
 */
export class WorldMapUI {
  constructor() {
    this.isOpen = false;
    this.waypoint = null;

    this._root = document.createElement('div');
    this._root.className = 'dz-panel dz-worldmap hidden';
    this._root.innerHTML = `
      <div class="dz-panel-head">
        <span>BẢN ĐỒ THÀNH PHỐ (M) — Click đặt Waypoint</span>
        <div>
          <button class="dz-btn-sm" id="map-clear-wp">Xóa WP</button>
          <button class="dz-btn-close" id="map-close">✕</button>
        </div>
      </div>
      <canvas id="worldmap-canvas" width="380" height="380"></canvas>
      <div class="dz-map-legend">
        <span style="color:#22c55e">● Bạn</span>
        <span style="color:#f59e0b">● Nhiệm vụ</span>
        <span style="color:#38bdf8">● Dịch vụ</span>
        <span style="color:#a78bfa">● Hoạt động</span>
        <span style="color:#22d3ee">■ Waypoint</span>
      </div>
    `;
    document.body.appendChild(this._root);

    this._canvas = this._root.querySelector('#worldmap-canvas');
    this._ctx = this._canvas.getContext('2d');
    this._root.querySelector('#map-close').addEventListener('click', () => this.close());
    this._root.querySelector('#map-clear-wp').addEventListener('click', () => {
      this.waypoint = null;
    });

    this._canvas.addEventListener('click', (e) => {
      const rect = this._canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const wx = ((cx / rect.width) - 0.5) * 240;
      const wz = ((cy / rect.height) - 0.5) * 240;
      this.waypoint = { x: wx, z: wz };
    });
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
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

  render({ player, objectiveMarker = null, services = [], activities = [] }) {
    if (!this.isOpen) return;
    const ctx = this._ctx;
    const w = this._canvas.width;
    const h = this._canvas.height;
    const toPx = (wx, wz) => ({
      x: ((wx + 120) / 240) * w,
      y: ((wz + 120) / 240) * h
    });

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // 4 Districts tint
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(0, 0, w / 2, h / 2);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    ctx.fillRect(w / 2, 0, w / 2, h / 2);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
    ctx.fillRect(0, h / 2, w / 2, h / 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.fillRect(w / 2, h / 2, w / 2, h / 2);

    // Cross roads
    ctx.fillStyle = '#334155';
    const rW = (14 / 240) * w;
    ctx.fillRect(w / 2 - rW / 2, 0, rW, h);
    ctx.fillRect(0, h / 2 - rW / 2, w, rW);

    // Labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.fillText('DOWNTOWN', 14, 22);
    ctx.fillText('COMMERCIAL', w / 2 + 14, 22);
    ctx.fillText('RESIDENTIAL', 14, h / 2 + 22);
    ctx.fillText('INDUSTRIAL', w / 2 + 14, h / 2 + 22);

    // Services
    ctx.fillStyle = '#38bdf8';
    for (const s of services) {
      const p = toPx(s.pos.x, s.pos.z);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side Activities
    ctx.fillStyle = '#a78bfa';
    for (const a of activities) {
      if (a.completed) continue;
      const p = toPx(a.pos.x, a.pos.z);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active Mission
    if (objectiveMarker) {
      const p = toPx(objectiveMarker[0], objectiveMarker[2]);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waypoint
    if (this.waypoint) {
      const p = toPx(this.waypoint.x, this.waypoint.z);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
    }

    // Player
    if (player) {
      const p = toPx(player.position.x, player.position.z);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Auto-clear waypoint on arrival
      if (this.waypoint && Math.hypot(player.position.x - this.waypoint.x, player.position.z - this.waypoint.z) < 5.5) {
        this.waypoint = null;
      }
    }
  }

  dispose() {
    this._root.remove();
  }
}
