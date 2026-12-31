/**
 * Minimal Phase 5 City Response / Wanted System.
 * Levels: 0 = NORMAL, 1 = ALERT, 2 = WANTED.
 */
export class WantedSystem {
  constructor(eventBus) {
    this._eventBus = eventBus;
    this.level = 0;
    this.score = 0;
    this._decayDelay = 0;

    this._badge = document.createElement('div');
    this._badge.className = 'wanted-badge hidden';
    document.body.appendChild(this._badge);
  }

  get stateLabel() {
    if (this.level >= 2) return 'WANTED';
    if (this.level === 1) return 'ALERT';
    return 'NORMAL';
  }

  addHeat(amount) {
    const prev = this.level;
    this.score = Math.min(100, this.score + amount);
    this._decayDelay = 12;
    this.level = this.score >= 55 ? 2 : this.score >= 22 ? 1 : 0;
    this._render();
    if (this.level !== prev) {
      this._eventBus?.emit('wanted:changed', { level: this.level, label: this.stateLabel });
    }
  }

  update(dt) {
    if (this.score <= 0) return;
    if (this._decayDelay > 0) {
      this._decayDelay -= dt;
      return;
    }
    const prev = this.level;
    this.score = Math.max(0, this.score - dt * 5.0);
    this.level = this.score >= 55 ? 2 : this.score >= 22 ? 1 : 0;
    this._render();
    if (this.level !== prev) {
      this._eventBus?.emit('wanted:changed', { level: this.level, label: this.stateLabel });
    }
  }

  _render() {
    if (this.level <= 0) {
      this._badge.classList.add('hidden');
      return;
    }
    this._badge.classList.remove('hidden');
    this._badge.classList.toggle('wanted-high', this.level >= 2);
    this._badge.textContent = this.level >= 2 ? '★★ WANTED' : '★ ALERT';
  }

  dispose() {
    this._badge.remove();
  }
}
