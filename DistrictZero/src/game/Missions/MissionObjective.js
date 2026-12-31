/**
 * Supports all Phase 6 objective types:
 * TalkToNPC, ReachLocation, InteractWithObject, CollectItem, DeliverItem,
 * DefeatTarget, SurviveDuration, EnterVehicle, ReachVehicle, VisitLocation,
 * CompleteMission, ProtectNPC, FindObject, CustomEvent.
 */
export class MissionObjective {
  constructor(raw) {
    this.id = raw.id;
    this.type = raw.type;
    this.label = raw.label || raw.id;
    this.description = raw.description || '';
    this.targetNpcId = raw.targetNpcId || null;
    this.itemId = raw.itemId || null;
    this.position = raw.position || null;
    this.radius = raw.radius ?? 6.5;
    this.color = raw.color || '#f59e0b';
    this.marker = raw.marker || null;
    this.requiredCount = raw.requiredCount || 1;
    this.durationSec = raw.durationSec || 0;
    this.customEventName = raw.customEventName || null;

    this.currentCount = 0;
    this.elapsedSec = 0;
    this.status = 'active'; // 'active' | 'completed' | 'failed'
    this.completed = false;
  }

  increment(amount = 1) {
    if (this.completed) return;
    this.currentCount = Math.min(this.requiredCount, this.currentCount + amount);
    if (this.currentCount >= this.requiredCount) {
      this.complete();
    }
  }

  tickDuration(dt) {
    if (this.completed || this.durationSec <= 0) return;
    this.elapsedSec = Math.min(this.durationSec, this.elapsedSec + dt);
    if (this.elapsedSec >= this.durationSec) {
      this.complete();
    }
  }

  complete() {
    this.completed = true;
    this.status = 'completed';
    this.currentCount = this.requiredCount;
  }

  fail() {
    this.status = 'failed';
  }

  getProgressLabel() {
    if (this.durationSec > 0 && !this.completed) {
      return `${this.label} (${Math.ceil(this.durationSec - this.elapsedSec)}s)`;
    }
    if (this.requiredCount > 1) {
      return `${this.label} (${this.currentCount}/${this.requiredCount})`;
    }
    return this.label;
  }
}
