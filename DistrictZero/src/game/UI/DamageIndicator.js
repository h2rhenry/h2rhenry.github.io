/**
 * Full-screen subtle red vignette flash when the player takes damage,
 * plus headshot/hit label toast for crisp combat feedback.
 */
export class DamageIndicator {
  constructor() {
    this._vignette = document.createElement('div');
    this._vignette.className = 'damage-vignette';
    document.body.appendChild(this._vignette);

    this._toast = document.createElement('div');
    this._toast.className = 'hit-toast hidden';
    document.body.appendChild(this._toast);

    this._alpha = 0;
    this._toastTimer = 0;
  }

  triggerDamage(strength = 0.65) {
    this._alpha = Math.min(0.85, Math.max(this._alpha, strength));
  }

  showHitLabel(text, isHeadshot = false) {
    this._toast.textContent = text;
    this._toast.classList.toggle('headshot', isHeadshot);
    this._toast.classList.remove('hidden');
    this._toastTimer = 0.55;
  }

  update(dt) {
    if (this._alpha > 0) {
      this._alpha = Math.max(0, this._alpha - dt * 1.8);
      this._vignette.style.opacity = String(this._alpha);
    }
    if (this._toastTimer > 0) {
      this._toastTimer -= dt;
      if (this._toastTimer <= 0) {
        this._toast.classList.add('hidden');
      }
    }
  }

  dispose() {
    this._vignette.remove();
    this._toast.remove();
  }
}
