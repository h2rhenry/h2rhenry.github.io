// ==================== FULL MOCK EXAM (50 MIN + A1/A2/A3 + C1 AUTOSAVE + C3 BLUEPRINT) ====================
import { state, TYPE_LABELS } from './config.js';
import { AUDIO_FILES } from './data.js';
import { saveHistory, updateHistoryEntry, saveMockAutosave, loadMockAutosave, clearMockAutosave } from './storage.js';
import {
  esc, fmtTime, debounce, gradeListenQ, gradeRewrite, isValueAnswered, roundScore, highlightCue,
  showConfirmModal, toast
} from './utils.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import {
  generateExamPaper, rehydrateExamPaper, serializeExamPaper,
  computeWeightedScores, getBlueprintTotalMaxScore, validateBlueprint
} from './exam-blueprint.js';
import { renderQuestionNavigator, renderMarkButton, applyMarkedFilterToCards } from './question-navigator.js';
import { recordMistake } from './mistake-notebook.js';
import { analyzeText, scoreRubric, renderRubricPanel, renderSamplesHtml, renderParagraphBreakdown } from './writing.js';
import { WRITING_LIMITS } from './config.js';
import { WPROMPTS } from './data.js';

let navCallbacks = { onGoTab: null, onResumeBannerChange: null, onOpenDrawer: null };
let reviewFilter = 'all';

function buildAutosavePayload() {
  if (!state.mock || state.mockSub) return null;
  return {
    examId: state.mockId,
    startedAt: state.mockStartedAt,
    deadlineAt: state.mockDeadlineAt,
    durationSec: state.mockDurationSec,
    blueprint: state.mockBlueprint,
    paperIds: serializeExamPaper(state.mock),
    answers: state.mockAns,
    marked: Array.from(state.mockMarked),
    playsUsed: state.mockPlaysUsed,
    submitted: Boolean(state.mockSub),
    savedAt: Date.now()
  };
}

