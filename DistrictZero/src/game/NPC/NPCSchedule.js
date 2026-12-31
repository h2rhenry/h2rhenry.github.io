/**
 * Simple time-of-day NPC routine helper.
 * During night hours (20:00 - 05:30), pedestrians move slightly slower or linger near lit areas.
 */
export class NPCSchedule {
  constructor() {
    this.isNight = false;
  }

  setTimeState({ isNight }) {
    this.isNight = Boolean(isNight);
  }

  getSpeedMultiplier(npc) {
    if (!this.isNight) return 1.0;
    return npc.role === 'worker' ? 0.9 : 0.78;
  }
}
