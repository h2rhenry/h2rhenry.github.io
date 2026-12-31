import * as THREE from 'three';
import interactablesConfig from '../../data/interactablesConfig.json';
import { EVENTS } from '../Core/Config.js';
import { Interactable } from './Interactable.js';

/**
 * Raycast + proximity interaction system supporting:
 * - NPC talk (emits NPC_TALKED for MissionManager)
 * - World pickups & dynamic mission items (emits ITEM_COLLECTED)
 * - Toggleable objects
 * - Entering & exiting player-drivable vehicles via key `E`
 */
export class InteractionSystem {
  constructor(scene, eventBus, audioManager, player, npcManager, vehicleManager = null) {
    this._scene = scene;
    this._eventBus = eventBus;
    this._audio = audioManager;
    this._player = player;
    this._npcManager = npcManager;
    this._vehicleManager = vehicleManager;
    this._maxDist = interactablesConfig.maxDistance || 3.5;

    this._items = new Map();
    for (const cfg of interactablesConfig.items) {
      const item = new Interactable(cfg, scene);
      this._items.set(item.id, item);
    }

    this._raycaster = new THREE.Raycaster();
    this._dir = new THREE.Vector3();
    this._currentTarget = null;
    this._lastPromptKey = '';

    this._eventBus.on(EVENTS.INTERACT_REQUEST, () => this._handleInteract());
  }

  spawnDynamicItem(cfg) {
    if (this._items.has(cfg.id)) return;
    const item = new Interactable(cfg, this._scene);
    this._items.set(item.id, item);
  }

  update(dt, camera, isLocked) {
    for (const item of this._items.values()) {
      item.update(dt);
    }

    if (!isLocked) {
      this._setCurrentTarget(null);
      return;
    }

    // While driving, E exits the vehicle
    if (this._vehicleManager?.activeVehicle) {
      this._setCurrentTarget({
        kind: 'vehicle_exit',
        ref: this._vehicleManager.activeVehicle,
        label: this._vehicleManager.activeVehicle.name,
        action: 'Xuống xe'
      });
      return;
    }

    // Raycast check for objects & NPCs in view
    camera.getWorldDirection(this._dir);
    this._raycaster.set(camera.position, this._dir);
    this._raycaster.near = 0.2;
    this._raycaster.far = this._maxDist;

    const hits = this._raycaster.intersectObjects(this._scene.children, true);
    let found = null;

    for (const hit of hits) {
      const obj = hit.object;
      if (!obj.visible || obj.userData.isViewmodel || obj.userData.ignoreRaycast) continue;

      const interactableId = this._findData(obj, 'interactableId');
      if (interactableId) {
        const item = this._items.get(interactableId);
        if (item && item.active) {
          found = { kind: 'item', ref: item, label: item.label, action: item.actionText };
          break;
        }
      }

      const npcId = this._findData(obj, 'npcId');
      if (npcId) {
        const npc = this._npcManager?.getNPCById(npcId);
        if (npc) {
          found = { kind: 'npc', ref: npc, label: npc.name, action: 'Nói chuyện' };
          break;
        }
      }
    }

    // Proximity fallback for entering nearby vehicle
    if (!found && this._vehicleManager) {
      const nearCar = this._vehicleManager.getNearestEnterable(this._player.position);
      if (nearCar) {
        found = { kind: 'vehicle_enter', ref: nearCar, label: nearCar.name, action: 'Lên xe' };
      }
    }

    this._setCurrentTarget(found);
  }

  _setCurrentTarget(target) {
    if (this._currentTarget?.kind === 'item') {
      this._currentTarget.ref.setHighlighted(false);
    }
    this._currentTarget = target;
    if (target?.kind === 'item') {
      target.ref.setHighlighted(true);
    }

    const key = target ? `${target.kind}:${target.label}` : '';
    if (key !== this._lastPromptKey) {
      this._lastPromptKey = key;
      this._eventBus.emit(
        EVENTS.INTERACTION_TARGET_CHANGED,
        target ? { label: target.label, action: target.action } : null
      );
    }
  }

  _handleInteract() {
    const t = this._currentTarget;
    if (!t) return;

    if (t.kind === 'vehicle_enter') {
      this._audio.playInteract();
      this._vehicleManager?.enterVehicle(t.ref, this._player);
      this._setCurrentTarget(null);
      return;
    }

    if (t.kind === 'vehicle_exit') {
      this._audio.playInteract();
      this._vehicleManager?.exitVehicle(this._player);
      this._setCurrentTarget(null);
      return;
    }

    this._audio.playInteract();

    if (t.kind === 'npc') {
      const message = t.ref.interact();
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, { message });
      this._eventBus.emit(EVENTS.NPC_TALKED, { npcId: t.ref.id });
      return;
    }

    const item = t.ref;
    if (item.type === 'pickup_money') {
      this._player.addMoney(item.value);
      item.consume();
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `+$${item.value} (${item.label})`
      });
    } else if (item.type === 'pickup_health') {
      this._player.heal(item.value);
      item.consume();
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `+${item.value} HP (${item.label})`
      });
    } else if (item.type === 'pickup_mission_item') {
      item.consume();
      this._eventBus.emit(EVENTS.ITEM_COLLECTED, { itemId: item.id });
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Đã thu thập: ${item.label}`
      });
    } else if (item.type === 'toggle_object') {
      item.toggled = !item.toggled;
      item.mesh.material.color.set(item.toggled ? '#22c55e' : '#f59e0b');
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `${item.label}: ${item.toggled ? 'ĐÃ BẬT' : 'ĐÃ TẮT'}`
      });
    }

    this._setCurrentTarget(null);
  }

  _findData(obj, key) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData[key] !== undefined) return cur.userData[key];
      cur = cur.parent;
    }
    return null;
  }

  dispose() {
    for (const item of this._items.values()) {
      item.dispose();
    }
    this._items.clear();
  }
}
