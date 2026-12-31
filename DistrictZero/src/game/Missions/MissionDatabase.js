import missionsConfig from '../../data/missionsConfig.json';
import { MissionDefinition } from './MissionDefinition.js';

/**
 * Centralized read-only database of all campaign missions loaded from JSON.
 */
export class MissionDatabase {
  constructor() {
    this.campaignTitle = missionsConfig.campaignTitle || 'District Zero';
    this._missions = new Map();
    this._order = [];

    for (const raw of missionsConfig.missions || []) {
      const def = new MissionDefinition(raw);
      this._missions.set(def.id, def);
      this._order.push(def.id);
    }
  }

  getById(id) {
    return this._missions.get(id) || null;
  }

  getAll() {
    return this._order.map((id) => this._missions.get(id));
  }

  getFirstId() {
    return this._order[0] || null;
  }
}
