import * as THREE from 'three';

/**
 * Supports two animation paths cleanly:
 * 1) GLB AnimationMixer cross-fading when a rigged character GLB has named clips.
 * 2) Smooth procedural limb animation fallback for the built-in stylized humanoid.
 *
 * Phase 2 Fix:
 * - Removed the conflicting `horizontalSpeed > 0.2 -> setState('walk')` override
 *   that caused legs to keep walking while idle.
 * - Idle explicitly locks both legs smoothly to neutral stance (0 rad) while preserving
 *   subtle natural arm sway, shoulder roll, torso breathing, and slight head drift.
 */
export class PlayerAnimator {
  constructor() {
    this._mixer = null;
    this._actions = new Map();
    this._currentState = 'idle';
    this._currentAction = null;

    this._rig = null;
    this._time = 0;
    this._landTimer = 0;
  }

  attachGLTF(root, animations) {
    if (!animations || animations.length === 0) return false;
    this._mixer = new THREE.AnimationMixer(root);
    this._actions.clear();

    const aliasMap = {
      idle: ['idle', 'stand', 'breath'],
      walk: ['walk'],
      run: ['run', 'sprint', 'jog'],
      jump: ['jump', 'leap'],
      fall: ['fall', 'air'],
      land: ['land']
    };

    for (const clip of animations) {
      const lower = clip.name.toLowerCase();
      for (const [state, keywords] of Object.entries(aliasMap)) {
        if (!this._actions.has(state) && keywords.some((kw) => lower.includes(kw))) {
          const action = this._mixer.clipAction(clip);
          if (state === 'jump' || state === 'land') {
            action.setLoop(THREE.LoopOnce, 1);
            action.clampWhenFinished = true;
          }
          this._actions.set(state, action);
        }
      }
    }

    if (this._actions.has('idle')) {
      this._currentAction = this._actions.get('idle');
      this._currentAction.reset().setEffectiveWeight(1).play();
      return true;
    }
    return false;
  }

  attachProceduralRig(rig) {
    this._rig = rig;
  }

  setState(nextState) {
    if (nextState === this._currentState) return;
    if (nextState === 'land') {
      this._landTimer = 0.16;
    }
    this._currentState = nextState;

    if (this._mixer && this._actions.has(nextState)) {
      const nextAction = this._actions.get(nextState);
      if (nextAction !== this._currentAction) {
        nextAction.reset().setEffectiveWeight(1).fadeIn(0.16).play();
        if (this._currentAction) {
          this._currentAction.fadeOut(0.16);
        }
        this._currentAction = nextAction;
      }
    }
  }

  update(dt) {
    this._time += dt;
    if (this._landTimer > 0) {
      this._landTimer = Math.max(0, this._landTimer - dt);
    }

    if (this._mixer) {
      this._mixer.update(dt);
      return;
    }

    if (!this._rig) return;
    const { body, head, leftArm, rightArm, leftLeg, rightLeg } = this._rig;
    const damp = 1 - Math.exp(-15 * dt);

    let targetBodyY = 0;
    let targetBodyTiltX = 0;
    let targetBodyRollZ = 0;
    let targetLeftLegX = 0;
    let targetRightLegX = 0;
    let targetLeftArmX = 0;
    let targetRightArmX = 0;
    let targetLeftArmZ = 0;
    let targetRightArmZ = 0;
    let targetHeadX = 0;
    let targetHeadY = 0;

    if (this._currentState === 'idle') {
      // Natural breathing + gentle arm & shoulder sway; legs firmly planted at 0
      const breath = Math.sin(this._time * 2.1);
      const sway = Math.sin(this._time * 1.15);
      targetBodyY = breath * 0.018;
      targetBodyRollZ = sway * 0.012;
      targetLeftLegX = 0;
      targetRightLegX = 0;
      targetLeftArmX = sway * 0.055;
      targetRightArmX = -sway * 0.055;
      targetLeftArmZ = 0.035 + breath * 0.018;
      targetRightArmZ = -0.035 - breath * 0.018;
      targetHeadX = breath * 0.015;
      targetHeadY = sway * 0.03;
    } else if (this._currentState === 'walk' || this._currentState === 'run') {
      const isRun = this._currentState === 'run';
      const freq = isRun ? 11.5 : 7.8;
      const amp = isRun ? 0.78 : 0.48;
      const stride = Math.sin(this._time * freq);
      const bob = Math.abs(Math.cos(this._time * freq)) * (isRun ? 0.075 : 0.038);

      targetBodyY = bob;
      targetBodyTiltX = isRun ? 0.14 : 0.04;
      targetLeftLegX = stride * amp;
      targetRightLegX = -stride * amp;
      targetLeftArmX = -stride * amp * 0.85;
      targetRightArmX = stride * amp * 0.85;
      targetLeftArmZ = 0.03;
      targetRightArmZ = -0.03;
      targetHeadX = isRun ? -0.08 : -0.02;
    } else if (this._currentState === 'jump') {
      targetBodyY = 0.04;
      targetLeftLegX = -0.35;
      targetRightLegX = 0.25;
      targetLeftArmX = -0.45;
      targetRightArmX = -0.45;
    } else if (this._currentState === 'fall') {
      targetLeftLegX = Math.sin(this._time * 9) * 0.12 - 0.16;
      targetRightLegX = -targetLeftLegX;
      targetLeftArmX = -0.7;
      targetRightArmX = -0.7;
    } else if (this._currentState === 'land') {
      targetBodyY = -0.1;
      targetBodyTiltX = 0.14;
      targetLeftLegX = 0.2;
      targetRightLegX = 0.2;
    }

    body.position.y += (targetBodyY - body.position.y) * damp;
    body.rotation.x += (targetBodyTiltX - body.rotation.x) * damp;
    body.rotation.z += (targetBodyRollZ - body.rotation.z) * damp;
    head.rotation.x += (targetHeadX - head.rotation.x) * damp;
    head.rotation.y += (targetHeadY - head.rotation.y) * damp;
    leftLeg.rotation.x += (targetLeftLegX - leftLeg.rotation.x) * damp;
    rightLeg.rotation.x += (targetRightLegX - rightLeg.rotation.x) * damp;
    leftArm.rotation.x += (targetLeftArmX - leftArm.rotation.x) * damp;
    rightArm.rotation.x += (targetRightArmX - rightArm.rotation.x) * damp;
    leftArm.rotation.z += (targetLeftArmZ - leftArm.rotation.z) * damp;
    rightArm.rotation.z += (targetRightArmZ - rightArm.rotation.z) * damp;
  }

  get state() {
    return this._currentState;
  }

  dispose() {
    this._mixer?.stopAllAction();
    this._mixer = null;
    this._actions.clear();
  }
}
