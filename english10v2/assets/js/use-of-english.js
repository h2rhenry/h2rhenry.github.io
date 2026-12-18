// ==================== USE OF ENGLISH MODULE ====================
import { state } from './config.js';
import { ADS_DATA, CLOZE_DATA, ARR_DATA } from './data.js';
import { saveHistory } from './storage.js';
import { esc } from './utils.js';
import { t } from './i18n.js';
import { renderQuestionNavigator, renderMarkButton, applyMarkedFilterToCards } from './question-navigator.js';
import { recordMistake } from './mistake-notebook.js';

let onDrawerUpdateCb = null;

export function renderUoE() {
  document.querySelectorAll('#uoeSubtabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.uoe === state.uoeSub));
  ['ads', 'cloze', 'arrange', 'grammar'].forEach(k => document.getElementById(`uoe-${k}-view`).classList.toggle('hidden', k !== state.uoeSub));
  document.getElementById('openUoeDrawerBtn').classList.toggle('hidden', !(state.uoeSub === 'ads' || state.uoeSub === 'cloze'));

  if (state.uoeSub === 'ads') {
    renderMcqPassage(ADS_DATA, 'adIdx', 'adSub', 'adAns', 'adMarked', 'adFilterMarked', 'adsPicker', 'adsTextCol', 'adsQuestionsCol', 'adsResultBox', 'adsSubmitBtn', 'adsQNav');
  }
  if (state.uoeSub === 'cloze') {
    renderMcqPassage(CLOZE_DATA, 'clIdx', 'clSub', 'clAns', 'clMarked', 'clFilterMarked', 'clozePicker', 'clozeTextCol', 'clozeQuestionsCol', 'clozeResultBox', 'clozeSubmitBtn', 'clozeQNav');
  }
  if (state.uoeSub === 'arrange') renderArrange();
  if (onDrawerUpdateCb) onDrawerUpdateCb();
}

function renderMcqPassage(dataList, idxKey, subKey, ansKey, markedKey, filterKey, pickerId, textId, qColId, resId, submitId, navId) {
  const picker = document.getElementById(pickerId);
  picker.innerHTML = dataList.map((d, i) => `<button type="button" class="subtab ${state[idxKey] === i ? 'active' : ''}" data-i="${i}">${esc(d.title)}</button>`).join('');
  picker.querySelectorAll('.subtab').forEach(b => b.addEventListener('click', () => {
    state[idxKey] = Number(b.dataset.i);
    state[subKey] = false;
    state[ansKey] = {};
    state[markedKey] = new Set();
    state[filterKey] = false;
    document.getElementById(resId).classList.add('hidden');
    renderUoE();
  }));

  const item = dataList[state[idxKey]];
  document.getElementById(textId).innerHTML = `<span class="badge badge-tts" style="margin-bottom:8px;display:inline-block;">${esc(item.source)}</span><h3 style="font-size:17px;font-weight:800;margin-bottom:10px;">${esc(item.title)}</h3><div class="passage-box" style="white-space:pre-line;">${item.text}</div>`;

  const qCol = document.getElementById(qColId);
  const dis = state[subKey] ? 'disabled' : '';

  const renderNav = () => {
    const navEl = document.getElementById(navId);
    const items = item.questions.map(q => {
      const val = state[ansKey][q.id];
      const answered = typeof val === 'number';
      let result = null;
      if (state[subKey]) result = !answered ? 'unanswered' : (val === q.answer ? 'correct' : 'incorrect');
      return {
        key: q.id,
        label: String(q.num),
        domId: `uq_card_${q.id}`,
        answered,
        marked: state[markedKey].has(q.id),
        result
      };
    });
    renderQuestionNavigator(navEl, {
      groups: [{ items }],
      filterMarked: state[filterKey],
      submitted: state[subKey],
      onToggleFilter: onlyMarked => {
        state[filterKey] = onlyMarked;
        renderNav();
        applyMarkedFilterToCards(qCol, state[markedKey], state[filterKey]);
      }
    });
  };

  qCol.innerHTML = item.questions.map(q => {
    const val = state[ansKey][q.id];
    const isMarked = state[markedKey].has(q.id);
    let cls = `q-card${isMarked ? ' marked-card' : ''}`, fb = '';
    if (state[subKey]) {
      const answered = typeof val === 'number';
      const ok = val === q.answer;
      cls += !answered ? ' unanswered-card' : (ok ? ' correct' : ' incorrect');
      const head = !answered
        ? `${t('common.unanswered')} — ${t('common.answer')}: ${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}`
        : (ok ? t('common.correct') : `${t('common.incorrect')} — ${t('common.answer')}: ${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}`);
      fb = `<div class="q-feedback"><div class="${ok ? 'fb-ok' : (!answered ? 'fb-blank' : 'fb-bad')}">${esc(head)}</div><div>${esc(q.explanation)}</div></div>`;
    }
    return `
      <div class="${cls}" id="uq_card_${esc(q.id)}" data-qkey="${esc(q.id)}">
        <div class="q-head">
          <div style="display:flex;flex:1;"><span class="q-num">(${q.num})</span><div class="q-prompt">${esc(t('uoe.blankPrompt', { num: q.num }))}</div></div>
          <div class="q-head-actions">${renderMarkButton(q.id, isMarked, state[subKey])}</div>
        </div>
        <div class="opt-list">${q.options.map((o, i) => `<label class="opt-label ${val === i ? 'selected' : ''}"><input type="radio" name="u_${q.id}" value="${i}" ${val === i ? 'checked' : ''} ${dis} data-qid="${q.id}" /><span><strong>${String.fromCharCode(65 + i)}.</strong> ${esc(o)}</span></label>`).join('')}</div>
        ${fb}
      </div>`;
  }).join('');

  qCol.querySelectorAll('input[type="radio"]').forEach(el => el.addEventListener('change', () => {
    state[ansKey][el.dataset.qid] = Number(el.value);
    el.closest('.q-card').querySelectorAll('.opt-label').forEach(l => l.classList.remove('selected'));
    el.closest('.opt-label').classList.add('selected');
    renderNav();
  }));
  qCol.querySelectorAll('.mark-btn').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.markKey;
    if (state[markedKey].has(k)) state[markedKey].delete(k);
    else state[markedKey].add(k);
    btn.classList.toggle('active', state[markedKey].has(k));
    btn.textContent = state[markedKey].has(k) ? t('mark.remove') : t('mark.add');
    btn.setAttribute('aria-pressed', String(state[markedKey].has(k)));
    applyMarkedFilterToCards(qCol, state[markedKey], state[filterKey]);
    renderNav();
  }));

  document.getElementById(submitId).disabled = state[subKey];
  applyMarkedFilterToCards(qCol, state[markedKey], state[filterKey]);
  renderNav();
}

