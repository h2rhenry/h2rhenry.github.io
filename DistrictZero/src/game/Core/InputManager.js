import { EVENTS } from './Config.js';

/**
 * Centralizes keyboard, mouse, wheel, combat, vehicle horn, time/weather hotkeys,
 * and Pointer Lock API input handling.
 */
export class InputManager {
  constructor(domElement, eventBus) {
    this._domElement = domElement;
    this._eventBus = eventBus;

    this.keys = new Set();
    this.isLocked = false;
    this.fireHeld = false;
    this.adsHeld = false;
    this._adsToggleQueued = false;
    this._firePressedQueued = false;
    this._mouseDeltaX = 0;
    this._mouseDeltaY = 0;
    this._wheelDelta = 0;
    this._jumpQueued = false;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onMouseMove = this._handleMouseMove.bind(this);
    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onMouseUp = this._handleMouseUp.bind(this);
    this._onWheel = this._handleWheel.bind(this);
    this._onContextMenu = (e) => e.preventDefault();
    this._onPointerLockChange = this._handlePointerLockChange.bind(this);
    this._onPointerLockError = this._handlePointerLockError.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    window.addEventListener('contextmenu', this._onContextMenu);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('pointerlockerror', this._onPointerLockError);
  }

  requestPointerLock() {
    if (document.pointerLockElement === this._domElement) return;
    try {
      this._domElement.requestPointerLock?.();
    } catch {
      // Browser may reject if not triggered by direct user gesture
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  isDown(code) {
    return this.keys.has(code);
  }

  getMoveInput() {
    const forward = (this.isDown('KeyW') || this.isDown('ArrowUp') ? 1 : 0) -
                    (this.isDown('KeyS') || this.isDown('ArrowDown') ? 1 : 0);
    const right = (this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0) -
                  (this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0);
    const sprint = this.isDown('ShiftLeft') || this.isDown('ShiftRight');
    const handbrake = this.isDown('Space');
    const slide = this.isDown('ControlLeft') || this.isDown('ControlRight');
    return { forward, right, sprint, handbrake, slide };
  }

  consumeJump() {
    const queued = this._jumpQueued;
    this._jumpQueued = false;
    return queued;
  }

  consumeAdsToggle() {
    const toggled = this._adsToggleQueued;
    this._adsToggleQueued = false;
    return toggled;
  }

  consumeFirePressed() {
    const pressed = this._firePressedQueued;
    this._firePressedQueued = false;
    return pressed;
  }

  consumeMouseDelta() {
    const delta = { x: this._mouseDeltaX, y: this._mouseDeltaY };
    this._mouseDeltaX = 0;
    this._mouseDeltaY = 0;
    return delta;
  }

  consumeWheelDelta() {
    const delta = this._wheelDelta;
    this._wheelDelta = 0;
    return delta;
  }

  _handleKeyDown(event) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }

    const wasDown = this.keys.has(event.code);
    this.keys.add(event.code);

    if (!wasDown) {
      if (event.code === 'Space') {
        this._jumpQueued = true;
      } else if (event.code === 'KeyV') {
        this._eventBus.emit(EVENTS.CAMERA_MODE_TOGGLE);
      } else if (event.code === 'KeyH') {
        this._eventBus.emit(EVENTS.DEBUG_TOGGLE);
      } else if (event.code === 'KeyC') {
        this._eventBus.emit(EVENTS.CROSSHAIR_CYCLE);
      } else if (event.code === 'KeyG') {
        this._eventBus.emit(EVENTS.GRAPHICS_CYCLE);
      } else if (event.code === 'KeyT') {
        this._eventBus.emit(EVENTS.TIME_JUMP);
      } else if (event.code === 'KeyY') {
        this._eventBus.emit(EVENTS.WEATHER_CYCLE);
      } else if (event.code === 'KeyF') {
        this._eventBus.emit(EVENTS.HORN_TRIGGER);
      } else if (event.code === 'KeyE') {
        this._eventBus.emit(EVENTS.INTERACT_REQUEST);
      } else if (event.code === 'KeyR') {
        this._eventBus.emit(EVENTS.WEAPON_RELOAD_REQUEST);
      } else if (event.code === 'Digit1') {
        this._eventBus.emit(EVENTS.WEAPON_SWITCH_REQUEST, { weaponId: 'akm' });
      } else if (event.code === 'Digit2') {
        this._eventBus.emit(EVENTS.WEAPON_SWITCH_REQUEST, { weaponId: 'm700' });
      } else if (event.code === 'Digit3') {
        this._eventBus.emit(EVENTS.WEAPON_SWITCH_REQUEST, { weaponId: 'unarmed' });
      } else if (event.code === 'KeyK') {
        this._eventBus.emit(EVENTS.SAVE_GAME);
      } else if (event.code === 'KeyL') {
        this._eventBus.emit(EVENTS.LOAD_GAME);
      } else if (event.code === 'KeyI') {
        this._eventBus.emit(EVENTS.INVENTORY_TOGGLE);
      } else if (event.code === 'KeyB') {
        this._eventBus.emit(EVENTS.COLLISION_DEBUG_TOGGLE);
      } else if (event.code === 'KeyM') {
        this._eventBus.emit(EVENTS.MAP_TOGGLE);
      }
    }
  }

  _handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  _handleMouseMove(event) {
    if (!this.isLocked) return;
    this._mouseDeltaX += event.movementX || 0;
    this._mouseDeltaY += event.movementY || 0;
  }

  _handleMouseDown(event) {
    if (!this.isLocked) return;
    if (event.button === 0) {
      this.fireHeld = true;
      this._firePressedQueued = true;
    } else if (event.button === 2) {
      this._adsToggleQueued = true;
    }
  }

  _handleMouseUp(event) {
    if (event.button === 0) {
      this.fireHeld = false;
    }
    // Toggle ADS stays active after mouse button release
  }

  _handleWheel(event) {
    if (!this.isLocked) return;
    this._wheelDelta += Math.sign(event.deltaY);
  }

  _handlePointerLockChange() {
    this.isLocked = document.pointerLockElement === this._domElement;
    if (!this.isLocked) {
      this.keys.clear();
      this.fireHeld = false;
      this.adsHeld = false;
      this._adsToggleQueued = false;
      this._firePressedQueued = false;
      this._mouseDeltaX = 0;
      this._mouseDeltaY = 0;
      this._wheelDelta = 0;
    }
    this._eventBus.emit(EVENTS.POINTER_LOCK_CHANGED, { locked: this.isLocked });
  }

  _handlePointerLockError() {
    this.isLocked = false;
    this._eventBus.emit(EVENTS.POINTER_LOCK_CHANGED, { locked: false });
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('contextmenu', this._onContextMenu);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('pointerlockerror', this._onPointerLockError);
    this.keys.clear();
  }
}
