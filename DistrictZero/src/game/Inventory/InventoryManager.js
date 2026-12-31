import itemsConfig from '../../data/itemsConfig.json';
import { EVENTS } from '../Core/Config.js';

/**
 * Phase 5 Inventory Manager backed by src/data/itemsConfig.json.
 * Protects quest items from accidental removal.
 */
export class InventoryManager {
  constructor(eventBus, player = null, vehicleManager = null) {
    this._eventBus = eventBus;
    this._player = player;
    this._vehicleManager = vehicleManager;
    this._defs = itemsConfig.items || {};
    this._items = new Map();

    // Starter items so player can immediately test Inventory UI
    this.addItem('energy_drink', 2, true);
    this.addItem('medkit', 1, true);
  }

  bindContext({ player, vehicleManager }) {
    if (player) this._player = player;
    if (vehicleManager) this._vehicleManager = vehicleManager;
  }

  getDefinition(itemId) {
    return this._defs[itemId] || null;
  }

  getAll() {
    const out = [];
    for (const [id, qty] of this._items.entries()) {
      const def = this._defs[id];
      if (!def || qty <= 0) continue;
      out.push({ ...def, quantity: qty });
    }
    return out;
  }

  addItem(itemId, count = 1, silent = false) {
    const def = this._defs[itemId];
    if (!def || count <= 0) return false;
    const prev = this._items.get(itemId) || 0;
    this._items.set(itemId, prev + count);
    if (!silent) {
      this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Nhặt: ${def.name} (+${count})`
      });
    }
    this._emit();
    return true;
  }

  useItem(itemId) {
    const def = this._defs[itemId];
    const qty = this._items.get(itemId) || 0;
    if (!def || qty <= 0) return false;

    if (def.type === 'consumable' && def.healAmount) {
      this._player?.heal?.(def.healAmount);
      this._consume(itemId);
      this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Đã dùng ${def.name} (+${def.healAmount} HP)`
      });
      return true;
    }

    if (def.type === 'utility' && def.repairRatio && this._vehicleManager && this._player) {
      const target =
        this._vehicleManager.activeVehicle ||
        this._vehicleManager.getNearestEnterable(this._player.position);
      if (!target) {
        this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
          message: 'Hãy đứng gần xe để dùng Bộ sửa xe.'
        });
        return false;
      }
      if (target.destroyed) {
        this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
          message: 'Xe đã nổ hỏng hoàn toàn, cần tới Gara.'
        });
        return false;
      }
      const addHp = target.damage.maxHealth * def.repairRatio;
      target.damage.health = Math.min(target.damage.maxHealth, target.damage.health + addHp);
      this._consume(itemId);
      this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Đã sửa ${target.name} (+${Math.round(def.repairRatio * 100)}%)`
      });
      return true;
    }

    this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
      message: `${def.name}: ${def.description}`
    });
    return false;
  }

  dropItem(itemId) {
    const def = this._defs[itemId];
    if (!def) return false;
    if (def.type === 'quest' || def.droppable === false) {
      this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: `Không thể bỏ vật phẩm nhiệm vụ: ${def.name}`
      });
      return false;
    }
    this._consume(itemId);
    this._eventBus?.emit(EVENTS.INTERACTION_FEEDBACK, {
      message: `Đã bỏ 1 ${def.name}`
    });
    return true;
  }

  _consume(itemId) {
    const next = (this._items.get(itemId) || 1) - 1;
    if (next <= 0) this._items.delete(itemId);
    else this._items.set(itemId, next);
    this._emit();
  }

  _emit() {
    this._eventBus?.emit('inventory:changed', { items: this.getAll() });
  }

  serialize() {
    const obj = {};
    for (const [id, qty] of this._items.entries()) {
      if (qty > 0) obj[id] = qty;
    }
    return obj;
  }

  restore(data) {
    if (!data || typeof data !== 'object') return;
    this._items.clear();
    for (const [id, qty] of Object.entries(data)) {
      if (this._defs[id] && typeof qty === 'number' && qty > 0) {
        this._items.set(id, Math.floor(qty));
      }
    }
    this._emit();
  }
}
