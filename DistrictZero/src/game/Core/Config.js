export const COLLISION_GROUPS = Object.freeze({
  WORLD: 0x0001,
  PLAYER: 0x0002,
  NPC: 0x0004,
  VEHICLE: 0x0008,
  INTERACTABLE: 0x0010,
  ALL: 0xffff
});

export function makeInteractionGroup(membership, filter) {
  return ((membership & 0xffff) << 16) | (filter & 0xffff);
}

export const GRAPHICS_PRESETS = Object.freeze({
  low: {
    id: 'low',
    label: 'LOW',
    pixelRatioCap: 1.0,
    shadowMapSize: 1024,
    enableBloom: false,
    fogFar: 165
  },
  medium: {
    id: 'medium',
    label: 'MEDIUM',
    pixelRatioCap: 1.5,
    shadowMapSize: 2048,
    enableBloom: false,
    fogFar: 215
  },
  high: {
    id: 'high',
    label: 'HIGH',
    pixelRatioCap: 2.0,
    shadowMapSize: 2048,
    enableBloom: true,
    fogFar: 250
  }
});

export const ENGINE_CONFIG = Object.freeze({
  fixedTimeStep: 1 / 60,
  maxFrameDelta: 0.05,
  maxSubSteps: 4,
  shadowMapSize: 2048,
  shadowFrustumSize: 44,
  defaultGraphicsPreset: 'medium',
  hdriPath: './assets/hdri/park_parking_1k.hdr'
});

export const EVENTS = Object.freeze({
  POINTER_LOCK_CHANGED: 'input:pointerLockChanged',
  CAMERA_MODE_TOGGLE: 'input:cameraModeToggle',
  DEBUG_TOGGLE: 'input:debugToggle',
  CROSSHAIR_CYCLE: 'input:crosshairCycle',
  GRAPHICS_CYCLE: 'input:graphicsCycle',
  TIME_JUMP: 'input:timeJump',
  WEATHER_CYCLE: 'input:weatherCycle',
  HORN_TRIGGER: 'input:hornTrigger',
  WEAPON_SWITCH_REQUEST: 'input:weaponSwitchRequest',
  WEAPON_RELOAD_REQUEST: 'input:weaponReloadRequest',
  INTERACT_REQUEST: 'input:interactRequest',
  CHUNK_LOADED: 'world:chunkLoaded',
  CHUNK_UNLOADED: 'world:chunkUnloaded',
  DISTRICT_CHANGED: 'world:districtChanged',
  PLAYER_STATE_CHANGED: 'player:stateChanged',
  PLAYER_STATS_CHANGED: 'player:statsChanged',
  WEAPON_CHANGED: 'weapon:changed',
  WEAPON_FIRED: 'weapon:fired',
  WEAPON_HIT: 'weapon:hit',
  COMBAT_GUNFIRE_ALERT: 'combat:gunfireAlert',
  RANGE_TARGET_HIT: 'combat:rangeTargetHit',
  INTERACTION_TARGET_CHANGED: 'interaction:targetChanged',
  INTERACTION_FEEDBACK: 'interaction:feedback',
  NPC_TALKED: 'npc:talked',
  ITEM_COLLECTED: 'item:collected',
  VEHICLE_ENTERED: 'vehicle:entered',
  VEHICLE_EXITED: 'vehicle:exited',
  MISSION_UPDATED: 'mission:updated',
  MISSION_STARTED: 'mission:started',
  MISSION_COMPLETED: 'mission:completed',
  TIME_CHANGED: 'env:timeChanged',
  WEATHER_CHANGED: 'env:weatherChanged',
  GRAPHICS_CHANGED: 'graphics:changed',
  ADS_CHANGED: 'ads:changed',
  SAVE_GAME: 'save:requested',
  LOAD_GAME: 'load:requested',
  PLAYER_DAMAGED: 'player:damaged',
  VEHICLE_DAMAGED: 'vehicle:damaged',
  INVENTORY_TOGGLE: 'input:inventoryToggle',
  COLLISION_DEBUG_TOGGLE: 'input:collisionDebugToggle',
  MAP_TOGGLE: 'input:mapToggle'
});
