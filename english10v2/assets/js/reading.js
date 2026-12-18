// ==================== READING COMPREHENSION MODULE ====================
import { state } from './config.js';
import { READING_PASSAGES } from './data.js';
import { saveHistory } from './storage.js';
import { esc } from './utils.js';
import { t } from './i18n.js';
import { renderQuestionNavigator, renderMarkButton, applyMarkedFilterToCards } from './question-navigator.js';
import { recordMistake } from './mistake-notebook.js';

export function renderReadingNav() {
  const r = READING_PASSAGES[state.rIdx];
  const navEl = document.getElementById('readingQNav');
  if (!r || !navEl) return;
  const items = r.questions.map((q, idx) => {
    const val = state.rAns[q.id];
    const answered = typeof val === 'number';
    let result = null;
    if (state.rSub) {
      result = !answered ? 'unanswered' : (val === q.answer ? 'correct' : 'incorrect');
    }
    return {
      key: q.id,
      label: String(idx + 1),
      domId: `rq_card_${q.id}`,
      answered,
      marked: state.rMarked.has(q.id),
      result
    };
  });
  renderQuestionNavigator(navEl, {
    groups: [{ items }],
    filterMarked: state.rFilterMarked,
    submitted: state.rSub,
    onToggleFilter: onlyMarked => {
      state.rFilterMarked = onlyMarked;
      renderReadingNav();
      applyMarkedFilterToCards(document.getElementById('readingQuestionsCol'), state.rMarked, state.rFilterMarked);
    }
  });
}

export function renderReading() {
  const tabs = document.getElementById('readingTabs');
  if (!tabs) return;
  tabs.innerHTML = READING_PASSAGES.map((r, i) => `<button type="button" class="subtab ${state.rIdx === i ? 'active' : ''}" data-ri="${i}">${esc(t('read.passageTab', { n: i + 1, title: r.title }))}</button>`).join('');
  tabs.querySelectorAll('.subtab').forEach(b => b.addEventListener('click', () => {
    state.rIdx = Number(b.dataset.ri);
    state.rSub = false;
    state.rAns = {};
    state.rMarked = new Set();
    state.rFilterMarked = false;
    document.getElementById('readingResultBox').classList.add('hidden');
    renderReading();
  }));

  const r = READING_PASSAGES[state.rIdx];
  document.getElementById('readingPassageCol').innerHTML = `
    <div class="badges" style="margin-bottom:8px;"><span class="badge badge-unit">${esc(r.unitTag)}</span><span class="badge badge-tts">${esc(r.source)}</span></div>
    <h3 style="font-size:17.5px;font-weight:800;margin-bottom:10px;">${esc(r.title)}</h3>
    <div class="passage-box">${r.paragraphs.map((p, i) => `<p><span class="para-num">${esc(t('common.para'))} ${i + 1}</span>${p}</p>`).join('')}</div>`;

  const qCol = document.getElementById('readingQuestionsCol');
  const dis = state.rSub ? 'disabled' : '';
  qCol.innerHTML = r.questions.map((q, idx) => {
    const val = state.rAns[q.id];
    const isMarked = state.rMarked.has(q.id);
    let cls = `q-card${isMarked ? ' marked-card' : ''}`, fb = '';
    if (state.rSub) {
      const answered = typeof val === 'number';
      const ok = val === q.answer;
      cls += !answered ? ' unanswered-card' : (ok ? ' correct' : ' incorrect');
      const headTxt = !answered
        ? `${t('common.unanswered')} — ${t('common.answer')}: ${String.fromCharCode(65 + q.answer)}`
        : (ok ? t('common.correct') : `${t('common.incorrect')} — ${t('common.answer')}: ${String.fromCharCode(65 + q.answer)}`);
      fb = `<div class="q-feedback"><div class="${ok ? 'fb-ok' : (!answered ? 'fb-blank' : 'fb-bad')}">${esc(headTxt)}</div><div>${esc(q.explanation)}</div></div>`;
    }
    return `
      <div class="${cls}" id="rq_card_${esc(q.id)}" data-qkey="${esc(q.id)}">
        <div class="q-head">
          <div style="display:flex;flex:1;"><span class="q-num">${idx + 1}</span><div class="q-prompt">${esc(q.prompt)}</div></div>
          <div class="q-head-actions">
            ${renderMarkButton(q.id, isMarked, state.rSub)}
            <span class="q-type-tag">${esc(q.skill)}</span>
          </div>
        </div>
        <div class="opt-list">${q.options.map((o, i) => `<label class="opt-label ${val === i ? 'selected' : ''}"><input type="radio" name="rq_${q.id}" value="${i}" ${val === i ? 'checked' : ''} ${dis} data-qid="${q.id}" /><span><strong>${String.fromCharCode(65 + i)}.</strong> ${esc(o)}</span></label>`).join('')}</div>
        ${fb}
      </div>`;
  }).join('');

  qCol.querySelectorAll('input[type="radio"]').forEach(el => el.addEventListener('change', () => {
    state.rAns[el.dataset.qid] = Number(el.value);
    el.closest('.q-card').querySelectorAll('.opt-label').forEach(l => l.classList.remove('selected'));
    el.closest('.opt-label').classList.add('selected');
    renderReadingNav();
  }));
  qCol.querySelectorAll('.mark-btn').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.markKey;
    if (state.rMarked.has(k)) state.rMarked.delete(k);
    else state.rMarked.add(k);
    btn.classList.toggle('active', state.rMarked.has(k));
    btn.textContent = state.rMarked.has(k) ? t('mark.remove') : t('mark.add');
    btn.setAttribute('aria-pressed', String(state.rMarked.has(k)));
    applyMarkedFilterToCards(qCol, state.rMarked, state.rFilterMarked);
    renderReadingNav();
  }));

  document.getElementById('readingSubmitBtn').disabled = state.rSub;
  applyMarkedFilterToCards(qCol, state.rMarked, state.rFilterMarked);
  renderReadingNav();
}

