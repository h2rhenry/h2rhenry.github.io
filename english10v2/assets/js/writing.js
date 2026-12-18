// ==================== WRITING MODULE (REWRITES + PARAGRAPH & 1.0-PT RUBRIC) ====================
import { state, LINKER_LIST } from './config.js';
import { REWRITE_DATA, WPROMPTS } from './data.js';
import { saveHistory, saveDrafts } from './storage.js';
import { esc, checkRewrite, toast } from './utils.js';
import { t } from './i18n.js';
import { renderQuestionNavigator, renderMarkButton, applyMarkedFilterToCards } from './question-navigator.js';
import { recordMistake } from './mistake-notebook.js';

export function renderWriting() {
  document.querySelectorAll('#writingSubtabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.wr === state.wrSub));
  document.getElementById('wr-rewrite-view').classList.toggle('hidden', state.wrSub !== 'rewrite');
  document.getElementById('wr-paragraph-view').classList.toggle('hidden', state.wrSub !== 'paragraph');
  if (state.wrSub === 'rewrite') renderRewrites();
  if (state.wrSub === 'paragraph') renderParagraphStudio();
}

export function renderRewrites() {
  const formulaKey = `wr.formula${state.rwStruct}`;
  document.getElementById('structFormulaBox').innerHTML = t(formulaKey);
  const list = REWRITE_DATA.filter(x => state.rwStruct === 0 || x.structure === state.rwStruct);
  const dis = state.rwSub ? 'disabled' : '';
  const container = document.getElementById('rewriteList');

  const renderNav = () => {
    const navEl = document.getElementById('rewriteQNav');
    const items = list.map((q, idx) => {
      const val = (state.rwAns[q.id] || '').trim();
      const answered = val.length > 0;
      let result = null;
      if (state.rwSub) result = !answered ? 'unanswered' : (checkRewrite(q, val) ? 'correct' : 'incorrect');
      return {
        key: q.id,
        label: String(idx + 1),
        domId: `rw_card_${q.id}`,
        answered,
        marked: state.rwMarked.has(q.id),
        result
      };
    });
    renderQuestionNavigator(navEl, {
      groups: [{ items }],
      filterMarked: state.rwFilterMarked,
      submitted: state.rwSub,
      onToggleFilter: onlyMarked => {
        state.rwFilterMarked = onlyMarked;
        renderNav();
        applyMarkedFilterToCards(container, state.rwMarked, state.rwFilterMarked);
      }
    });
  };

  container.innerHTML = list.map((q, idx) => {
    const val = state.rwAns[q.id] || '';
    const isMarked = state.rwMarked.has(q.id);
    let cls = `q-card${isMarked ? ' marked-card' : ''}`, fb = '';
    if (state.rwSub) {
      const answered = val.trim().length > 0;
      const ok = checkRewrite(q, val);
      cls += !answered ? ' unanswered-card' : (ok ? ' correct' : ' incorrect');
      fb = `<div class="q-feedback"><div class="${ok ? 'fb-ok' : (!answered ? 'fb-blank' : 'fb-bad')}">${esc(ok ? t('common.correct') : (!answered ? t('common.unanswered') : t('wr.rewriteNotMatch')))}</div><div><strong>${esc(t('wr.rewriteStandard'))}</strong> ${esc(q.prefix)} ${esc(q.answer)}</div><div style="color:var(--text-muted);">${esc(q.explanation)}</div></div>`;
    }
    return `
      <div class="${cls}" id="rw_card_${esc(q.id)}" data-qkey="${esc(q.id)}">
        <div class="q-head">
          <div style="display:flex;flex:1;"><span class="q-num">${idx + 1}</span><div class="q-prompt">${esc(q.original)}</div></div>
          <div class="q-head-actions">
            ${renderMarkButton(q.id, isMarked, state.rwSub)}
            <span class="q-type-tag">${esc(t('wr.structTag', { n: q.structure }))}</span>
          </div>
        </div>
        <div class="rewrite-prefix">→ ${esc(q.prefix)} ...</div>
        <input type="text" class="text-answer" placeholder="${esc(t('common.typeRewrite'))}" value="${esc(val)}" ${dis} data-qid="${q.id}" />
        ${fb}
      </div>`;
  }).join('');

  container.querySelectorAll('input.text-answer').forEach(el => el.addEventListener('input', () => {
    state.rwAns[el.dataset.qid] = el.value;
    renderNav();
  }));
  container.querySelectorAll('.mark-btn').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.markKey;
    if (state.rwMarked.has(k)) state.rwMarked.delete(k);
    else state.rwMarked.add(k);
    btn.classList.toggle('active', state.rwMarked.has(k));
    btn.textContent = state.rwMarked.has(k) ? t('mark.remove') : t('mark.add');
    btn.setAttribute('aria-pressed', String(state.rwMarked.has(k)));
    applyMarkedFilterToCards(container, state.rwMarked, state.rwFilterMarked);
    renderNav();
  }));

  document.getElementById('rewriteSubmitBtn').disabled = state.rwSub;
  applyMarkedFilterToCards(container, state.rwMarked, state.rwFilterMarked);
  renderNav();
}

