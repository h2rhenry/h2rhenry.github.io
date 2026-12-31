import * as THREE from 'three';
import combatConfig from '../../data/combatConfig.json';
import { EVENTS } from '../Core/Config.js';

/**
 * Handles Slot 3 Unarmed melee combat:
 * - Uses both FPS hands in a guard pose
 * - Plays punch jab animation with cooldown
 * - Short-range raycast hit check (cannot hit through walls)
 */
export class UnarmedController {
  constructor(scene, eventBus, audioManager, combatSystem) {
    this._scene = scene;
    this._eventBus = eventBus;
    this._audio = audioManager;
    this._combat = combatSystem;

    this._cfg = combatConfig.unarmed;
    this._cooldown = 0;
    this._swingTimer = 0;
    this._swingHand = 1; // alternates right (+1) and left (-1)
    this._raycaster = new THREE.Raycaster();
    this._dir = new THREE.Vector3();
  }

  canAttack() {
    return this._cooldown <= 0;
  }

  attack(camera, playerPos) {
    if (!this.canAttack()) return false;
    this._cooldown = this._cfg.cooldown;
    this._swingTimer = 0.22;
    this._swingHand *= -1;

    this._audio.playWeaponSwitch();

    camera.getWorldDirection(this._dir);
    this._raycaster.set(camera.position, this._dir);
    this._raycaster.near = 0.15;
    this._raycaster.far = this._cfg.range;

    const hits = this._raycaster.intersectObjects(this._scene.children, true);
    for (const hit of hits) {
      const obj = hit.object;
      if (!obj.visible || obj.userData.isViewmodel || obj.userData.ignoreRaycast) continue;
      if (obj.isLine || obj.isPoints) continue;
      if (obj.material?.side === THREE.BackSide) continue;
      if (this._isDescendantOfName(obj, 'player_root')) continue;

      const npcId = this._findData(obj, 'npcId');
      const bodyPart = this._findData(obj, 'bodyPart') || 'torso';
      const vehicleId = this._findData(obj, 'vehicleId');
      const surfaceType = this._findData(obj, 'surfaceType') || (npcId ? 'npc' : 'concrete');

      this._combat.processShot(
        {
          point: hit.point,
          normal: this._dir.clone().negate(),
          distance: hit.distance,
          surfaceType,
          npcId,
          bodyPart,
          vehicleId,
          damageType: 'melee'
        },
        this._cfg.damage,
        playerPos
      );
      break;
    }

    this._eventBus.emit(EVENTS.WEAPON_FIRED, { weaponId: 'unarmed', origin: playerPos.clone() });
    return true;
  }

  update(dt, armsObj) {
    if (this._cooldown > 0) this._cooldown = Math.max(0, this._cooldown - dt);
    if (this._swingTimer > 0) this._swingTimer = Math.max(0, this._swingTimer - dt);

    if (!armsObj) return;
    const punch = Math.sin((this._swingTimer / 0.22) * Math.PI);
    if (this._swingHand > 0) {
      armsObj.rightArm.position.z = -punch * 0.26;
      armsObj.rightArm.position.y = punch * 0.08;
      armsObj.leftArm.position.z = 0;
    } else {
      armsObj.leftArm.position.z = -punch * 0.26;
      armsObj.leftArm.position.y = punch * 0.08;
      armsObj.rightArm.position.z = 0;
    }
  }

  _findData(obj, key) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData[key] !== undefined) return cur.userData[key];
      cur = cur.parent;
    }
    return null;
  }

  _isDescendantOfName(obj, name) {
    let cur = obj;
    while (cur) {
      if (cur.name === name) return true;
      cur = cur.parent;
    }
    return false;
  }
}
