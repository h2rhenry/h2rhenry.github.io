/**
 * Generic Object Pool prepared for Phase 2+ combat effects, tracers, and decals.
 */
export class ObjectPool {
  constructor(factoryFn, resetFn = null, initialSize = 0) {
    this._factoryFn = factoryFn;
    this._resetFn = resetFn;
    this._available = [];
    this._inUse = new Set();

    for (let i = 0; i < initialSize; i += 1) {
      this._available.push(this._factoryFn());
    }
  }

  acquire() {
    const item = this._available.length > 0 ? this._available.pop() : this._factoryFn();
    this._inUse.add(item);
    return item;
  }

  release(item) {
    if (!this._inUse.has(item)) return;
    this._inUse.delete(item);
    this._resetFn?.(item);
    this._available.push(item);
  }

  releaseAll() {
    for (const item of [...this._inUse]) {
      this.release(item);
    }
  }

  get activeCount() {
    return this._inUse.size;
  }

  get availableCount() {
    return this._available.length;
  }
}
