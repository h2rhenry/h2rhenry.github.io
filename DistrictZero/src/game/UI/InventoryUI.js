/**
 * Clean toggleable Inventory overlay (press I to open/close).
 */
export class InventoryUI {
  constructor(inventoryManager, eventBus) {
    this._inv = inventoryManager;
    this._eventBus = eventBus;
    this.isOpen = false;

    this._root = document.createElement('div');
    this._root.className = 'dz-panel dz-inventory hidden';
    this._root.innerHTML = `
      <div class="dz-panel-head">
        <span>TÚI ĐỒ (I)</span>
        <button class="dz-btn-close" id="inv-close">✕</button>
      </div>
      <div class="dz-inv-list" id="inv-list"></div>
    `;
    document.body.appendChild(this._root);

    this._list = this._root.querySelector('#inv-list');
    this._root.querySelector('#inv-close').addEventListener('click', () => this.close());
    this._eventBus.on('inventory:changed', () => {
      if (this.isOpen) this.render();
    });
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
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
    const items = this._inv.getAll();
    if (items.length === 0) {
      this._list.innerHTML = '<div class="dz-empty">Túi đồ trống.</div>';
      return;
    }

    this._list.innerHTML = '';
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'dz-inv-row';
      row.innerHTML = `
        <div class="dz-inv-icon">${item.icon || '•'}</div>
        <div class="dz-inv-meta">
          <div class="dz-inv-name">${item.name} <span>×${item.quantity}</span></div>
          <div class="dz-inv-desc">${item.description}</div>
        </div>
        <div class="dz-inv-actions">
          <button class="dz-btn-sm" data-use="${item.id}">Dùng</button>
          ${item.droppable ? `<button class="dz-btn-sm dz-btn-danger" data-drop="${item.id}">Bỏ</button>` : ''}
        </div>
      `;
      row.querySelector('[data-use]')?.addEventListener('click', () => this._inv.useItem(item.id));
      row.querySelector('[data-drop]')?.addEventListener('click', () => this._inv.dropItem(item.id));
      this._list.appendChild(row);
    }
  }

  dispose() {
    this._root.remove();
  }
}
