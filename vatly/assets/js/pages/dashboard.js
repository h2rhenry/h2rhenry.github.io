import { initGlobalErrorHandling, markActiveNav, maybeShowFirstVisitApiModal } from '../core/app.js';
import { escapeHtml, formatScore, formatDuration, formatDateTime } from '../core/utils.js';
import {
  getAllResults,
  getActiveExam,
  getApiKey,
  getSelectedModel,
  getLastApiStatus,
  clearActiveExam,
} from '../services/storage-service.js';
import { confirmDialog } from '../components/modal.js';
import { notify } from '../components/notification.js';

function renderApiStatus() {
  const key = getApiKey();
  const model = getSelectedModel();
  const last = getLastApiStatus();

  const keyBadge = document.getElementById('api-key-badge');
  const apiBadge = document.getElementById('gemini-status-badge');
  const modelEl = document.getElementById('selected-model-text');

  modelEl.textContent = model;

  if (key) {
    keyBadge.className = 'badge badge-success';
    keyBadge.innerHTML = '<span class="status-dot"></span>Đã cấu hình';
  } else {
    keyBadge.className = 'badge badge-warning';
    keyBadge.innerHTML = '<span class="status-dot"></span>Chưa cấu hình';
  }

  if (!key) {
    apiBadge.className = 'badge';
    apiBadge.textContent = 'Chưa kiểm tra';
  } else if (last?.ok === true) {
    apiBadge.className = 'badge badge-success';
    apiBadge.innerHTML = '<span class="status-dot"></span>Sẵn sàng';
  } else if (last?.ok === false) {
    apiBadge.className = 'badge badge-error';
    apiBadge.innerHTML = '<span class="status-dot"></span>Lỗi kết nối';
  } else {
    apiBadge.className = 'badge badge-primary';
    apiBadge.textContent = 'Đã lưu khóa';
  }
}

async function renderStatsAndHistory() {
  const results = await getAllResults();
  const completedScores = results
    .filter((r) => typeof r.scores?.total === 'number')
    .map((r) => r.scores.total);

  document.getElementById('stat-total-attempts').textContent = String(results.length);
  document.getElementById('stat-best-score').textContent = completedScores.length
    ? `${formatScore(Math.max(...completedScores))}`
    : '—';
  document.getElementById('stat-avg-score').textContent = completedScores.length
    ? `${formatScore(completedScores.reduce((a, b) => a + b, 0) / completedScores.length)}`
    : '—';

  const latest = results[0];
  document.getElementById('stat-latest-score').textContent = latest
    ? typeof latest.scores?.total === 'number'
      ? formatScore(latest.scores.total)
      : `${formatScore(latest.scores?.objectiveTotal || 0)}*`
    : '—';

  const container = document.getElementById('recent-history-container');
  const recent = results.slice(0, 5);

  if (recent.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>Chưa có lượt thi nào được lưu trên thiết bị này.</p>
        <a href="exam/?new=1" class="btn btn-primary btn-sm">Bắt đầu lượt thi đầu tiên</a>
      </div>
    `;
    return;
  }

  const rows = recent
    .map((r) => {
      const scoreText =
        typeof r.scores?.total === 'number'
          ? `<strong>${formatScore(r.scores.total)}/10</strong>`
          : `<span class="text-warning">${formatScore(r.scores?.objectiveTotal || 0)}/7 (tạm)</span>`;
      const statusBadge =
        r.gradingStatus === 'completed'
          ? '<span class="badge badge-success">Hoàn tất</span>'
          : '<span class="badge badge-warning">Chưa chấm đủ</span>';

      return `
        <tr>
          <td class="mono">${escapeHtml(r.examCode)}</td>
          <td>${formatDuration(r.durationUsedSeconds)}</td>
          <td>${scoreText}</td>
          <td>${statusBadge}</td>
          <td>${formatDateTime(r.finishedAt || r.startedAt)}</td>
          <td><a href="result/?id=${encodeURIComponent(r.id)}" class="btn btn-sm">Xem chi tiết</a></td>
        </tr>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Mã đề</th>
            <th>Thời gian làm</th>
            <th>Điểm số</th>
            <th>Trạng thái</th>
            <th>Ngày thi</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

async function checkActiveSession() {
  const banner = document.getElementById('active-exam-banner');
  const active = await getActiveExam();
  if (!active || active.status !== 'in_progress') {
    banner.classList.add('hidden');
    return;
  }
  const remainSec = Math.max(0, Math.ceil((active.expiresAt - Date.now()) / 1000));
  document.getElementById('active-exam-code').textContent = active.examCode;
  document.getElementById('active-exam-time').textContent = remainSec > 0 ? formatDuration(remainSec) : 'Đã hết giờ';
  banner.classList.remove('hidden');

  document.getElementById('discard-active-btn').onclick = async () => {
    const ok = await confirmDialog({
      title: 'Hủy lượt thi đang dở?',
      message: `Mã đề ${active.examCode} chưa nộp sẽ bị xóa khỏi bộ nhớ tạm. Bạn có chắc muốn hủy?`,
      confirmText: 'Xóa lượt đang làm',
      danger: true,
    });
    if (!ok) return;
    await clearActiveExam();
    banner.classList.add('hidden');
    notify('Đã hủy lượt thi đang dở.', 'info');
  };
}

async function init() {
  initGlobalErrorHandling();
  markActiveNav('dashboard');
  renderApiStatus();

  try {
    await Promise.all([checkActiveSession(), renderStatsAndHistory()]);
  } catch (err) {
    notify(err.message || 'Không thể tải dữ liệu lưu trữ trên thiết bị.', 'error');
  }

  maybeShowFirstVisitApiModal(() => renderApiStatus());
}

init();
