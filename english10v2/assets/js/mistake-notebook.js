// ==================== B1 MISTAKE NOTEBOOK ====================
import { state, SKILLS_LIST } from './config.js';
import { saveMistakes } from './storage.js';
import { esc, checkListenQ, checkRewrite, fmtLocaleTime, toast } from './utils.js';
import { t } from './i18n.js';

export function updateMistakeBadge() {
  const badge = document.getElementById('sbMistakeCount');
  if (!badge) return;
  const activeCount = state.mistakes.filter(m => !m.understood).length;
  badge.textContent = String(activeCount);
  badge.classList.toggle('has-alert', activeCount > 0);
}

/**
 * Records or updates a wrong/unanswered question using a stable ID.
 * Never creates duplicate entries for the same question.
 */
export function recordMistake({
  id,
  questionText,
  contextTitle,
  skill,
  unit,
  topic,
  questionType,
  userAnswer,
  correctAnswer,
  explanation,
  status, // 'wrong' | 'unanswered'
  retryData // optional structured object to allow inline retry
}) {
  if (!id) return;
  const now = new Date().toISOString();
  const existing = state.mistakes.find(m => m.id === id);
  if (existing) {
    existing.userAnswer = userAnswer || '';
    existing.correctAnswer = correctAnswer || existing.correctAnswer;
    existing.explanation = explanation || existing.explanation;
    existing.lastWrongAt = now;
    existing.status = status === 'unanswered' ? 'unanswered' : 'wrong';
    existing.mistakeCount = (existing.mistakeCount || 1) + 1;
    existing.understood = false;
    if (retryData) existing.retryData = retryData;
  } else {
    state.mistakes.unshift({
      id,
      questionText: questionText || '',
      contextTitle: contextTitle || '',
      skill: skill || 'General',
      unit: unit || 'General',
      topic: topic || '',
      questionType: questionType || 'Multiple Choice',
      userAnswer: userAnswer || '',
      correctAnswer: correctAnswer || '',
      explanation: explanation || '',
      lastWrongAt: now,
      mistakeCount: 1,
      status: status === 'unanswered' ? 'unanswered' : 'wrong',
      understood: false,
      retryData: retryData || null
    });
  }
  saveMistakes();
  updateMistakeBadge();
}

