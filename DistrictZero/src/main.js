import { GameApp } from './game/Core/GameApp.js';

const canvas = document.getElementById('game-canvas');
if (!canvas) {
  throw new Error('Could not find #game-canvas element.');
}

const app = new GameApp(canvas);
app.init().catch((err) => {
  console.error('[GameApp] Failed to initialize:', err);
  const statusEl = document.getElementById('loading-status');
  if (statusEl) {
    statusEl.textContent = `Lỗi khởi tạo: ${err.message}`;
  }
});

window.addEventListener('beforeunload', () => {
  app.dispose();
});
