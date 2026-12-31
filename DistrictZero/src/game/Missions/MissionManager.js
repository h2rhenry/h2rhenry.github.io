import * as THREE from 'three';
import { EVENTS } from '../Core/Config.js';
import { MissionDatabase } from './MissionDatabase.js';
import { MissionCondition } from './MissionCondition.js';
import { MissionObjective } from './MissionObjective.js';
import { MissionProgress } from './MissionProgress.js';
import { MissionReward } from './MissionReward.js';
import { MissionTracker } from './MissionTracker.js';
import { MissionEventHandler } from './MissionEventHandler.js';

/**
 * Modular Phase 6 Mission Manager running the 7-mission Story Campaign.
 * Supports sequential & parallel objectives, all 14 objective types,
 * fail/cancel, anti-duplicate reward tracking, and Save/Load restoration.
 */
export class MissionManager {
  constructor(scene, eventBus, player, audioManager, interactionSystem) {
    this._scene = scene;
    this._eventBus = eventBus;
    this._player = player;
    this._audio = audioManager;
    this._interaction = interactionSystem;
    this._progression = null;
    this._inventory = null;

    this.database = new MissionDatabase();
    this.tracker = new MissionTracker();
    this.activeProgress = null;

    this._beacon = this._createWaypointBeacon();
    this._scene.add(this._beacon);

    this._eventHandler = new MissionEventHandler(eventBus, (kind, payload) =>
      this._handleObjectiveEvent(kind, payload)
    );

    const firstId = this.database.getFirstId();
    if (firstId) this.startMission(firstId);
  }

  bindPhase6({ progressionManager, inventoryManager }) {
    if (progressionManager) this._progression = progressionManager;
    if (inventoryManager) this._inventory = inventoryManager;
  }

  get currentObjectiveMarker() {
    const objs = this._getActiveObjectives();
    const first = objs.find((o) => o.marker);
    return first ? first.marker : null;
  }

  _getActiveObjectives() {
    if (!this.activeProgress) return [];
    const def = this.activeProgress.definition;
    if (def.sequential) {
      const cur = this.activeProgress.currentObjective;
      return cur ? [cur] : [];
    }
    return this.activeProgress.objectives.filter((o) => !o.completed && o.status === 'active');
  }