export function renderMistakeNotebook() {
  updateMistakeBadge();
  const list = state.mistakes;
  const total = list.length;
  const wrongCnt = list.filter(m => m.status === 'wrong' && !m.understood).length;
  const blankCnt = list.filter(m => m.status === 'unanswered' && !m.understood).length;
  const okCnt = list.filter(m => m.understood).length;

  const statsEl = document.getElementById('mnStatsGrid');
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stat-card"><span>${esc(t('mn.statTotal'))}</span><strong>${total}</strong></div>
      <div class="stat-card"><span>${esc(t('mn.statWrong'))}</span><strong style="color:var(--danger);">${wrongCnt}</strong></div>
      <div class="stat-card"><span>${esc(t('mn.statBlank'))}</span><strong style="color:var(--warning);">${blankCnt}</strong></div>
      <div class="stat-card"><span>${esc(t('mn.statUnderstood'))}</span><strong style="color:var(--success);">${okCnt}</strong></div>`;
  }

  // Skill breakdown bars
  const barsEl = document.getElementById('mnSkillBars');
  if (barsEl) {
    const coreSkills = ['Listening', 'Reading', 'Use of English', 'Writing'];
    const activeTotal = Math.max(1, list.filter(m => !m.understood).length);
    barsEl.innerHTML = coreSkills.map(sk => {
      const cnt = list.filter(m => m.skill === sk && !m.understood).length;
      const pct = list.filter(m => !m.understood).length ? Math.round((cnt / activeTotal) * 100) : 0;
      return `<div class="bar-row"><div class="bar-head"><span>${esc(sk)}</span><span>${cnt} ${esc(t('common.questions'))}</span></div><div class="bar-track"><div class="bar-fill ${cnt > 0 ? 'err' : 'ok'}" style="width:${pct}%"></div></div></div>`;
    }).join('');
  }

  // Populate dynamic filter dropdowns
  const unitSel = document.getElementById('mnUnitFilter');
  const typeSel = document.getElementById('mnTypeFilter');
  if (unitSel) {
    const units = ['All', ...Array.from(new Set(list.map(m => m.unit).filter(Boolean)))];
    unitSel.innerHTML = units.map(u => `<option value="${esc(u)}" ${state.mnUnit === u ? 'selected' : ''}>${u === 'All' ? esc(t('common.all')) : esc(u)}</option>`).join('');
  }
  if (typeSel) {
    const types = ['All', ...Array.from(new Set(list.map(m => m.questionType).filter(Boolean)))];
    typeSel.innerHTML = types.map(tp => `<option value="${esc(tp)}" ${state.mnType === tp ? 'selected' : ''}>${tp === 'All' ? esc(t('common.all')) : esc(tp)}</option>`).join('');
  }

  // Filter items
  const q = state.mnSearch.trim().toLowerCase();
  const filtered = list.filter(m => {
    if (state.mnSkill !== 'All' && m.skill !== state.mnSkill) return false;
    if (state.mnUnit !== 'All' && m.unit !== state.mnUnit) return false;
    if (state.mnType !== 'All' && m.questionType !== state.mnType) return false;
    if (state.mnStatus === 'active' && m.understood) return false;
    if (state.mnStatus === 'wrong' && (m.status !== 'wrong' || m.understood)) return false;
    if (state.mnStatus === 'unanswered' && (m.status !== 'unanswered' || m.understood)) return false;
    if (state.mnStatus === 'understood' && !m.understood) return false;
    if (q && !`${m.questionText} ${m.contextTitle} ${m.explanation} ${m.correctAnswer} ${m.topic}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const listEl = document.getElementById('mnList');
  if (!listEl) return;
  if (!filtered.length) {
    listEl.innerHTML = `<div class="panel" style="text-align:center;color:var(--text-light);padding:26px;">${esc(t('mn.empty'))}</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(m => {
    const statusBadge = m.understood
      ? `<span class="badge badge-ok">${esc(t('mn.statusUnderstood'))}</span>`
      : (m.status === 'unanswered'
        ? `<span class="badge badge-warn">${esc(t('mn.statusBlank'))}</span>`
        : `<span class="badge badge-err">${esc(t('mn.statusWrong'))}</span>`);

    const retryHtml = state.mnRetryId === m.id && m.retryData ? renderInlineRetryBox(m) : '';

    return `
      <article class="mistake-card ${m.understood ? 'understood' : ''}" data-mid="${esc(m.id)}">
        <div class="panel-head" style="margin-bottom:8px;">
          <div class="badges">
            <span class="badge badge-unit">${esc(m.skill)}</span>
            ${m.unit ? `<span class="badge badge-tts">${esc(m.unit)}</span>` : ''}
            <span class="badge badge-tts">${esc(m.questionType)}</span>
            ${statusBadge}
            <span class="badge badge-err">${esc(t('mn.wrongTimes', { n: m.mistakeCount || 1 }))}</span>
          </div>
          <span style="font-size:11.5px;color:var(--text-light);">${esc(fmtLocaleTime(m.lastWrongAt, state.lang))}</span>
        </div>
        ${m.contextTitle ? `<div style="font-size:12px;color:var(--text-light);margin-bottom:4px;">${esc(m.contextTitle)}</div>` : ''}
        <div style="font-size:14px;font-weight:700;margin-bottom:8px;">${esc(m.questionText)}</div>
        <div style="font-size:13px;display:grid;gap:4px;margin-bottom:8px;">
          <div><strong>${esc(t('common.yourAnswer'))}:</strong> <span style="color:var(--danger);">${m.userAnswer ? esc(m.userAnswer) : esc(t('common.unanswered'))}</span></div>
          <div><strong>${esc(t('common.answer'))}:</strong> <span style="color:var(--success);font-weight:700;">${esc(m.correctAnswer)}</span></div>
          ${m.explanation ? `<div style="color:var(--text-muted);"><strong>${esc(t('common.explanation'))}:</strong> ${esc(m.explanation)}</div>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${m.retryData ? `<button type="button" class="btn btn-soft btn-xs mn-retry-btn" data-id="${esc(m.id)}">${esc(t('mn.btnRetry'))}</button>` : ''}
          <button type="button" class="btn btn-outline btn-xs mn-toggle-ok" data-id="${esc(m.id)}">${esc(m.understood ? t('mn.btnUnmarkOk') : t('mn.btnMarkOk'))}</button>
          <button type="button" class="btn btn-danger btn-xs mn-del-btn" data-id="${esc(m.id)}">${esc(t('mn.btnDelete'))}</button>
        </div>
        ${retryHtml}
      </article>`;
  }).join('');

  bindMistakeCardEvents(listEl);
}