export function renderParagraphStudio() {
  const tabs = document.getElementById('wpPromptTabs');
  tabs.innerHTML = WPROMPTS.map((w, i) => `<button type="button" class="subtab ${state.wpIdx === i ? 'active' : ''}" data-wi="${i}">${esc(w.title)}</button>`).join('');
  tabs.querySelectorAll('.subtab').forEach(b => b.addEventListener('click', () => {
    state.wpIdx = Number(b.dataset.wi);
    renderParagraphStudio();
  }));
  const wp = WPROMPTS[state.wpIdx];
  document.getElementById('wpTitle').textContent = wp.title;
  document.getElementById('wpDesc').textContent = wp.prompt;
  document.getElementById('wpTextarea').value = state.wpDrafts[wp.id] || '';
  analyzeParagraph();
  document.getElementById('wpSamplesContainer').innerHTML = wp.samples.map(s => `
    <div style="background:var(--surface-soft);border:1px solid var(--border);border-radius:12px;padding:13px 15px;margin-bottom:10px;">
      <div style="font-size:12.5px;font-weight:700;color:var(--primary);margin-bottom:6px;">${esc(s.name)}</div>
      <p style="font-size:13.5px;line-height:1.7;text-align:justify;">${esc(s.text)}</p>
    </div>`).join('');
}

export function analyzeParagraph() {
  const ta = document.getElementById('wpTextarea');
  if (!ta) return;
  const text = ta.value;
  document.getElementById('wpWordCount').textContent = String(text.trim() ? text.trim().split(/\s+/).length : 0);
  const low = text.toLowerCase();
  const found = LINKER_LIST.filter(l => new RegExp(`\\b${l.replace(/\s+/g, '\\s+')}\\b`, 'i').test(low));
  document.getElementById('wpLinkersCount').textContent = String(found.length);
  document.getElementById('wpLinkerChips').innerHTML = found.map(l => `<span class="badge badge-unit">${esc(l)}</span>`).join('');
}

// Preserved exact 1.0-point Rubric grading calculation (unchanged)
export function calcRubric() {
  let score = 0;
  document.querySelectorAll('.rb-pos:checked').forEach(el => { score += Number(el.dataset.pts); });
  document.querySelectorAll('.rb-neg:checked').forEach(el => { score -= Number(el.dataset.pts); });
  score -= Math.floor(Math.max(0, Number(document.getElementById('rbErrorCount').value) || 0) / 3) * 0.1;
  score = Math.max(0, Math.min(1, Math.round(score * 10) / 10));
  document.getElementById('rubricTotalBadge').textContent = `${score.toFixed(1)} / 1.0${t('common.pts')}`;
}

