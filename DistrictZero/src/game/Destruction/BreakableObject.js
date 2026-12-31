/**
 * Represents a single destructible world object (streetlight, glass window,
 * trash bin, wooden box, road sign, store decoration) with optional restoration.
 */
export class BreakableObject {
  constructor({ id, type, object3D, colliderBody = null, config = {}, onBreak = null, onRestore = null }) {
    this.id = id;
    this.type = type;
    this.object3D = object3D;
    this.colliderBody = colliderBody;
    this.maxHealth = config.health ?? 40;
    this.health = this.maxHealth;
    this.debrisCount = config.debrisCount ?? 6;
    this.debrisColor = config.debrisColor || '#94a3b8';
    this.cleanupDelaySec = config.cleanupDelaySec ?? 10;
    this.respawnDelaySec = config.respawnDelaySec ?? 150;
    this.broken = false;
    this._restoreTimer = 0;
    this._onBreak = onBreak;
    this._onRestore = onRestore;

    this._initialRot = object3D.rotation.clone();
    this._initialPos = object3D.position.clone();

    object3D.traverse((child) => {
      child.userData.breakableId = id;
      child.userData.breakableType = type;
    });
  }

  get worldPosition() {
    return this.object3D.position;
  }

  applyDamage(amount) {
    if (this.broken || amount <= 0) return { broken: this.broken, justBroke: false };
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) {
      this.broken = true;
      this._restoreTimer = this.respawnDelaySec;
      this._applyBrokenState();
      this._onBreak?.(this);
      return { broken: true, justBroke: true };
    }
    return { broken: false, justBroke: false };
  }

  _applyBrokenState() {
    if (this.type === 'streetlight') {
      // Phase 7.3: BULB ONLY — pole & collider stay strictly upright and intact
      return;
    } else if (this.type === 'road_sign') {
      this.object3D.rotation.z = 0.72;
      this.object3D.position.y = this._initialPos.y;
    } else if (this.type === 'trash_bin') {
      this.object3D.rotation.x = Math.PI * 0.45;
      this.object3D.position.y = this._initialPos.y;
    } else {
      // Glass, wooden box, store decor disappear and spawn debris
      this.object3D.visible = false;
    }
  }

  restore() {
    if (!this.broken) return;
    this.broken = false;
    this.health = this.maxHealth;
    this._restoreTimer = 0;
    this.object3D.visible = true;
    this.object3D.rotation.copy(this._initialRot);
    this.object3D.position.copy(this._initialPos);
    this._onRestore?.(this);
  }

  update(dt) {
    if (!this.broken || this.respawnDelaySec <= 0) return;
    this._restoreTimer -= dt;
    if (this._restoreTimer <= 0) {
      this.restore();
    }
  }
}
