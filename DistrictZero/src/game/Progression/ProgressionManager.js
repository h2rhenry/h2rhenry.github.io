/**
 * Phase 6.8 Player Progression & Reputation tracker.
 */
export class ProgressionManager {
  constructor(eventBus) {
    this._eventBus = eventBus;
    this.reputation = 0;
    this.sideActivitiesCompleted = 0;
    this.unlockedFlags = new Set();
  }

  addReputation(amount) {
    if (amount <= 0) return;
    this.reputation += amount;
    if (this.reputation >= 50) this.unlockedFlags.add('trusted_citizen');
    if (this.reputation >= 100) this.unlockedFlags.add('city_investigator');
    this._eventBus?.emit('progression:changed', this.getSummary());
  }

  recordSideActivity() {
    this.sideActivitiesCompleted += 1;
    this._eventBus?.emit('progression:changed', this.getSummary());
  }

  getSummary() {
    return {
      reputation: this.reputation,
      sideActivitiesCompleted: this.sideActivitiesCompleted,
      unlockedFlags: Array.from(this.unlockedFlags)
    };
  }

  serialize() {
    return this.getSummary();
  }

  restore(data) {
    if (!data || typeof data !== 'object') return;
    this.reputation = typeof data.reputation === 'number' ? data.reputation : 0;
    this.sideActivitiesCompleted = typeof data.sideActivitiesCompleted === 'number' ? data.sideActivitiesCompleted : 0;
    this.unlockedFlags = new Set(Array.isArray(data.unlockedFlags) ? data.unlockedFlags : []);
    this._eventBus?.emit('progression:changed', this.getSummary());
  }
}