export function initWritingModule() {
  document.querySelectorAll('#writingSubtabs .subtab').forEach(b => b.addEventListener('click', () => {
    state.wrSub = b.dataset.wr;
    renderWriting();
  }));
  document.querySelectorAll('#structFilter .diff-pill').forEach(b => b.addEventListener('click', () => {
    state.rwStruct = Number(b.dataset.st);
    document.querySelectorAll('#structFilter .diff-pill').forEach(x => x.classList.toggle('active', x === b));
    renderRewrites();
  }));

  document.getElementById('rewriteSubmitBtn').addEventListener('click', () => {
    if (state.rwSub) return;
    state.rwSub = true;
    const list = REWRITE_DATA.filter(x => state.rwStruct === 0 || x.structure === state.rwStruct);
    let c = 0;
    list.forEach(q => {
      const val = (state.rwAns[q.id] || '').trim();
      const answered = val.length > 0;
      if (checkRewrite(q, val)) {
        c++;
      } else {
        recordMistake({
          id: `Writing_${q.id}`,
          questionText: `${q.original} → ${q.prefix} ...`,
          contextTitle: `Sentence Rewrite — Structure ${q.structure}`,
          skill: 'Writing',
          unit: `Structure ${q.structure}`,
          topic: 'Sentence Rewrite',
          questionType: `Rewrite Structure ${q.structure}`,
          userAnswer: answered ? `${q.prefix} ${val}` : '',
          correctAnswer: `${q.prefix} ${q.answer}`,
          explanation: q.explanation,
          status: answered ? 'wrong' : 'unanswered',
          retryData: { kind: 'rewrite', prefix: q.prefix, accepted: q.accepted }
        });
      }
    });
    const tot = list.length;
    const sc = Math.round((c / tot) * 100) / 10;
    const acc = Math.round((c / tot) * 100);
    saveHistory({
      skill: 'Writing',
      title: `Sentence Rewrite (${tot})`,
      correct: c,
      total: tot,
      score10: sc,
      accuracy: acc,
      markedIds: Array.from(state.rwMarked),
      time: new Date().toLocaleString(state.lang === 'en' ? 'en-GB' : 'vi-VN')
    });
    const rb = document.getElementById('rewriteResultBox');
    rb.classList.remove('hidden');
    rb.innerHTML = `<div class="result-box"><div class="score-circle"><strong>${sc.toFixed(1)}</strong><span>/ 10${esc(t('common.pts'))}</span></div><div><h3>${esc(t('wr.rewriteDone'))}</h3><p style="font-size:13px;color:var(--text-muted);">${esc(t('listen.doneDesc', { c, tot, acc }))}</p></div></div>`;
    renderRewrites();
  });

  document.getElementById('rewriteShowAnsBtn').addEventListener('click', () => {
    state.rwSub = true;
    renderRewrites();
  });
  document.getElementById('rewriteRetryBtn').addEventListener('click', () => {
    state.rwSub = false;
    state.rwAns = {};
    state.rwMarked = new Set();
    state.rwFilterMarked = false;
    document.getElementById('rewriteResultBox').classList.add('hidden');
    renderRewrites();
  });

  document.getElementById('wpTextarea').addEventListener('input', analyzeParagraph);
  document.getElementById('wpSaveBtn').addEventListener('click', () => {
    state.wpDrafts[WPROMPTS[state.wpIdx].id] = document.getElementById('wpTextarea').value;
    saveDrafts();
    toast(t('wr.draftSaved'));
  });
  document.getElementById('wpClearBtn').addEventListener('click', () => {
    document.getElementById('wpTextarea').value = '';
    state.wpDrafts[WPROMPTS[state.wpIdx].id] = '';
    saveDrafts();
    analyzeParagraph();
  });

  document.querySelectorAll('.rb-pos, .rb-neg').forEach(el => el.addEventListener('change', calcRubric));
  document.getElementById('rbErrorCount').addEventListener('input', calcRubric);
}
