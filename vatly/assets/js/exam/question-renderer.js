import { escapeHtml, resolveAppUrl } from '../core/utils.js';
import { IMAGE_LIMITS } from '../core/constants.js';
import { processEssayImage } from '../services/image-service.js';
import { notify } from '../components/notification.js';
import {
  setMultipleChoiceAnswer,
  setTrueFalseAnswer,
  setShortAnswer,
  setEssayText,
  addEssayImage,
  removeEssayImage,
} from './answer-handler.js';

export function renderQuestionCard({
  container,
  session,
  section,
  question,
  index,
  totalInSection,
  onChange,
  onNavigate,
  onToggleFlag,
}) {
  const isFlagged = Boolean(session.flags[question.id]);
  const currentAnswer = session.answers[section.key]?.[question.id];

  const card = document.createElement('div');
  card.className = 'question-card';

  const maxScoreLabel = section.key === 'trueFalse'
    ? `${section.maxScorePerQuestion} điểm`
    : `${question.maxScore} điểm`;

  let bodyHtml = '';

  if (question.sharedContext) {
    bodyHtml += `<div class="shared-context-box">${escapeHtml(question.sharedContext)}</div>`;
  }

  if (section.key === 'trueFalse') {
    bodyHtml += `<div class="question-text">${escapeHtml(question.context)}</div>`;
  } else {
    bodyHtml += `<div class="question-text">${escapeHtml(question.question)}</div>`;
  }

  if (question.image) {
    bodyHtml += `
      <div class="question-image-wrap">
        <img src="${escapeHtml(resolveAppUrl(question.image))}" alt="Hình minh họa câu ${index + 1}" loading="lazy" />
      </div>
    `;
  }

  if (section.key === 'multipleChoice') {
    const keys = ['A', 'B', 'C', 'D'];
    bodyHtml += '<div class="options-list" role="radiogroup" aria-label="Chọn đáp án đúng">';
    for (const key of keys) {
      const selected = currentAnswer === key;
      bodyHtml += `
        <label class="option-item ${selected ? 'selected' : ''}">
          <input type="radio" name="mc_${escapeHtml(question.id)}" value="${key}" ${selected ? 'checked' : ''} />
          <span class="option-key">${key}.</span>
          <span>${escapeHtml(question.options[key])}</span>
        </label>
      `;
    }
    bodyHtml += '</div>';
  } else if (section.key === 'trueFalse') {
    const tfVal = currentAnswer || {};
    bodyHtml += '<div class="tf-list">';
    for (const item of question.items) {
      const chosen = tfVal[item.key];
      bodyHtml += `
        <div class="tf-item" data-tf-key="${escapeHtml(item.key)}">
          <div class="tf-text"><strong>${escapeHtml(item.key)})</strong> ${escapeHtml(item.text)}</div>
          <div class="tf-choices">
            <button type="button" class="tf-btn ${chosen === true ? 'active-true' : ''}" data-value="true">Đúng</button>
            <button type="button" class="tf-btn ${chosen === false ? 'active-false' : ''}" data-value="false">Sai</button>
          </div>
        </div>
      `;
    }
    bodyHtml += '</div>';
  } else if (section.key === 'shortAnswer') {
    const val = typeof currentAnswer === 'string' ? currentAnswer : '';
    bodyHtml += `
      <div class="short-answer-box">
        <input type="text" id="short-answer-input" class="form-input" placeholder="Nhập đáp số (VD: 12,5)" value="${escapeHtml(val)}" autocomplete="off" />
        ${question.unit ? `<span class="unit-label">${escapeHtml(question.unit)}</span>` : ''}
      </div>
      <div class="form-hint mt-1">Chấp nhận dấu phẩy (<code>,</code>) hoặc dấu chấm (<code>.</code>) cho số thập phân.</div>
    `;
  } else if (section.key === 'essay') {
    const essayState = currentAnswer || { text: '', images: [] };
    const imgs = Array.isArray(essayState.images) ? essayState.images : [];
    const previewsHtml = imgs
      .map(
        (img) => `
        <div class="image-preview-item" data-img-id="${escapeHtml(img.id)}">
          <img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(img.name)}" />
          <button type="button" class="image-remove-btn" data-remove-img="${escapeHtml(img.id)}" aria-label="Xóa ảnh">×</button>
        </div>
      `
      )
      .join('');

    bodyHtml += `
      <div class="form-group mt-2">
        <label class="form-label" for="essay-text-input">Lời giải tự luận (văn bản)</label>
        <textarea id="essay-text-input" class="form-textarea" rows="6" placeholder="Trình bày rõ công thức, các bước biến đổi, thay số và đơn vị...">${escapeHtml(essayState.text || '')}</textarea>
      </div>
      <div class="upload-area">
        <div class="upload-header">
          <div>
            <strong>Ảnh bài làm viết tay</strong>
            <div class="form-hint">Hỗ trợ JPEG, PNG, WebP · Tối đa ${IMAGE_LIMITS.MAX_COUNT} ảnh · Mỗi ảnh ≤ 4 MB.</div>
          </div>
          <label class="btn btn-sm" style="cursor:pointer;">
            Thêm ảnh
            <input type="file" id="essay-image-input" accept="image/jpeg,image/png,image/webp" multiple class="sr-only" />
          </label>
        </div>
        <div id="essay-image-previews" class="image-preview-grid">
          ${previewsHtml || '<div class="form-hint">Chưa có ảnh đính kèm.</div>'}
        </div>
      </div>
    `;
  }

  card.innerHTML = `
    <div class="question-card-header">
      <div>
        <div class="question-number">${escapeHtml(section.shortTitle)} · Câu ${index + 1}/${totalInSection}</div>
        <div class="form-hint">Nguồn: ${escapeHtml(question.source)} · Thang điểm: ${escapeHtml(maxScoreLabel)}</div>
      </div>
      <button type="button" id="flag-btn" class="btn btn-sm ${isFlagged ? 'btn-danger' : ''}">
        ${isFlagged ? '★ Đã đánh dấu' : '☆ Đánh dấu'}
      </button>
    </div>
    ${bodyHtml}
    <div class="question-footer-actions">
      <button type="button" id="prev-q-btn" class="btn">← Câu trước</button>
      <button type="button" id="next-q-btn" class="btn btn-primary">Câu tiếp theo →</button>
    </div>
  `;

  container.replaceChildren(card);

  // Event bindings
  card.querySelector('#flag-btn').addEventListener('click', () => onToggleFlag(question.id));
  card.querySelector('#prev-q-btn').addEventListener('click', () => onNavigate(-1));
  card.querySelector('#next-q-btn').addEventListener('click', () => onNavigate(1));

  if (section.key === 'multipleChoice') {
    card.querySelectorAll('input[type="radio"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        setMultipleChoiceAnswer(session, question.id, e.target.value);
        card.querySelectorAll('.option-item').forEach((el) => el.classList.remove('selected'));
        e.target.closest('.option-item').classList.add('selected');
        onChange();
      });
    });
  } else if (section.key === 'trueFalse') {
    card.querySelectorAll('.tf-item').forEach((row) => {
      const key = row.dataset.tfKey;
      row.querySelectorAll('.tf-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.value === 'true';
          setTrueFalseAnswer(session, question.id, key, val);
          row.querySelectorAll('.tf-btn').forEach((b) => {
            b.classList.remove('active-true', 'active-false');
          });
          btn.classList.add(val ? 'active-true' : 'active-false');
          onChange();
        });
      });
    });
  } else if (section.key === 'shortAnswer') {
    const input = card.querySelector('#short-answer-input');
    input.addEventListener('input', (e) => {
      setShortAnswer(session, question.id, e.target.value);
      onChange();
    });
  } else if (section.key === 'essay') {
    const textarea = card.querySelector('#essay-text-input');
    textarea.addEventListener('input', (e) => {
      setEssayText(session, question.id, e.target.value);
      onChange();
    });

    const fileInput = card.querySelector('#essay-image-input');
    fileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      const existing = session.answers.essay[question.id]?.images || [];
      if (existing.length + files.length > IMAGE_LIMITS.MAX_COUNT) {
        notify(`Chỉ được đính kèm tối đa ${IMAGE_LIMITS.MAX_COUNT} ảnh cho mỗi câu tự luận.`, 'warning');
        e.target.value = '';
        return;
      }
      for (const file of files) {
        try {
          const processed = await processEssayImage(file);
          addEssayImage(session, question.id, processed);
        } catch (err) {
          notify(err.message || 'Không thể xử lý ảnh.', 'error');
        }
      }
      e.target.value = '';
      onChange(true);
    });

    card.querySelectorAll('[data-remove-img]').forEach((btn) => {
      btn.addEventListener('click', () => {
        removeEssayImage(session, question.id, btn.dataset.removeImg);
        onChange(true);
      });
    });
  }
}
