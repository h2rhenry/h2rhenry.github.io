import { NPC_STATES } from './NPCStateMachine.js';

/**
 * Role-based NPC combat behavior:
 * - Guards/workers/mechanics can counterattack in melee with range & cooldown
 * - Regular civilians panic and flee away from danger
 */
export class NPCCombatAI {
  constructor(damageManager = null) {
    this._damageManager = damageManager;
    this._combatRoles = new Set(['worker', 'guard', 'mechanic', 'security', 'vendor']);
    this._cooldowns = new Map();
  }

  setDamageManager(damageManager) {
    this._damageManager = damageManager;
  }

  isCombatCapable(npc) {
    if (!npc) return false;
    return this._combatRoles.has((npc.role || '').toLowerCase()) || npc.canFight === true;
  }

  onDamaged(npc, sourcePos) {
    if (!npc || !npc.alive) return;
    if (this.isCombatCapable(npc) && sourcePos) {
      npc.combatTargetPos = sourcePos.clone();
      npc.fsm.transition(NPC_STATES.DEFENDING);
    } else if (sourcePos) {
      npc.reactToDanger(sourcePos);
    }
  }

  updateCombat(npc, dt, playerPos) {
    if (!npc.alive) return false;

    const cd = Math.max(0, (this._cooldowns.get(npc.id) || 0) - dt);
    this._cooldowns.set(npc.id, cd);

    const dist = npc.position.distanceTo(playerPos);

    if (npc.fsm.state === NPC_STATES.DEFENDING) {
      npc.facePosition(playerPos, dt, 10);
      if (dist > 22 || npc.fsm.stateTimer > 14) {
        npc.fsm.transition(NPC_STATES.RETURNING);
        return true;
      }
      if (dist <= 2.35) {
        npc.fsm.transition(NPC_STATES.ATTACKING);
      } else {
        npc.moveToward(playerPos, npc.walkSpeed * 1.45, dt);
      }
      return true;
    }

    if (npc.fsm.state === NPC_STATES.ATTACKING) {
      npc.facePosition(playerPos, dt, 12);
      if (dist > 3.1) {
        npc.fsm.transition(NPC_STATES.DEFENDING);
        return true;
      }
      if (cd <= 0 && this._damageManager) {
        this._damageManager.applyDamage({
          targetType: 'player',
          baseDamage: npc.meleeDamage || 9,
          damageType: 'melee',
          sourcePos: npc.position.clone()
        });
        this._cooldowns.set(npc.id, 1.15);
        npc.triggerMeleeSwing();
      }
      return true;
    }

    return false;
  }
}
