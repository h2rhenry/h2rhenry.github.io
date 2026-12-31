import * as THREE from 'three';
import { COLLISION_GROUPS, makeInteractionGroup } from '../Core/Config.js';
import { NPCStateMachine, NPC_STATES } from './NPCStateMachine.js';

/**
 * Stylized neighborhood NPC with:
 * - Distinct body-part hitboxes (head, torso, left_arm, right_arm, left_leg, right_leg)
 * - Real Rapier kinematic collider synced 1:1 with the mesh
 * - Ground height clamping & forward wall/vehicle obstacle avoidance
 * - Ragdoll-compatible death & combat melee swing animation
 */
export class NPC {
  constructor(config, scene, collisionManager = null, physicsWorld = null) {
    this.config = config;
    this.id = config.id;
    this.name = config.name;
    this.role = config.role || 'pedestrian';
    this.category = config.category || 'civilian';
    this.isProtected = Boolean(config.isProtected || config.isQuestNPC || config.isEssential);
    this.isQuestNPC = Boolean(config.isQuestNPC);
    this.isEssential = Boolean(config.isEssential);
    this.canBeDamaged = config.canBeDamaged !== undefined ? Boolean(config.canBeDamaged) : !this.isProtected;
    this.canBeKilled = config.canBeKilled !== undefined ? Boolean(config.canBeKilled) : !this.isProtected;
    this.canRespawn = config.canRespawn !== undefined ? Boolean(config.canRespawn) : !this.isProtected;
    this.dialogue = config.dialogue;
    this.walkSpeed = config.walkSpeed || 1.85;
    this.fleeSpeed = config.fleeSpeed || 5.2;
    this.meleeDamage = config.meleeDamage || 9;
    this.health = config.health || 100;
    this.maxHealth = this.health;
    this.alive = true;
    this.removed = false;
    this._ragdollActive = false;

    this.waypoints = (config.waypoints || [[0, 0]]).map(([x, z]) => new THREE.Vector3(x, 0.2, z));
    this._wpIndex = 0;
    this._fleeTarget = new THREE.Vector3();
    this._idleWait = 0;
    this._hitFlashTimer = 0;
    this._stunTimer = 0;
    this._swingTimer = 0;
    this._animTime = Math.random() * 10;

    this.fsm = new NPCStateMachine(NPC_STATES.WALKING);

    const { root, rig, bodyMats } = this._buildStylizedNPC(config);
    this.root = root;
    this.group = root; // alias for RagdollManager
    this._rig = rig;
    this.parts = rig; // alias for RagdollManager
    this._bodyMats = bodyMats;

    this.position = this.root.position;
    this.position.copy(this.waypoints[0]);
    this.facingYaw = 0;

    this._scene = scene;
    this._collision = collisionManager;
    this._physicsWorld = physicsWorld;

    if (this._collision) {
      const gy = this._collision.sampleGroundHeight(this.position.x, this.position.z, 0.16);
      this.position.y = gy;
      this.colliderRef = this._collision.createNPCCollider(this.position, 0.56, 0.34);
    } else {
      this.colliderRef = null;
    }

    scene.add(this.root);
  }

  _tagPart(obj, partName) {
    obj.userData.npcId = this.id;
    obj.userData.surfaceType = 'npc';
    obj.userData.bodyPart = partName;
  }

