/**
 * Evaluates mission unlock conditions against completed mission set and player reputation.
 */
export class MissionCondition {
  static canUnlock(missionDef, completedSet, reputation = 0) {
    const cond = missionDef?.unlockConditions;
    if (!cond) return true;

    if (typeof cond.minReputation === 'number' && reputation < cond.minReputation) {
      return false;
    }

    if (Array.isArray(cond.completedMissions)) {
      for (const reqId of cond.completedMissions) {
        if (!completedSet.has(reqId)) return false;
      }
    }

    return true;
  }
}
