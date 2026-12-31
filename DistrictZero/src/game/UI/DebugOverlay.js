/**
 * Minimal Debug Telemetry overlay (toggleable via `H`).
 * Crosshair ownership moved to CrosshairSystem in Phase 2.
 */
export class DebugOverlay {
  constructor() {
    this._fpsEl = document.getElementById('stat-fps');
    this._stateEl = document.getElementById('stat-state');
    this._groundEl = document.getElementById('stat-ground');
    this._camEl = document.getElementById('stat-cam');
    this._posEl = document.getElementById('stat-pos');
    this._chunkEl = document.getElementById('stat-chunk');

    this._debugPanel = document.getElementById('debug-panel');
    this._overlay = document.getElementById('lock-overlay');
    this._playBtn = document.getElementById('btn-play');
    this._loadingStatus = document.getElementById('loading-status');

    this._visible = true;
    this._updateAccum = 0;
    this._perfEl = null;
    if (this._debugPanel) {
      this._perfEl = document.createElement('div');
      this._perfEl.style.marginTop = '4px';
      this._perfEl.style.fontSize = '11px';
      this._perfEl.style.opacity = '0.85';
      this._debugPanel.appendChild(this._perfEl);
    }
  }

  setReady(onPlayClick) {
    if (this._loadingStatus) {
      this._loadingStatus.textContent = 'Sẵn sàng! Nhấn để vào khu phố.';
    }
    if (this._playBtn) {
      this._playBtn.disabled = false;
      this._playBtn.addEventListener('click', onPlayClick);
    }
  }

  setLoadingMessage(msg) {
    if (this._loadingStatus) {
      this._loadingStatus.textContent = msg;
    }
    if (this._playBtn) {
      this._playBtn.disabled = true;
    }
  }

  setPointerLocked(locked) {
    this._overlay?.classList.toggle('hidden', locked);
  }

  toggleDebug() {
    this._visible = !this._visible;
    this._debugPanel?.classList.toggle('hidden', !this._visible);
  }

  update(dt, { fps, player, isFirstPerson, chunkId, renderStats, npcCount, vehicleCount }) {
    if (!this._visible) return;
    this._updateAccum += dt;
    if (this._updateAccum < 0.1) return;
    this._updateAccum = 0;

    if (this._fpsEl) this._fpsEl.textContent = `${fps} FPS`;
    if (this._stateEl) this._stateEl.textContent = player.state.toUpperCase();
    if (this._groundEl) this._groundEl.textContent = player.grounded ? 'YES' : 'NO';
    if (this._camEl) this._camEl.textContent = isFirstPerson ? '1ST PERSON' : '3RD PERSON';
    if (this._posEl) {
      const p = player.position;
      this._posEl.textContent = `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
    }
    if (this._chunkEl && chunkId) this._chunkEl.textContent = chunkId;
    if (this._perfEl && renderStats) {
      this._perfEl.textContent = `DC:${renderStats.drawCalls} TRI:${Math.round(renderStats.triangles / 1000)}k TEX:${renderStats.textures} GEO:${renderStats.geometries} NPC:${npcCount ?? 0} VEH:${vehicleCount ?? 0}`;
    }
  }
}