function renderArrange() {
  const col = document.getElementById('arrQuestionsCol');
  const dis = state.arrSub ? 'disabled' : '';

  const renderNav = () => {
    const navEl = document.getElementById('arrQNav');
    const items = ARR_DATA.map((item, idx) => {
      const val = state.arrAns[item.id];
      const answered = typeof val === 'number';
      let result = null;
      if (state.arrSub) result = !answered ? 'unanswered' : (val === item.answer ? 'correct' : 'incorrect');
      return {
        key: item.id,
        label: String(idx + 1),
        domId: `arr_card_${item.id}`,
        answered,
        marked: state.arrMarked.has(item.id),
        result
      };
    });
    renderQuestionNavigator(navEl, {
      groups: [{ items }],
      filterMarked: state.arrFilterMarked,
      submitted: state.arrSub,
      onToggleFilter: onlyMarked => {
        state.arrFilterMarked = onlyMarked;
        renderNav();
        applyMarkedFilterToCards(col, state.arrMarked, state.arrFilterMarked);
      }
    });
  };

  col.innerHTML = ARR_DATA.map((item, idx) => {
    const val = state.arrAns[item.id];
    const isMarked = state.arrMarked.has(item.id);
    let cls = `q-card${isMarked ? ' marked-card' : ''}`, fb = '';
    if (state.arrSub) {
      const answered = typeof val === 'number';
      const ok = val === item.answer;
      cls += !answered ? ' unanswered-card' : (ok ? ' correct' : ' incorrect');
      const head = !answered
        ? `${t('common.unanswered')} — ${t('common.answer')}: ${String.fromCharCode(65 + item.answer)}. ${item.options[item.answer]}`
        : (ok ? t('common.correct') : `${t('common.incorrect')} — ${t('common.answer')}: ${String.fromCharCode(65 + item.answer)}. ${item.options[item.answer]}`);
      fb = `<div class="q-feedback"><div class="${ok ? 'fb-ok' : (!answered ? 'fb-blank' : 'fb-bad')}">${esc(head)}</div><div>${esc(item.explanation)}</div></div>`;
    }
    return `
      <div class="${cls}" id="arr_card_${esc(item.id)}" data-qkey="${esc(item.id)}">
        <div class="q-head">
          <div style="display:flex;flex:1;"><span class="q-num">${idx + 1}</span><div class="q-prompt">${esc(t('uoe.arrPrompt', { unit: item.unit }))}</div></div>
          <div class="q-head-actions">
            ${renderMarkButton(item.id, isMarked, state.arrSub)}
            <span class="q-type-tag">${esc(item.source)}</span>
          </div>
        </div>
        <div class="arr-list">${item.opening ? `<div style="font-weight:700;">${esc(item.opening)}</div>` : ''}${item.items.map(line => `<div>${esc(line)}</div>`).join('')}${item.closing ? `<div style="font-weight:700;white-space:pre-line;margin-top:4px;">${esc(item.closing)}</div>` : ''}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;">${item.options.map((o, i) => `<label class="opt-label ${val === i ? 'selected' : ''}"><input type="radio" name="arr_${item.id}" value="${i}" ${val === i ? 'checked' : ''} ${dis} data-qid="${item.id}" /><span><strong>${String.fromCharCode(65 + i)}.</strong> ${esc(o)}</span></label>`).join('')}</div>
        ${fb}
      </div>`;
  }).join('');

  col.querySelectorAll('input[type="radio"]').forEach(el => el.addEventListener('change', () => {
    state.arrAns[el.dataset.qid] = Number(el.value);
    el.closest('.q-card').querySelectorAll('.opt-label').forEach(l => l.classList.remove('selected'));
    el.closest('.opt-label').classList.add('selected');
    renderNav();
  }));
  col.querySelectorAll('.mark-btn').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.markKey;
    if (state.arrMarked.has(k)) state.arrMarked.delete(k);
    else state.arrMarked.add(k);
    btn.classList.toggle('active', state.arrMarked.has(k));
    btn.textContent = state.arrMarked.has(k) ? t('mark.remove') : t('mark.add');
    btn.setAttribute('aria-pressed', String(state.arrMarked.has(k)));
    applyMarkedFilterToCards(col, state.arrMarked, state.arrFilterMarked);
    renderNav();
  }));

  document.getElementById('arrSubmitBtn').disabled = state.arrSub;
  applyMarkedFilterToCards(col, state.arrMarked, state.arrFilterMarked);
  renderNav();
}

