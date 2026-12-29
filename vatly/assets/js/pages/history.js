import { initGlobalErrorHandling, markActiveNav } from '../core/app.js';
import { escapeHtml, formatScore, formatDuration, formatDateTime, formatBytes } from '../core/utils.js';
import {
  getAllResults,
  deleteResultById,
  clearAllResults,
  exportHistoryBackup,
  importHistoryBackup,
  getStorageEstimate,
} from '../services/storage-service.js';
import { confirmDialog } from '../components/modal.js';
import { notify } from '../components/notification.js';

async function renderStorageInfo() {
  const el = document.getElementById('storage-info');
  try {
    const est = await getStorageEstimate();
    if (est && typeof est.usage === 'number') {
      const quotaText = est.quota ? formatBytes(est.quota) : 'không rõ';
      el.textContent = `Dung lượng lưu trữ trình duyệt đang dùng: ${formatBytes(est.usage)} / ${quotaText}.`;
    } else {
      el.textContent = 'Trình duyệt không cung cấp thông tin ước tính dung lượng.';
    }
  } catch {
    el.textContent = '';
  }
}

async function renderList() {
  const container = document.getElementById('history-list-container');
  const results = await getAllResults();

  if (results.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>Chưa có lượt thi nào trong lịch sử.</p>
        <a href="../exam/?new=1" class="btn btn-primary btn-sm">Bắt đầu thi ngay</a>
      </div>
    `;
    return;
  }

  const rows = results
    .map((r) => {
      const scoreText =
        typeof r.scores?.total === 'number'
          ? `<strong>${formatScore(r.scores.total)}/10</strong>`
          : `<span class="text-warning">${formatScore(r.scores?.objectiveTotal || 0)}/7 (tạm)</span>`;
      const badge =
        r.gradingStatus === 'completed'
          ? '<span class="badge badge-success">Hoàn tất</span>'
          : '<span class="badge badge-warning">Chưa chấm đủ</span>';

      return `
        <tr>
          <td class="mono">${escapeHtml(r.examCode)}</td>
          <td>${formatDateTime(r.finishedAt || r.startedAt)}</td>
          <td>${formatDuration(r.durationUsedSeconds)}</td>
          <td>${scoreText}</td>
          <td>${badge}</td>
          <td>
            <div class="toolbar-actions">
              <a href="../result/?id=${encodeURIComponent(r.id)}" class="btn btn-sm">Xem</a>
              <button type="button" class="btn btn-danger btn-sm" data-delete-id="${escapeHtml(r.id)}" data-code="${escapeHtml(r.examCode)}">Xóa</button>
            </div>
          </td>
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
            <th>Ngày thi</th>
            <th>Thời gian làm</th>
            <th>Điểm số</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: `Xóa lượt thi ${btn.dataset.code}?`,
        message: 'Bản ghi kết quả và bài làm này sẽ bị xóa vĩnh viễn khỏi thiết bị.',
        confirmText: 'Xóa',
        danger: true,
      });
      if (!ok) return;
      await deleteResultById(btn.dataset.deleteId);
      notify('Đã xóa lượt thi.', 'info');
      await renderList();
      await renderStorageInfo();
    });
  });
}

async function init() {
  initGlobalErrorHandling();
  markActiveNav('history');
  await Promise.all([renderList(), renderStorageInfo()]);

  document.getElementById('export-btn').addEventListener('click', async () => {
    try {
      const backup = await exportHistoryBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `physics-10-history-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Đã xuất tệp sao lưu JSON (không chứa API Key).', 'success');
    } catch (err) {
      notify(err.message || 'Xuất dữ liệu thất bại.', 'error');
    }
  });

  document.getElementById('import-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const count = await importHistoryBackup(payload);
      notify(`Đã nhập thành công ${count} lượt thi.`, 'success');
      await renderList();
      await renderStorageInfo();
    } catch (err) {
      notify(err.message || 'Tệp sao lưu không hợp lệ.', 'error');
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('clear-all-btn').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Xóa toàn bộ lịch sử thi?',
      message: 'Toàn bộ kết quả và ảnh bài làm đã lưu trên thiết bị sẽ bị xóa. Hành động này không thể hoàn tác.',
      confirmText: 'Xóa toàn bộ',
      danger: true,
    });
    if (!ok) return;
    await clearAllResults();
    notify('Đã xóa toàn bộ lịch sử thi.', 'info');
    await renderList();
    await renderStorageInfo();
  });
}

init();
