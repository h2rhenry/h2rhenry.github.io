/**
 * Tracks campaign mission states (completed, failed, cancelled, rewarded)
 * to guarantee rewards are never duplicated on reload or re-trigger.
 */
export class MissionTracker {
  constructor() {
    this.completedIds = new Set();
    this.failedIds = new Set();
    this.cancelledIds = new Set();
    this.rewardedIds = new Set();
  }

  markCompleted(missionId) {
    this.completedIds.add(missionId);
    this.failedIds.delete(missionId);
    this.cancelledIds.delete(missionId);
  }

  markFailed(missionId) {
    if (!this.completedIds.has(missionId)) {
      this.failedIds.add(missionId);
    }
  }

  markCancelled(missionId) {
    if (!this.completedIds.has(missionId)) {
      this.cancelledIds.add(missionId);
    }
  }

  canGrantReward(missionId) {
    return !this.rewardedIds.has(missionId);
  }

  markRewarded(missionId) {
    this.rewardedIds.add(missionId);
  }

  serialize() {
    return {
      completedIds: Array.from(this.completedIds),
      failedIds: Array.from(this.failedIds),
      cancelledIds: Array.from(this.cancelledIds),
      rewardedIds: Array.from(this.rewardedIds)
    };
  }

  restore(data) {
    if (!data || typeof data !== 'object') return;
    this.completedIds = new Set(Array.isArray(data.completedIds) ? data.completedIds : []);
    this.failedIds = new Set(Array.isArray(data.failedIds) ? data.failedIds : []);
    this.cancelledIds = new Set(Array.isArray(data.cancelledIds) ? data.cancelledIds : []);
    this.rewardedIds = new Set(Array.isArray(data.rewardedIds) ? data.rewardedIds : []);
  }
}
