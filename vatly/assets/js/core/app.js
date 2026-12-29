import { escapeHtml } from './utils.js';
import {
  getApiKey,
  setApiKey,
  getSelectedModel,
  setSelectedModel,
  setLastApiStatus,
  isApiPromptDismissed,
  setApiPromptDismissed,
} from '../services/storage-service.js';
import { testGeminiApiKey } from '../services/gemini-service.js';
import { GEMINI_CONFIG } from './constants.js';
import { showModal } from '../components/modal.js';
import { notify } from '../components/notification.js';

export function initGlobalErrorHandling() {
  window.addEventListener('error', (event) => {
    // Tránh lộ API key hoặc log nhạy cảm
    if (event?.message && !event.message.includes('AIza')) {
      notify('Đã xảy ra lỗi giao diện. Vui lòng tải lại trang nếu thao tác bị gián đoạn.', 'error', 5000);
    }
  });
}

export function markActiveNav(pageId) {
  document.querySelectorAll('.nav-link[data-page]').forEach((link) => {
    if (link.dataset.page === pageId) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    } else {
      link.classList.remove('active');
      link.removeAttribute('aria-current');
    }
  });
}

/**
 * Hiển thị modal nhập API Key ở lần truy cập đầu tiên nếu chưa có khóa.
 */
export function maybeShowFirstVisitApiModal(onSaved) {
  if (getApiKey() || isApiPromptDismissed()) return;

  const wrapper = document.createElement('div');
  const modelOptions = GEMINI_CONFIG.MODELS.map(
    (m) => `<option value="${escapeHtml(m.id)}" ${m.id === getSelectedModel() ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
  ).join('');

  wrapper.innerHTML = `
    <p>Để chấm điểm phần <strong>Tự luận</strong> bằng Google Gemini AI, bạn cần nhập Gemini API Key của riêng mình. Bạn vẫn có thể làm bài và chấm tự động các phần khách quan ngay cả khi chưa nhập khóa.</p>
    <div class="callout callout-warning mb-3">
      <strong>Lưu ý bảo mật:</strong> API Key được lưu cục bộ trong <code>localStorage</code> của trình duyệt và chỉ gửi trực tiếp tới endpoint chính thức của Google. Không dùng API Key có quyền cao hoặc chia sẻ màn hình khi hiện khóa.
    </div>
    <div class="form-group">
      <label class="form-label" for="modal-api-key">Gemini API Key</label>
      <div class="input-row">
        <input type="password" id="modal-api-key" class="form-input" placeholder="Dán API Key từ Google AI Studio..." autocomplete="off" />
        <button type="button" id="modal-toggle-key" class="btn btn-sm">Hiện</button>
      </div>
    </div>
    <div class="form-group mb-2">
      <label class="form-label" for="modal-model-select">Model Gemini</label>
      <select id="modal-model-select" class="form-select">${modelOptions}</select>
    </div>
    <div id="modal-key-status" class="form-hint"></div>
    <div class="mt-2">
      <button type="button" id="modal-test-key" class="btn btn-sm">Kiểm tra kết nối</button>
    </div>
  `;

  const keyInput = wrapper.querySelector('#modal-api-key');
  const toggleBtn = wrapper.querySelector('#modal-toggle-key');
  const modelSelect = wrapper.querySelector('#modal-model-select');
  const testBtn = wrapper.querySelector('#modal-test-key');
  const statusEl = wrapper.querySelector('#modal-key-status');

  toggleBtn.addEventListener('click', () => {
    const isPassword = keyInput.type === 'password';
    keyInput.type = isPassword ? 'text' : 'password';
    toggleBtn.textContent = isPassword ? 'Ẩn' : 'Hiện';
  });

  testBtn.addEventListener('click', async () => {
    const key = keyInput.value.trim();
    const model = modelSelect.value;
    statusEl.textContent = 'Đang kiểm tra kết nối tới Google Gemini...';
    statusEl.className = 'form-hint';
    testBtn.disabled = true;
    try {
      const res = await testGeminiApiKey(key, model);
      statusEl.textContent = res.message;
      statusEl.className = 'form-hint text-success';
      setLastApiStatus({ ok: true, message: res.message });
    } catch (err) {
      statusEl.textContent = err.message || 'Kiểm tra thất bại.';
      statusEl.className = 'form-hint text-error';
      setLastApiStatus({ ok: false, message: err.message });
    } finally {
      testBtn.disabled = false;
    }
  });

  showModal({
    title: 'Cấu hình Gemini API Key',
    bodyHtml: wrapper,
    confirmText: 'Lưu & tiếp tục',
    cancelText: 'Bỏ qua tạm thời',
    onConfirm: () => {
      const key = keyInput.value.trim();
      setSelectedModel(modelSelect.value);
      if (key) {
        setApiKey(key);
        setApiPromptDismissed(true);
        notify('Đã lưu Gemini API Key trên trình duyệt này.', 'success');
        if (typeof onSaved === 'function') onSaved();
      } else {
        setApiPromptDismissed(true);
        notify('Bạn có thể cấu hình API Key sau trong trang Cài đặt.', 'info');
      }
    },
    onCancel: () => {
      setApiPromptDismissed(true);
    },
  });
}
