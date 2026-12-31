export class MissionDefinition {
  constructor(raw) {
    this.id = raw.id;
    this.chapter = raw.chapter || 'Main';
    this.title = raw.title;
    this.summary = raw.summary || raw.description || '';
    this.description = raw.description || raw.summary || '';
    this.relatedNpcIds = Array.isArray(raw.relatedNpcIds) ? raw.relatedNpcIds : [];
    this.location = raw.location || 'District Zero';
    this.unlockConditions = raw.unlockConditions || { completedMissions: [], minReputation: 0 };
    this.sequential = raw.sequential !== false;
    this.rewardMoney = raw.rewardMoney || 0;
    this.rewardReputation = raw.rewardReputation || 0;
    this.rewardItems = Array.isArray(raw.rewardItems) ? raw.rewardItems : [];
    this.objectives = raw.objectives || [];
    this.nextMissionId = raw.nextMissionId || null;
  }
}
