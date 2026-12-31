import * as THREE from 'three';

/**
 * Performs raycast hit detection for weapons against world meshes, NPC body parts,
 * vehicles, and range targets. Ignores viewmodel meshes, sky dome, and player body.
 */
export class ShootingSystem {
  constructor(scene) {
    this._scene = scene;
    this._raycaster = new THREE.Raycaster();
    this._dir = new THREE.Vector3();
    this._normalMatrix = new THREE.Matrix3();
  }

  castShot(camera, range, spreadDeg = 0) {
    camera.getWorldDirection(this._dir);

    if (spreadDeg > 0) {
      const spreadRad = THREE.MathUtils.degToRad(spreadDeg);
      this._dir.x += (Math.random() - 0.5) * 2 * spreadRad;
      this._dir.y += (Math.random() - 0.5) * 2 * spreadRad;
      this._dir.z += (Math.random() - 0.5) * 2 * spreadRad;
      this._dir.normalize();
    }

    const origin = camera.position.clone();
    this._raycaster.set(origin, this._dir);
    this._raycaster.near = 0.2;
    this._raycaster.far = range;

    const hits = this._raycaster.intersectObjects(this._scene.children, true);
    for (const hit of hits) {
      const obj = hit.object;
      if (!obj.visible || obj.userData.isViewmodel || obj.userData.ignoreRaycast) {
        continue;
      }
      if (obj.isLine || obj.isPoints) continue;
      if (obj.material?.side === THREE.BackSide) continue;
      if (this._isDescendantOfName(obj, 'player_root')) continue;

      const worldNormal = new THREE.Vector3(0, 1, 0);
      if (hit.face) {
        this._normalMatrix.getNormalMatrix(obj.matrixWorld);
        worldNormal.copy(hit.face.normal).applyMatrix3(this._normalMatrix).normalize();
      }

      const npcId = this._findUserData(obj, 'npcId');
      const bodyPart = this._findUserData(obj, 'bodyPart') || 'torso';
      const vehicleId = this._findUserData(obj, 'vehicleId');
      const rangeTargetId = this._findUserData(obj, 'rangeTargetId');
      const breakableId = this._findUserData(obj, 'breakableId');
      const surfaceType = this._findUserData(obj, 'surfaceType') || (npcId ? 'npc' : vehicleId ? 'metal' : 'concrete');

      return {
        point: hit.point,
        normal: worldNormal,
        distance: hit.distance,
        surfaceType,
        npcId,
        bodyPart,
        vehicleId,
        rangeTargetId,
        breakableId,
        damageType: 'bullet',
        object: obj
      };
    }

    return {
      point: origin.clone().addScaledVector(this._dir, range),
      normal: this._dir.clone().negate(),
      distance: range,
      surfaceType: null,
      npcId: null,
      bodyPart: null,
      vehicleId: null,
      rangeTargetId: null,
      breakableId: null,
      damageType: 'bullet',
      object: null
    };
  }

  _findUserData(obj, key) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData[key] !== undefined) {
        return cur.userData[key];
      }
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
