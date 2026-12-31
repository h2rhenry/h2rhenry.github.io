import { EVENTS } from '../Core/Config.js';

const PAINT_PALETTE = [
  { name: 'Xanh dương', hex: '#2563eb', cost: 40 },
  { name: 'Đỏ thể thao', hex: '#dc2626', cost: 40 },
  { name: 'Xanh ngọc', hex: '#0f766e', cost: 40 },
  { name: 'Vàng cát', hex: '#d97706', cost: 40 },
  { name: 'Đen mờ', hex: '#1e293b', cost: 40 },
  { name: 'Trắng ngọc', hex: '#e2e8f0', cost: 40 }
];

/**
 * Phase 8.2 & 8.6 Interactive Shop & Garage UI panel.
 * Allows purchasing items with money validation and repairing / customizing vehicle paint.
 */
export class ShopGarageUI {
  constructor(eventBus, player, inventoryManager, vehicleManager) {
    this._eventBus = eventBus;
    this._player = player;
    this._inventory = inventoryManager;
    this._vehicles = vehicleManager;
    this.isOpen = false;
    this.mode = 'shop'; // 'shop' | 'garage'

    this._root = document.createElement('div');
    this._root.className = 'dz-panel dz-shop hidden';
    this._root.innerHTML = `
      <div class="dz-panel-head">
        <span id="sg-title">CỬA HÀNG</span>
        <button class="dz-btn-close" id="sg-close">✕</button>
      </div>
      <div class="dz-inv-list" id="sg-body"></div>
    `;
    document.body.appendChild(this._root);

    this._title = this._root.querySelector('#sg-title');
    this._body = this._root.querySelector('#sg-body');
    this._root.querySelector('#sg-close').addEventListener('click', () => this.close());
  }

  open(mode = 'shop') {
    this.mode = mode;
    this.isOpen = true;
    this._root.classList.remove('hidden');
    document.exitPointerLock?.();
    this.render();
  }

  close() {
    this.isOpen = false;
    this._root.classList.add('hidden');
  }

  render() {
    this._body.innerHTML = '';

    if (this.mode === 'shop') {
      this._title.textContent = `CỬA HÀNG TIỆN LỢI — $${this._player.money}`;
      const catalog = [
        { id: 'medkit', name: 'Hộp sơ cứu', desc: 'Hồi ngay 45 HP', price: 60 },
        { id: 'energy_drink', name: 'Nước tăng lực', desc: 'Hồi 20 HP', price: 25 },
        { id: 'repair_kit', name: 'Bộ sửa xe', desc: 'Sửa 60% độ bền xe', price: 90 }
      ];
      for (const item of catalog) {
        const row = document.createElement('div');
        row.className = 'dz-inv-row';
        row.innerHTML = `
          <div class="dz-inv-meta">
            <div class="dz-inv-name">${item.name} <span>$${item.price}</span></div>
            <div class="dz-inv-desc">${item.desc}</div>
          </div>
          <button class="dz-btn-sm">Mua</button>
        `;
        row.querySelector('button').addEventListener('click', () => {
          if (this._player.money < item.price) {
            this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, { message: `Không đủ tiền! Cần $${item.price}.` });
            return;
          }
          this._player.addMoney(-item.price);
          this._inventory.addItem(item.id, 1, true);
          this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, { message: `Đã mua ${item.name} (-$${item.price})` });
          this.render();
        });
        this._body.appendChild(row);
      }
      return;
    }

    // Garage mode: repair & paint customization
    const v =
      this._vehicles.activeVehicle ||
      this._vehicles.getNearestEnterable(this._player.position) ||
      this._vehicles.playerVehicles[0];

    this._title.textContent = `GARA SỬA & ĐỘ XE — $${this._player.money}`;
    if (!v) {
      this._body.innerHTML = '<div class="dz-empty">Không tìm thấy phương tiện.</div>';
      return;
    }

    const hpPct = Math.round(v.damage.ratio * 100);
    const repairRow = document.createElement('div');
    repairRow.className = 'dz-inv-row';
    repairRow.innerHTML = `
      <div class="dz-inv-meta">
        <div class="dz-inv-name">${v.name} <span>(${hpPct}% HP)</span></div>
        <div class="dz-inv-desc">Sửa chữa hoàn chỉnh & phục hồi khung xe</div>
      </div>
      <button class="dz-btn-sm">Sửa ($80)</button>
    `;
    repairRow.querySelector('button').addEventListener('click', () => {
      if (this._player.money < 80) {
        this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, { message: 'Không đủ tiền! Cần $80.' });
        return;
      }
      this._player.addMoney(-80);
      v.damage.health = v.damage.maxHealth;
      v.damage.destroyed = false;
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, { message: `Đã sửa hoàn chỉnh ${v.name}!` });
      this.render();
    });
    this._body.appendChild(repairRow);

    for (const p of PAINT_PALETTE) {
      const row = document.createElement('div');
      row.className = 'dz-inv-row';
      row.innerHTML = `
        <div style="width:20px;height:20px;border-radius:4px;background:${p.hex};border:1px solid #fff3"></div>
        <div class="dz-inv-meta">
          <div class="dz-inv-name">Sơn ${p.name} <span>$${p.cost}</span></div>
        </div>
        <button class="dz-btn-sm">Sơn</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        if (this._player.money < p.cost) {
          this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, { message: `Không đủ tiền! Cần $${p.cost}.` });
          return;
        }
        this._player.addMoney(-p.cost);
        v.setPaintColor?.(p.hex);
        this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, { message: `Đã sơn ${v.name}: ${p.name}` });
        this.render();
      });
      this._body.appendChild(row);
    }
  }

  dispose() {
    this._root.remove();
  }
}
