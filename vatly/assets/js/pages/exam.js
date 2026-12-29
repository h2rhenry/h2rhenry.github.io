import { initGlobalErrorHandling } from '../core/app.js';
import { escapeHtml, formatDuration, getQueryParam, resolveAppUrl } from '../core/utils.js';
import { createOrResumeExam, persistSession, discardActiveExam } from '../exam/exam-engine.js';
import { ExamTimer } from '../exam/timer.js';
import { renderQuestionCard } from '../exam/question-renderer.js';
import { toggleFlag, isQuestionAnswered } from '../exam/answer-handler.js';
import { renderQuestionNavigation } from '../components/question-navigation.js';
import { confirmDialog } from '../components/modal.js';
import { notify } from '../components/notification.js';
import { gradeObjectiveSections } from '../grading/objective-grader.js';
import { saveResult } from '../services/storage-service.js';
import { recalculateTotalScores } from '../grading/score-calculator.js';

let session = null;
let timer = null;
let isSubmitting = false;

const dom = {
  code: () => document.getElementById('exam-code'),
  timerBox: () => document.getElementById('timer-box'),
  timerText: () => document.getElementById('timer-text'),
  saveStatus: () => document.getElementById('save-status'),
  tabs: () => document.getElementById('section-tabs'),
  stage: () => document.getElementById('question-stage'),
  navContainer: () => document.getElementById('question-nav-container'),
  sidebarBody: () => document.getElementById('sidebar-body'),
  sidebarToggle: () => document.getElementById('sidebar-toggle'),
  submitBtn: () => document.getElementById('submit-exam-btn'),
};

function getCurrentSection() {
  return session.config.sections.find((s) => s.key === session.currentSectionKey) || session.config.sections[0];
}

function getAllOrder() {
  const order = [];
  for (const s of session.config.sections) {
    const list = session.questions[s.key] || [];
    list.forEach((_, idx) => order.push({ sectionKey: s.key, index: idx }));
  }
  return order;
}

function updateSaveIndicator(text) {
  const el = dom.saveStatus();
  if (el) el.textContent = text;
}

let saveDebounce = null;
function scheduleSave() {
  updateSaveIndicator('Đang lưu...');
  window.clearTimeout(saveDebounce);
  saveDebounce = window.setTimeout(async () => {
    try {
      await persistSession(session);
      updateSaveIndicator('Đã lưu tự động');
    } catch {
      updateSaveIndicator('Lỗi lưu dữ liệu');
    }
  }, 220);
}

function renderTabs() {
  const tabsEl = dom.tabs();
  tabsEl.innerHTML = session.config.sections
    .map((s) => {
      const qs = session.questions[s.key] || [];
      const done = qs.filter((q) => isQuestionAnswered(session, s.key, q)).length;
      const active = s.key === session.currentSectionKey ? 'active' : '';
      return `<button type="button" class="section-tab ${active}" data-section="${escapeHtml(s.key)}">${escapeHtml(s.shortTitle)} (${done}/${qs.length})</button>`;
    })
    .join('');

  tabsEl.querySelectorAll('.section-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      session.currentSectionKey = btn.dataset.section;
      session.currentIndex = 0;
      renderAll();
      scheduleSave();
    });
  });
}

function renderNavigation() {
  renderQuestionNavigation({
    container: dom.navContainer(),
    session,
    onSelect: (sectionKey, index) => {
      session.currentSectionKey = sectionKey;
      session.currentIndex = index;
      renderAll();
      scheduleSave();
      if (window.innerWidth <= 980) {
        dom.sidebarBody().classList.add('collapsed');
      }
    },
  });
}