function submitMcqGroup(dataList, idxKey, subKey, ansKey, markedKey, resId, labelPrefix, qType) {
  if (state[subKey]) return;
  const item = dataList[state[idxKey]];
  state[subKey] = true;
  let c = 0;
  item.questions.forEach(q => {
    const val = state[ansKey][q.id];
    const answered = typeof val === 'number';
    if (val === q.answer) {
      c++;
    } else {
      recordMistake({
        id: `UoE_${item.id}_${q.id}`,
        questionText: `${item.title} — Blank (${q.num})`,
        contextTitle: `Use of English — ${item.title}`,
        skill: 'Use of English',
        unit: 'Use of English',
        topic: item.title,
        questionType: qType,
        userAnswer: answered ? `${String.fromCharCode(65 + val)}. ${q.options[val]}` : '',
        correctAnswer: `${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}`,
        explanation: q.explanation,
        status: answered ? 'wrong' : 'unanswered',
        retryData: { kind: 'mcq', options: q.options, answer: q.answer }
      });
    }
  });
  const tot = item.questions.length;
  const sc = Math.round((c / tot) * 100) / 10;
  const acc = Math.round((c / tot) * 100);
  saveHistory({
    skill: 'Use of English',
    title: `${labelPrefix}: ${item.title}`,
    correct: c,
    total: tot,
    score10: sc,
    accuracy: acc,
    markedIds: Array.from(state[markedKey]),
    time: new Date().toLocaleString(state.lang === 'en' ? 'en-GB' : 'vi-VN')
  });
  const rb = document.getElementById(resId);
  rb.classList.remove('hidden');
  rb.innerHTML = `<div class="result-box"><div class="score-circle"><strong>${sc.toFixed(1)}</strong><span>/ 10${esc(t('common.pts'))}</span></div><div><h3>${esc(item.title)}</h3><p style="font-size:13px;color:var(--text-muted);">${esc(t('listen.doneDesc', { c, tot, acc }))}</p></div></div>`;
  renderUoE();
}

