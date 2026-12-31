import { EVENTS } from '../Core/Config.js';
import { CrosshairSystem } from './CrosshairSystem.js';

/**
 * Modern minimal action HUD for Phase 2:
 * Health, Money, Current Weapon (AKM/M700), Ammo (Infinite), Interaction Prompt,
 * Toast feedback, Graphics Preset badge, and CrosshairSystem.
 */
export class HUD {
  constructor(eventBus) {
    this._eventBus = eventBus;
    this.crosshair = new CrosshairSystem(eventBus);

    this._healthFill = document.getElementById('hud-health-fill');
    this._healthText = document.getElementById('hud-health-text');
    this._moneyText = document.getElementById('hud-money-text');
    this._weaponName = document.getElementById('hud-weapon-name');
    this._weaponMode = document.getElementById('hud-weapon-mode');
    this._ammoText = document.getElementById('hud-ammo-text');
    this._slot1 = document.getElementById('hud-slot-1');
    this._slot2 = document.getElementById('hud-slot-2');
    this._slot3 = document.getElementById('hud-slot-3');
    const stWrap = document.createElement('div');
    stWrap.className = 'dz-stamina-bar';
    stWrap.innerHTML = '<div class="dz-stamina-fill"></div>';
    document.body.appendChild(stWrap);
    this._staminaFill = stWrap.querySelector('.dz-stamina-fill');
    this._movePill = document.createElement('div');
    this._movePill.className = 'dz-move-pill hidden';
    document.body.appendChild(this._movePill);
    this._prompt = document.getElementById('interaction-prompt');
    this._promptAction = document.getElementById('prompt-action');
    this._promptLabel = document.getElementById('prompt-label');
    this._toast = document.getElementById('hud-toast');
    this._graphicsBadge = document.getElementById('stat-gfx');

    this._toastTimer = null;

    this._bindEvents();
  }

  _bindEvents() {
    this._eventBus.on(EVENTS.PLAYER_STATS_CHANGED, ({ health, maxHealth, money }) => {
      const pct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
      if (this._healthFill) this._healthFill.style.width = `${pct}%`;
      if (this._healthText) this._healthText.textContent = `${Math.round(health)}`;
      if (this._moneyText) this._moneyText.textContent = `$${money.toLocaleString('en-US')}`;
    });

    this._eventBus.on(EVENTS.WEAPON_CHANGED, ({ id, name, fireMode }) => {
      const isUnarmed = id === 'unarmed';
      if (this._weaponName) this._weaponName.textContent = name;
      if (this._weaponMode) this._weaponMode.textContent = isUnarmed ? 'MELEE' : (fireMode === 'auto' ? 'AUTO' : 'SEMI');
      if (this._ammoText) this._ammoText.textContent = isUnarmed ? '' : '∞';
      this._slot1?.classList.toggle('active', id === 'akm');
      this._slot2?.classList.toggle('active', id === 'm700');
      this._slot3?.classList.toggle('active', isUnarmed);
    });

    this._eventBus.on(EVENTS.INTERACTION_TARGET_CHANGED, (target) => {
      if (!this._prompt) return;
      if (!target) {
        this._prompt.classList.remove('visible');
        return;
      }
      if (this._promptAction) this._promptAction.textContent = target.action;
      if (this._promptLabel) this._promptLabel.textContent = target.label;
      this._prompt.classList.add('visible');
    });

    this._eventBus.on(EVENTS.INTERACTION_FEEDBACK, ({ message }) => {
      this.showToast(message);
    });

    this._eventBus.on(EVENTS.GRAPHICS_CHANGED, ({ label }) => {
      if (this._graphicsBadge) this._graphicsBadge.textContent = label;
      this.showToast(`Graphics: ${label}`);
    });
  }

  updateMovementStatus(player) {
    if (!player || !this._staminaFill) return;
    const pct = Math.max(0, Math.min(100, (player.stamina / (player.maxStamina || 100)) * 100));
    this._staminaFill.style.width = `${pct}%`;
    if (player.isSliding) {
      this._movePill.textContent = 'SLIDING';
      this._movePill.classList.remove('hidden');
    } else if (player.isSprinting) {
      this._movePill.textContent = 'SPRINT';
      this._movePill.classList.remove('hidden');
    } else {
      this._movePill.classList.add('hidden');
    }
  }

  setPointerLocked(locked) {
    this.crosshair.setActive(locked);
  }

  showToast(message) {
    if (!this._toast) return;
    this._toast.textContent = message;
    this._toast.classList.add('visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this._toast?.classList.remove('visible');
    }, 2800);
  }
}
