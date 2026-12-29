import { initGlobalErrorHandling, markActiveNav } from '../core/app.js';
import { GEMINI_CONFIG } from '../core/constants.js';
import { escapeHtml, formatDateTime } from '../core/utils.js';
import {
  getApiKey,
  setApiKey,
  removeApiKey,
  getSelectedModel,
  setSelectedModel,
  getLastApiStatus,
  setLastApiStatus,
} from '../services/storage-service.js';
import { testGeminiApiKey } from '../services/gemini-service.js';
import { confirmDialog } from '../components/modal.js';
import { notify } from '../components/notification.js';

function renderStatus() {
  const badge = document.getElementById('settings-connection-badge');
  const detail = document.getElementById('settings-status-detail');
  const key = getApiKey();
  const last = getLastApiStatus();

  if (!key) {
    badge.className = 'badge badge-warning';
    badge.innerHTML = '<span class="status-dot"></span>Chưa cấu hình API Key';
    detail.textContent = 'Bạn vẫn làm bài và chấm phần khách quan được bình thường. Cần API Key để chấm tự luận.';
    return;
  }

  if (last?.ok === true) {
    badge.className = 'badge badge-success';
    badge.innerHTML = '<span class="status-dot"></span>Kết nối ổn định';
    detail.textContent = `${last.message} (Kiểm tra lúc ${formatDateTime(last.checkedAt)})`;
  } else if (last?.ok === false) {
    badge.className = 'badge badge-error';
    badge.innerHTML = '<span class="status-dot"></span>Lỗi kết nối gần nhất';
    detail.textContent = `${last.message} (${formatDateTime(last.checkedAt)})`;
  } else {
    badge.className = 'badge badge-primary';
    badge.textContent = 'Đã lưu API Key (chưa kiểm tra)';
    detail.textContent = 'Nhấn "Kiểm tra kết nối" để xác minh khóa.';
  }
}

function init() {
  initGlobalErrorHandling();
  markActiveNav('settings');

  const keyInput = document.getElementById('api-key-input');
  const toggleBtn = document.getElementById('toggle-key-btn');
  const modelSelect = document.getElementById('model-select');
  const testBtn = document.getElementById('test-key-btn');
  const saveBtn = document.getElementById('save-key-btn');
  const deleteBtn = document.getElementById('delete-key-btn');

  keyInput.value = getApiKey();
  modelSelect.innerHTML = GEMINI_CONFIG.MODELS.map(
    (m) => `<option value="${escapeHtml(m.id)}" ${m.id === getSelectedModel() ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
  ).join('');

  renderStatus();

  toggleBtn.addEventListener('click', () => {
    const isPw = keyInput.type === 'password';
    keyInput.type = isPw ? 'text' : 'password';
    toggleBtn.textContent = isPw ? 'Ẩn' : 'Hiện';
  });

  saveBtn.addEventListener('click', () => {
    const key = keyInput.value.trim();
    setSelectedModel(modelSelect.value);
    if (!key) {
      notify('Vui lòng nhập API Key hoặc dùng nút Xóa API Key.', 'warning');
      return;
    }
    setApiKey(key);
    notify('Đã lưu cài đặt và Gemini API Key cục bộ.', 'success');
    renderStatus();
  });

  testBtn.addEventListener('click', async () => {
    const key = keyInput.value.trim();
    const model = modelSelect.value;
    testBtn.disabled = true;
    testBtn.innerHTML = '<span class="spinner"></span> Đang kiểm tra...';
    try {
      const res = await testGeminiApiKey(key, model);
      setLastApiStatus({ ok: true, message: res.message });
      notify(res.message, 'success');
    } catch (err) {
      setLastApiStatus({ ok: false, message: err.message });
      notify(err.message || 'Kiểm tra API Key thất bại.', 'error', 5000);
    } finally {
      testBtn.disabled = false;
      testBtn.textContent = 'Kiểm tra kết nối';
      renderStatus();
    }
  });

  deleteBtn.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Xóa Gemini API Key?',
      message: 'Khóa sẽ bị xóa khỏi localStorage trên trình duyệt này. Lịch sử thi vẫn được giữ nguyên.',
      confirmText: 'Xóa API Key',
      danger: true,
    });
    if (!ok) return;
    removeApiKey();
    keyInput.value = '';
    notify('Đã xóa API Key khỏi thiết bị.', 'info');
    renderStatus();
  });
}

init();
