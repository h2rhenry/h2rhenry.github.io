import * as THREE from 'three';
import { EVENTS } from '../Core/Config.js';

/**
 * Phase 8.9 World Exploration & Secrets Manager.
 * Places 5 discoverable secret caches across District Zero with subtle glowing
 * beacons, anti-duplicate discovery tracking, rewards, and Save/Load support.
 */
export class ExplorationManager {
  constructor(scene, eventBus, player, progressionManager = null, inventoryManager = null) {
    this._scene = scene;
    this._eventBus = eventBus;
    this._player = player;
    this._progression = progressionManager;
    this._inventory = inventoryManager;

    this.secrets = [
      { id: 'secret_park', name: 'Bí mật Công viên', x: -78, z: 24, rewardMoney: 100, rewardRep: 15, found: false },
      { id: 'secret_downtown', name: 'Hẻm nhỏ Tháp Trung Tâm', x: -46, z: -48, rewardMoney: 120, rewardRep: 15, found: false },
      { id: 'secret_gas_rear', name: 'Kho phụ Trạm xăng', x: 34, z: -64, rewardMoney: 110, rewardRep: 15, found: false },
      { id: 'secret_industrial', name: 'Bãi container phía Đông', x: 64, z: 54, rewardMoney: 150, rewardRep: 20, rewardItem: 'gold_watch', found: false },
      { id: 'secret_residential', name: 'Góc vườn Khu dân cư', x: -56, z: 36, rewardMoney: 100, rewardRep: 15, found: false }
    ];

    this._geo = new THREE.OctahedronGeometry(0.42, 0);
    this._mat = new THREE.MeshStandardMaterial({
      color: '#a78bfa',
      emissive: '#7c3aed',
      emissiveIntensity: 1.2,
      roughness: 0.25,
      metalness: 0.6
    });
    this._meshes = new Map();

    for (const s of this.secrets) {
      const m = new THREE.Mesh(this._geo, this._mat);
      m.position.set(s.x, 1.15, s.z);
      m.userData.ignoreRaycast = true;
      this._scene.add(m);
      this._meshes.set(s.id, m);
    }
  }

  get discoveredCount() {
    return this.secrets.filter((s) => s.found).length;
  }

  update(dt, playerPos) {
    for (const s of this.secrets) {
      if (s.found) continue;
      const m = this._meshes.get(s.id);
      if (m) {
        m.rotation.y += dt * 1.8;
        m.position.y = 1.15 + Math.sin(performance.now() * 0.003 + s.x) * 0.16;
      }
      if (Math.hypot(playerPos.x - s.x, playerPos.z - s.z) < 3.0) {
        s.found = true;
        if (m) m.visible = false;
        this._player?.addMoney?.(s.rewardMoney);
        this._progression?.addReputation?.(s.rewardRep);
        if (s.rewardItem) this._inventory?.addItem?.(s.rewardItem, 1, true);
        this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
          message: `Khám phá: ${s.name} (+$${s.rewardMoney}, +${s.rewardRep} Uy tín)`
        });
      }
    }
  }

  serialize() {
    return this.secrets.filter((s) => s.found).map((s) => s.id);
  }

  restore(ids) {
    if (!Array.isArray(ids)) return;
    const set = new Set(ids);
    for (const s of this.secrets) {
      if (set.has(s.id)) {
        s.found = true;
        const m = this._meshes.get(s.id);
        if (m) m.visible = false;
      }
    }
  }

  dispose() {
    for (const m of this._meshes.values()) this._scene.remove(m);
    this._meshes.clear();
    this._geo.dispose();
    this._mat.dispose();
  }
}