  _buildStylizedNPC(cfg) {
    const root = new THREE.Group();
    root.name = `npc_${cfg.id}`;
    root.userData.npcId = cfg.id;
    root.userData.surfaceType = 'npc';

    const skinMat = new THREE.MeshStandardMaterial({ color: '#dfb191', roughness: 0.68 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: cfg.jacketColor || '#0f766e', roughness: 0.75 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pantsColor || '#334155', roughness: 0.85 });
    const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor || '#26211e', roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.65 });

    const body = new THREE.Group();

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.28), jacketMat);
    torso.position.y = 1.1;
    torso.castShadow = true;
    torso.receiveShadow = true;
    this._tagPart(torso, 'torso');
    body.add(torso);

    const head = new THREE.Group();
    head.position.y = 1.6;
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
    skull.castShadow = true;
    this._tagPart(skull, 'head');
    head.add(skull);
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.34), hairMat);
    hair.position.set(0, 0.15, -0.01);
    this._tagPart(hair, 'head');
    head.add(hair);
    body.add(head);

    const makeArm = (side, partName) => {
      const p = new THREE.Group();
      p.position.set(side * 0.34, 1.36, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), jacketMat);
      sleeve.position.y = -0.21;
      sleeve.castShadow = true;
      this._tagPart(sleeve, partName);
      p.add(sleeve);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.12), skinMat);
      hand.position.y = -0.47;
      this._tagPart(hand, partName);
      p.add(hand);
      body.add(p);
      return p;
    };
    const leftArm = makeArm(-1, 'left_arm');
    const rightArm = makeArm(1, 'right_arm');

    const makeLeg = (side, partName) => {
      const p = new THREE.Group();
      p.position.set(side * 0.14, 0.78, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.64, 0.18), pantsMat);
      leg.position.y = -0.32;
      leg.castShadow = true;
      leg.receiveShadow = true;
      this._tagPart(leg, partName);
      p.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.27), shoeMat);
      shoe.position.set(0, -0.7, 0.03);
      this._tagPart(shoe, partName);
      p.add(shoe);
      body.add(p);
      return p;
    };
    const leftLeg = makeLeg(-1, 'left_leg');
    const rightLeg = makeLeg(1, 'right_leg');

    root.add(body);
    return {
      root,
      rig: { body, head, leftArm, rightArm, leftLeg, rightLeg },
      bodyMats: [jacketMat, skinMat]
    };
  }

  reactToDanger(dangerOrigin) {
    if (!this.alive) return;
    const away = this.position.clone().sub(dangerOrigin);
    away.y = 0;
    if (away.lengthSq() < 0.01) away.set(1, 0, 0);
    away.normalize();

    this._fleeTarget.copy(this.position).addScaledVector(away, 18);
    this._fleeTarget.x = THREE.MathUtils.clamp(this._fleeTarget.x, -46, 46);
    this._fleeTarget.z = THREE.MathUtils.clamp(this._fleeTarget.z, -46, 46);
    this.fsm.transition(NPC_STATES.REACTING);
  }

  triggerMeleeSwing() {
    this._swingTimer = 0.28;
  }

  facePosition(pos, dt, speed = 8) {
    const dx = pos.x - this.position.x;
    const dz = pos.z - this.position.z;
    this._turnToward(Math.atan2(dx, dz), dt, speed);
    this.root.rotation.y = this.facingYaw;
  }

  moveToward(targetPos, speed, dt) {
    const dir = targetPos.clone().sub(this.position);
    dir.y = 0;
    const len = dir.length();
    if (len <= 0.05) return false;
    dir.divideScalar(len);

    // Avoid walking through buildings/vehicles using Rapier raycast
    if (this._physicsWorld) {
      const origin = new THREE.Vector3(this.position.x, this.position.y + 0.9, this.position.z);
      const mask = makeInteractionGroup(
        COLLISION_GROUPS.NPC,
        COLLISION_GROUPS.WORLD | COLLISION_GROUPS.VEHICLE
      );
      const blocked = this._physicsWorld.castRay(
        origin,
        dir,
        0.95,
        this.colliderRef?.collider || null,
        mask
      );
      if (blocked) {
        // Slide sideways gently to clear obstacle
        dir.set(-dir.z, 0, dir.x);
      }
    }

    this.position.addScaledVector(dir, speed * dt);
    this._turnToward(Math.atan2(dir.x, dir.z), dt, 8);
    this._updateAnimation(dt, speed);
    this._syncPhysics();
    return true;
  }

  applyKnockback(pushVec) {
    if (!pushVec || !this.alive) return;
    this.position.x += pushVec.x * 0.22;
    this.position.z += pushVec.z * 0.22;
    this.position.x = THREE.MathUtils.clamp(this.position.x, -108, 108);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -108, 108);
    this._stunTimer = Math.max(this._stunTimer, 0.45);
    this.fsm.transition(NPC_STATES.STUNNED);
    this._syncPhysics();
  }

  takeDamage(amount, sourcePos, meta = {}) {
    if (!this.alive) return false;
    this.health -= amount;
    this._hitFlashTimer = 0.14;
    this._bodyMats[0].emissive.set(meta.bodyPart === 'head' ? '#fbbf24' : '#ef4444');
    this._bodyMats[0].emissiveIntensity = 0.85;

    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
      this.fsm.transition(NPC_STATES.DEAD);
      this.removeCollider();
      return { killed: true, bodyPart: meta.bodyPart || 'torso' };
    }

    if (meta.bodyPart === 'head' || meta.damageType === 'melee') {
      this._stunTimer = 0.35;
      this.fsm.transition(NPC_STATES.STUNNED);
    }

    return { killed: false, bodyPart: meta.bodyPart || 'torso' };
  }

  interact() {
    if (!this.alive) return `${this.name} đã bất tỉnh.`;
    this.fsm.transition(NPC_STATES.IDLE);
    this._idleWait = 3.5;
    return `${this.name}: "${this.dialogue}"`;
  }

  update(dt, playerPos, combatAI = null) {
    if (!this.alive) return;

    this._animTime += dt;
    this.fsm.tick(dt);
    if (this._swingTimer > 0) this._swingTimer = Math.max(0, this._swingTimer - dt);

    if (this._hitFlashTimer > 0) {
      this._hitFlashTimer -= dt;
      if (this._hitFlashTimer <= 0) {
        this._bodyMats[0].emissiveIntensity = 0;
      }
    }

    if (this.fsm.state === NPC_STATES.STUNNED) {
      this._stunTimer -= dt;
      this._updateAnimation(dt, 0);
      if (this._stunTimer <= 0) {
        if (combatAI?.isCombatCapable(this)) {
          this.fsm.transition(NPC_STATES.DEFENDING);
        } else {
          this.reactToDanger(playerPos);
        }
      }
      this._syncPhysics();
      return;
    }

    if (combatAI && combatAI.updateCombat(this, dt, playerPos)) {
      this._updateAnimation(dt, this.fsm.state === NPC_STATES.ATTACKING ? 0 : this.walkSpeed * 1.45);
      this._syncPhysics();
      return;
    }

    let moveSpeed = 0;
    let target = null;

    if (this.fsm.state === NPC_STATES.IDLE) {
      this._idleWait -= dt;
      this.facePosition(playerPos, dt, 6);
      if (this._idleWait <= 0) {
        this.fsm.transition(NPC_STATES.WALKING);
      }
    } else if (this.fsm.state === NPC_STATES.WALKING || this.fsm.state === NPC_STATES.WANDERING) {
      target = this.waypoints[this._wpIndex];
      moveSpeed = this.walkSpeed;
      if (this.position.distanceTo(target) < 0.8) {
        this._wpIndex = (this._wpIndex + 1) % this.waypoints.length;
        if (Math.random() < 0.35) {
          this.fsm.transition(NPC_STATES.IDLE);
          this._idleWait = 1.6 + Math.random() * 2.0;
        }
      }
    } else if (this.fsm.state === NPC_STATES.REACTING) {
      if (this.fsm.stateTimer > 0.35) {
        this.fsm.transition(NPC_STATES.FLEEING);
      }
    } else if (this.fsm.state === NPC_STATES.FLEEING) {
      target = this._fleeTarget;
      moveSpeed = this.fleeSpeed;
      if (this.position.distanceTo(target) < 1.5 || this.fsm.stateTimer > 6.5) {
        this.fsm.transition(NPC_STATES.RETURNING);
      }
    } else if (this.fsm.state === NPC_STATES.RETURNING) {
      target = this.waypoints[this._wpIndex];
      moveSpeed = this.walkSpeed;
      if (this.position.distanceTo(target) < 1.0) {
        this.fsm.transition(NPC_STATES.WALKING);
      }
    }

    if (target && moveSpeed > 0) {
      this.moveToward(target, moveSpeed, dt);
    } else {
      this._updateAnimation(dt, 0);
      this._syncPhysics();
    }

    this.root.rotation.y = this.facingYaw;
  }

  _syncPhysics() {
    if (this._collision) {
      const gy = this._collision.sampleGroundHeight(
        this.position.x,
        this.position.z,
        0.16,
        this.colliderRef?.collider || null
      );
      this.position.y = gy;
      if (this.colliderRef?.body) {
        this._collision.syncKinematicBody(
          this.colliderRef.body,
          this.position,
          this.colliderRef.centerOffset
        );
      }
    }
  }

  removeCollider() {
    if (this.colliderRef?.body && this._physicsWorld?.world) {
      this._physicsWorld.world.removeRigidBody(this.colliderRef.body);
      this.colliderRef = null;
    }
  }

  _turnToward(targetYaw, dt, speed) {
    let diff = targetYaw - this.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.facingYaw += diff * (1 - Math.exp(-speed * dt));
  }

  _updateAnimation(dt, speed) {
    const { body, leftArm, rightArm, leftLeg, rightLeg } = this._rig;
    const damp = 1 - Math.exp(-12 * dt);

    if (this._swingTimer > 0) {
      const swing = Math.sin((this._swingTimer / 0.28) * Math.PI);
      rightArm.rotation.x = -1.55 * swing;
      leftArm.rotation.x = -0.35 * swing;
      return;
    }

    if (speed < 0.1) {
      const breath = Math.sin(this._animTime * 2.0);
      const sway = Math.sin(this._animTime * 1.1);
      body.position.y += (breath * 0.015 - body.position.y) * damp;
      leftLeg.rotation.x += (0 - leftLeg.rotation.x) * damp;
      rightLeg.rotation.x += (0 - rightLeg.rotation.x) * damp;
      leftArm.rotation.x += (sway * 0.05 - leftArm.rotation.x) * damp;
      rightArm.rotation.x += (-sway * 0.05 - rightArm.rotation.x) * damp;
    } else {
      const isFlee = this.fsm.state === NPC_STATES.FLEEING || this.fsm.state === NPC_STATES.DEFENDING;
      const freq = isFlee ? 12.0 : 6.4;
      const amp = isFlee ? 0.8 : 0.44;
      const s = Math.sin(this._animTime * freq);
      body.position.y += (Math.abs(Math.cos(this._animTime * freq)) * (isFlee ? 0.07 : 0.03) - body.position.y) * damp;
      leftLeg.rotation.x += (s * amp - leftLeg.rotation.x) * damp;
      rightLeg.rotation.x += (-s * amp - rightLeg.rotation.x) * damp;
      leftArm.rotation.x += (-s * amp * 0.85 - leftArm.rotation.x) * damp;
      rightArm.rotation.x += (s * amp * 0.85 - rightArm.rotation.x) * damp;
    }
  }

  dispose() {
    this.removed = true;
    this.removeCollider();
    this._scene.remove(this.root);
  }
}
