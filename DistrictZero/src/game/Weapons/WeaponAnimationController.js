import * as THREE from 'three';

/**
 * Procedural animation controller for First-Person arms + weapon rig:
 * - Idle breathing
 * - Walk / Run sway
 * - Mouse look lag sway
 * - ADS position blend
 * - Fire recoil kickback & tilt
 * - Equip / Unequip drop-and-raise transition
 * - Visual reload animation (does NOT interrupt infinite ammo firing)
 */
export class WeaponAnimationController {
  constructor(viewmodelPivot) {
    this._pivot = viewmodelPivot;
    this._time = 0;

    this._kickZ = 0;
    this._kickXRot = 0;
    this._kickY = 0;

    this._swayX = 0;
    this._swayY = 0;

    this._adsBlend = 0;
    this._equipTimer = 0;
    this._equipDuration = 0.28;
    this._reloadTimer = 0;
    this._reloadDuration = 1.15;

    this._hipPos = new THREE.Vector3(0.22, -0.22, -0.44);
    this._adsOffset = new THREE.Vector3(0, -0.095, 0.14);
    this._targetPos = new THREE.Vector3();
  }

  setWeaponOffsets(config) {
    this._hipPos.set(...config.hipOffset);
    this._adsOffset.set(...config.ads.offset);
  }

  triggerEquip(duration = 0.28) {
    this._equipDuration = duration;
    this._equipTimer = duration;
    this._reloadTimer = 0;
  }

  triggerFire(recoilCfg) {
    this._kickZ = Math.min(0.18, this._kickZ + recoilCfg.weaponKickBack);
    this._kickY = Math.min(0.06, this._kickY + recoilCfg.weaponKickUp * 0.45);
    this._kickXRot = Math.min(0.26, this._kickXRot + recoilCfg.weaponKickUp * 2.4);
  }

  triggerReload(duration = 1.15) {
    if (this._reloadTimer > 0) return;
    this._reloadDuration = duration;
    this._reloadTimer = duration;
  }

  update(dt, { isADS, moveSpeed, playerState, mouseDeltaX = 0, mouseDeltaY = 0 }) {
    this._time += dt;

    const adsTarget = isADS ? 1 : 0;
    this._adsBlend += (adsTarget - this._adsBlend) * (1 - Math.exp(-15 * dt));

    // Weapon lag sway from mouse input
    const targetSwayX = THREE.MathUtils.clamp(-mouseDeltaX * 0.0005, -0.025, 0.025);
    const targetSwayY = THREE.MathUtils.clamp(mouseDeltaY * 0.0004, -0.02, 0.02);
    const swayDamp = 1 - Math.exp(-10 * dt);
    this._swayX += (targetSwayX - this._swayX) * swayDamp;
    this._swayY += (targetSwayY - this._swayY) * swayDamp;

    // Recoil kick decay
    const recDecay = Math.exp(-14 * dt);
    this._kickZ *= recDecay;
    this._kickY *= recDecay;
    this._kickXRot *= recDecay;

    // Idle breathing + movement bob (scaled down in ADS)
    const moveFactor = Math.min(1, moveSpeed / 6.0);
    const adsScale = 1 - this._adsBlend * 0.78;
    const isRun = playerState === 'run';

    const idleX = Math.sin(this._time * 1.4) * 0.0045 * adsScale;
    const idleY = Math.sin(this._time * 2.2) * 0.0055 * adsScale;

    const walkFreq = isRun ? 11.5 : 7.8;
    const walkX = Math.cos(this._time * walkFreq * 0.5) * (isRun ? 0.02 : 0.01) * moveFactor * adsScale;
    const walkY = Math.abs(Math.sin(this._time * walkFreq * 0.5)) * (isRun ? 0.024 : 0.012) * moveFactor * adsScale;

    // Equip raise offset
    let equipDrop = 0;
    let equipRotX = 0;
    if (this._equipTimer > 0) {
      this._equipTimer = Math.max(0, this._equipTimer - dt);
      const t = this._equipTimer / this._equipDuration;
      equipDrop = -0.22 * t * t;
      equipRotX = -0.55 * t;
    }

    // Visual-only reload tilt
    let reloadDrop = 0;
    let reloadRoll = 0;
    let reloadPitch = 0;
    if (this._reloadTimer > 0) {
      this._reloadTimer = Math.max(0, this._reloadTimer - dt);
      const p = 1 - this._reloadTimer / this._reloadDuration;
      const curve = Math.sin(p * Math.PI);
      reloadDrop = -0.1 * curve;
      reloadRoll = 0.42 * curve;
      reloadPitch = -0.22 * curve;
    }

    // Blend hip vs ADS position
    this._targetPos.copy(this._hipPos);
    this._targetPos.x = THREE.MathUtils.lerp(this._hipPos.x, this._adsOffset.x, this._adsBlend);
    this._targetPos.y = THREE.MathUtils.lerp(this._hipPos.y, this._hipPos.y + (this._adsOffset.y + 0.14), this._adsBlend);
    this._targetPos.z = THREE.MathUtils.lerp(this._hipPos.z, this._hipPos.z + this._adsOffset.z, this._adsBlend);

    this._pivot.position.set(
      this._targetPos.x + idleX + walkX + this._swayX * adsScale,
      this._targetPos.y + idleY - walkY + this._kickY + equipDrop + reloadDrop + this._swayY * adsScale,
      this._targetPos.z + this._kickZ
    );

    this._pivot.rotation.set(
      this._kickXRot + equipRotX + reloadPitch,
      this._swayX * 0.65,
      reloadRoll - this._swayX * 0.4
    );
  }
}