function renderInlineRetryBox(m) {
  const rd = m.retryData;
  let inputHtml = '';
  if (rd.kind === 'mcq') {
    inputHtml = `<div class="opt-list">${rd.options.map((o, i) => `
      <label class="opt-label"><input type="radio" name="mnr_${esc(m.id)}" value="${i}" /><span><strong>${String.fromCharCode(65 + i)}.</strong> ${esc(o)}</span></label>`).join('')}</div>`;
  } else if (rd.kind === 'tf') {
    inputHtml = `<div style="display:flex;gap:10px;">${['True', 'False'].map(v => `
      <label class="opt-label"><input type="radio" name="mnr_${esc(m.id)}" value="${v}" /><span>${v}</span></label>`).join('')}</div>`;
  } else if (rd.kind === 'rewrite') {
    inputHtml = `<div class="rewrite-prefix">→ ${esc(rd.prefix)} ...</div><input type="text" class="text-answer mn-retry-input" placeholder="${esc(t('common.typeRewrite'))}" />`;
  } else if (rd.kind === 'text') {
    inputHtml = `<input type="text" class="text-answer mn-retry-input" placeholder="${esc(t('common.typeAnswer'))}" />`;
  } else if (rd.kind === 'match') {
    inputHtml = rd.items.map((it, mi) => `
      <div class="match-row"><div>${esc(it.label)}</div><select class="match-select mn-retry-match" data-mi="${mi}"><option value="">${esc(t('common.selectPlaceholder'))}</option>${rd.choices.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>`).join('');
  }

  return `
    <div class="mistake-retry-box" data-retry-for="${esc(m.id)}">
      ${inputHtml}
      <div style="display:flex;gap:8px;margin-top:10px;">
        <button type="button" class="btn btn-primary btn-xs mn-retry-check" data-id="${esc(m.id)}">${esc(t('mn.retryCheck'))}</button>
        <button type="button" class="btn btn-outline btn-xs mn-retry-close">${esc(t('mn.retryClose'))}</button>
      </div>
      <div class="mn-retry-feedback" style="margin-top:8px;font-size:12.8px;"></div>
    </div>`;
}

function bindMistakeCardEvents(listEl) {
  listEl.querySelectorAll('.mn-toggle-ok').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = state.mistakes.find(x => x.id === btn.dataset.id);
      if (!m) return;
      m.understood = !m.understood;
      saveMistakes();
      renderMistakeNotebook();
    });
  });

  listEl.querySelectorAll('.mn-del-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.mistakes = state.mistakes.filter(x => x.id !== btn.dataset.id);
      if (state.mnRetryId === btn.dataset.id) state.mnRetryId = null;
      saveMistakes();
      renderMistakeNotebook();
    });
  });

  listEl.querySelectorAll('.mn-retry-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.mnRetryId = state.mnRetryId === btn.dataset.id ? null : btn.dataset.id;
      renderMistakeNotebook();
    });
  });

  listEl.querySelectorAll('.mn-retry-close').forEach(btn => {
    btn.addEventListener('click', () => {
      state.mnRetryId = null;
      renderMistakeNotebook();
    });
  });

  listEl.querySelectorAll('.mn-retry-check').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = state.mistakes.find(x => x.id === btn.dataset.id);
      if (!m || !m.retryData) return;
      const box = btn.closest('.mistake-retry-box');
      const fb = box.querySelector('.mn-retry-feedback');
      const rd = m.retryData;
      let ok = false;

      if (rd.kind === 'mcq') {
        const checked = box.querySelector('input[type="radio"]:checked');
        ok = checked && Number(checked.value) === rd.answer;
      } else if (rd.kind === 'tf') {
        const checked = box.querySelector('input[type="radio"]:checked');
        ok = checked && checked.value === rd.answer;
      } else if (rd.kind === 'rewrite') {
        const inp = box.querySelector('.mn-retry-input');
        ok = checkRewrite({ prefix: rd.prefix, accepted: rd.accepted }, inp ? inp.value : '');
      } else if (rd.kind === 'text') {
        const inp = box.querySelector('.mn-retry-input');
        ok = checkListenQ({ type: 'gap', answer: rd.answer, accepted: rd.accepted }, inp ? inp.value : '').ok;
      } else if (rd.kind === 'match') {
        const sel = {};
        box.querySelectorAll('.mn-retry-match').forEach(s => { sel[Number(s.dataset.mi)] = s.value; });
        ok = checkListenQ({ type: 'match', items: rd.items }, sel).ok;
      }

      if (ok) {
        m.understood = true;
        saveMistakes();
        updateMistakeBadge();
        toast(t('mn.retryRight'));
        state.mnRetryId = null;
        renderMistakeNotebook();
      } else if (fb) {
        fb.innerHTML = `<span class="fb-bad">${esc(t('mn.retryWrong'))}</span>`;
      }
    });
  });
}

export function initMistakeNotebookEvents() {
  const skillSel = document.getElementById('mnSkillFilter');
  const unitSel = document.getElementById('mnUnitFilter');
  const typeSel = document.getElementById('mnTypeFilter');
  const statusSel = document.getElementById('mnStatusFilter');
  const searchInp = document.getElementById('mnSearchInput');

  if (skillSel) skillSel.addEventListener('change', e => { state.mnSkill = e.target.value; renderMistakeNotebook(); });
  if (unitSel) unitSel.addEventListener('change', e => { state.mnUnit = e.target.value; renderMistakeNotebook(); });
  if (typeSel) typeSel.addEventListener('change', e => { state.mnType = e.target.value; renderMistakeNotebook(); });
  if (statusSel) statusSel.addEventListener('change', e => { state.mnStatus = e.target.value; renderMistakeNotebook(); });
  if (searchInp) searchInp.addEventListener('input', e => { state.mnSearch = e.target.value; renderMistakeNotebook(); });
}
