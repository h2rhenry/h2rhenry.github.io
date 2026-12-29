import { initGlobalErrorHandling, markActiveNav } from '../core/app.js';
import { escapeHtml, formatScore, formatDuration, formatDateTime, getQueryParam, resolveAppUrl } from '../core/utils.js';
import { getResultById, saveResult, getApiKey } from '../services/storage-service.js';
import { gradePendingEssays, isEssayGradingInFlight } from '../grading/essay-grader.js';
import { recalculateTotalScores } from '../grading/score-calculator.js';
import { notify } from '../components/notification.js';

let currentResult = null;

function statusLabel(gradingStatus) {
  switch (gradingStatus) {
    case 'completed':
      return '<span class="badge badge-success"><span class="status-dot"></span>Đã chấm hoàn tất</span>';
    case 'grading_essay':
      return '<span class="badge badge-primary"><span class="spinner" style="width:12px;height:12px;"></span>Đang chấm tự luận...</span>';
    case 'essay_failed':
      return '<span class="badge badge-error"><span class="status-dot"></span>Tự luận chưa chấm xong</span>';
    default:
      return '<span class="badge badge-warning"><span class="status-dot"></span>Chờ chấm tự luận</span>';
  }
}

function renderSummary(r) {
  const isComplete = r.gradingStatus === 'completed' && typeof r.scores.total === 'number';
  const scoreDisplay = isComplete
    ? `${formatScore(r.scores.total)} <span>/ ${formatScore(r.maxScores.total)}</span>`
    : `${formatScore(r.scores.objectiveTotal)} <span>/ ${formatScore(r.maxScores.objectiveTotal)} (tạm thời)</span>`;

  const essayScoreText =
    r.scores.essay !== null && r.scores.essay !== undefined
      ? `${formatScore(r.scores.essay)} / ${formatScore(r.maxScores.essay)}`
      : r.gradingStatus === 'grading_essay'
      ? 'Đang chấm...'
      : 'Chưa chấm';

  document.getElementById('result-summary').innerHTML = `
    <div class="card score-summary-box">
      <div class="form-hint">Mã đề: <strong class="mono">${escapeHtml(r.examCode)}</strong> · ${formatDateTime(r.finishedAt)}</div>
      <div class="score-big">${scoreDisplay}</div>
      <div class="form-hint">Thời gian làm: <strong>${formatDuration(r.durationUsedSeconds)}</strong>${r.autoSubmitted ? ' (Tự động nộp khi hết giờ)' : ''}</div>
      <div class="mt-1">${statusLabel(r.gradingStatus)}</div>
    </div>
    <div class="card">
      <div class="section-score-grid">
        <div class="section-score-card">
          <div class="section-score-title">Phần I · Trắc nghiệm</div>
          <div class="section-score-value">${formatScore(r.scores.multipleChoice)} / ${formatScore(r.maxScores.multipleChoice)}</div>
        </div>
        <div class="section-score-card">
          <div class="section-score-title">Phần II · Đúng / Sai</div>
          <div class="section-score-value">${formatScore(r.scores.trueFalse)} / ${formatScore(r.maxScores.trueFalse)}</div>
        </div>
        <div class="section-score-card">
          <div class="section-score-title">Phần III · Trả lời ngắn</div>
          <div class="section-score-value">${formatScore(r.scores.shortAnswer)} / ${formatScore(r.maxScores.shortAnswer)}</div>
        </div>
        <div class="section-score-card">
          <div class="section-score-title">Phần IV · Tự luận (Gemini)</div>
          <div class="section-score-value">${escapeHtml(essayScoreText)}</div>
        </div>
      </div>
    </div>
  `;

  const actionBar = document.getElementById('grading-status-bar');
  const hasUnfinishedEssay = r.essayResults.some((e) => e.status !== 'graded');
  if (hasUnfinishedEssay) {
    const hasKey = Boolean(getApiKey());
    actionBar.classList.remove('hidden');
    actionBar.innerHTML = `
      <div>
        <strong>${r.gradingStatus === 'grading_essay' ? 'Đang gửi phần tự luận tới Google Gemini...' : 'Phần tự luận chưa hoàn tất chấm điểm.'}</strong>
        <div class="form-hint">Điểm phần khách quan đã được lưu an toàn trong thiết bị. ${hasKey ? 'Bạn có thể thử chấm lại phần chưa xong.' : 'Hãy cấu hình Gemini API Key trong Cài đặt để chấm tự luận.'}</div>
      </div>
      <div class="toolbar-actions">
        ${!hasKey ? '<a href="../settings/" class="btn btn-sm">Cấu hình API Key</a>' : ''}
        <button type="button" id="retry-essay-btn" class="btn btn-primary btn-sm" ${isEssayGradingInFlight(r.id) ? 'disabled' : ''}>
          ${isEssayGradingInFlight(r.id) ? 'Đang chấm...' : 'Thử chấm lại tự luận'}
        </button>
      </div>
    `;
    actionBar.querySelector('#retry-essay-btn')?.addEventListener('click', runEssayGrading);
  } else {
    actionBar.classList.add('hidden');
  }
}

