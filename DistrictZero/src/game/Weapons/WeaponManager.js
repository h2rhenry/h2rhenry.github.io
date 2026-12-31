import * as THREE from 'three';
import { EVENTS } from '../Core/Config.js';
import { getWeaponConfig } from './WeaponConfig.js';
import { buildAKMModel, buildM700Model, buildFirstPersonArms } from './WeaponModels.js';
import { WeaponBase } from './WeaponBase.js';
import { WeaponAnimationController } from './WeaponAnimationController.js';
import { WeaponEffects } from './WeaponEffects.js';
import { ShootingSystem } from './ShootingSystem.js';
import { ADSController } from './ADSController.js';
import { UnarmedController } from './UnarmedController.js';

/**
 * Orchestrates AKM (1), M700 (2), and Unarmed (3), dedicated First-Person arms rig,
 * Toggle ADS, infinite-ammo firing, melee combat, recoil, effects, and audio.
 */
export class WeaponManager {
  constructor(scene, cameraRig, eventBus, audioManager, combatSystem) {
    this._scene = scene;
    this._cameraRig = cameraRig;
    this._eventBus = eventBus;
    this._audio = audioManager;
    this._combatSystem = combatSystem;

    this._viewmodelPivot = new THREE.Group();
    this._viewmodelPivot.name = 'fps_viewmodel_pivot';
    this._cameraRig.camera.add(this._viewmodelPivot);
    this._scene.add(this._cameraRig.camera);

    this._arms = buildFirstPersonArms(true);
    this._viewmodelPivot.add(this._arms.root);

    this._weapons = new Map();
    const akmCfg = getWeaponConfig('akm');
    const m700Cfg = getWeaponConfig('m700');
    this._weapons.set('akm', new WeaponBase(akmCfg, buildAKMModel()));
    this._weapons.set('m700', new WeaponBase(m700Cfg, buildM700Model()));

    for (const weapon of this._weapons.values()) {
      weapon.root.visible = false;
      this._viewmodelPivot.add(weapon.root);
    }

    this._animCtrl = new WeaponAnimationController(this._viewmodelPivot);
    this._effects = new WeaponEffects(this._scene);
    this._shooting = new ShootingSystem(this._scene);
    this.adsController = new ADSController(eventBus);
    this._unarmed = new UnarmedController(scene, eventBus, audioManager, combatSystem);

    this.activeWeapon = null;
    this.activeSlotId = 'akm';
    this._muzzleWorldPos = new THREE.Vector3();
    this._camWorldQuat = new THREE.Quaternion();

    this.equipWeapon('akm', true);

    this._eventBus.on(EVENTS.WEAPON_SWITCH_REQUEST, ({ weaponId }) => {
      if (weaponId && weaponId !== this.activeSlotId) {
        this.equipWeapon(weaponId, false);
      }
    });

    this._eventBus.on(EVENTS.WEAPON_RELOAD_REQUEST, () => {
      if (!this.activeWeapon) return;
      this.adsController.forceExit();
      this._animCtrl.triggerReload(this.activeWeapon.config.visualReloadDuration);
      this._audio.playReloadHandling();
    });

    this._eventBus.on(EVENTS.VEHICLE_ENTERED, () => {
      this.adsController.forceExit();
    });
  }

  get isADS() {
    return this.adsController.isADS;
  }

  equipWeapon(weaponId, silent = false) {
    this.adsController.forceExit();

    if (this.activeWeapon) {
      this.activeWeapon.root.visible = false;
    }

    if (weaponId === 'unarmed') {
      this.activeWeapon = null;
      this.activeSlotId = 'unarmed';
      if (!silent) this._audio.playWeaponSwitch();
      this._eventBus.emit(EVENTS.WEAPON_CHANGED, {
        id: 'unarmed',
        name: 'TAY KHÔNG',
        category: 'melee',
        fireMode: 'melee',
        infiniteAmmo: true
      });
      return;
    }

    const next = this._weapons.get(weaponId);
    if (!next) return;

    this.activeWeapon = next;
    this.activeSlotId = next.id;
    this.activeWeapon.root.visible = true;
    this._animCtrl.setWeaponOffsets(next.config);
    this._animCtrl.triggerEquip(next.config.equipDuration);

    if (!silent) {
      this._audio.playWeaponSwitch();
    }

    this._eventBus.emit(EVENTS.WEAPON_CHANGED, {
      id: next.id,
      name: next.name,
      category: next.config.category,
      fireMode: next.fireMode,
      infiniteAmmo: next.infiniteAmmo
    });
  }

