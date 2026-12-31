import * as THREE from 'three';

/**
 * Dual-mode camera controller:
 * - First-Person is the DEFAULT mode in Phase 2 (eye height, recoil recovery, ADS FOV, smooth bob).
 * - Third-Person remains accessible via key `V` with Rapier raycast wall-collision avoidance.
 */
export class ThirdPersonCamera {
  constructor(config, physicsWorld) {
    this.config = config;
    this._physicsWorld = physicsWorld;

    this.camera = new THREE.PerspectiveCamera(
      config.fov,
      window.innerWidth / window.innerHeight,
      config.near,
      config.far
    );

    this.baseFov = config.fov;
    this.targetFov = config.fov;

    this.yaw = 0;
    this.pitch = -0.04;
    this.targetDistance = config.thirdPerson.defaultDistance;
    this.currentDistance = this.targetDistance;

    // Phase 2: First-Person by default
    this.isFirstPerson = true;

    // Smooth recoil offset layered cleanly over player look angles
    this._recoilPitch = 0;
    this._recoilYaw = 0;
    this._recoilRecovery = 10.0;

    // Subtle FPS head bob (zero when idle)
    this._bobTime = 0;
    this._bobOffsetY = 0;
    this._slideCamOffset = 0;

    this._currentPos = new THREE.Vector3(0, 1.62, 6);
    this._targetPivot = new THREE.Vector3();
    this._desiredCamPos = new THREE.Vector3();
    this._rayDir = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();

    this._onResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._onResize);
  }

  toggleMode() {
    this.isFirstPerson = !this.isFirstPerson;
    if (!this.isFirstPerson) {
      this._currentPos.copy(this.camera.position);
    }
  }

  addRecoil(pitchUp, yawRandom, recoverySpeed = 10.0) {
    this._recoilPitch = Math.min(0.24, this._recoilPitch + pitchUp);
    this._recoilYaw = THREE.MathUtils.clamp(
      this._recoilYaw + (Math.random() - 0.5) * 2 * yawRandom,
      -0.12,
      0.12
    );
    this._recoilRecovery = recoverySpeed;
  }

  setTargetFov(fov) {
    this.targetFov = fov ?? this.baseFov;
  }

  update(dt, inputManager, player) {
    const mouse = inputManager.consumeMouseDelta();
    const wheel = inputManager.consumeWheelDelta();

    // Slightly lower sensitivity while zoomed in (ADS)
    const fovScale = this.camera.fov / this.baseFov;
    const sens = this.config.sensitivity * THREE.MathUtils.lerp(0.6, 1.0, fovScale);

    this.yaw -= mouse.x * sens;
    this.pitch -= mouse.y * sens;

    const minDeg = this.isFirstPerson
      ? this.config.firstPerson.pitchMinDeg
      : this.config.pitchMinDeg;
    const maxDeg = this.isFirstPerson
      ? this.config.firstPerson.pitchMaxDeg
      : this.config.pitchMaxDeg;

    this.pitch = THREE.MathUtils.clamp(
      this.pitch,
      THREE.MathUtils.degToRad(minDeg),
      THREE.MathUtils.degToRad(maxDeg)
    );

    // Smooth recoil decay
    const recDamp = Math.exp(-this._recoilRecovery * dt);
    this._recoilPitch *= recDamp;
    this._recoilYaw *= recDamp;

    // Smooth FOV blend for ADS
    const fovBlend = 1 - Math.exp(-14 * dt);
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov += (this.targetFov - this.camera.fov) * fovBlend;
      this.camera.updateProjectionMatrix();
    }

    if (!this.isFirstPerson && wheel !== 0) {
      this.targetDistance = THREE.MathUtils.clamp(
        this.targetDistance + wheel * this.config.thirdPerson.zoomStep,
        this.config.thirdPerson.minDistance,
        this.config.thirdPerson.maxDistance
      );
    }

    if (this.isFirstPerson) {
      this._updateFirstPerson(dt, player);
    } else {
      this._updateThirdPerson(dt, player);
    }
  }

  _updateFirstPerson(dt, player) {
    const speed = player.horizontalSpeed;
    let targetBob = 0;
    if (player.grounded && speed > 0.45) {
      const isRun = player.state === 'run';
      this._bobTime += dt * (isRun ? 12.2 : 8.5);
      targetBob = Math.sin(this._bobTime) * (isRun ? 0.042 : 0.022);
    } else {
      this._bobTime = 0;
    }

    this._bobOffsetY += (targetBob - this._bobOffsetY) * (1 - Math.exp(-12 * dt));
    const targetSlideDrop = player.isSliding ? -0.68 : 0;
    this._slideCamOffset += (targetSlideDrop - this._slideCamOffset) * (1 - Math.exp(-12 * dt));

    this.camera.position.set(
      player.position.x,
      player.position.y + this.config.firstPerson.eyeHeight + this._bobOffsetY + this._slideCamOffset,
      player.position.z
    );

    const effectivePitch = THREE.MathUtils.clamp(
      this.pitch + this._recoilPitch,
      THREE.MathUtils.degToRad(this.config.firstPerson.pitchMinDeg),
      THREE.MathUtils.degToRad(this.config.firstPerson.pitchMaxDeg)
    );
    const effectiveYaw = this.yaw + this._recoilYaw;
    const euler = new THREE.Euler(effectivePitch, effectiveYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  _updateThirdPerson(dt, player) {
    const tp = this.config.thirdPerson;
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    this._targetPivot
      .copy(player.position)
      .addScaledVector(this._right, tp.shoulderOffsetX);
    this._targetPivot.y += tp.pivotHeight;

    const effectivePitch = this.pitch + this._recoilPitch * 0.5;
    const cosPitch = Math.cos(effectivePitch);
    const offsetX = Math.sin(this.yaw) * cosPitch;
    const offsetY = -Math.sin(effectivePitch);
    const offsetZ = Math.cos(this.yaw) * cosPitch;

    this._rayDir.set(offsetX, offsetY, offsetZ).normalize();

    let safeDistance = this.targetDistance;
    const hit = this._physicsWorld.castRay(
      this._targetPivot,
      this._rayDir,
      this.targetDistance + tp.collisionRadius,
      player.collider
    );
    if (hit) {
      safeDistance = Math.max(
        tp.minWallClearance,
        hit.distance - tp.collisionRadius
      );
    }

    const distRate = safeDistance < this.currentDistance ? 24.0 : 8.5;
    this.currentDistance += (safeDistance - this.currentDistance) * (1 - Math.exp(-distRate * dt));

    this._desiredCamPos
      .copy(this._targetPivot)
      .addScaledVector(this._rayDir, this.currentDistance);
    this._desiredCamPos.y = Math.max(this._desiredCamPos.y, 0.45);

    const posBlend = 1 - Math.exp(-tp.positionDamping * dt);
    this._currentPos.lerp(this._desiredCamPos, posBlend);
    this.camera.position.copy(this._currentPos);

    this._lookTarget.copy(this._targetPivot).y += 0.1;
    this.camera.lookAt(this._lookTarget);
  }

  _handleResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
  }
}
