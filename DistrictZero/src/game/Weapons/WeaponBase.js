/**
 * Encapsulates a single weapon's runtime state and configuration.
 * Phase 2 enforces infinite ammo with optional visual reload animation.
 */
export class WeaponBase {
  constructor(config, modelData) {
    this.config = config;
    this.id = config.id;
    this.name = config.name;
    this.fireMode = config.fireMode;
    this.infiniteAmmo = config.infiniteAmmo !== false;

    this.root = modelData.root;
    this.muzzlePoint = modelData.muzzlePoint;
    this.fireCooldown = 0;
    this.minFireInterval = 60 / config.fireRateRpm;
  }

  canFire() {
    return this.fireCooldown <= 0;
  }

  markFired() {
    this.fireCooldown = this.minFireInterval;
  }

  update(dt) {
    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }
  }
}