  update(dt, inputManager, player, isDriving = false) {
    const isFPS = this._cameraRig.isFirstPerson;
    this._viewmodelPivot.visible = isFPS && !isDriving;

    if (isDriving) {
      this.adsController.forceExit();
      return;
    }

    if (this.activeWeapon) {
      this.activeWeapon.update(dt);
    }

    // Consume Toggle ADS click
    if (inputManager.consumeAdsToggle()) {
      const canADS = isFPS && inputManager.isLocked && Boolean(this.activeWeapon);
      this.adsController.toggle(canADS);
      if (this.adsController.isADS) {
        this._eventBus.emit(EVENTS.ADS_CHANGED, {
          active: true,
          weaponId: this.activeSlotId
        });
      }
    }

    // Auto-exit ADS on sprint, unlock, or switching to 3rd person
    if (!isFPS || !inputManager.isLocked || player.state === 'run' || !this.activeWeapon) {
      if (this.adsController.isADS) {
        this.adsController.forceExit();
      }
    }

    const isADS = this.adsController.isADS;
    const sprintBoost = (!isADS && player.isSprinting) ? 5.5 : 0;
    this._cameraRig.setTargetFov(
      isADS && this.activeWeapon ? this.activeWeapon.config.ads.fov : (this._cameraRig.baseFov + sprintBoost)
    );

    // Hide gun viewmodel when zoomed into M700 scope overlay so sight is completely clean
    const hideForScope = isADS && this.activeSlotId === 'm700';
    this._viewmodelPivot.visible = isFPS && !isDriving && !hideForScope;

    if (this.activeSlotId === 'unarmed') {
      const punchPressed = inputManager.isLocked && inputManager.consumeFirePressed();
      if (punchPressed) {
        this._unarmed.attack(this._cameraRig.camera, player.position);
      }
      this._unarmed.update(dt, this._arms);
    } else if (this.activeWeapon) {
      const wantsFire =
        inputManager.isLocked &&
        (this.activeWeapon.fireMode === 'auto'
          ? inputManager.fireHeld
          : inputManager.consumeFirePressed());

      if (this.activeWeapon.fireMode === 'auto') {
        inputManager.consumeFirePressed();
      }

      if (wantsFire && this.activeWeapon.canFire()) {
        this._fireActiveWeapon(isADS, player.position);
      }
      this._unarmed.update(dt, null);
    }

    this._animCtrl.update(dt, {
      isADS,
      moveSpeed: player.horizontalSpeed,
      playerState: player.state
    });

    this._effects.update(dt);
  }

  _fireActiveWeapon(isADS, playerPos) {
    const w = this.activeWeapon;
    const cfg = w.config;
    w.markFired();

    w.muzzlePoint.getWorldPosition(this._muzzleWorldPos);
    this._cameraRig.camera.getWorldQuaternion(this._camWorldQuat);

    const spread = isADS ? cfg.adsSpreadDeg : cfg.spreadDeg;
    const hit = this._shooting.castShot(this._cameraRig.camera, cfg.range, spread);

    const flashScale = w.id === 'm700' ? 1.45 : 1.0;
    if (this._cameraRig.isFirstPerson) {
      this._effects.triggerMuzzleFlash(this._muzzleWorldPos, this._camWorldQuat, flashScale);
      this._effects.spawnTracer(this._muzzleWorldPos, hit.point, cfg.tracerColor);
    }

    this._cameraRig.addRecoil(cfg.recoil.pitchUp, cfg.recoil.yawRandom, cfg.recoil.recoverySpeed);
    this._animCtrl.triggerFire(cfg.recoil);

    this._audio.playWeaponFire(cfg.audioKey);

    this._eventBus.emit(EVENTS.WEAPON_FIRED, {
      weaponId: w.id,
      origin: playerPos.clone()
    });

    this._combatSystem.processShot(hit, cfg.damage, playerPos);
  }

  dispose() {
    this._effects.dispose();
    this._cameraRig.camera.remove(this._viewmodelPivot);
  }
}