export function initUoEModule({ onDrawerUpdate }) {
  onDrawerUpdateCb = onDrawerUpdate;
  document.querySelectorAll('#uoeSubtabs .subtab').forEach(b => b.addEventListener('click', () => {
    state.uoeSub = b.dataset.uoe;
    renderUoE();
  }));

  document.getElementById('adsSubmitBtn').addEventListener('click', () =>
    submitMcqGroup(ADS_DATA, 'adIdx', 'adSub', 'adAns', 'adMarked', 'adsResultBox', 'Ad', 'Ads / Announcements'));
  document.getElementById('adsRetryBtn').addEventListener('click', () => {
    state.adSub = false; state.adAns = {}; state.adMarked = new Set(); state.adFilterMarked = false;
    document.getElementById('adsResultBox').classList.add('hidden'); renderUoE();
  });

  document.getElementById('clozeSubmitBtn').addEventListener('click', () =>
    submitMcqGroup(CLOZE_DATA, 'clIdx', 'clSub', 'clAns', 'clMarked', 'clozeResultBox', 'Cloze', 'Cloze / Clauses'));
  document.getElementById('clozeRetryBtn').addEventListener('click', () => {
    state.clSub = false; state.clAns = {}; state.clMarked = new Set(); state.clFilterMarked = false;
    document.getElementById('clozeResultBox').classList.add('hidden'); renderUoE();
  });

  document.getElementById('arrSubmitBtn').addEventListener('click', () => {
    if (state.arrSub) return;
    state.arrSub = true;
    let c = 0;
    ARR_DATA.forEach(x => {
      const val = state.arrAns[x.id];
      const answered = typeof val === 'number';
      if (val === x.answer) {
        c++;
      } else {
        recordMistake({
          id: `UoE_arr_${x.id}`,
          questionText: `${x.unit}: ${x.items.join(' / ')}`,
          contextTitle: `Sentence Arrangement — ${x.unit}`,
          skill: 'Use of English',
          unit: x.unit.split('·')[0].trim(),
          topic: x.unit,
          questionType: 'Sentence Arrangement',
          userAnswer: answered ? `${String.fromCharCode(65 + val)}. ${x.options[val]}` : '',
          correctAnswer: `${String.fromCharCode(65 + x.answer)}. ${x.options[x.answer]}`,
          explanation: x.explanation,
          status: answered ? 'wrong' : 'unanswered',
          retryData: { kind: 'mcq', options: x.options, answer: x.answer }
        });
      }
    });
    const tot = ARR_DATA.length;
    const sc = Math.round((c / tot) * 100) / 10;
    const acc = Math.round((c / tot) * 100);
    saveHistory({
      skill: 'Use of English',
      title: `Sentence Arrangement (${tot})`,
      correct: c,
      total: tot,
      score10: sc,
      accuracy: acc,
      markedIds: Array.from(state.arrMarked),
      time: new Date().toLocaleString(state.lang === 'en' ? 'en-GB' : 'vi-VN')
    });
    const rb = document.getElementById('arrResultBox');
    rb.classList.remove('hidden');
    rb.innerHTML = `<div class="result-box"><div class="score-circle"><strong>${sc.toFixed(1)}</strong><span>/ 10${esc(t('common.pts'))}</span></div><div><h3>${esc(t('uoe.arrDone'))}</h3><p style="font-size:13px;color:var(--text-muted);">${esc(t('listen.doneDesc', { c, tot, acc }))}</p></div></div>`;
    renderArrange();
  });

  document.getElementById('arrRetryBtn').addEventListener('click', () => {
    state.arrSub = false; state.arrAns = {}; state.arrMarked = new Set(); state.arrFilterMarked = false;
    document.getElementById('arrResultBox').classList.add('hidden'); renderArrange();
  });
}
