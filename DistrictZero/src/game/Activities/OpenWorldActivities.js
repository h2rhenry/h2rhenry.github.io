import { EVENTS } from '../Core/Config.js';

/**
 * Phase 6.6 Open-World Side Activities (5 activities):
 * 1. Lost Item (Park)
 * 2. Express Delivery (Residential -> Commercial)
 * 3. Roadside Assistance (Gas Station)
 * 4. Landmark Discovery (Downtown Tower Plaza)
 * 5. Collectible Cache (Industrial Yard)
 */
export class OpenWorldActivities {
  constructor(eventBus, player, progressionManager = null, inventoryManager = null) {
    this._eventBus = eventBus;
    this._player = player;
    this._progression = progressionManager;
    this._inventory = inventoryManager;

    this.activities = [
      { id: 'act_lost_item', title: 'Tìm vật phẩm thất lạc', pos: { x: -38, z: 12 }, radius: 4.5, rewardMoney: 120, rewardRep: 8, rewardItem: 'gold_watch', completed: false },
      { id: 'act_delivery', title: 'Giao hàng nhanh', pos: { x: 14, z: -18 }, radius: 4.5, rewardMoney: 150, rewardRep: 10, completed: false },
      { id: 'act_help_npc', title: 'Hỗ trợ cư dân gặp sự cố', pos: { x: -16, z: 32 }, radius: 4.5, rewardMoney: 130, rewardRep: 10, completed: false },
      { id: 'act_landmark', title: 'Khám phá Tháp Trung Tâm', pos: { x: -34, z: -22 }, radius: 6.0, rewardMoney: 140, rewardRep: 12, completed: false },
      { id: 'act_collectible', title: 'Thu thập kiện hàng dự phòng', pos: { x: 38, z: 32 }, radius: 5.0, rewardMoney: 180, rewardRep: 15, rewardItem: 'medkit', completed: false }
    ];
  }

  get completedCount() {
    return this.activities.filter((a) => a.completed).length;
  }

  update(playerPos) {
    for (const act of this.activities) {
      if (act.completed) continue;
      const dist = Math.hypot(playerPos.x - act.pos.x, playerPos.z - act.pos.z);
      if (dist <= act.radius) {
        act.completed = true;
        this._player?.addMoney?.(act.rewardMoney);
        this._progression?.addReputation?.(act.rewardRep);
        this._progression?.recordSideActivity?.();
        if (act.rewardItem) this._inventory?.addItem?.(act.rewardItem, 1, true);
        this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
          message: `Hoạt động phụ: ${act.title} (+$${act.rewardMoney}, +${act.rewardRep} Uy tín)`
        });
      }
    }
  }

  serialize() {
    return this.activities.filter((a) => a.completed).map((a) => a.id);
  }

  restore(completedIds) {
    if (!Array.isArray(completedIds)) return;
    const set = new Set(completedIds);
    for (const act of this.activities) {
      if (set.has(act.id)) act.completed = true;
    }
  }
}
