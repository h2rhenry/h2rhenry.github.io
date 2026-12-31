import { EVENTS } from '../Core/Config.js';

/**
 * Event-driven bridge routing gameplay events to active MissionManager objectives.
 * Cleans up listeners cleanly on dispose() so events never double-register.
 */
export class MissionEventHandler {
  constructor(eventBus, onObjectiveEvent) {
    this._eventBus = eventBus;
    this._onEvent = onObjectiveEvent;
    this._unsubs = [];

    this._sub(EVENTS.NPC_TALKED, (p) => this._onEvent('npc_talked', p));
    this._sub(EVENTS.ITEM_COLLECTED, (p) => this._onEvent('item_collected', p));
    this._sub(EVENTS.RANGE_TARGET_HIT, (p) => this._onEvent('target_hit', p));
    this._sub(EVENTS.VEHICLE_ENTERED, (p) => this._onEvent('vehicle_entered', p));
    this._sub(EVENTS.WEAPON_HIT, (p) => {
      if (p?.killed && p?.npcId) this._onEvent('npc_defeated', p);
    });
    this._sub('mission:customEvent', (p) => this._onEvent('custom_event', p));
  }

  _sub(eventName, fn) {
    this._eventBus.on(eventName, fn);
    this._unsubs.push(() => this._eventBus.off?.(eventName, fn));
  }

  dispose() {
    for (const unsub of this._unsubs) {
      unsub();
    }
    this._unsubs = [];
  }
}
