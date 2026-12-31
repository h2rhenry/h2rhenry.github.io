import { EVENTS } from '../Core/Config.js';

/**
 * Phase 5 World Events Manager running 4 lightweight, non-blocking city events
 * on generous cooldowns so they enrich the open world without interrupting missions.
 */
export class WorldEventsManager {
  constructor(eventBus, inventoryManager, player) {
    this._eventBus = eventBus;
    this._inventory = inventoryManager;
    this._player = player;
    this.enabled = true;
    this._cooldown = 45;
    this._activeEvent = null;

    this.eventCatalog = [
      { id: 'traffic_slowdown', label: 'Giao thông đông đúc tại ngã tư trung tâm.', enabled: true },
      { id: 'dropped_item', label: 'Một cư dân vừa đánh rơi Đồng hồ cổ gần công viên!', enabled: true, rewardItem: 'gold_watch' },
      { id: 'power_flicker', label: 'Khu vực phía Nam vừa nhấp nháy điện nhẹ.', enabled: true },
      { id: 'store_discount', label: 'Cửa hàng tiện lợi đang mở bán Hộp sơ cứu.', enabled: true }
    ];
  }

  update(dt) {
    if (!this.enabled) return;
    this._cooldown -= dt;
    if (this._cooldown > 0) return;

    this._cooldown = 75 + Math.random() * 55;
    const pool = this.eventCatalog.filter((e) => e.enabled);
    if (pool.length === 0) return;

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this._activeEvent = chosen.id;

    if (chosen.rewardItem && this._inventory) {
      this._inventory.addItem(chosen.rewardItem, 1, true);
    }

    this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
      message: `Sự kiện thành phố: ${chosen.label}`
    });
  }
}
