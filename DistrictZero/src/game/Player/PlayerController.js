import * as THREE from 'three';
import { EVENTS } from '../Core/Config.js';
import { PlayerAnimator } from './PlayerAnimator.js';

/**
 * Kinematic player controller backed by Rapier's CharacterController.
 * Intentionally decoupled from weapons, vehicles, and mission logic.
 */
export class PlayerController {
  constructor(config, scene, physicsWorld, assetManager, eventBus) {
    this.config = config;
    this._scene = scene;
    this._physicsWorld = physicsWorld;
    this._assetManager = assetManager;
    this._eventBus = eventBus;

    this.root = new THREE.Group();
    this.root.name = 'player_root';
    this.modelPivot = new THREE.Group();
    this.root.add(this.modelPivot);

    this.position = new THREE.Vector3(...config.spawnPosition);
    this.horizontalVelocity = new THREE.Vector3();
    this.verticalVelocity = 0;
    this.facingYaw = Math.PI;
    this.grounded = true;
    this._wasGrounded = true;
    this._coyoteTimer = 0;
    this._jumpBufferTimer = 0;
    this._landCooldown = 0;

    // Basic Phase 2 player stats
    this.health = 100;
    this.maxHealth = 100;
    this.money = 500;
    // Phase 7: Sprint & Stamina + Slide
    this.stamina = 100;
    this.maxStamina = 100;
    this._staminaDelay = 0;
    this.isSprinting = false;
    this.isSliding = false;
    this._slideTimer = 0;
    this._slideDir = new THREE.Vector3(0, 0, -1);
    this._slideSpeed = 0;
    this._slideCooldown = 0;

    this.animator = new PlayerAnimator();
    this.state = 'idle';

    this._body = null;
    this.collider = null;
    this._controller = null;

    this._tmpForward = new THREE.Vector3();
    this._tmpRight = new THREE.Vector3();
    this._tmpDesiredDir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
  }

  async init() {
    const centerOffset = this.config.capsuleHalfHeight + this.config.capsuleRadius;
    const spawnCenter = {
      x: this.position.x,
      y: this.position.y + centerOffset,
      z: this.position.z
    };

    const { body, collider } = this._physicsWorld.createKinematicCapsule(
      spawnCenter,
      this.config.capsuleHalfHeight,
      this.config.capsuleRadius
    );
    this._body = body;
    this.collider = collider;
    this._controller = this._physicsWorld.createCharacterController({
      offset: 0.04,
      stepHeight: this.config.stepHeight,
      maxSlopeDeg: this.config.maxSlopeAngleDeg
    });

    const loaded = await this._tryLoadGLBModel();
    if (!loaded) {
      this._buildStylizedFallbackCharacter();
    }

    this.root.position.copy(this.position);
    this._scene.add(this.root);
    this._emitStats();
  }

  addMoney(amount) {
    this.money = Math.max(0, this.money + amount);
    this._emitStats();
  }

  heal(amount) {
    this.health = Math.min(this.maxHealth, Math.max(0, this.health + amount));
    this._emitStats();
  }

  applyImpactImpulse(pushVec) {
    if (!pushVec) return;
    this.horizontalVelocity.x += pushVec.x;
    this.horizontalVelocity.z += pushVec.z;
    this.verticalVelocity = Math.max(this.verticalVelocity, pushVec.y || 2.5);
    this.grounded = false;
  }

  applyPlatformDelta(dx, dz) {
    if (!this._body) return;
    const cur = this._body.translation();
    const next = { x: cur.x + dx, y: cur.y, z: cur.z + dz };
    this._body.setNextKinematicTranslation(next);
    const centerOffset = this.config.capsuleHalfHeight + this.config.capsuleRadius;
    this.position.set(next.x, next.y - centerOffset, next.z);
  }

  takeDamage(amount, sourcePos = null, damageType = 'melee') {
    const dmg = Math.max(0, Number(amount) || 0);
    if (dmg <= 0) return { health: this.health, maxHealth: this.maxHealth };
    this.health = Math.max(0, this.health - dmg);
    if (this.health <= 0) {
      // Soft respawn in neighborhood center so player doesn't get stuck
      this.health = this.maxHealth;
      this.teleportTo({ x: 0, y: 0.25, z: 12 });
      this._eventBus.emit(EVENTS.INTERACTION_FEEDBACK, {
        message: 'Bạn đã gục ngã! Hồi sinh tại trung tâm khu phố.'
      });
    }
    this._emitStats();
    return { health: this.health, maxHealth: this.maxHealth, damageType, sourcePos };
  }

  teleportTo(pos) {
    const centerOffset = this.config.capsuleHalfHeight + this.config.capsuleRadius;
    this.position.copy(pos);
    this.horizontalVelocity.set(0, 0, 0);
    this.verticalVelocity = 0;
    if (this._body) {
      this._body.setTranslation({ x: pos.x, y: pos.y + centerOffset, z: pos.z }, true);
    }
    this.root.position.copy(this.position);
  }