function renderCurrentQuestion() {
  const section = getCurrentSection();
  const questions = session.questions[section.key] || [];
  const idx = Math.max(0, Math.min(questions.length - 1, session.currentIndex));
  session.currentIndex = idx;
  const question = questions[idx];

  renderQuestionCard({
    container: dom.stage(),
    session,
    section,
    question,
    index: idx,
    totalInSection: questions.length,
    onChange: (rerenderCard = false) => {
      renderTabs();
      renderNavigation();
      if (rerenderCard) renderCurrentQuestion();
      scheduleSave();
    },
    onNavigate: (delta) => {
      const order = getAllOrder();
      const pos = order.findIndex((o) => o.sectionKey === session.currentSectionKey && o.index === session.currentIndex);
      const nextPos = pos + delta;
      if (nextPos >= 0 && nextPos < order.length) {
        session.currentSectionKey = order[nextPos].sectionKey;
        session.currentIndex = order[nextPos].index;
        renderAll();
        scheduleSave();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    onToggleFlag: (qId) => {
      toggleFlag(session, qId);
      renderCurrentQuestion();
      renderNavigation();
      scheduleSave();
    },
  });
}

function renderAll() {
  dom.code().textContent = session.examCode;
  renderTabs();
  renderNavigation();
  renderCurrentQuestion();
}

function countUnanswered() {
  let unanswered = 0;
  for (const s of session.config.sections) {
    const qs = session.questions[s.key] || [];
    for (const q of qs) {
      if (!isQuestionAnswered(session, s.key, q)) unanswered += 1;
    }
  }
  return unanswered;
}

async function submitExam(isAuto = false) {
  if (isSubmitting || !session) return;
  isSubmitting = true;
  if (timer) timer.stop();

  const submitBtn = dom.submitBtn();
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span class="spinner"></span> Đang nộp bài...';

  try {
    const finishedAt = Date.now();
    const durationUsedSeconds = Math.min(
      session.durationSeconds,
      Math.max(1, Math.round((finishedAt - session.startedAt) / 1000))
    );

    // Bước 2: Chấm tự động toàn bộ phần khách quan bằng JavaScript
    const objectiveResult = gradeObjectiveSections(session);

    const essayResults = (session.questions.essay || []).map((q) => ({
      id: q.id,
      maxScore: q.maxScore,
      status: 'pending',
      error: null,
      grading: null,
    }));

    const resultRecord = {
      id: session.sessionId,
      examCode: session.examCode,
      config: session.config,
      startedAt: session.startedAt,
      finishedAt,
      durationUsedSeconds,
      autoSubmitted: isAuto,
      questions: session.questions,
      answers: session.answers,
      scores: {
        multipleChoice: objectiveResult.scores.multipleChoice,
        trueFalse: objectiveResult.scores.trueFalse,
        shortAnswer: objectiveResult.scores.shortAnswer,
        objectiveTotal: objectiveResult.scores.objectiveTotal,
        essay: null,
        total: null,
      },
      maxScores: {
        ...objectiveResult.maxScores,
        essay: session.config.sections.find((s) => s.key === 'essay')?.maxScore || 3.0,
        total: session.config.totalScore || 10.0,
      },
      objectiveDetails: objectiveResult.details,
      essayResults,
      gradingStatus: 'pending_essay',
    };

    recalculateTotalScores(resultRecord);

    // Bước 3: Lưu ngay kết quả khách quan vào IndexedDB trước khi gọi Gemini
    await saveResult(resultRecord);
    await discardActiveExam();

    window.location.href = resolveAppUrl(`result/?id=${encodeURIComponent(resultRecord.id)}&grade=1`);
  } catch (err) {
    isSubmitting = false;
    submitBtn.disabled = false;
    submitBtn.textContent = 'Nộp bài';
    notify(err.message || 'Không thể nộp bài. Vui lòng thử lại.', 'error');
  }
}

async function init() {
  initGlobalErrorHandling();
  const forceNew = getQueryParam('new') === '1';

  try {
    const res = await createOrResumeExam(forceNew);
    session = res.session;
    if (res.resumed) {
      notify(`Đã khôi phục lượt thi ${session.examCode}.`, 'info');
    } else {
      notify(`Đã tạo đề ngẫu nhiên ${session.examCode}.`, 'success');
    }
  } catch (err) {
    dom.stage().innerHTML = `
      <div class="card">
        <div class="callout callout-error">
          <strong>Không thể khởi tạo đề thi:</strong> ${escapeHtml(err.message)}
        </div>
        <div class="mt-3">
          <a href="../" class="btn">Về trang chủ</a>
        </div>
      </div>
    `;
    return;
  }

  renderAll();

  dom.sidebarToggle().addEventListener('click', () => {
    dom.sidebarBody().classList.toggle('collapsed');
  });

  dom.submitBtn().addEventListener('click', async () => {
    const unanswered = countUnanswered();
    const message =
      unanswered > 0
        ? `Bạn còn ${unanswered} câu chưa trả lời. Hệ thống sẽ khóa bài làm, chấm ngay phần khách quan và chuyển sang chấm tự luận.`
        : 'Bạn đã hoàn thành toàn bộ câu hỏi. Xác nhận nộp bài để chấm điểm?';
    const ok = await confirmDialog({
      title: `Nộp bài thi ${session.examCode}?`,
      message,
      confirmText: 'Xác nhận nộp bài',
      cancelText: 'Tiếp tục làm',
    });
    if (ok) await submitExam(false);
  });

  timer = new ExamTimer({
    expiresAt: session.expiresAt,
    onTick: (remaining) => {
      dom.timerText().textContent = formatDuration(remaining);
      const box = dom.timerBox();
      box.classList.remove('warning', 'danger');
      if (remaining <= 60) {
        box.classList.add('danger');
      } else if (remaining <= 300) {
        box.classList.add('warning');
      }
    },
    onExpire: async () => {
      notify('Hết thời gian 45 phút! Hệ thống tự động nộp bài.', 'warning', 5000);
      await submitExam(true);
    },
  });
  timer.start();
}

init();