export function persistMockNow() {
  if (!state.mock || state.mockSub) return;
  const payload = buildAutosavePayload();
  if (payload) {
    saveMockAutosave(payload);
    const ind = document.getElementById('mockAutosaveIndicator');
    if (ind) ind.innerHTML = `${icon('save')} ${esc(t('mock.autosaved'))} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  }
}

const persistMockDebounced = debounce(persistMockNow, 300);

export function renderMockIntro() {
  const bp = state.blueprint;
  const totPts = getBlueprintTotalMaxScore(bp);
  const titleEl = document.getElementById('mockIntroTitle');
  const descEl = document.getElementById('mockIntroDesc');
  const startBtn = document.getElementById('startMockBtn');
  if (titleEl) titleEl.textContent = t('mock.introTitle', { mins: bp.durationMinutes });
  if (descEl) {
    descEl.textContent = t('mock.introDesc', {
      mins: bp.durationMinutes,
      lPts: bp.sections.listening.enabled ? bp.sections.listening.maxScore : 0,
      plays: bp.listeningMaxPlays,
      rPts: bp.sections.reading.enabled ? bp.sections.reading.maxScore : 0,
      uPts: bp.sections.uoe.enabled ? bp.sections.uoe.maxScore : 0,
      wPts: bp.sections.writing.enabled ? bp.sections.writing.maxScore : 0,
      totPts: totPts.toFixed(1)
    });
  }
  if (startBtn) startBtn.textContent = t('mock.startBtn', { mins: bp.durationMinutes });
  renderResumeBannerInMock();
}

export function getActiveAutosaveSummary() {
  const saved = loadMockAutosave();
  if (!saved || saved.submitted || !saved.paperIds) return null;
  const paper = rehydrateExamPaper(saved.paperIds);
  if (!paper) return null;
  const items = getAllMockItems(paper);
  const answered = items.filter(it => isValueAnswered(saved.answers?.[it.key], it.valType)).length;
  const remainingSec = Math.max(0, Math.ceil((saved.deadlineAt - Date.now()) / 1000));
  return {
    saved,
    paper,
    total: items.length,
    answered,
    remainingSec,
    expired: remainingSec <= 0,
    playsUsed: saved.playsUsed || 0,
    maxPlays: saved.blueprint?.listeningMaxPlays || 2
  };
}

export function renderResumeBannerHtml(summary) {
  if (!summary) return '';
  return `
    <div class="resume-banner">
      <div class="resume-banner-info">
        <span class="resume-banner-icon">${icon('clock')}</span>
        <div>
          <h4>${esc(t('resume.title'))}</h4>
          <p>${esc(t('resume.desc', {
            answered: summary.answered,
            total: summary.total,
            time: fmtTime(summary.remainingSec),
            plays: summary.playsUsed,
            maxPlays: summary.maxPlays
          }))}</p>
        </div>
      </div>
      <div class="resume-banner-actions">
        <button type="button" class="btn btn-primary btn-sm resume-exam-btn">${esc(t('resume.continue'))}</button>
        <button type="button" class="btn btn-outline btn-sm discard-exam-btn">${esc(t('resume.discard'))}</button>
      </div>
    </div>`;
}

export function bindResumeBannerButtons(container) {
  if (!container) return;
  container.querySelectorAll('.resume-exam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (navCallbacks.onGoTab) navCallbacks.onGoTab('mock');
      resumeMockFromAutosave();
    });
  });
  container.querySelectorAll('.discard-exam-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await showConfirmModal({
        title: t('resume.discardTitle'),
        bodyHtml: `<p>${esc(t('resume.discardBody'))}</p>`,
        confirmLabel: t('common.delete'),
        cancelLabel: t('common.cancel'),
        danger: true
      });
      if (!ok) return;
      clearMockAutosave();
      stopMockTimer();
      state.mock = null;
      state.mockSub = false;
      document.getElementById('mockActive')?.classList.add('hidden');
      document.getElementById('mockIntro')?.classList.remove('hidden');
      toast(t('resume.discarded'));
      renderMockIntro();
      if (navCallbacks.onResumeBannerChange) navCallbacks.onResumeBannerChange();
    });
  });
}

function renderResumeBannerInMock() {
  const host = document.getElementById('mockResumeHost');
  if (!host) return;
  const summary = getActiveAutosaveSummary();
  if (summary && !state.mock) {
    host.innerHTML = renderResumeBannerHtml(summary);
    bindResumeBannerButtons(host);
  } else {
    host.innerHTML = '';
  }
}

// Shows the active-exam shell (hides the intro). Needed before rendering a restored / auto-submitted paper.
function showMockShell() {
  document.getElementById('mockIntro')?.classList.add('hidden');
  document.getElementById('mockActive')?.classList.remove('hidden');
  document.getElementById('mockResultBox')?.classList.add('hidden');
  document.getElementById('mockResumeHost') && (document.getElementById('mockResumeHost').innerHTML = '');
  const sb = document.getElementById('submitMockBtn');
  if (sb) sb.disabled = false;
  document.getElementById('mockSubmitWrap')?.classList.remove('hidden');
  document.getElementById('mobileMockQNavBtn')?.classList.add('visible');
}

export function checkAutosaveOnBoot() {
  const summary = getActiveAutosaveSummary();
  if (!summary) return false;
  if (summary.expired) {
    // Deadline already passed while browser was closed -> auto-submit with saved answers
    hydrateStateFromSaved(summary.saved, summary.paper);
    showMockShell();
    if (navCallbacks.onGoTab) navCallbacks.onGoTab('mock');
    toast(t('resume.expiredAuto'));
    submitMockExam(true);
    return true;
  }
  return false;
}

function hydrateStateFromSaved(saved, paper) {
  state.mock = paper;
  state.mockId = saved.examId;
  state.mockStartedAt = saved.startedAt;
  state.mockDeadlineAt = saved.deadlineAt;
  state.mockDurationSec = saved.durationSec || (saved.blueprint?.durationMinutes || 50) * 60;
  state.mockBlueprint = saved.blueprint || structuredClone(state.blueprint);
  state.mockSub = false;
  state.mockAns = saved.answers && typeof saved.answers === 'object' ? { ...saved.answers } : {};
  state.mockMarked = new Set(Array.isArray(saved.marked) ? saved.marked : []);
  state.mockFilterMarked = false;
  state.mockPlaysUsed = Number(saved.playsUsed) || 0;
  state.mockSessionActive = false; // Audio stops on page reload; playsUsed is NEVER reset!
  state.mockWarned = { m10: false, m5: false, m1: false };
}

export function resumeMockFromAutosave() {
  const summary = getActiveAutosaveSummary();
  if (!summary) {
    renderMockIntro();
    return;
  }
  if (summary.expired) {
    hydrateStateFromSaved(summary.saved, summary.paper);
    showMockShell();
    toast(t('resume.expiredAuto'));
    submitMockExam(true);
    return;
  }
  hydrateStateFromSaved(summary.saved, summary.paper);
  showMockShell();

  startRealTimeMockTimer();
  renderMockBody();
  toast(t('resume.restored'));
  if (navCallbacks.onResumeBannerChange) navCallbacks.onResumeBannerChange();
}

export function stopMockTimer() {
  clearInterval(state.mockTimer);
  state.mockTimer = null;
}

function startRealTimeMockTimer() {
  stopMockTimer();
  const tEl = document.getElementById('mockTimer');
  const tick = () => {
    if (!state.mock || state.mockSub) {
      stopMockTimer();
      return;
    }
    const rem = Math.max(0, Math.ceil((state.mockDeadlineAt - Date.now()) / 1000));
    state.mockSec = rem;
    if (tEl) {
      tEl.innerHTML = `${icon('timer')} ${fmtTime(rem)}`;
      tEl.classList.remove('warning-10', 'warning-5', 'warning-1', 'warning');
      if (rem <= 60) tEl.classList.add('warning-1');
      else if (rem <= 300) tEl.classList.add('warning-5');
      else if (rem <= 600) tEl.classList.add('warning-10');
    }

    if (rem <= 600 && rem > 300 && !state.mockWarned.m10) {
      state.mockWarned.m10 = true;
      toast(t('mock.warn10'));
    } else if (rem <= 300 && rem > 60 && !state.mockWarned.m5) {
      state.mockWarned.m5 = true;
      toast(t('mock.warn5'));
    } else if (rem <= 60 && rem > 0 && !state.mockWarned.m1) {
      state.mockWarned.m1 = true;
      toast(t('mock.warn1'));
    }

    if (rem <= 0) {
      stopMockTimer();
      toast(t('mock.timeUpAuto'));
      submitMockExam(true);
    }
  };
  tick();
  state.mockTimer = setInterval(tick, 1000);
}

export function startMockExam() {
  const bp = structuredClone(state.blueprint);
  const check = validateBlueprint(bp);
  if (!check.valid) {
    toast(t('mock.invalidBlueprint'));
    return;
  }
  const gen = generateExamPaper(bp);
  if (!gen.ok) {
    toast(t('mock.invalidBlueprint'));
    return;
  }

  stopMockTimer();
  const now = Date.now();
  const durSec = Math.max(5, Number(bp.durationMinutes) || 50) * 60;

  state.mock = gen.paper;
  state.mockId = `mock_${now}`;
  state.mockStartedAt = now;
  state.mockDeadlineAt = now + durSec * 1000;
  state.mockDurationSec = durSec;
  state.mockBlueprint = bp;
  state.mockSub = false;
  state.mockAns = {};
  state.mockMarked = new Set();
  state.mockFilterMarked = false;
  state.mockPlaysUsed = 0;
  state.mockSessionActive = false;
  state.mockWarned = { m10: false, m5: false, m1: false };
  state.mockLastReport = null;

  showMockShell();
  state.mockHistoryId = null;

  persistMockNow();
  startRealTimeMockTimer();
  renderMockBody();
  if (navCallbacks.onResumeBannerChange) navCallbacks.onResumeBannerChange();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getAllMockItems(m) {
  const items = [];
  if (m.lp) {
    m.lQuestions.forEach((q, idx) => items.push({
      section: 'listening', key: `L_${q.id}`, label: `L${idx + 1}`, domId: `mk_card_L_${q.id}`, valType: q.type, q
    }));
  }
  if (m.rp) {
    m.rQuestions.forEach((q, idx) => items.push({
      section: 'reading', key: `R_${q.id}`, label: `R${idx + 1}`, domId: `mk_card_R_${q.id}`, valType: 'mcq', q
    }));
  }
  if (m.ad) {
    m.ad.questions.forEach(q => items.push({
      section: 'uoe', key: `A_${q.id}`, label: `A${q.num}`, domId: `mk_card_A_${q.id}`, valType: 'mcq', q
    }));
  }
  if (m.cl) {
    m.cl.questions.forEach(q => items.push({
      section: 'uoe', key: `C_${q.id}`, label: `C${q.num}`, domId: `mk_card_C_${q.id}`, valType: 'mcq', q
    }));
  }
  (m.arrs || []).forEach((it, i) => items.push({
    section: 'uoe', key: `S_${it.id}`, label: `S${i + 1}`, domId: `mk_card_S_${it.id}`, valType: 'mcq', q: it
  }));
  (m.rws || []).forEach((q, i) => items.push({
    section: 'writing', key: `W_${q.id}`, label: `W${i + 1}`, domId: `mk_card_W_${q.id}`, valType: 'text', q
  }));
  if (m.par) {
    items.push({ section: 'writing', key: `P_${m.par.id}`, label: 'P', domId: `mk_card_P_${m.par.id}`, valType: 'text', q: m.par });
  }
  return items;
}

export function renderMockNavigator() {
  const m = state.mock;
  const navEl = document.getElementById('mockQNav');
  if (!m || !navEl) return;

  const allItems = getAllMockItems(m);
  const groupDefs = [
    { key: 'listening', label: 'Listening' },
    { key: 'reading', label: 'Reading' },
    { key: 'uoe', label: 'Use of English' },
    { key: 'writing', label: 'Writing' }
  ];

  const groups = groupDefs.map(g => {
    const gItems = allItems.filter(it => it.section === g.key).map(it => {
      const answered = isValueAnswered(state.mockAns[it.key], it.valType);
      let result = null;
      if (state.mockSub && state.mockLastReport) {
        const rev = state.mockLastReport.items.find(r => r.key === it.key);
        if (rev) result = rev.status;
      }
      return {
        key: it.key,
        label: it.label,
        domId: it.domId,
        answered,
        marked: state.mockMarked.has(it.key),
        result
      };
    });
    return { label: g.label, items: gItems };
  }).filter(g => g.items.length > 0);

  renderQuestionNavigator(navEl, {
    groups,
    filterMarked: state.mockFilterMarked,
    submitted: state.mockSub,
    mobileFabId: 'mobileMockQNavBtn',
    onToggleFilter: onlyMarked => {
      state.mockFilterMarked = onlyMarked;
      renderMockNavigator();
      applyMarkedFilterToCards(document.getElementById('mockBody'), state.mockMarked, state.mockFilterMarked);
    },
    onJump: () => {
      document.getElementById('mockQNavAside')?.classList.remove('mobile-open');
    }
  });
}

export function renderMockBody() {
  const m = state.mock;
  if (!m) return;
  const dis = state.mockSub ? 'disabled' : '';
  const body = document.getElementById('mockBody');
  const maxPlays = state.mockBlueprint?.listeningMaxPlays || 2;
  const hasPassages = Boolean(m.rp || m.ad || m.cl);

  const mkMcq = (prefix, q, label) => {
    const key = `${prefix}_${q.id}`;
    const val = state.mockAns[key];
    const isMarked = state.mockMarked.has(key);
    let cls = `q-card${isMarked ? ' marked-card' : ''}`, fb = '';
    if (state.mockSub) {
      const answered = typeof val === 'number';
      const ok = val === q.answer;
      cls += !answered ? ' unanswered-card' : (ok ? ' correct' : ' incorrect');
      const head = !answered
        ? `${t('common.unanswered')} — ${t('common.answer')}: ${String.fromCharCode(65 + q.answer)}`
        : (ok ? t('common.correct') : `${t('common.incorrect')} — ${t('common.answer')}: ${String.fromCharCode(65 + q.answer)}`);
      fb = `<div class="q-feedback"><div class="${ok ? 'fb-ok' : (!answered ? 'fb-blank' : 'fb-bad')}">${esc(head)}</div><div>${esc(q.explanation)}</div></div>`;
    }
    return `
      <div class="${cls}" id="mk_card_${esc(key)}" data-qkey="${esc(key)}">
        <div class="q-head">
          <div class="q-head-main"><span class="q-num">${label}</span><div class="q-prompt">${esc(q.prompt || t('uoe.blankPrompt', { num: q.num }))}</div></div>
          <div class="q-head-actions">${renderMarkButton(key, isMarked, state.mockSub)}</div>
        </div>
        <div class="opt-list">${q.options.map((o, i) => `<label class="opt-label ${val === i ? 'selected' : ''}"><input type="radio" name="mk_${key}" value="${i}" ${val === i ? 'checked' : ''} ${dis} data-mk="${key}" data-t="num" /><span><strong>${String.fromCharCode(65 + i)}.</strong> ${esc(o)}</span></label>`).join('')}</div>
        ${fb}
      </div>`;
  };

  const drawerBtn = kind => `<button type="button" class="btn btn-soft btn-xs mk-drawer-btn" data-kind="${kind}">${icon('file-text')} ${esc(t(kind === 'transcript' ? 'mock.openTranscript' : 'mock.openPassage'))}</button>`;

  let html = '';

  // PART 1: LISTENING
  if (m.lp && m.lQuestions.length) {
    const lHtml = m.lQuestions.map((q, idx) => {
      const key = `L_${q.id}`;
      const val = state.mockAns[key];
      const isMarked = state.mockMarked.has(key);
      let inner = '';
      if (q.type === 'mcq') {
        inner = `<div class="opt-list">${q.options.map((o, i) => `<label class="opt-label ${val === i ? 'selected' : ''}"><input type="radio" name="mk_${key}" value="${i}" ${val === i ? 'checked' : ''} ${dis} data-mk="${key}" data-t="num"/><span><strong>${String.fromCharCode(65 + i)}.</strong> ${esc(o)}</span></label>`).join('')}</div>`;
      } else if (q.type === 'tf') {
        inner = `<div class="tf-row">${['True', 'False'].map(c => `<label class="opt-label ${val === c ? 'selected' : ''}"><input type="radio" name="mk_${key}" value="${c}" ${val === c ? 'checked' : ''} ${dis} data-mk="${key}" data-t="str"/><span>${c}</span></label>`).join('')}</div>`;
      } else if (q.type === 'match') {
        const mp = val && typeof val === 'object' ? val : {};
        inner = q.items.map((it, mi) => `<div class="match-row"><div>${esc(it.label)}</div><select class="match-select" ${dis} data-mk="${key}" data-mi="${mi}"><option value="">${esc(t('common.selectPlaceholder'))}</option>${q.choices.map(c => `<option value="${esc(c)}" ${mp[mi] === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>`).join('');
      } else {
        inner = `<input type="text" class="text-answer" value="${esc(val || '')}" ${dis} data-mk="${key}" placeholder="${esc(t('common.typeAnswer'))}" />`;
      }
      let cls = `q-card${isMarked ? ' marked-card' : ''}`, fb = '';
      if (state.mockSub) {
        const ck = gradeListenQ(q, val);
        cls += ck.status === 'unanswered' ? ' unanswered-card' : (ck.status === 'correct' ? ' correct' : (ck.status === 'partial' ? ' partial' : ' incorrect'));
        const head = ck.status === 'unanswered'
          ? `${t('common.unanswered')} — ${t('common.answer')}: ${ck.disp}`
          : (ck.status === 'correct' ? t('common.correct')
            : (ck.status === 'partial'
              ? `${t('common.partial', { pct: Math.round(ck.credit * 100) })} — ${t('common.answer')}: ${ck.disp}`
              : `${t('common.incorrect')} — ${t('common.answer')}: ${ck.disp}`));
        fb = `<div class="q-feedback"><div class="${ck.status === 'correct' ? 'fb-ok' : (ck.status === 'unanswered' ? 'fb-blank' : (ck.status === 'partial' ? 'fb-partial' : 'fb-bad'))}">${esc(head)}</div><div>${esc(q.explanation)}</div>${q.cue ? `<button type="button" class="btn btn-soft btn-xs mk-cue" data-cue="${esc(q.cue)}">${icon('search')} ${esc(t('listen.viewCue'))}</button>` : ''}</div>`;
      }
      return `
        <div class="${cls}" id="mk_card_${esc(key)}" data-qkey="${esc(key)}">
          <div class="q-head">
            <div class="q-head-main"><span class="q-num">L${idx + 1}</span><div class="q-prompt">${esc(q.prompt)}</div></div>
            <div class="q-head-actions">${renderMarkButton(key, isMarked, state.mockSub)}</div>
          </div>
          ${inner}${fb}
        </div>`;
    }).join('');

    html += `
      <div class="panel sk-listening">
        <div class="panel-head"><h3 class="mk-sec-title">${icon('headphones')} ${esc(t('mock.secListening'))} — ${esc(m.lp.title)} (Unit ${m.lp.unit})</h3></div>
        <div class="player-box">
          ${m.lp.youtubeId ? `<div class="yt-frame-wrap mb-s"><iframe class="yt-frame" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.lp.youtubeId)}?rel=0" title="Mock Listening Audio" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>` : `<audio id="mockAudio" src="${esc(AUDIO_FILES[m.lp.id] || '')}"></audio>`}
          <div class="player-row">
            <button type="button" class="btn btn-primary btn-sm" id="mockPlayBtn">${esc(t('mock.playAudio'))}</button>
            <span id="mockPlayStatus" class="play-counter"></span>
          </div>
        </div>
        ${state.mockSub ? `
          <details class="transcript-review" open>
            <summary>${icon('file-text')} ${esc(t('mock.transcriptReview'))}</summary>
            <div class="transcript-box" id="mockTranscript">${esc(m.lp.transcript)}</div>
          </details>` : ''}
        ${lHtml}
      </div>`;
  }

  // PART 2: READING
  if (m.rp && m.rQuestions.length) {
    html += `
      <div class="panel sk-reading">
        <div class="panel-head"><h3 class="mk-sec-title">${icon('book-open')} ${esc(t('mock.secReading'))} — ${esc(m.rp.title)}</h3>${drawerBtn('reading')}</div>
        <div class="passage-box mb">${m.rp.paragraphs.map((p, i) => `<p><span class="para-num">${esc(t('common.para'))} ${i + 1}</span>${p}</p>`).join('')}</div>
        ${m.rQuestions.map((q, i) => mkMcq('R', q, `R${i + 1}`)).join('')}
      </div>`;
  }

  // PART 3: USE OF ENGLISH
  if (m.ad || m.cl || (m.arrs && m.arrs.length)) {
    html += `<div class="panel sk-uoe"><div class="panel-head"><h3 class="mk-sec-title">${icon('puzzle')} ${esc(t('mock.secUoe'))}</h3>${m.ad || m.cl ? drawerBtn('uoe') : ''}</div>`;
    if (m.ad) {
      html += `<div class="passage-box pre mb">${m.ad.text}</div>`;
      html += m.ad.questions.map(q => mkMcq('A', q, `A${q.num}`)).join('');
    }
    if (m.cl) {
      html += `<div class="passage-box pre mb mt">${m.cl.text}</div>`;
      html += m.cl.questions.map(q => mkMcq('C', q, `C${q.num}`)).join('');
    }
    if (m.arrs && m.arrs.length) {
      html += `<h4 class="mk-sub-title">${esc(t('mock.arrSubhead', { n: m.arrs.length }))}</h4>`;
      html += m.arrs.map((it, i) => {
        const key = `S_${it.id}`;
        const val = state.mockAns[key];
        const isMarked = state.mockMarked.has(key);
        let cls = `q-card${isMarked ? ' marked-card' : ''}`, fb = '';
        if (state.mockSub) {
          const answered = typeof val === 'number';
          const ok = val === it.answer;
          cls += !answered ? ' unanswered-card' : (ok ? ' correct' : ' incorrect');
          const head = !answered
            ? `${t('common.unanswered')} — ${t('common.answer')}: ${String.fromCharCode(65 + it.answer)}. ${it.options[it.answer]}`
            : (ok ? t('common.correct') : `${t('common.incorrect')} — ${t('common.answer')}: ${String.fromCharCode(65 + it.answer)}. ${it.options[it.answer]}`);
          fb = `<div class="q-feedback"><div class="${ok ? 'fb-ok' : (!answered ? 'fb-blank' : 'fb-bad')}">${esc(head)}</div><div>${esc(it.explanation)}</div></div>`;
        }
        return `
          <div class="${cls}" id="mk_card_${esc(key)}" data-qkey="${esc(key)}">
            <div class="q-head">
              <div class="q-head-main"><span class="q-num">S${i + 1}</span><div class="q-prompt">${esc(it.unit)}</div></div>
              <div class="q-head-actions">${renderMarkButton(key, isMarked, state.mockSub)}</div>
            </div>
            <div class="arr-list">${it.items.map(l => `<div>${esc(l)}</div>`).join('')}</div>
            <div class="arr-opts">${it.options.map((o, oi) => `<label class="opt-label ${val === oi ? 'selected' : ''}"><input type="radio" name="mk_${key}" value="${oi}" ${val === oi ? 'checked' : ''} ${dis} data-mk="${key}" data-t="num"/><span><strong>${String.fromCharCode(65 + oi)}.</strong> ${esc(o)}</span></label>`).join('')}</div>
            ${fb}
          </div>`;
      }).join('');
    }
    html += `</div>`;
  }

  // PART 4: WRITING (sentence rewrite + optional paragraph)
  if ((m.rws && m.rws.length) || m.par) {
    const rewriteHtml = (m.rws || []).map((q, i) => {
      const key = `W_${q.id}`;
      const val = state.mockAns[key] || '';
      const isMarked = state.mockMarked.has(key);
      let cls = `q-card${isMarked ? ' marked-card' : ''}`, fb = '';
      if (state.mockSub) {
        const g = gradeRewrite(q, val);
        cls += g.status === 'unanswered' ? ' unanswered-card' : (g.status === 'correct' ? ' correct' : (g.status === 'partial' ? ' partial' : ' incorrect'));
        const head = g.status === 'correct' ? t('common.correct')
          : (g.status === 'partial' ? `${t('common.partial', { pct: Math.round(g.credit * 100) })} — ${t('common.answer')}: ${q.prefix} ${q.answer}`
            : `${g.status === 'unanswered' ? t('common.unanswered') : t('common.incorrect')} — ${t('common.answer')}: ${q.prefix} ${q.answer}`);
        fb = `<div class="q-feedback"><div class="${g.status === 'correct' ? 'fb-ok' : (g.status === 'unanswered' ? 'fb-blank' : (g.status === 'partial' ? 'fb-partial' : 'fb-bad'))}">${esc(head)}</div><div>${esc(q.explanation)}</div></div>`;
      }
      return `
        <div class="${cls}" id="mk_card_${esc(key)}" data-qkey="${esc(key)}">
          <div class="q-head">
            <div class="q-head-main"><span class="q-num">W${i + 1}</span><div class="q-prompt">${esc(q.original)}</div></div>
            <div class="q-head-actions">${renderMarkButton(key, isMarked, state.mockSub)}</div>
          </div>
          <div class="rewrite-prefix">→ ${esc(q.prefix)} ...</div>
          <input type="text" class="text-answer" value="${esc(val)}" ${dis} data-mk="${key}" placeholder="${esc(t('common.typeRewrite'))}" />
          ${fb}
        </div>`;
    }).join('');

    let parHtml = '';
    if (m.par) {
      const key = `P_${m.par.id}`;
      const val = String(state.mockAns[key] || '');
      const isMarked = state.mockMarked.has(key);
      const a = analyzeText(val);
      parHtml = `
        <h4 class="mk-sub-title">${esc(t('mock.paragraphSubhead'))}</h4>
        <div class="q-card${isMarked ? ' marked-card' : ''}" id="mk_card_${esc(key)}" data-qkey="${esc(key)}">
          <div class="q-head">
            <div class="q-head-main"><span class="q-num">P</span><div class="q-prompt">${esc(m.par.prompt)}</div></div>
            <div class="q-head-actions">${renderMarkButton(key, isMarked, state.mockSub)}</div>
          </div>
          <textarea class="writing-area" id="mockParText" data-mkp="${esc(key)}" ${dis} placeholder="${esc(t('wr.placeholder'))}">${esc(val)}</textarea>
          <div class="wp-meta-row" id="mockParMeta">
            <span class="chip ${a.inRange ? 'ok' : (a.words ? 'warn' : '')}">${esc(t('wr.wordCount'))} <b>${a.words}</b> / ${WRITING_LIMITS.min}–${WRITING_LIMITS.max}</span>
            <span class="chip">${esc(t('wr.sentences'))} <b>${a.sentences}</b></span>
            <span class="chip">${esc(t('wr.linkers'))} <b>${a.linkers.length}</b></span>
          </div>
          ${state.mockSub ? `<p class="muted small">${icon('info')} ${esc(t('mock.paragraphRateHint'))}</p>` : ''}
        </div>`;
    }

    html += `
      <div class="panel sk-writing">
        <div class="panel-head"><h3 class="mk-sec-title">${icon('pen-line')} ${esc(t('mock.secWriting'))}${m.rws && m.rws.length ? ` (${m.rws.length})` : ''}</h3></div>
        ${rewriteHtml}${parHtml}
      </div>`;
  }

  body.innerHTML = html;

  // Passage drawer shortcuts inside the exam
  body.querySelectorAll('.mk-drawer-btn').forEach(btn => btn.addEventListener('click', () => openMockDrawer()));

  // Post-submit: highlight evidence in the transcript
  body.querySelectorAll('.mk-cue').forEach(btn => btn.addEventListener('click', () => {
    const box = document.getElementById('mockTranscript');
    if (!box || !state.mock?.lp) return;
    box.innerHTML = highlightCue(state.mock.lp.transcript, btn.dataset.cue);
    box.closest('details')?.setAttribute('open', '');
    box.querySelector('mark')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));

  // Bind Mock Audio Player (strict play-limit synced with Autosave)
  const ma = document.getElementById('mockAudio');
  const mpBtn = document.getElementById('mockPlayBtn');
  const mpSt = document.getElementById('mockPlayStatus');
  if (ma && mpBtn && mpSt) {
    const syncMockAudio = () => {
      const rem = Math.max(0, maxPlays - state.mockPlaysUsed);
      mpBtn.textContent = (!ma.paused && !ma.ended) ? t('mock.pauseAudio') : t('mock.playAudio');
      mpBtn.disabled = !state.mockSub && rem === 0 && !state.mockSessionActive;
      mpSt.textContent = state.mockSub
        ? t('listen.unlimited')
        : (state.mockSessionActive
          ? t('listen.playingTurn', { used: state.mockPlaysUsed, max: maxPlays })
          : (rem === 0
            ? t('listen.playsOut', { used: state.mockPlaysUsed, max: maxPlays })
            : t('listen.playsLeft', { rem, max: maxPlays })));
      mpSt.classList.toggle('depleted', !state.mockSub && rem === 0 && !state.mockSessionActive);
    };
    mpBtn.addEventListener('click', () => {
      if (!ma.paused && !ma.ended) { ma.pause(); syncMockAudio(); return; }
      if (!state.mockSub && !state.mockSessionActive) {
        if (state.mockPlaysUsed >= maxPlays) { toast(t('listen.noPlaysToast')); return; }
        state.mockPlaysUsed += 1;
        state.mockSessionActive = true;
        ma.currentTime = 0;
        persistMockNow();
      }
      ma.play().catch(() => toast(t('listen.audioError')));
      syncMockAudio();
    });
    ma.addEventListener('ended', () => {
      state.mockSessionActive = false;
      persistMockNow();
      syncMockAudio();
    });
    ma.addEventListener('pause', syncMockAudio);
    ma.addEventListener('play', syncMockAudio);
    syncMockAudio();
  }

  // Bind answer & mark listeners with autosave + live navigator sync
  body.querySelectorAll('input[type="radio"]').forEach(el => el.addEventListener('change', () => {
    state.mockAns[el.dataset.mk] = el.dataset.t === 'str' ? el.value : Number(el.value);
    el.closest('.q-card').querySelectorAll('.opt-label').forEach(l => l.classList.remove('selected'));
    el.closest('.opt-label').classList.add('selected');
    renderMockNavigator();
    persistMockNow();
  }));
  body.querySelectorAll('input.text-answer').forEach(el => el.addEventListener('input', () => {
    state.mockAns[el.dataset.mk] = el.value;
    renderMockNavigator();
    persistMockDebounced();
  }));
  const parTa = document.getElementById('mockParText');
  if (parTa) {
    parTa.addEventListener('input', () => {
      state.mockAns[parTa.dataset.mkp] = parTa.value;
      const a = analyzeText(parTa.value);
      document.getElementById('mockParMeta').innerHTML = `
        <span class="chip ${a.inRange ? 'ok' : (a.words ? 'warn' : '')}">${esc(t('wr.wordCount'))} <b>${a.words}</b> / ${WRITING_LIMITS.min}–${WRITING_LIMITS.max}</span>
        <span class="chip">${esc(t('wr.sentences'))} <b>${a.sentences}</b></span>
        <span class="chip">${esc(t('wr.linkers'))} <b>${a.linkers.length}</b></span>`;
      renderMockNavigator();
      persistMockDebounced();
    });
  }
  body.querySelectorAll('select.match-select').forEach(el => el.addEventListener('change', () => {
    if (!state.mockAns[el.dataset.mk]) state.mockAns[el.dataset.mk] = {};
    state.mockAns[el.dataset.mk][Number(el.dataset.mi)] = el.value;
    renderMockNavigator();
    persistMockNow();
  }));
  body.querySelectorAll('.mark-btn').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.markKey;
    if (state.mockMarked.has(k)) state.mockMarked.delete(k);
    else state.mockMarked.add(k);
    btn.classList.toggle('active', state.mockMarked.has(k));
    btn.textContent = state.mockMarked.has(k) ? t('mark.remove') : t('mark.add');
    btn.setAttribute('aria-pressed', String(state.mockMarked.has(k)));
    applyMarkedFilterToCards(body, state.mockMarked, state.mockFilterMarked);
    renderMockNavigator();
    persistMockNow();
  }));

  applyMarkedFilterToCards(body, state.mockMarked, state.mockFilterMarked);
  renderMockNavigator();
  void hasPassages;
}

// ---------- Passage drawer for the exam (Reading passage, UoE texts, transcript after submit) ----------
export function getMockDrawerContent() {
  const m = state.mock;
  if (!m) return null;
  const parts = [];
  if (m.rp) {
    parts.push(`<h4 class="drawer-sec">${esc(m.rp.title)}</h4><div class="passage-box">${m.rp.paragraphs.map((p, i) => `<p><span class="para-num">${esc(t('common.para'))} ${i + 1}</span>${p}</p>`).join('')}</div>`);
  }
  if (m.ad) parts.push(`<h4 class="drawer-sec">${esc(m.ad.title)}</h4><div class="passage-box pre">${m.ad.text}</div>`);
  if (m.cl) parts.push(`<h4 class="drawer-sec">${esc(m.cl.title)}</h4><div class="passage-box pre">${m.cl.text}</div>`);
  if (m.lp && state.mockSub) parts.push(`<h4 class="drawer-sec">Transcript — ${esc(m.lp.title)}</h4><div class="transcript-box">${esc(m.lp.transcript)}</div>`);
  if (!parts.length) return null;
  return { title: t('mock.drawerTitle'), html: parts.join('') };
}

export function mockHasDrawerContent() {
  return Boolean(state.mock && getMockDrawerContent());
}

function openMockDrawer() {
  const c = getMockDrawerContent();
  if (c && navCallbacks.onOpenDrawer) navCallbacks.onOpenDrawer(c.title, c.html);
}

export function pauseMockAudio() {
  const ma = document.getElementById('mockAudio');
  if (ma && !ma.paused) ma.pause();
}

/**
 * Evaluates Mock Exam, logs mistakes, clears active autosave, and renders A3 Detailed Exam Report.
 */
export function submitMockExam(isAuto = false) {
  if (state.mockSub || !state.mock) return; // Anti double-submit guard
  stopMockTimer();
  state.mockSub = true;
  clearMockAutosave(); // Submitted exams can NEVER be restored as active sessions

  const m = state.mock;
  const bp = state.mockBlueprint || state.blueprint;
  const timeUsedSec = Math.min(state.mockDurationSec, Math.max(0, Math.round((Date.now() - (state.mockStartedAt || Date.now())) / 1000)));

  const secStats = {
    listening: { name: 'Listening', correct: 0, partial: 0, partialCredit: 0, incorrect: 0, unanswered: 0, total: 0 },
    reading: { name: 'Reading', correct: 0, partial: 0, partialCredit: 0, incorrect: 0, unanswered: 0, total: 0 },
    uoe: { name: 'Use of English', correct: 0, partial: 0, partialCredit: 0, incorrect: 0, unanswered: 0, total: 0 },
    writing: { name: 'Writing', correct: 0, partial: 0, partialCredit: 0, incorrect: 0, unanswered: 0, total: 0 }
  };

  const reviewItems = [];
  const errorTypeCounts = {};
  const addErrType = typeName => { errorTypeCounts[typeName] = (errorTypeCounts[typeName] || 0) + 1; };

  // 1. Listening
  if (m.lp) {
    m.lQuestions.forEach((q, idx) => {
      const key = `L_${q.id}`;
      const ck = gradeListenQ(q, state.mockAns[key]);
      const status = ck.status;
      secStats.listening.total++;
      secStats.listening[status]++;
      if (status === 'partial') secStats.listening.partialCredit += ck.credit;
      const qType = TYPE_LABELS[q.type] || q.type;
      if (!ck.ok) {
        addErrType(qType);
        const retryData = q.type === 'mcq'
          ? { kind: 'mcq', options: q.options, answer: q.answer }
          : (q.type === 'tf'
            ? { kind: 'tf', answer: q.answer }
            : (q.type === 'match'
              ? { kind: 'match', items: q.items, choices: q.choices }
              : { kind: 'text', answer: q.answer, accepted: q.accepted || [q.answer] }));
        recordMistake({
          id: `Listening_${m.lp.id}_${q.id}`,
          questionText: q.prompt,
          contextTitle: `Mock Exam · Listening — ${m.lp.title}`,
          skill: 'Listening',
          unit: `Unit ${m.lp.unit}`,
          topic: m.lp.topic,
          questionType: qType,
          userAnswer: ck.userDisp,
          correctAnswer: ck.disp,
          explanation: q.explanation,
          status: ck.answered ? 'wrong' : 'unanswered',
          retryData
        });
      }
      reviewItems.push({
        key, label: `L${idx + 1}`, section: 'Listening', qType,
        prompt: q.prompt, userAnswer: ck.userDisp, correctAnswer: ck.disp,
        explanation: q.explanation, status, marked: state.mockMarked.has(key)
      });
    });
  }

  // 2. Reading
  if (m.rp) {
    m.rQuestions.forEach((q, idx) => {
      const key = `R_${q.id}`;
      const val = state.mockAns[key];
      const answered = typeof val === 'number';
      const ok = val === q.answer;
      const status = !answered ? 'unanswered' : (ok ? 'correct' : 'incorrect');
      secStats.reading.total++;
      secStats.reading[status]++;
      const qType = q.skill || 'Reading MCQ';
      const userDisp = answered ? `${String.fromCharCode(65 + val)}. ${q.options[val]}` : '';
      const corrDisp = `${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}`;
      if (!ok) {
        addErrType(qType);
        recordMistake({
          id: `Reading_${m.rp.id}_${q.id}`,
          questionText: q.prompt,
          contextTitle: `Mock Exam · Reading — ${m.rp.title}`,
          skill: 'Reading',
          unit: m.rp.unitTag || 'Reading',
          topic: m.rp.title,
          questionType: qType,
          userAnswer: userDisp,
          correctAnswer: corrDisp,
          explanation: q.explanation,
          status: answered ? 'wrong' : 'unanswered',
          retryData: { kind: 'mcq', options: q.options, answer: q.answer }
        });
      }
      reviewItems.push({
        key, label: `R${idx + 1}`, section: 'Reading', qType,
        prompt: q.prompt, userAnswer: userDisp, correctAnswer: corrDisp,
        explanation: q.explanation, status, marked: state.mockMarked.has(key)
      });
    });
  }

  // 3. Use of English
  const gradeUoEMcq = (prefix, container, qType) => {
    if (!container) return;
    container.questions.forEach(q => {
      const key = `${prefix}_${q.id}`;
      const val = state.mockAns[key];
      const answered = typeof val === 'number';
      const ok = val === q.answer;
      const status = !answered ? 'unanswered' : (ok ? 'correct' : 'incorrect');
      secStats.uoe.total++;
      secStats.uoe[status]++;
      const userDisp = answered ? `${String.fromCharCode(65 + val)}. ${q.options[val]}` : '';
      const corrDisp = `${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}`;
      if (!ok) {
        addErrType(qType);
        recordMistake({
          id: `UoE_${container.id}_${q.id}`,
          questionText: `${container.title} — Blank (${q.num})`,
          contextTitle: `Mock Exam · Use of English — ${container.title}`,
          skill: 'Use of English',
          unit: 'Use of English',
          topic: container.title,
          questionType: qType,
          userAnswer: userDisp,
          correctAnswer: corrDisp,
          explanation: q.explanation,
          status: answered ? 'wrong' : 'unanswered',
          retryData: { kind: 'mcq', options: q.options, answer: q.answer }
        });
      }
      reviewItems.push({
        key, label: `${prefix}${q.num}`, section: 'Use of English', qType,
        prompt: `${container.title} — Blank (${q.num})`, userAnswer: userDisp, correctAnswer: corrDisp,
        explanation: q.explanation, status, marked: state.mockMarked.has(key)
      });
    });
  };
  gradeUoEMcq('A', m.ad, 'Ads / Announcements');
  gradeUoEMcq('C', m.cl, 'Cloze / Clauses');

  (m.arrs || []).forEach((it, i) => {
    const key = `S_${it.id}`;
    const val = state.mockAns[key];
    const answered = typeof val === 'number';
    const ok = val === it.answer;
    const status = !answered ? 'unanswered' : (ok ? 'correct' : 'incorrect');
    secStats.uoe.total++;
    secStats.uoe[status]++;
    const qType = 'Sentence Arrangement';
    const userDisp = answered ? `${String.fromCharCode(65 + val)}. ${it.options[val]}` : '';
    const corrDisp = `${String.fromCharCode(65 + it.answer)}. ${it.options[it.answer]}`;
    if (!ok) {
      addErrType(qType);
      recordMistake({
        id: `UoE_arr_${it.id}`,
        questionText: `${it.unit}: ${it.items.join(' / ')}`,
        contextTitle: `Mock Exam · Sentence Arrangement`,
        skill: 'Use of English',
        unit: it.unit.split('·')[0].trim(),
        topic: it.unit,
        questionType: qType,
        userAnswer: userDisp,
        correctAnswer: corrDisp,
        explanation: it.explanation,
        status: answered ? 'wrong' : 'unanswered',
        retryData: { kind: 'mcq', options: it.options, answer: it.answer }
      });
    }
    reviewItems.push({
      key, label: `S${i + 1}`, section: 'Use of English', qType,
      prompt: `${it.unit}`, userAnswer: userDisp, correctAnswer: corrDisp,
      explanation: it.explanation, status, marked: state.mockMarked.has(key)
    });
  });

  // 4. Writing
  (m.rws || []).forEach((q, i) => {
    const key = `W_${q.id}`;
    const val = (state.mockAns[key] || '').trim();
    const g = gradeRewrite(q, val);
    const answered = g.answered;
    const ok = g.ok;
    const status = g.status;
    secStats.writing.total++;
    secStats.writing[status]++;
    if (status === 'partial') secStats.writing.partialCredit += g.credit;
    const qType = `Rewrite Structure ${q.structure}`;
    const userDisp = answered ? `${q.prefix} ${val}` : '';
    const corrDisp = `${q.prefix} ${q.answer}`;
    if (!ok) {
      addErrType(qType);
      recordMistake({
        id: `Writing_${q.id}`,
        questionText: `${q.original} → ${q.prefix} ...`,
        contextTitle: `Mock Exam · Sentence Rewrite`,
        skill: 'Writing',
        unit: `Structure ${q.structure}`,
        topic: 'Sentence Rewrite',
        questionType: qType,
        userAnswer: userDisp,
        correctAnswer: corrDisp,
        explanation: q.explanation,
        status: answered ? 'wrong' : 'unanswered',
        retryData: { kind: 'rewrite', prefix: q.prefix, accepted: q.accepted }
      });
    }
    reviewItems.push({
      key, label: `W${i + 1}`, section: 'Writing', qType,
      prompt: `${q.original} → ${q.prefix} ...`, userAnswer: userDisp, correctAnswer: corrDisp,
      explanation: q.explanation, status, marked: state.mockMarked.has(key)
    });
  });

  // 5. Writing paragraph (rubric is confirmed by the learner in the report; JS only supplies hints)
  let paragraphData = null;
  if (m.par) {
    paragraphData = {
      promptId: m.par.id,
      promptTitle: m.par.title,
      text: String(state.mockAns[`P_${m.par.id}`] || ''),
      picks: {}, linkPick: false, errors: 0, rated: false,
      earned: 0,
      max: Number(bp.sections.writing.paragraphMaxScore) || 1
    };
  }

  const weighted = computeWeightedScores(secStats, bp, paragraphData);
  const totalQ = reviewItems.length;
  const correctQ = reviewItems.filter(r => r.status === 'correct').length;
  const partialQ = reviewItems.filter(r => r.status === 'partial').length;
  const incorrectQ = reviewItems.filter(r => r.status === 'incorrect').length;
  const unansweredQ = reviewItems.filter(r => r.status === 'unanswered').length;
  const partialCredit = roundScore(Object.values(secStats).reduce((s, x) => s + x.partialCredit, 0));
  const creditQ = roundScore(correctQ + partialCredit);
  const accuracy = totalQ > 0 ? Math.round((creditQ / totalQ) * 100) : 0;

  const report = {
    examId: state.mockId,
    submittedAt: new Date().toISOString(),
    autoSubmitted: Boolean(isAuto),
    timeUsedSec,
    durationSec: state.mockDurationSec,
    totalEarned: weighted.totalEarned,
    totalMax: weighted.totalMax,
    score10: weighted.score10,
    totalQ,
    correctQ,
    partialQ,
    partialCredit,
    incorrectQ,
    unansweredQ,
    accuracy,
    sections: weighted.sections,
    errorTypes: Object.entries(errorTypeCounts).sort((a, b) => b[1] - a[1]),
    markedCount: reviewItems.filter(r => r.marked).length,
    items: reviewItems
  };
  if (paragraphData) report.paragraph = paragraphData;

  state.mockLastReport = report;
  reviewFilter = 'all';

  const histEntry = {
    skill: 'Mock Exam',
    title: `Mock Exam (${bp.durationMinutes}m · ${weighted.totalEarned.toFixed(2)}/${weighted.totalMax.toFixed(1)})`,
    correct: creditQ,
    total: totalQ,
    score10: weighted.score10,
    accuracy,
    markedIds: Array.from(state.mockMarked),
    report,
    time: new Date().toLocaleString(state.lang === 'en' ? 'en-GB' : 'vi-VN')
  };
  saveHistory(histEntry);
  state.mockHistoryId = histEntry.id;

  document.getElementById('submitMockBtn').disabled = true;
  document.getElementById('mockSubmitWrap').classList.add('hidden');
  renderDetailedExamReport(document.getElementById('mockResultBox'), report, { isModal: false, historyId: state.mockHistoryId });
  renderMockBody();
  if (navCallbacks.onResumeBannerChange) navCallbacks.onResumeBannerChange();
  document.getElementById('mockResultBox')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Renders A3 Detailed Exam Report (4 areas) into target container.
 */
// Applies the learner's rubric confirmation to the Writing paragraph and re-derives totals.
function applyParagraphRating(report, vals, historyId) {
  const par = report.paragraph;
  const sec = report.sections.find(x => x.key === 'writing');
  if (!par || !sec) return;
  const sc = scoreRubric({ ...vals, analysis: analyzeText(par.text) });
  const oldE = par.earned;
  par.picks = vals.picks; par.linkPick = vals.linkPick; par.errors = vals.errors; par.rated = true;
  par.earned = roundScore(sc.earned * par.max);
  sec.earned = roundScore(sec.earned - oldE + par.earned);
  sec.pct = sec.maxScore > 0 ? Math.round((sec.earned / sec.maxScore) * 100) : 0;
  report.totalEarned = roundScore(report.totalEarned - oldE + par.earned);
  report.score10 = report.totalMax > 0 ? roundScore((report.totalEarned / report.totalMax) * 10) : 0;
  if (historyId) {
    updateHistoryEntry(historyId, {
      report,
      score10: report.score10,
      title: `Mock Exam (${Math.round(report.durationSec / 60)}m · ${report.totalEarned.toFixed(2)}/${report.totalMax.toFixed(1)})`
    });
  }
}

export function renderDetailedExamReport(container, report, { isModal = false, historyId = null } = {}) {
  if (!container || !report) return;
  container.classList.remove('hidden');

  const r = 48;
  const circ = 2 * Math.PI * r;
  const okLen = report.totalQ ? (report.correctQ / report.totalQ) * circ : 0;
  const errLen = report.totalQ ? (report.incorrectQ / report.totalQ) * circ : 0;
  const partLen = report.totalQ ? ((report.partialQ || 0) / report.totalQ) * circ : 0;
  const blankLen = Math.max(0, circ - okLen - errLen - partLen);

  const pctOf = s => (s.pct ?? s.accuracy);
  const strengths = report.sections.filter(s => pctOf(s) >= 75);
  const weak = report.sections.filter(s => pctOf(s) < 60);

  const wrongCnt = report.incorrectQ;
  const blankCnt = report.unansweredQ;
  const markedCnt = report.markedCount || report.items.filter(i => i.marked).length;

  const filteredItems = report.items.filter(it => {
    if (reviewFilter === 'wrong') return it.status === 'incorrect' || it.status === 'partial';
    if (reviewFilter === 'blank') return it.status === 'unanswered';
    if (reviewFilter === 'marked') return it.marked;
    return true;
  });

  container.innerHTML = `
    <div class="report-card">
      <div class="panel-head">
        <h3 class="panel-title">${icon('chart-column')} ${esc(t('report.title'))}</h3>
        <span class="badge badge-score badge-lg">${report.totalEarned.toFixed(2)} / ${report.totalMax.toFixed(2)} ${esc(t('common.pts'))}</span>
      </div>

      <!-- AREA 1: OVERVIEW -->
      <h4 class="section-title sec-accent">${esc(t('report.overview'))}</h4>
      <div class="report-hero">
        <div class="report-donut-wrap">
          <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--border)" stroke-width="12"/>
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--success)" stroke-width="12"
              stroke-dasharray="${okLen.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 60 60)"/>
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--danger)" stroke-width="12"
              stroke-dasharray="${errLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-okLen).toFixed(1)}" transform="rotate(-90 60 60)"/>
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--partial)" stroke-width="12"
              stroke-dasharray="${partLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-(okLen + errLen)).toFixed(1)}" transform="rotate(-90 60 60)"/>
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--warning)" stroke-width="12"
              stroke-dasharray="${blankLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-(okLen + errLen + partLen)).toFixed(1)}" transform="rotate(-90 60 60)"/>
          </svg>
          <div class="report-donut-center">
            <strong>${report.totalEarned.toFixed(1)}</strong>
            <span>/ ${report.totalMax.toFixed(1)} ${esc(t('common.pts'))}</span>
          </div>
        </div>
        <div class="report-kpis">
          <div class="report-kpi ok"><span>${esc(t('report.correct'))}</span><strong>${report.correctQ}</strong></div>
          <div class="report-kpi partial"><span>${esc(t('report.partial'))}</span><strong>${report.partialQ || 0}</strong></div>
          <div class="report-kpi err"><span>${esc(t('report.incorrect'))}</span><strong>${report.incorrectQ}</strong></div>
          <div class="report-kpi warn"><span>${esc(t('report.unanswered'))}</span><strong>${report.unansweredQ}</strong></div>
          <div class="report-kpi"><span>${esc(t('report.accuracy'))}</span><strong>${report.accuracy}%</strong></div>
          <div class="report-kpi"><span>${esc(t('report.timeUsed'))}</span><strong>${fmtTime(report.timeUsedSec)}</strong></div>
        </div>
      </div>

      <!-- AREA 2: SECTION BREAKDOWN -->
      <h4 class="section-title sec-accent">${esc(t('report.sections'))}</h4>
      <div class="section-breakdown-grid">
        ${report.sections.map(sec => {
          const fillCls = sec.accuracy >= 75 ? 'ok' : (sec.accuracy >= 50 ? 'warn' : 'err');
          return `
            <div class="sec-score-card">
              <div class="sec-score-top">
                <h4>${esc(sec.name)}</h4>
                <span class="sec-score-val">${sec.earned.toFixed(2)} / ${sec.maxScore.toFixed(2)}</span>
              </div>
              <div class="sec-score-meta">${sec.correct}/${sec.total} ${esc(t('common.questions'))} · <strong>${pctOf(sec)}%</strong></div>
              <div class="bar-track"><div class="bar-fill ${fillCls}" style="width:${pctOf(sec)}%"></div></div>
            </div>`;
        }).join('')}
      </div>

      ${report.paragraph ? `
      <h4 class="section-title sec-accent">${esc(t('mock.paragraphReport'))}</h4>
      <div class="par-report">
        <div class="wp-meta-row"><span class="badge ${report.paragraph.rated ? 'badge-ok' : 'badge-warn'}">${esc(report.paragraph.rated ? t('mock.paragraphRated') : t('mock.paragraphUnrated'))}</span>
          <span class="badge badge-score">${report.paragraph.earned.toFixed(2)} / ${report.paragraph.max.toFixed(2)} ${esc(t('common.pts'))}</span></div>
        <div class="passage-box wp-review-text">${report.paragraph.text.trim() ? esc(report.paragraph.text) : `<em>${esc(t('common.unanswered'))}</em>`}</div>
        <div id="repRubricHost"></div>
        <div id="repParBreakdown"></div>
        <details class="sample-details"><summary>${esc(t('wr.samplesTitle'))}</summary><div id="repSamples"></div></details>
      </div>` : ''}

      <!-- AREA 3: COMPETENCY ANALYSIS (DATA-DRIVEN ONLY) -->
      <h4 class="section-title sec-accent">${esc(t('report.competency'))}</h4>
      <div class="competency-grid">
        <div class="comp-box">
          <h4>${esc(t('report.strengths'))}</h4>
          ${strengths.length
            ? `<ul>${strengths.map(s => `<li><strong>${esc(s.name)}</strong>: ${s.accuracy}% (${s.correct}/${s.total})</li>`).join('')}</ul>`
            : `<p class="muted">${esc(t('report.noStrengths'))}</p>`}
        </div>
        <div class="comp-box">
          <h4>${esc(t('report.improve'))}</h4>
          ${weak.length
            ? `<ul>${weak.map(s => `<li><strong>${esc(s.name)}</strong>: ${s.accuracy}% (${s.correct}/${s.total})</li>`).join('')}</ul>`
            : `<p class="muted">${esc(t('report.allStrong'))}</p>`}
        </div>
        <div class="comp-box">
          <h4>${esc(t('report.errorTypes'))}</h4>
          ${report.errorTypes.length
            ? `<ul>${report.errorTypes.slice(0, 6).map(([tp, cnt]) => `<li><strong>${esc(tp)}</strong>: ${cnt} ${esc(t('common.questions'))}</li>`).join('')}</ul>`
            : `<p class="fb-ok">${esc(t('report.noErrors'))}</p>`}
        </div>
      </div>

      <!-- AREA 4: REVIEW ANSWERS -->
      <div class="panel-head">
        <h4 class="section-title sec-accent no-mb">${esc(t('report.review'))}</h4>
        <div class="diff-pills">
          <button type="button" class="diff-pill rep-filter ${reviewFilter === 'all' ? 'active' : ''}" data-rf="all">${esc(t('report.filterAll', { n: report.totalQ }))}</button>
          <button type="button" class="diff-pill rep-filter ${reviewFilter === 'wrong' ? 'active' : ''}" data-rf="wrong">${esc(t('report.filterWrong', { n: wrongCnt }))}</button>
          <button type="button" class="diff-pill rep-filter ${reviewFilter === 'blank' ? 'active' : ''}" data-rf="blank">${esc(t('report.filterBlank', { n: blankCnt }))}</button>
          <button type="button" class="diff-pill rep-filter ${reviewFilter === 'marked' ? 'active' : ''}" data-rf="marked">${esc(t('report.filterMarked', { n: markedCnt }))}</button>
        </div>
      </div>

      <div class="review-list">
        ${filteredItems.length ? filteredItems.map(it => {
          const stBadge = it.status === 'correct'
            ? `<span class="badge badge-ok">${esc(t('common.correct'))}</span>`
            : (it.status === 'unanswered'
              ? `<span class="badge badge-warn">${esc(t('common.unanswered'))}</span>`
              : (it.status === 'partial'
                ? `<span class="badge badge-partial">${esc(t('report.partial'))}</span>`
                : `<span class="badge badge-err">${esc(t('common.incorrect'))}</span>`));
          return `
            <div class="q-card ${it.status === 'correct' ? 'correct' : (it.status === 'unanswered' ? 'unanswered-card' : (it.status === 'partial' ? 'partial' : 'incorrect'))}">
              <div class="q-head">
                <div class="q-head-main"><span class="q-num">${esc(it.label)}</span><div class="q-prompt">${esc(it.prompt)}</div></div>
                <div class="q-head-actions">
                  ${it.marked ? `<span class="badge badge-warn">${esc(t('mark.badge'))}</span>` : ''}
                  ${stBadge}
                  <span class="q-type-tag">${esc(it.qType)}</span>
                </div>
              </div>
              <div class="review-body">
                <div><strong>${esc(t('common.yourAnswer'))}:</strong> ${it.userAnswer ? esc(it.userAnswer) : `<em>${esc(t('common.unanswered'))}</em>`}</div>
                <div><strong>${esc(t('common.answer'))}:</strong> <span class="fb-ok">${esc(it.correctAnswer)}</span></div>
                ${it.explanation ? `<div class="muted"><strong>${esc(t('common.explanation'))}:</strong> ${esc(it.explanation)}</div>` : ''}
              </div>
            </div>`;
        }).join('') : `<p class="muted small">${esc(t('report.noMatchFilter'))}</p>`}
      </div>

      ${!isModal ? `
        <div class="result-actions">
          <button type="button" class="btn btn-outline rep-back-dash">${esc(t('report.backDash'))}</button>
          <button type="button" class="btn btn-primary rep-new-mock">${esc(t('report.newMock'))}</button>
        </div>` : ''}
    </div>`;

  if (report.paragraph) {
    const par = report.paragraph;
    const sc = renderRubricPanel(container.querySelector('#repRubricHost'), {
      text: par.text, picks: par.picks, linkPick: par.linkPick, errors: par.errors, locked: true,
      readonly: false,
      onChange: vals => {
        applyParagraphRating(report, vals, historyId);
        renderDetailedExamReport(container, report, { isModal, historyId });
      }
    });
    const bdHost = container.querySelector('#repParBreakdown');
    if (bdHost && sc) bdHost.innerHTML = renderParagraphBreakdown(sc);
    const wp = WPROMPTS.find(w => w.id === par.promptId);
    const smHost = container.querySelector('#repSamples');
    if (smHost && wp) smHost.innerHTML = renderSamplesHtml(wp);
  }

  container.querySelectorAll('.rep-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      reviewFilter = btn.dataset.rf;
      renderDetailedExamReport(container, report, { isModal });
    });
  });

  if (!isModal) {
    container.querySelector('.rep-back-dash')?.addEventListener('click', () => {
      if (navCallbacks.onGoTab) navCallbacks.onGoTab('dashboard');
    });
    container.querySelector('.rep-new-mock')?.addEventListener('click', () => startMockExam());
  }
}

export function initMockExamModule({ onGoTab, onResumeBannerChange, onOpenDrawer }) {
  navCallbacks = { onGoTab, onResumeBannerChange, onOpenDrawer };

  document.getElementById('startMockBtn')?.addEventListener('click', startMockExam);
  document.getElementById('mockOpenBlueprintBtn')?.addEventListener('click', () => {
    if (onGoTab) onGoTab('settings');
  });

  document.getElementById('newMockBtn')?.addEventListener('click', async () => {
    if (state.mock && !state.mockSub) {
      const ok = await showConfirmModal({
        title: t('mock.confirmNewTitle'),
        bodyHtml: `<p>${esc(t('mock.confirmNewBody'))}</p>`,
        confirmLabel: t('common.confirm'),
        cancelLabel: t('common.cancel'),
        danger: true
      });
      if (!ok) return;
    }
    startMockExam();
  });

  document.getElementById('submitMockBtn')?.addEventListener('click', async () => {
    if (!state.mock || state.mockSub) return;
    const allItems = getAllMockItems(state.mock);
    const total = allItems.length;
    const answered = allItems.filter(it => isValueAnswered(state.mockAns[it.key], it.valType)).length;
    const unanswered = total - answered;
    const marked = state.mockMarked.size;

    const ok = await showConfirmModal({
      title: t('mock.confirmSubmitTitle'),
      bodyHtml: `<p>${t('mock.confirmSubmitBody', { total, answered, unanswered, marked })}</p>`,
      confirmLabel: t('common.submit'),
      cancelLabel: t('common.cancel')
    });
    if (!ok) return;
    submitMockExam(false);
  });

  document.getElementById('mobileMockQNavBtn')?.addEventListener('click', () => {
    document.getElementById('mockQNavAside')?.classList.toggle('mobile-open');
  });
}