export function initReadingModule() {
  document.getElementById('readingSubmitBtn').addEventListener('click', () => {
    if (state.rSub) return;
    const r = READING_PASSAGES[state.rIdx];
    state.rSub = true;
    let c = 0;
    r.questions.forEach(q => {
      const val = state.rAns[q.id];
      const answered = typeof val === 'number';
      if (val === q.answer) {
        c++;
      } else {
        recordMistake({
          id: `Reading_${r.id}_${q.id}`,
          questionText: q.prompt,
          contextTitle: `Reading — ${r.title}`,
          skill: 'Reading',
          unit: r.unitTag || 'Reading',
          topic: r.title,
          questionType: q.skill || 'Reading MCQ',
          userAnswer: answered ? `${String.fromCharCode(65 + val)}. ${q.options[val]}` : '',
          correctAnswer: `${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}`,
          explanation: q.explanation,
          status: answered ? 'wrong' : 'unanswered',
          retryData: { kind: 'mcq', options: q.options, answer: q.answer }
        });
      }
    });
    const tot = r.questions.length;
    const sc = Math.round((c / tot) * 100) / 10;
    const acc = Math.round((c / tot) * 100);
    saveHistory({
      skill: 'Reading',
      title: r.title,
      correct: c,
      total: tot,
      score10: sc,
      accuracy: acc,
      markedIds: Array.from(state.rMarked),
      time: new Date().toLocaleString(state.lang === 'en' ? 'en-GB' : 'vi-VN')
    });
    const rb = document.getElementById('readingResultBox');
    rb.classList.remove('hidden');
    rb.innerHTML = `<div class="result-box"><div class="score-circle"><strong>${sc.toFixed(1)}</strong><span>/ 10${esc(t('common.pts'))}</span></div><div><h3>${esc(t('read.doneTitle', { title: r.title }))}</h3><p style="font-size:13px;color:var(--text-muted);">${esc(t('listen.doneDesc', { c, tot, acc }))}</p></div></div>`;
    renderReading();
  });

  document.getElementById('readingRetryBtn').addEventListener('click', () => {
    state.rSub = false;
    state.rAns = {};
    state.rMarked = new Set();
    state.rFilterMarked = false;
    document.getElementById('readingResultBox').classList.add('hidden');
    renderReading();
  });
}