  _createWaypointBeacon() {
    const geo = new THREE.CylinderGeometry(0.35, 0.35, 22, 12, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.userData.ignoreRaycast = true;
    return mesh;
  }

  _handleObjectiveEvent(kind, payload) {
    const active = this._getActiveObjectives();
    if (active.length === 0) return;

    let changed = false;
    for (const obj of active) {
      const t = obj.type.toLowerCase();
      if (kind === 'npc_talked') {
        if ((t === 'talktonpc' || t === 'talk_to_npc' || t === 'deliveritem' || t === 'deliver_item') && obj.targetNpcId === payload?.npcId) {
          obj.complete();
          changed = true;
        }
      } else if (kind === 'item_collected') {
        if ((t === 'collectitem' || t === 'collect_item' || t === 'findobject') && obj.itemId === payload?.itemId) {
          obj.complete();
          changed = true;
        }
      } else if (kind === 'target_hit') {
        if (t === 'defeattarget' || t === 'target_practice') {
          obj.increment(1);
          changed = true;
        }
      } else if (kind === 'npc_defeated') {
        if (t === 'defeattarget') {
          obj.increment(1);
          changed = true;
        }
      } else if (kind === 'vehicle_entered') {
        if (t === 'entervehicle' || t === 'reachvehicle') {
          obj.complete();
          changed = true;
        }
      } else if (kind === 'custom_event') {
        if (t === 'customevent' && obj.customEventName === payload?.eventName) {
          obj.complete();
          changed = true;
        }
      }
    }

    if (changed) {
      this._checkProgress();
    }
  }

  startMission(missionId, ignoreConditions = false) {
    const def = this.database.getById(missionId);
    if (!def) {
      this.activeProgress = null;
      this._beacon.visible = false;
      this._emitUpdate();
      return false;
    }

    if (!ignoreConditions) {
      const rep = this._progression?.reputation ?? 0;
      if (!MissionCondition.canUnlock(def, this.tracker.completedIds, rep)) {
        // Still allow progression seamlessly when campaign flows linearly
      }
    }

    const objectives = def.objectives.map((o) => new MissionObjective(o));
    this.activeProgress = new MissionProgress(def, objectives);

    for (const o of objectives) {
      const t = o.type.toLowerCase();
      if ((t === 'collectitem' || t === 'collect_item' || t === 'findobject') && o.itemId && o.position) {
        this._interaction?.spawnDynamicItem?.({
          id: o.itemId,
          type: 'pickup_mission_item',
          label: o.label || 'Vật phẩm nhiệm vụ',
          actionText: 'Thu thập',
          position: o.position,
          color: o.color
        });
      }
    }

    this._eventBus.emit(EVENTS.MISSION_STARTED, {
      id: def.id,
      title: `${def.chapter}: ${def.title}`,
      description: def.description
    });
    this._emitUpdate();
    return true;
  }

  failActiveMission() {
    if (!this.activeProgress) return;
    const def = this.activeProgress.definition;
    this.tracker.markFailed(def.id);
    this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
      message: `Nhiệm vụ thất bại: ${def.title}`
    });
    this.activeProgress = null;
    this._beacon.visible = false;
    this._emitUpdate();
  }

  cancelActiveMission() {
    if (!this.activeProgress) return;
    const def = this.activeProgress.definition;
    this.tracker.markCancelled(def.id);
    this.activeProgress = null;
    this._beacon.visible = false;
    this._emitUpdate();
  }

  _checkProgress() {
    if (!this.activeProgress) return;
    if (this.activeProgress.isCompleted) {
      const def = this.activeProgress.definition;
      this.tracker.markCompleted(def.id);

      let reward = { money: 0, reputation: 0, items: [] };
      if (this.tracker.canGrantReward(def.id)) {
        reward = MissionReward.grant(def, this._player, this._progression, this._inventory);
        this.tracker.markRewarded(def.id);
      }

      this._audio?.playInteract?.();
      this._eventBus.emit(EVENTS.MISSION_COMPLETED, {
        id: def.id,
        title: def.title,
        rewardMoney: reward.money,
        rewardReputation: reward.reputation
      });

      if (def.nextMissionId) {
        this.startMission(def.nextMissionId, true);
      } else {
        this.activeProgress = null;
        this._beacon.visible = false;
        this._emitUpdate();
      }
    } else {
      this._emitUpdate();
    }
  }

  _emitUpdate() {
    if (!this.activeProgress) {
      this._eventBus.emit(EVENTS.MISSION_UPDATED, null);
      return;
    }
    const def = this.activeProgress.definition;
    const activeObjs = this._getActiveObjectives();
    const label = activeObjs.map((o) => o.getProgressLabel()).join(' | ') || 'Hoàn thành';

    this._eventBus.emit(EVENTS.MISSION_UPDATED, {
      id: def.id,
      chapter: def.chapter,
      title: `${def.chapter} — ${def.title}`,
      description: def.description,
      objectiveLabel: label,
      completedCount: this.activeProgress.objectives.filter((o) => o.completed).length,
      totalCount: this.activeProgress.objectives.length
    });
  }

  update(dt, playerPos, isDriving) {
    const active = this._getActiveObjectives();
    if (active.length === 0) {
      this._beacon.visible = false;
      return;
    }

    const marker = active.find((o) => o.marker)?.marker || null;
    if (marker) {
      this._beacon.visible = true;
      this._beacon.position.set(marker[0], 11, marker[2]);
      this._beacon.rotation.y += dt * 0.6;
    } else {
      this._beacon.visible = false;
    }

    let changed = false;
    for (const obj of active) {
      const t = obj.type.toLowerCase();
      if ((t === 'reachlocation' || t === 'visitlocation' || t === 'go_to_location') && obj.position) {
        const dist = Math.hypot(playerPos.x - obj.position[0], playerPos.z - obj.position[2]);
        if (dist <= obj.radius) {
          obj.complete();
          changed = true;
        }
      } else if (t === 'drive_to_location' && obj.position && isDriving) {
        const dist = Math.hypot(playerPos.x - obj.position[0], playerPos.z - obj.position[2]);
        if (dist <= obj.radius) {
          obj.complete();
          changed = true;
        }
      } else if (t === 'surviveduration' || t === 'protectnpc') {
        const prevSec = Math.floor(obj.elapsedSec);
        obj.tickDuration(dt);
        if (obj.completed) {
          changed = true;
        } else if (Math.floor(obj.elapsedSec) !== prevSec) {
          this._emitUpdate();
        }
      }
    }

    if (changed) {
      this._checkProgress();
    }
  }

  serialize() {
    return {
      tracker: this.tracker.serialize(),
      activeMissionId: this.activeProgress?.definition.id || null,
      activeObjectives: this.activeProgress
        ? this.activeProgress.objectives.map((o) => ({
            id: o.id,
            completed: o.completed,
            currentCount: o.currentCount,
            elapsedSec: o.elapsedSec
          }))
        : []
    };
  }

  restore(data) {
    if (!data || typeof data !== 'object') return;
    if (data.tracker) this.tracker.restore(data.tracker);
    if (data.activeMissionId && !this.tracker.completedIds.has(data.activeMissionId)) {
      this.startMission(data.activeMissionId, true);
      if (this.activeProgress && Array.isArray(data.activeObjectives)) {
        for (const saved of data.activeObjectives) {
          const obj = this.activeProgress.objectives.find((o) => o.id === saved.id);
          if (!obj) continue;
          obj.currentCount = saved.currentCount || 0;
          obj.elapsedSec = saved.elapsedSec || 0;
          if (saved.completed) obj.complete();
        }
      }
      this._emitUpdate();
    } else if (this.tracker.completedIds.size > 0 && !data.activeMissionId) {
      this.activeProgress = null;
      this._beacon.visible = false;
      this._emitUpdate();
    }
  }

  dispose() {
    this._eventHandler.dispose();
    this._scene.remove(this._beacon);
    this._beacon.geometry.dispose();
    this._beacon.material.dispose();
  }
}