function renderObjectiveDetails(r) {
  const container = document.getElementById('result-details');
  let html = '';

  // Phần I
  html += `<div class="review-section"><h2>Phần I · Trắc nghiệm nhiều lựa chọn</h2>`;
  r.questions.multipleChoice.forEach((q, idx) => {
    const d = r.objectiveDetails.multipleChoice.find((x) => x.id === q.id);
    const cls = d.status === 'correct' ? 'correct' : 'wrong';
    const badge =
      d.status === 'correct'
        ? '<span class="badge badge-success">Đúng</span>'
        : d.status === 'unanswered'
        ? '<span class="badge badge-warning">Chưa trả lời</span>'
        : '<span class="badge badge-error">Sai</span>';
    html += `
      <div class="review-item ${cls}">
        <div class="review-item-header">
          <strong>Câu ${idx + 1} (${formatScore(d.score)}/${formatScore(d.maxScore)} điểm)</strong>
          ${badge}
        </div>
        <div style="white-space:pre-line;">${escapeHtml(q.question)}</div>
        ${q.image ? `<div class="question-image-wrap"><img src="${escapeHtml(resolveAppUrl(q.image))}" alt="Hình minh họa" /></div>` : ''}
        <div class="review-answer-grid">
          <div class="review-answer-box">Bạn chọn: <strong>${d.userAnswer ? `${escapeHtml(d.userAnswer)}. ${escapeHtml(q.options[d.userAnswer])}` : 'Bỏ trống'}</strong></div>
          <div class="review-answer-box">Đáp án đúng: <strong class="text-success">${escapeHtml(d.correctAnswer)}. ${escapeHtml(q.options[d.correctAnswer])}</strong></div>
        </div>
        ${q.explanation ? `<div class="review-explanation"><strong>Giải thích:</strong> ${escapeHtml(q.explanation)}</div>` : ''}
      </div>
    `;
  });
  html += '</div>';

  // Phần II
  html += `<div class="review-section"><h2>Phần II · Trắc nghiệm Đúng / Sai</h2>`;
  r.questions.trueFalse.forEach((q, idx) => {
    const d = r.objectiveDetails.trueFalse.find((x) => x.id === q.id);
    const cls = d.correctCount === 4 ? 'correct' : 'wrong';
    const rows = q.items
      .map((it) => {
        const res = d.itemResults[it.key];
        const uText = res.userAnswer === null ? 'Bỏ trống' : res.userAnswer ? 'Đúng' : 'Sai';
        const cText = res.correctAnswer ? 'Đúng' : 'Sai';
        return `
          <tr>
            <td><strong>${escapeHtml(it.key)})</strong> ${escapeHtml(it.text)}
              ${it.explanation ? `<div class="form-hint mt-1">${escapeHtml(it.explanation)}</div>` : ''}
            </td>
            <td>${escapeHtml(uText)}</td>
            <td><strong>${escapeHtml(cText)}</strong></td>
            <td>${res.isCorrect ? '<span class="badge badge-success">Đúng</span>' : '<span class="badge badge-error">Sai</span>'}</td>
          </tr>
        `;
      })
      .join('');

    html += `
      <div class="review-item ${cls}">
        <div class="review-item-header">
          <strong>Câu ${idx + 1} (${formatScore(d.score)}/${formatScore(d.maxScore)} điểm · đúng ${d.correctCount}/4 ý)</strong>
        </div>
        <div style="white-space:pre-line;" class="mb-2">${escapeHtml(q.context)}</div>
        ${q.image ? `<div class="question-image-wrap"><img src="${escapeHtml(resolveAppUrl(q.image))}" alt="Hình minh họa" /></div>` : ''}
        <div class="table-wrap mt-2">
          <table>
            <thead><tr><th>Ý hỏi</th><th>Bạn chọn</th><th>Đáp án</th><th>Kết quả</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  });
  html += '</div>';

  // Phần III
  html += `<div class="review-section"><h2>Phần III · Trắc nghiệm trả lời ngắn</h2>`;
  r.questions.shortAnswer.forEach((q, idx) => {
    const d = r.objectiveDetails.shortAnswer.find((x) => x.id === q.id);
    const cls = d.status === 'correct' ? 'correct' : 'wrong';
    const badge =
      d.status === 'correct'
        ? '<span class="badge badge-success">Đúng</span>'
        : d.status === 'unanswered'
        ? '<span class="badge badge-warning">Chưa trả lời</span>'
        : '<span class="badge badge-error">Sai</span>';
    html += `
      <div class="review-item ${cls}">
        <div class="review-item-header">
          <strong>Câu ${idx + 1} (${formatScore(d.score)}/${formatScore(d.maxScore)} điểm)</strong>
          ${badge}
        </div>
        ${q.sharedContext ? `<div class="shared-context-box">${escapeHtml(q.sharedContext)}</div>` : ''}
        <div>${escapeHtml(q.question)}</div>
        ${q.image ? `<div class="question-image-wrap"><img src="${escapeHtml(resolveAppUrl(q.image))}" alt="Hình minh họa" /></div>` : ''}
        <div class="review-answer-grid">
          <div class="review-answer-box">Bạn trả lời: <strong>${d.userAnswer ? escapeHtml(d.userAnswer) : 'Bỏ trống'}</strong></div>
          <div class="review-answer-box">Đáp án chuẩn: <strong class="text-success">${escapeHtml(d.correctAnswer)} ${escapeHtml(d.unit || '')}</strong></div>
        </div>
        ${q.explanation ? `<div class="review-explanation"><strong>Hướng dẫn:</strong> ${escapeHtml(q.explanation)}</div>` : ''}
      </div>
    `;
  });
  html += '</div>';

  // Phần IV (Tự luận)
  html += `<div class="review-section"><h2>Phần IV · Tự luận (Chấm bằng Google Gemini)</h2>`;
  r.questions.essay.forEach((q, idx) => {
    const eRes = r.essayResults.find((x) => x.id === q.id);
    const ans = r.answers.essay?.[q.id] || { text: '', images: [] };
    const cls = eRes.status === 'graded' ? 'correct' : 'pending';
    const badge =
      eRes.status === 'graded'
        ? `<span class="badge badge-success">${formatScore(eRes.grading.score)}/${formatScore(eRes.maxScore)} điểm</span>`
        : eRes.status === 'grading'
        ? '<span class="badge badge-primary">Đang chấm...</span>'
        : eRes.status === 'failed'
        ? '<span class="badge badge-error">Chấm lỗi</span>'
        : '<span class="badge badge-warning">Chờ chấm</span>';

    const imgHtml = (ans.images || [])
      .map((img) => `<div class="image-preview-item"><img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(img.name)}" /></div>`)
      .join('');

    let feedbackHtml = '';
    if (eRes.status === 'graded' && eRes.grading) {
      const g = eRes.grading;
      const criteriaHtml = (g.criteria || [])
        .map(
          (c) => `
          <div class="criteria-item">
            <strong>${escapeHtml(c.name)}: ${formatScore(c.score)}/${formatScore(c.maxScore)}</strong>
            <div class="form-hint mt-1">${escapeHtml(c.feedback)}</div>
          </div>
        `
        )
        .join('');
      const listHtml = (arr) =>
        arr && arr.length ? `<ul>${arr.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>` : '<div class="form-hint mt-1">Không có ghi chú.</div>';

      feedbackHtml = `
        <div class="ai-feedback-box">
          <div><strong>Nhận xét tổng quan (${escapeHtml(g.model || 'Gemini')}):</strong> ${escapeHtml(g.feedback)}</div>
          <div class="criteria-list">${criteriaHtml}</div>
          <div class="feedback-lists">
            <div><strong class="text-success">Điểm làm đúng</strong>${listHtml(g.strengths)}</div>
            <div><strong class="text-error">Lỗi cần khắc phục</strong>${listHtml(g.mistakes)}</div>
            <div><strong class="text-warning">Gợi ý cải thiện</strong>${listHtml(g.suggestions)}</div>
          </div>
        </div>
      `;
    } else if (eRes.status === 'failed') {
      feedbackHtml = `<div class="callout callout-error mt-2"><strong>Chấm thất bại:</strong> ${escapeHtml(eRes.error || 'Lỗi không xác định.')}</div>`;
    } else if (eRes.status === 'grading') {
      feedbackHtml = `<div class="callout mt-2"><span class="spinner"></span> Đang phân tích bài làm và chấm theo thang điểm...</div>`;
    }

    html += `
      <div class="review-item ${cls}">
        <div class="review-item-header">
          <strong>Câu ${idx + 1} (Tối đa ${formatScore(q.maxScore)} điểm)</strong>
          ${badge}
        </div>
        <div style="white-space:pre-line;">${escapeHtml(q.question)}</div>
        ${q.image ? `<div class="question-image-wrap"><img src="${escapeHtml(resolveAppUrl(q.image))}" alt="Hình minh họa" /></div>` : ''}
        <div class="review-explanation">
          <strong>Bài làm của bạn:</strong>
          <div style="white-space:pre-line;" class="mt-1">${ans.text && ans.text.trim() ? escapeHtml(ans.text) : '<em>(Không có văn bản)</em>'}</div>
          ${imgHtml ? `<div class="image-preview-grid mt-2">${imgHtml}</div>` : ''}
        </div>
        ${feedbackHtml}
        <div class="review-explanation">
          <strong>Đáp án tham khảo:</strong>
          <div style="white-space:pre-line;" class="mt-1">${escapeHtml(q.referenceSolution)}</div>
        </div>
      </div>
    `;
  });
  html += '</div>';

  container.innerHTML = html;
}

