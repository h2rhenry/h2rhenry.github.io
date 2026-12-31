export class MissionProgress {
  constructor(definition, objectives) {
    this.definition = definition;
    this.objectives = objectives;
    this.status = 'active';
  }

  get currentObjective() {
    return this.objectives.find((o) => !o.completed) || null;
  }

  get isCompleted() {
    return this.objectives.every((o) => o.completed);
  }
}
