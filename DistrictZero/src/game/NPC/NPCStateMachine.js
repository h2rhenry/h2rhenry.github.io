export const NPC_STATES = Object.freeze({
  IDLE: 'idle',
  WALKING: 'walking',
  WANDERING: 'wandering',
  REACTING: 'reacting',
  FLEEING: 'fleeing',
  DEFENDING: 'defending',
  ATTACKING: 'attacking',
  STUNNED: 'stunned',
  RETURNING: 'returning',
  DEAD: 'dead'
});

/**
 * Finite State Machine for neighborhood NPCs (expanded in Phase 4).
 */
export class NPCStateMachine {
  constructor(initialState = NPC_STATES.WALKING) {
    this.state = initialState;
    this.stateTimer = 0;
  }

  transition(nextState) {
    if (this.state === nextState) return;
    this.state = nextState;
    this.stateTimer = 0;
  }

  tick(dt) {
    this.stateTimer += dt;
  }
}