async function runEssayGrading() {
  if (!currentResult || isEssayGradingInFlight(currentResult.id)) return;
  recalculateTotalScores(currentResult);
  renderSummary(currentResult);
  renderObjectiveDetails(currentResult);

  await gradePendingEssays(currentResult, {
    onProgress: async (updated) => {
      recalculateTotalScores(updated);
      await saveResult(updated);
      renderSummary(updated);
      renderObjectiveDetails(updated);
    },
  });

  recalculateTotalScores(currentResult);
  await saveResult(currentResult);
  renderSummary(currentResult);
  renderObjectiveDetails(currentResult);

  if (currentResult.gradingStatus === 'completed') {
    notify('Đã chấm xong toàn bộ bài thi!', 'success');
  } else {
    notify('Một số câu tự luận chưa chấm được. Bạn có thể thử lại.', 'warning');
  }
}

async function init() {
  initGlobalErrorHandling();
  markActiveNav('history');

  const id = getQueryParam('id');
  if (!id) {
    document.getElementById('result-summary').innerHTML = `
      <div class="card callout callout-error">Thiếu mã lượt thi. <a href="../history/">Xem lịch sử thi</a>.</div>
    `;
    return;
  }

  try {
    currentResult = await getResultById(id);
  } catch (err) {
    document.getElementById('result-summary').innerHTML = `
      <div class="card callout callout-error">${escapeHtml(err.message)}</div>
    `;
    return;
  }

  if (!currentResult) {
    document.getElementById('result-summary').innerHTML = `
      <div class="card empty-state"><p>Không tìm thấy lượt thi này trên thiết bị.</p><a href="../history/" class="btn">Về lịch sử</a></div>
    `;
    return;
  }

  renderSummary(currentResult);
  renderObjectiveDetails(currentResult);

  if (getQueryParam('grade') === '1' && currentResult.essayResults.some((e) => e.status !== 'graded')) {
    await runEssayGrading();
  }
}

init();
