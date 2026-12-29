/**
 * Đồng hồ đếm ngược dựa trên timestamp thực tế (expiresAt) để không bị đặt lại khi tải lại trang.
 */
export class ExamTimer {
  constructor({ expiresAt, onTick, onExpire }) {
    this.expiresAt = expiresAt;
    this.onTick = onTick;
    this.onExpire = onExpire;
    this.intervalId = null;
    this.expired = false;
  }

  getRemainingSeconds() {
    return Math.max(0, Math.ceil((this.expiresAt - Date.now()) / 1000));
  }

  start() {
    this.stop();
    const tick = () => {
      const remaining = this.getRemainingSeconds();
      if (typeof this.onTick === 'function') this.onTick(remaining);
      if (remaining <= 0 && !this.expired) {
        this.expired = true;
        this.stop();
        if (typeof this.onExpire === 'function') this.onExpire();
      }
    };
    tick();
    this.intervalId = window.setInterval(tick, 1000);
  }

  stop() {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}
