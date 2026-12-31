/**
 * Live 2D canvas Minimap HUD (bottom-left) displaying roads, player heading,
 * active mission objective marker, custom waypoint, services, and distance.
 */
export class MinimapHUD {
  constructor() {
    this._root = document.createElement('div');
    this._root.className = 'dz-minimap';
    this._canvas = document.createElement('canvas');
    this._canvas.width = 148;
    this._canvas.height = 148;
    this._distLabel = document.createElement('div');
    this._distLabel.className = 'dz-minimap-dist';
    this._root.appendChild(this._canvas);
    this._root.appendChild(this._distLabel);
    document.body.appendChild(this._root);
    this._ctx = this._canvas.getContext('2d');
  }

  update({ player, yaw = 0, objectiveMarker = null, waypoint = null, services = [] }) {
    const ctx = this._ctx;
    const w = this._canvas.width;
    const h = this._canvas.height;
    const half = w * 0.5;
    const scale = 1.15; // px per meter

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    if (!player) return;
    const px = player.position.x;
    const pz = player.position.z;

    const toMap = (wx, wz) => ({
      x: half + (wx - px) * scale,
      y: half + (wz - pz) * scale
    });

    // Main cross roads
    ctx.fillStyle = '#334155';
    const r0 = toMap(-7, -120);
    ctx.fillRect(r0.x, r0.y, 14 * scale, 240 * scale);
    const r1 = toMap(-120, -7);
    ctx.fillRect(r1.x, r1.y, 240 * scale, 14 * scale);

    // City service dots (blue)
    ctx.fillStyle = '#38bdf8';
    for (const s of services) {
      const m = toMap(s.pos.x, s.pos.z);
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active mission marker (amber)
    let navTarget = null;
    if (objectiveMarker) {
      const m = toMap(objectiveMarker[0], objectiveMarker[2]);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 4.8, 0, Math.PI * 2);
      ctx.fill();
      navTarget = { x: objectiveMarker[0], z: objectiveMarker[2], label: 'Mục tiêu' };
    }

    // Custom waypoint (cyan diamond)
    if (waypoint) {
      const m = toMap(waypoint.x, waypoint.z);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(m.x - 4, m.y - 4, 8, 8);
      navTarget = { x: waypoint.x, z: waypoint.z, label: 'Waypoint' };
    }

    // Player arrow
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (navTarget) {
      const dist = Math.round(Math.hypot(navTarget.x - px, navTarget.z - pz));
      this._distLabel.textContent = `${navTarget.label}: ${dist}m`;
    } else {
      this._distLabel.textContent = '';
    }
  }

  dispose() {
    this._root.remove();
  }
}