  _emitStats() {
    this._eventBus.emit(EVENTS.PLAYER_STATS_CHANGED, {
      health: this.health,
      maxHealth: this.maxHealth,
      money: this.money
    });
  }

  async _tryLoadGLBModel() {
    if (!this.config.modelPath) return false;
    const exists = await this._assetManager.exists(this.config.modelPath);
    if (!exists) return false;

    try {
      const { scene: model, animations } = await this._assetManager.loadGLTFInstance(
        this.config.modelPath
      );
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      this.modelPivot.add(model);
      this.animator.attachGLTF(model, animations);
      return true;
    } catch {
      return false;
    }
  }

  _buildStylizedFallbackCharacter() {
    const skinMat = new THREE.MeshStandardMaterial({ color: '#e2b99b', roughness: 0.65 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: '#1f4e79', roughness: 0.72 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.8 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#2b323b', roughness: 0.85 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#231f20', roughness: 0.8 });

    const body = new THREE.Group();

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.3), jacketMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    const chestStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.31), shirtMat);
    chestStrip.position.y = 1.14;
    body.add(chestStrip);

    const head = new THREE.Group();
    head.position.y = 1.63;
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), skinMat);
    skull.castShadow = true;
    head.add(skull);

    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.36), hairMat);
    hair.position.set(0, 0.16, -0.01);
    hair.castShadow = true;
    head.add(hair);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.06),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.2, metalness: 0.6 })
    );
    visor.position.set(0, 0.03, 0.17);
    head.add(visor);
    body.add(head);

    const createArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.37, 1.38, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), jacketMat);
      sleeve.position.y = -0.22;
      sleeve.castShadow = true;
      pivot.add(sleeve);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), skinMat);
      hand.position.y = -0.5;
      hand.castShadow = true;
      pivot.add(hand);
      body.add(pivot);
      return pivot;
    };
    const leftArm = createArm(-1);
    const rightArm = createArm(1);

    const createLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.15, 0.8, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.66, 0.2), pantsMat);
      leg.position.y = -0.33;
      leg.castShadow = true;
      leg.receiveShadow = true;
      pivot.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.3), shoeMat);
      shoe.position.set(0, -0.72, 0.04);
      shoe.castShadow = true;
      pivot.add(shoe);
      body.add(pivot);
      return pivot;
    };
    const leftLeg = createLeg(-1);
    const rightLeg = createLeg(1);

    this.modelPivot.add(body);
    this.animator.attachProceduralRig({ body, head, leftArm, rightArm, leftLeg, rightLeg });
  }

  fixedUpdate(dt, inputManager, cameraYaw, isFirstPerson) {
    const move = inputManager.getMoveInput();
    if (inputManager.consumeJump()) {
      this._jumpBufferTimer = this.config.jumpBufferTime;
    }

    this._tmpForward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    this._tmpRight.crossVectors(this._tmpForward, this._up).normalize();
    this._tmpDesiredDir
      .set(0, 0, 0)
      .addScaledVector(this._tmpForward, move.forward)
      .addScaledVector(this._tmpRight, move.right);

    const hasMove = this._tmpDesiredDir.lengthSq() > 0.0001;
    if (hasMove) {
      this._tmpDesiredDir.normalize();
    }

    if (this._slideCooldown > 0) this._slideCooldown = Math.max(0, this._slideCooldown - dt);
    const curHSpeed = Math.hypot(this.horizontalVelocity.x, this.horizontalVelocity.z);

    // Sprint with Stamina management
    const wantsSprint = move.sprint && hasMove && !this.isSliding && this.grounded && this.stamina > 1.0;
    this.isSprinting = wantsSprint;
    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - 18 * dt);
      this._staminaDelay = 0.4;
    } else if (this._staminaDelay > 0) {
      this._staminaDelay = Math.max(0, this._staminaDelay - dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 22 * dt);
    }

    // Activate Slide when pressing Ctrl while sprinting / moving fast
    if (move.slide && !this.isSliding && this.grounded && this._slideCooldown <= 0 && curHSpeed > this.config.walkSpeed * 0.85) {
      this.isSliding = true;
      this._slideTimer = 0.92;
      this._slideDir.copy(hasMove ? this._tmpDesiredDir : this.horizontalVelocity.clone().normalize());
      this._slideSpeed = Math.max(curHSpeed * 1.18, 11.4);
      this._setState('slide');
    }

    const maxSpeed = this.isSprinting
      ? this.config.runSpeed * 1.32
      : (move.sprint ? this.config.runSpeed : this.config.walkSpeed);
    const targetVx = this._tmpDesiredDir.x * maxSpeed;
    const targetVz = this._tmpDesiredDir.z * maxSpeed;

    const rate = hasMove
      ? (this.grounded ? this.config.acceleration : this.config.acceleration * this.config.airControl)
      : (this.grounded ? this.config.deceleration : this.config.deceleration * 0.25);

    if (this.isSliding) {
      this._slideTimer -= dt;
      this._slideSpeed *= Math.exp(-2.35 * dt);
      this.horizontalVelocity.x = this._slideDir.x * this._slideSpeed;
      this.horizontalVelocity.z = this._slideDir.z * this._slideSpeed;

      // Overhead clearance raycast so player stays low under awnings/ceilings
      const ceilingHit = this._physicsWorld?.castRay?.(
        { x: this.position.x, y: this.position.y + 0.9, z: this.position.z },
        { x: 0, y: 1, z: 0 },
        1.1
      );
      if ((!move.slide && (this._slideTimer <= 0 || this._slideSpeed < 2.2)) && !ceilingHit) {
        this.isSliding = false;
        this._slideCooldown = 0.35;
      }
    } else {
      const blend = 1 - Math.exp(-rate * dt);
      this.horizontalVelocity.x += (targetVx - this.horizontalVelocity.x) * blend;
      this.horizontalVelocity.z += (targetVz - this.horizontalVelocity.z) * blend;
    }

    // Deadzone snap so asymptotic decay never keeps walk animation alive while stopped
    if (!hasMove && this.horizontalVelocity.lengthSq() < 0.015) {
      this.horizontalVelocity.set(0, 0, 0);
    }

    if (this.grounded) {
      this._coyoteTimer = this.config.coyoteTime;
    } else {
      this._coyoteTimer = Math.max(0, this._coyoteTimer - dt);
    }

    if (this._jumpBufferTimer > 0) {
      this._jumpBufferTimer = Math.max(0, this._jumpBufferTimer - dt);
    }

    if (this._jumpBufferTimer > 0 && this._coyoteTimer > 0) {
      this.verticalVelocity = Math.sqrt(2 * this.config.gravity * this.config.jumpHeight);
      this._jumpBufferTimer = 0;
      this._coyoteTimer = 0;
      this.grounded = false;
      this._setState('jump');
    } else {
      this.verticalVelocity -= this.config.gravity * dt;
      if (this.grounded && this.verticalVelocity < -1.0) {
        this.verticalVelocity = -1.0;
      }
    }

    const desiredMove = {
      x: this.horizontalVelocity.x * dt,
      y: this.verticalVelocity * dt,
      z: this.horizontalVelocity.z * dt
    };

    this._controller.computeColliderMovement(this.collider, desiredMove);
    const corrected = this._controller.computedMovement();
    this.grounded = this._controller.computedGrounded();

    const curPos = this._body.translation();
    const nextPos = {
      x: curPos.x + corrected.x,
      y: curPos.y + corrected.y,
      z: curPos.z + corrected.z
    };
    this._body.setNextKinematicTranslation(nextPos);

    const centerOffset = this.config.capsuleHalfHeight + this.config.capsuleRadius;
    this.position.set(nextPos.x, nextPos.y - centerOffset, nextPos.z);

    if (isFirstPerson) {
      this.facingYaw = cameraYaw + Math.PI;
    } else if (hasMove) {
      const targetYaw = Math.atan2(this._tmpDesiredDir.x, this._tmpDesiredDir.z);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * (1 - Math.exp(-this.config.turnSpeed * dt));
    }

    const hSpeed = Math.hypot(this.horizontalVelocity.x, this.horizontalVelocity.z);
    if (!this._wasGrounded && this.grounded) {
      this._landCooldown = 0.14;
      this._setState('land');
    } else if (this._landCooldown > 0) {
      this._landCooldown = Math.max(0, this._landCooldown - dt);
    } else if (this.isSliding) {
      this._setState('slide');
    } else if (!this.grounded) {
      this._setState(this.verticalVelocity > 0.15 ? 'jump' : 'fall');
    } else if (hasMove || hSpeed > 0.45) {
      this._setState(move.sprint && hSpeed > this.config.walkSpeed * 0.85 ? 'run' : 'walk');
    } else {
      this._setState('idle');
    }

    this._wasGrounded = this.grounded;
  }

  updateVisuals(dt, isFirstPerson) {
    this.root.position.copy(this.position);
    this.modelPivot.rotation.y = this.facingYaw;
    // Hide third-person body in First-person so head/chest never clips camera
    this.modelPivot.visible = !isFirstPerson;

    this.animator.update(dt);
  }

  _setState(nextState) {
    if (nextState === this.state) return;
    this.state = nextState;
    this.animator.setState(nextState);
    this._eventBus.emit(EVENTS.PLAYER_STATE_CHANGED, { state: nextState });
  }

  get horizontalSpeed() {
    return Math.hypot(this.horizontalVelocity.x, this.horizontalVelocity.z);
  }

  dispose() {
    this.animator.dispose();
    this._scene.remove(this.root);
    if (this._body) {
      this._physicsWorld.removeRigidBody(this._body);
      this._body = null;
    }
  }
}
