// ==================== WRITING MODULE (REWRITES + PARAGRAPH STUDIO & 1.0-PT RUBRIC) ====================
import { state, LINKER_LIST, RUBRIC_CRITERIA, RUBRIC_PENALTIES, WRITING_LIMITS } from './config.js';
import { REWRITE_DATA, WPROMPTS } from './data.js';
import { saveHistory, saveDrafts, updateHistoryEntry } from './storage.js';
import { esc, gradeRewrite, roundScore, toast, debounce, fmtTime } from './utils.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { renderQuestionNavigator, renderMarkButton, applyMarkedFilterToCards } from './question-navigator.js';
import { recordMistake } from './mistake-notebook.js';
import { getGeminiKey, gradeParagraphWithGemini, renderAiFeedbackHtml, openAiTokenModal } from './ai-grader.js?v=3.0.1';

// ---------------------------------------------------------------------------
// Text analysis: ONLY things JavaScript can measure reliably (counts, patterns).
// Anything that needs real understanding (is this a good topic sentence?) is left to the learner.
// ---------------------------------------------------------------------------
const SEQUENCE_RE = /\b(first(?:ly)?|first of all|to begin with|second(?:ly)?|third(?:ly)?|next|then|another|finally|lastly|in addition|moreover|furthermore|besides|also)\b/gi;
const REASON_RE = /\b(because|since|so that|therefore|as a result|due to|thanks to|in order to|that is why|which helps|which means|this helps|this can|this will|this makes|this allows|it helps|it can help)\b/gi;
const ADVICE_RE = /\b(should(?:n't| not)?|ought to|had better|need to|must|why don't|let's|remember to|make sure|try to|it is important to|it's important to|i advise|i suggest|my advice|we can|you can)\b/gi;
const CONCLUSION_RE = /\b(in conclusion|to conclude|to sum up|in short|in summary|to summarize|all in all|in brief|overall)\b/i;

const countMatches = (re, text) => (text.match(re) || []).length;
const distinctMatches = (re, text) => new Set((text.match(re) || []).map(x => x.toLowerCase())).size;

export function analyzeText(text) {
  const raw = String(text || '');
  const trimmed = raw.trim();
  const words = (trimmed.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
  const lines = trimmed ? trimmed.split(/\n+/).map(s => s.trim()).filter(Boolean) : [];
  const sentences = trimmed ? trimmed.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean) : [];
  const low = trimmed.toLowerCase();
  const linkers = LINKER_LIST.filter(l => new RegExp(`\\b${l.replace(/\s+/g, '\\s+')}\\b`, 'i').test(low));
  const lastSentence = sentences[sentences.length - 1] || '';
  return {
    words,
    sentences: sentences.length,
    paragraphs: lines.length,
    firstSentence: sentences[0] || '',
    lastSentence,
    linkers,
    sequenceCount: distinctMatches(SEQUENCE_RE, trimmed),
    reasonCount: countMatches(REASON_RE, trimmed),
    adviceCount: countMatches(ADVICE_RE, trimmed),
    hasConclusionMarker: CONCLUSION_RE.test(lastSentence) || (sentences.length > 1 && CONCLUSION_RE.test(sentences.slice(-2).join(' '))),
    tooShort: words > 0 && words < WRITING_LIMITS.min,
    tooLong: words > WRITING_LIMITS.max,
    inRange: words >= WRITING_LIMITS.min && words <= WRITING_LIMITS.max,
    structureBad: words < WRITING_LIMITS.min || lines.length > 1
  };
}


// ---------------------------------------------------------------------------
// Sample-based checking (v2.3): the learner picks ONE of the two model paragraphs and writes
// along it. Each criterion is matched to the matching sentence(s) of that sample by shared content
// words -- deterministic and explainable; the learner still confirms the final ticks.
// ---------------------------------------------------------------------------
export const SAMPLE_MATCH_OK = 0.6;
const SAMPLE_STOP = new Set('a an the and or but of to in on at for with by from as is are was were be been it its this that these those we you they our your their can could should will would do does did so than then there here not very more most such into about out all any also'.split(' '));
const ORDINAL_START = /^(first|firstly|second|secondly|third|thirdly|finally|lastly)\b/i;
const stemWord = w => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w);
const sentenceSplit = txt => String(txt || '').trim().split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
const contentSet = txt => new Set((String(txt || '').toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 2 && !SAMPLE_STOP.has(w)).map(stemWord));

function bestCoverage(segment, userSents, maxWin = 2) {
  const want = contentSet(segment);
  if (!want.size) return 0;
  let best = 0;
  for (let i = 0; i < userSents.length; i++) {
    for (let len = 1; len <= maxWin && i + len <= userSents.length; len++) {
      const have = contentSet(userSents.slice(i, i + len).join(' '));
      let hit = 0;
      want.forEach(w => { if (have.has(w)) hit++; });
      best = Math.max(best, hit / want.size);
    }
  }
  return best;
}

export function sampleSegments(sampleText) {
  const sents = sentenceSplit(sampleText);
  const seg = { topic: [], conclusion: [], way1: [], way2: [], way3: [], way4: [] };
  if (!sents.length) return seg;
  seg.topic = [sents[0]];
  if (sents.length > 1) seg.conclusion = [sents[sents.length - 1]];
  const body = sents.slice(1, sents.length > 1 ? -1 : undefined);
  const blocks = [];
  body.forEach(x => { if (ORDINAL_START.test(x) || !blocks.length) blocks.push([x]); else blocks[blocks.length - 1].push(x); });
  for (let k = 0; k < 4 && k < blocks.length; k++) {
    seg[`way${k + 1}`] = [blocks[k].join(' ')];
  }
  return seg;
}

export function sampleMatch(sampleText, userText) {
  const user = sentenceSplit(userText);
  const seg = sampleSegments(sampleText);
  const cov = {}, target = {};
  Object.keys(seg).forEach(id => {
    cov[id] = 0; target[id] = seg[id][0] || '';
    seg[id].forEach(sg => {
      const c = bestCoverage(sg, user, (id.startsWith('reason') || id.startsWith('way')) ? 3 : 1);
      if (c >= cov[id]) { cov[id] = c; target[id] = sg; }
    });
  });
  const all = sentenceSplit(sampleText);
  const fidelity = all.length && user.length ? all.reduce((sum, sg) => sum + bestCoverage(sg, user, 1), 0) / all.length : 0;
  return { fidelity, cov, target };
}

// Returns { state: 'yes' | 'no' | 'manual', detail } -- a HINT only, never used as a score.
export function criterionHint(c, a) {
  const idx = Number(String(c.id).slice(-1)) || 1;
  switch (c.auto) {
    case 'conclusion':
      return { state: a.hasConclusionMarker ? 'yes' : 'no', detail: '' };
    case 'way':
      return { state: a.sequenceCount >= idx ? 'yes' : 'no', detail: t('rb.hint.wayCount', { n: a.sequenceCount }) };
    default:
      return { state: 'manual', detail: a.firstSentence ? `“${a.firstSentence.slice(0, 110)}${a.firstSentence.length > 110 ? '…' : ''}”` : '' };
  }
}

// Integer tenths avoid floating point drift (0.1 + 0.2 !== 0.3).
export function scoreRubric({ picks = {}, linkPick = false, errors = 0, analysis }) {
  let tenths = 0;
  const criteria = RUBRIC_CRITERIA.map(c => {
    const got = Boolean(picks[c.id]);
    if (got) tenths += Math.round(c.pts * 10);
    return { id: c.id, pts: c.pts, got };
  });
  const structureApplied = Boolean(analysis?.structureBad);
  const penalties = RUBRIC_PENALTIES.map(p => {
    const applied = p.id === 'structure' ? structureApplied : Boolean(linkPick);
    if (applied) tenths -= Math.round(p.pts * 10);
    return { id: p.id, pts: p.pts, applied, auto: p.id === 'structure' };
  });
  const errPenaltyTenths = Math.floor(Math.max(0, Number(errors) || 0) / 3);
  tenths -= errPenaltyTenths;
  const clamped = Math.max(0, Math.min(10, tenths));
  return {
    earned: clamped / 10,
    max: 1,
    criteria,
    penalties,
    errPenalty: errPenaltyTenths / 10,
    gotCount: criteria.filter(c => c.got).length,
    totalCount: criteria.length
  };
}

// ---------------------------------------------------------------------------
// Shared rubric panel (Writing studio + Mock report + history review)
// ---------------------------------------------------------------------------
export function renderRubricPanel(container, { text, picks, linkPick, errors, locked = false, readonly = false, onChange, sample = '' }) {
  if (!container) return;
  const a = analyzeText(text);
  const sc = scoreRubric({ picks, linkPick, errors, analysis: a });
  const hintIcon = h => (h.state === 'yes' ? icon('circle-check', 'hint-yes') : (h.state === 'no' ? icon('circle-x', 'hint-no') : icon('info', 'hint-manual')));
  const hintLabel = h => (h.state === 'yes' ? t('rb.hint.detected') : (h.state === 'no' ? t('rb.hint.notDetected') : t('rb.hint.selfCheck')));

  const sm = sample ? sampleMatch(sample, text) : null;
  const rows = RUBRIC_CRITERIA.map(c => {
    let h = criterionHint(c, a);
    if (sm) {
      const cv = sm.cov[c.id] || 0;
      h = { state: cv >= SAMPLE_MATCH_OK ? 'yes' : 'no', detail: t('rb.hint.sample', { pct: Math.round(cv * 100) }), target: sm.target[c.id] };
    }
    const checked = Boolean(picks[c.id]);
    return `
      <div class="rubric-row ${checked ? 'is-got' : ''}">
        <label>
          <input type="checkbox" class="rb-pos" data-id="${c.id}" ${checked ? 'checked' : ''} ${readonly || !locked ? 'disabled' : ''} />
          <span class="rb-text"><strong>${esc(t(`rb.${c.id}`))}</strong>
            <small class="rb-hint hint-${h.state}">${hintIcon(h)} ${esc(hintLabel(h))}${h.detail ? ` · ${esc(h.detail)}` : ''}</small>
            ${h.target ? `<small class="rb-target">${esc(t('rb.hint.sampleTarget'))}: “${esc(h.target.length > 120 ? h.target.slice(0, 120) + '…' : h.target)}”</small>` : ''}
          </span>
        </label>
        <span class="rubric-pts">+${c.pts.toFixed(1)}</span>
      </div>`;
  }).join('');

  const linkHint = a.linkers.length >= 3 ? 'yes' : 'no';
  const penRows = `
      <div class="rubric-row is-pen ${linkPick ? 'is-got' : ''}">
        <label>
          <input type="checkbox" id="rbLinkPen" ${linkPick ? 'checked' : ''} ${readonly || !locked ? 'disabled' : ''} />
          <span class="rb-text"><strong>${esc(t('rb.pen.linking'))}</strong>
            <small class="rb-hint hint-${linkHint === 'yes' ? 'yes' : 'no'}">${linkHint === 'yes' ? icon('circle-check', 'hint-yes') : icon('circle-x', 'hint-no')} ${esc(t('rb.hint.linkers', { n: a.linkers.length }))}</small>
          </span>
        </label>
        <span class="rubric-pts neg">-0.1</span>
      </div>
      <div class="rubric-row is-pen ${sc.penalties[1].applied ? 'is-got' : ''}">
        <label>
          <input type="checkbox" checked disabled />
          <span class="rb-text"><strong>${esc(t('rb.pen.structure'))}</strong>
            <small class="rb-hint hint-${sc.penalties[1].applied ? 'no' : 'yes'}">${sc.penalties[1].applied ? icon('circle-alert', 'hint-no') : icon('circle-check', 'hint-yes')} ${esc(sc.penalties[1].applied ? t('rb.hint.structureBad', { w: a.words, p: a.paragraphs }) : t('rb.hint.structureOk', { w: a.words }))} · ${esc(t('rb.autoApplied'))}</small>
          </span>
        </label>
        <span class="rubric-pts neg">${sc.penalties[1].applied ? '-0.1' : '0.0'}</span>
      </div>
      <div class="rubric-row is-pen">
        <label for="rbErrorCount"><span class="rb-text"><strong>${esc(t('rb.errors'))}</strong>
          <small class="rb-hint hint-manual">${icon('info', 'hint-manual')} ${esc(t('rb.errorsHelp'))}</small></span></label>
        <span class="rb-err-wrap">
          <input type="number" id="rbErrorCount" class="num-input" min="0" max="99" value="${Number(errors) || 0}" ${readonly || !locked ? 'disabled' : ''} />
          <span class="rubric-pts neg">-${sc.errPenalty.toFixed(1)}</span>
        </span>
      </div>`;

  container.innerHTML = `
    <div class="panel rubric-panel">
      <div class="panel-head">
        <h3 class="panel-title">${icon('list-checks')} ${esc(t('wr.rubricTitle'))}</h3>
        <span class="badge badge-score badge-lg" id="rubricTotalBadge">${sc.earned.toFixed(1)} / 1.0${esc(t('common.pts'))}</span>
      </div>
      <p class="muted small rubric-note">${esc(!locked ? t('rb.lockedNote') : (readonly ? t('rb.readonlyNote') : t('rb.selfNote')))}${sm ? ` ${esc(t('wr.sampleRubricNote'))}` : ''}</p>
      ${sm ? `<div class="wp-meta-row"><span class="chip ${sm.fidelity >= SAMPLE_MATCH_OK ? 'ok' : 'warn'}">${esc(t('wr.fidelity'))} <b>${Math.round(sm.fidelity * 100)}%</b></span></div>` : ''}
      ${rows}${penRows}
    </div>`;

  if (readonly || !locked) return sc;
  const emit = () => {
    const nextPicks = {};
    container.querySelectorAll('.rb-pos').forEach(el => { nextPicks[el.dataset.id] = el.checked; });
    const nextLink = Boolean(container.querySelector('#rbLinkPen')?.checked);
    const nextErr = Math.max(0, Math.min(99, Number(container.querySelector('#rbErrorCount')?.value) || 0));
    if (typeof onChange === 'function') onChange({ picks: nextPicks, linkPick: nextLink, errors: nextErr });
  };
  container.querySelectorAll('.rb-pos, #rbLinkPen').forEach(el => el.addEventListener('change', emit));
  container.querySelector('#rbErrorCount')?.addEventListener('change', emit);
  return sc;
}

// Readable breakdown + unmet criteria (used after submit, in history review and in mock report)
export function renderParagraphBreakdown(sc) {
  const unmet = sc.criteria.filter(c => !c.got);
  const penalties = sc.penalties.filter(p => p.applied);
  return `
    <div class="wp-breakdown">
      <div class="wp-bd-col">
        <h4>${icon('circle-check')} ${esc(t('wr.achieved'))} (${sc.gotCount}/${sc.totalCount})</h4>
        ${sc.criteria.filter(c => c.got).length
    ? `<ul>${sc.criteria.filter(c => c.got).map(c => `<li>${esc(t(`rb.${c.id}`))} <b>+${c.pts.toFixed(1)}</b></li>`).join('')}</ul>`
    : `<p class="muted small">${esc(t('wr.noneAchieved'))}</p>`}
      </div>
      <div class="wp-bd-col is-unmet">
        <h4>${icon('target')} ${esc(t('wr.unmet'))}</h4>
        ${unmet.length || penalties.length || sc.errPenalty > 0
    ? `<ul>${unmet.map(c => `<li>${esc(t(`rb.${c.id}`))} <b>-${c.pts.toFixed(1)}</b></li>`).join('')}${penalties.map(p => `<li>${esc(t(`rb.pen.${p.id}`))} <b>-${p.pts.toFixed(1)}</b></li>`).join('')}${sc.errPenalty > 0 ? `<li>${esc(t('rb.errors'))} <b>-${sc.errPenalty.toFixed(1)}</b></li>` : ''}</ul>`
    : `<p class="muted small">${esc(t('wr.allAchieved'))}</p>`}
      </div>
    </div>`;
}

export function renderSamplesHtml(wp) {
  return wp.samples.map(s => `
    <div class="sample-box">
      <div class="sample-name">${esc(s.name)}</div>
      <p>${esc(s.text)}</p>
    </div>`).join('');
}

// Read-only review of a stored paragraph attempt (history modal).
export function renderParagraphReview(container, par) {
  if (!container || !par) return;
  const wp = WPROMPTS.find(w => w.id === par.promptId);
  const a = analyzeText(par.text);
  const sc = scoreRubric({ picks: par.picks, linkPick: par.linkPick, errors: par.errors, analysis: a });
  container.innerHTML = `
    <div class="report-card">
      <div class="panel-head"><h3 class="panel-title">${icon('pen-line')} ${esc(par.promptTitle || wp?.title || '')}</h3>
        <span class="badge badge-score badge-lg">${sc.earned.toFixed(1)} / 1.0${esc(t('common.pts'))}</span></div>
      <div class="wp-meta-row">${paragraphMetaChips(a)}</div>
      <div class="passage-box wp-review-text">${esc(par.text) || `<em>${esc(t('common.unanswered'))}</em>`}</div>
      ${par.sampleIdx >= 0 && wp?.samples[par.sampleIdx] ? `<div class="wp-meta-row"><span class="badge badge-unit">${esc(t('wr.sampleChosen', { n: par.sampleIdx + 1 }))}</span></div>` : ''}
      ${renderParagraphBreakdown(sc)}
      <div id="wpReviewRubric"></div>
      ${wp ? `<h4 class="section-title">${esc(t('wr.samplesTitle'))}</h4>${renderSamplesHtml(wp)}` : ''}
    </div>`;
  renderRubricPanel(container.querySelector('#wpReviewRubric'), {
    text: par.text, picks: par.picks, linkPick: par.linkPick, errors: par.errors, locked: true, readonly: true,
    sample: par.sampleIdx >= 0 ? (wp?.samples[par.sampleIdx]?.text || '') : ''
  });
}

function paragraphMetaChips(a) {
  const wcCls = a.inRange ? 'ok' : (a.words === 0 ? '' : 'warn');
  return `
    <span class="chip ${wcCls}">${esc(t('wr.wordCount'))} <b>${a.words}</b> / ${WRITING_LIMITS.min}–${WRITING_LIMITS.max}</span>
    <span class="chip">${esc(t('wr.sentences'))} <b>${a.sentences}</b></span>
    <span class="chip ${a.paragraphs > 1 ? 'warn' : ''}">${esc(t('wr.paragraphs'))} <b>${a.paragraphs}</b></span>
    <span class="chip">${esc(t('wr.linkers'))} <b>${a.linkers.length}</b></span>`;
}

// ---------------------------------------------------------------------------
// Sentence rewrite (unchanged grading logic)
// ---------------------------------------------------------------------------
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
      if (state.rwSub) result = gradeRewrite(q, val).status;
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
      const g = gradeRewrite(q, val);
      cls += g.status === 'unanswered' ? ' unanswered-card' : (g.status === 'correct' ? ' correct' : (g.status === 'partial' ? ' partial' : ' incorrect'));
      const head = g.status === 'correct' ? t('common.correct')
        : (g.status === 'unanswered' ? t('common.unanswered')
          : (g.status === 'partial' ? `${t('common.partial', { pct: Math.round(g.credit * 100) })} — ${t('wr.partialHint')}` : t('wr.rewriteNotMatch')));
      fb = `<div class="q-feedback"><div class="${g.status === 'correct' ? 'fb-ok' : (g.status === 'unanswered' ? 'fb-blank' : (g.status === 'partial' ? 'fb-partial' : 'fb-bad'))}">${esc(head)}</div><div><strong>${esc(t('wr.rewriteStandard'))}</strong> ${esc(q.prefix)} ${esc(q.answer)}</div><div class="muted">${esc(q.explanation)}</div></div>`;
    }
    return `
      <div class="${cls}" id="rw_card_${esc(q.id)}" data-qkey="${esc(q.id)}">
        <div class="q-head">
          <div class="q-head-main"><span class="q-num">${idx + 1}</span><div class="q-prompt">${esc(q.original)}</div></div>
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

// ---------------------------------------------------------------------------
// Paragraph studio
// ---------------------------------------------------------------------------
const currentPrompt = () => WPROMPTS[state.wpIdx];
const resultFor = id => (state.wpResults[id] ||= { submitted: false, picks: {}, linkPick: false, errors: 0, historyId: null, rated: false, sampleIdx: null });
const chosenSample = (wp, res) => (Number.isInteger(res.sampleIdx) ? wp.samples[res.sampleIdx] : null);

function stopWpTimer() {
  clearInterval(state.wpTimer);
  state.wpTimer = null;
  state.wpTimerRunning = false;
}

function wpDurationSec() {
  return (Number(document.getElementById('wpTimerSel')?.value) || 0) * 60;
}

function renderWpTimer() {
  const el = document.getElementById('wpTimer');
  const btn = document.getElementById('wpTimerBtn');
  if (!el || !btn) return;
  const unlimited = wpDurationSec() === 0;
  const res = resultFor(currentPrompt().id);
  const shown = unlimited ? state.wpElapsedSec : state.wpTimerSec;
  el.textContent = `${fmtTime(shown)}`;
  el.classList.toggle('warning', !unlimited && state.wpTimerRunning && state.wpTimerSec <= 60);
  el.classList.toggle('running', state.wpTimerRunning);
  btn.disabled = res.submitted;
  btn.innerHTML = state.wpTimerRunning ? `${icon('pause')} ${esc(t('wr.timerPause'))}` : `${icon('play')} ${esc(state.wpTimerStarted ? t('wr.timerResume') : t('wr.timerStart'))}`;
}

function resetWpTimer() {
  stopWpTimer();
  state.wpTimerStarted = false;
  state.wpElapsedSec = 0;
  state.wpTimerSec = wpDurationSec();
  renderWpTimer();
}

function startWpTimer() {
  if (state.wpTimerRunning) return;
  state.wpTimerRunning = true;
  state.wpTimerStarted = true;
  const unlimited = wpDurationSec() === 0;
  let last = Date.now();
  state.wpTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.round((now - last) / 1000);
    if (dt < 1) return;
    last = now;
    if (unlimited) state.wpElapsedSec += dt;
    else state.wpTimerSec = Math.max(0, state.wpTimerSec - dt);
    renderWpTimer();
    if (!unlimited && state.wpTimerSec <= 0) {
      stopWpTimer();
      toast(t('wr.timeUp'));
      submitParagraph(true);
    }
  }, 500);
  renderWpTimer();
}

function updateWpMetrics() {
  const ta = document.getElementById('wpTextarea');
  if (!ta) return null;
  const a = analyzeText(ta.value);
  document.getElementById('wpMetrics').innerHTML = paragraphMetaChips(a);

  // Word meter with target zone
  const maxScale = 190;
  const pct = Math.min(100, (a.words / maxScale) * 100);
  const meter = document.getElementById('wpMeterFill');
  meter.style.width = `${pct}%`;
  meter.className = `wp-meter-fill ${a.words === 0 ? '' : (a.inRange ? 'ok' : (a.tooLong ? 'over' : 'under'))}`;
  const warn = document.getElementById('wpWarn');
  if (a.words === 0) warn.className = 'wp-warn hidden';
  else if (a.tooShort) { warn.className = 'wp-warn warn'; warn.innerHTML = `${icon('triangle-alert')} ${esc(t('wr.warnShort', { n: WRITING_LIMITS.min - a.words }))}`; }
  else if (a.tooLong) { warn.className = 'wp-warn warn'; warn.innerHTML = `${icon('triangle-alert')} ${esc(t('wr.warnLong', { n: a.words - WRITING_LIMITS.max }))}`; }
  else { warn.className = 'wp-warn ok'; warn.innerHTML = `${icon('circle-check')} ${esc(t('wr.warnOk'))}`; }

  // Live checklist (hints only)
  const items = [
    { ok: a.inRange, label: t('wr.chk.words', { min: WRITING_LIMITS.min, max: WRITING_LIMITS.max }) },
    { ok: a.paragraphs === 1, label: t('wr.chk.onePara') },
    { ok: a.sentences >= 6, label: t('wr.chk.sentences') },
    { ok: a.linkers.length >= 3, label: t('wr.chk.linkers') },
    { ok: a.sequenceCount >= 3, label: t('wr.chk.sequence') },
    { ok: a.reasonCount >= 3, label: t('wr.chk.reasons') },
    { ok: a.adviceCount >= 1, label: t('wr.chk.advice') },
    { ok: a.hasConclusionMarker, label: t('wr.chk.conclusion') }
  ];
  document.getElementById('wpChecklist').innerHTML = items.map(i => `<li class="${i.ok ? 'ok' : ''}">${i.ok ? icon('circle-check') : icon('circle-x')}<span>${esc(i.label)}</span></li>`).join('');
  document.getElementById('wpLinkerChips').innerHTML = a.linkers.map(l => `<span class="badge badge-unit">${esc(l)}</span>`).join('');
  return a;
}

const flashSaveState = (msg) => {
  const el = document.getElementById('wpSaveState');
  if (el) el.textContent = msg;
};

function persistDraftNow() {
  const ta = document.getElementById('wpTextarea');
  if (!ta) return;
  const wp = currentPrompt();
  if ((state.wpDrafts[wp.id] || '') === ta.value) return;
  state.wpDrafts[wp.id] = ta.value;
  if (saveDrafts()) flashSaveState(`${t('wr.autosaved')} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`);
}
const persistDraftDebounced = debounce(persistDraftNow, 500);

export function flushWritingDraft() {
  if (state.tab === 'writing' && state.wrSub === 'paragraph') persistDraftNow();
}

function currentParagraphPayload() {
  const wp = currentPrompt();
  const res = resultFor(wp.id);
  return {
    promptId: wp.id,
    promptTitle: wp.title,
    text: document.getElementById('wpTextarea').value,
    picks: { ...res.picks },
    linkPick: res.linkPick,
    errors: res.errors,
    rated: res.rated,
    sampleIdx: Number.isInteger(res.sampleIdx) ? res.sampleIdx : -1
  };
}

function saveParagraphResult() {
  const wp = currentPrompt();
  const res = resultFor(wp.id);
  const par = currentParagraphPayload();
  const a = analyzeText(par.text);
  const sc = scoreRubric({ picks: par.picks, linkPick: par.linkPick, errors: par.errors, analysis: a });
  par.earned = sc.earned;
  par.max = 1;
  par.rated = true;
  res.rated = true;
  const patch = {
    title: t('wr.historyTitle', { title: wp.title.replace(/^Đề \d+:\s*/, '').slice(0, 70) }),
    correct: sc.gotCount,
    total: sc.totalCount,
    score10: Math.round(sc.earned * 100) / 10,
    accuracy: Math.round(sc.earned * 100),
    time: new Date().toLocaleString(state.lang === 'en' ? 'en-GB' : 'vi-VN'),
    paragraph: par
  };
  if (res.historyId && updateHistoryEntry(res.historyId, patch)) return sc;
  const entry = { skill: 'Writing', markedIds: [], ...patch };
  saveHistory(entry);
  res.historyId = entry.id;
  return sc;
}

function renderParagraphResult() {
  const wp = currentPrompt();
  const res = resultFor(wp.id);
  const host = document.getElementById('wpResultHost');
  const rubricHost = document.getElementById('wpRubricHost');
  const samples = document.getElementById('wpSamplesContainer');
  const ta = document.getElementById('wpTextarea');

  ta.readOnly = res.submitted || !Number.isInteger(res.sampleIdx);
  renderSamplePicker();
  renderAiBar();
  document.getElementById('wpSubmitBtn').classList.toggle('hidden', res.submitted);
  document.getElementById('wpEditBtn').classList.toggle('hidden', !res.submitted);
  document.getElementById('wpClearBtn').disabled = res.submitted;
  document.getElementById('wpSaveBtn').disabled = res.submitted;

  const a = analyzeText(ta.value);
  const smp = chosenSample(wp, res);
  const sc = renderRubricPanel(rubricHost, {
    sample: smp ? smp.text : '',
    text: ta.value, picks: res.picks, linkPick: res.linkPick, errors: res.errors, locked: res.submitted,
    onChange: ({ picks, linkPick, errors }) => {
      res.picks = picks; res.linkPick = linkPick; res.errors = errors;
      if (res.rated) saveParagraphResult();
      renderParagraphResult();
    }
  });

  if (!res.submitted) {
    host.innerHTML = '';
    samples.innerHTML = `<div class="locked-box">${icon('lock')}<span>${esc(t('wr.samplesLocked'))}</span></div>`;
    return;
  }

  const fid = smp ? sampleMatch(smp.text, ta.value).fidelity : 0;
  host.innerHTML = `
    <div class="result-box wp-result">
      <div class="score-circle"><strong>${sc.earned.toFixed(1)}</strong><span>/ 1.0${esc(t('common.pts'))}</span></div>
      <div class="result-text">
        <h3>${esc(t('wr.submittedTitle'))}</h3>
        <p class="muted small">${esc(res.rated ? t('wr.ratedNote') : t('wr.selfRateNote'))}</p>
        <div class="wp-meta-row">${paragraphMetaChips(a)}${smp ? `<span class="chip">${esc(t('wr.sampleChosen', { n: res.sampleIdx + 1 }))}</span><span class="chip ${fid >= SAMPLE_MATCH_OK ? 'ok' : 'warn'}">${esc(t('wr.fidelity'))} <b>${Math.round(fid * 100)}%</b></span>` : ''}</div>
        <div class="result-actions">
          <button type="button" class="btn btn-primary btn-sm" id="wpFinishBtn">${icon('save')} ${esc(res.rated ? t('wr.updateResult') : t('wr.saveResult'))}</button>
        </div>
      </div>
    </div>
    ${renderParagraphBreakdown(sc)}`;
  host.querySelector('#wpFinishBtn')?.addEventListener('click', () => {
    saveParagraphResult();
    toast(t('wr.resultSaved'));
    renderParagraphResult();
  });
  samples.innerHTML = renderSamplesHtml(wp);
}

function renderSamplePicker() {
  const host = document.getElementById('wpSamplePicker');
  if (!host) return;
  const wp = currentPrompt();
  const res = resultFor(wp.id);
  const chosen = chosenSample(wp, res);
  host.innerHTML = `
    <div class="sample-picker" role="radiogroup" aria-label="${esc(t('wr.pickSampleTitle'))}">
      <div class="sample-picker-head"><strong>${esc(t('wr.pickSampleTitle'))}</strong><span class="muted small">${esc(t('wr.pickSampleHint'))}</span></div>
      <div class="sample-picker-opts">
        ${wp.samples.map((sm, i) => `<button type="button" role="radio" aria-checked="${res.sampleIdx === i}" class="sample-opt ${res.sampleIdx === i ? 'active' : ''}" data-si="${i}" ${res.submitted ? 'disabled' : ''}>${icon(res.sampleIdx === i ? 'circle-check' : 'file-text')}<span>${esc(t('wr.sampleN', { n: i + 1 }))}</span></button>`).join('')}
      </div>
      ${chosen ? `<div class="sample-box is-chosen"><div class="sample-name">${esc(t('wr.sampleChosen', { n: res.sampleIdx + 1 }))}</div><p>${esc(chosen.text)}</p></div>` : `<div class="locked-box">${icon('lock')}<span>${esc(t('wr.pickSampleWarn'))}</span></div>`}
    </div>`;
  host.querySelectorAll('.sample-opt').forEach(b => b.addEventListener('click', () => {
    if (res.submitted) return;
    res.sampleIdx = Number(b.dataset.si);
    renderParagraphResult();
    updateWpMetrics();
    if (!document.getElementById('wpTextarea').value) document.getElementById('wpTextarea').focus();
  }));
}

function submitParagraph(isAuto = false) {
  const wp = currentPrompt();
  const res = resultFor(wp.id);
  if (res.submitted) return;
  const ta = document.getElementById('wpTextarea');
  if (!isAuto && !Number.isInteger(res.sampleIdx)) { toast(t('wr.pickSampleWarn')); return; }
  if (!ta.value.trim() && !isAuto) { toast(t('wr.emptyWarn')); return; }
  persistDraftNow();
  stopWpTimer();
  res.submitted = true;
  res.picks = {};
  const smp = chosenSample(wp, res);
  if (smp) {
    const m = sampleMatch(smp.text, ta.value);
    RUBRIC_CRITERIA.forEach(c => { if ((m.cov[c.id] || 0) >= SAMPLE_MATCH_OK) res.picks[c.id] = true; });
  }
  res.linkPick = false;
  res.errors = 0;
  res.rated = false;
  res.historyId = null;
  renderWpTimer();
  renderParagraphResult();
  document.getElementById('wpResultHost')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function renderParagraphStudio() {
  const tabs = document.getElementById('wpPromptTabs');
  tabs.innerHTML = WPROMPTS.map((w, i) => `<button type="button" class="subtab ${state.wpIdx === i ? 'active' : ''}" data-wi="${i}">${esc(w.title)}</button>`).join('');
  tabs.querySelectorAll('.subtab').forEach(b => b.addEventListener('click', () => {
    persistDraftNow();
    state.wpIdx = Number(b.dataset.wi);
    resetWpTimer();
    renderParagraphStudio();
  }));
  const wp = currentPrompt();
  document.getElementById('wpTitle').textContent = wp.title;
  document.getElementById('wpDesc').textContent = wp.prompt;
  const ta = document.getElementById('wpTextarea');
  // Do not clobber text the learner is typing when only the language / theme changed.
  if (ta.dataset.promptId !== wp.id) {
    ta.value = state.wpDrafts[wp.id] || '';
    ta.dataset.promptId = wp.id;
  }
  flashSaveState(state.wpDrafts[wp.id] ? t('wr.draftLoaded') : '');
  updateWpMetrics();
  renderWpTimer();
  renderParagraphResult();
}

export function initWritingModule() {
  document.querySelectorAll('#writingSubtabs .subtab').forEach(b => b.addEventListener('click', () => {
    persistDraftNow();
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
      const g = gradeRewrite(q, val);
      c += g.credit;
      if (!g.ok) {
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
    c = roundScore(c);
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
    rb.innerHTML = `<div class="result-box"><div class="score-circle"><strong>${sc.toFixed(1)}</strong><span>/ 10${esc(t('common.pts'))}</span></div><div><h3>${esc(t('wr.rewriteDone'))}</h3><p class="muted small">${esc(t('listen.doneDesc', { c, tot, acc }))}</p></div></div>`;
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

  // Paragraph studio
  const ta = document.getElementById('wpTextarea');
  ta.addEventListener('input', () => {
    updateWpMetrics();
    persistDraftDebounced();
    flashSaveState(t('wr.saving'));
    if (!state.wpTimerStarted && !state.wpTimerRunning && ta.value.length === 1) startWpTimer();
  });
  ta.addEventListener('blur', persistDraftNow);
  window.addEventListener('beforeunload', persistDraftNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persistDraftNow(); });

  document.getElementById('wpSaveBtn').addEventListener('click', () => {
    persistDraftNow();
    state.wpDrafts[currentPrompt().id] = ta.value;
    saveDrafts();
    toast(t('wr.draftSaved'));
  });
  document.getElementById('wpClearBtn').addEventListener('click', () => {
    ta.value = '';
    state.wpDrafts[currentPrompt().id] = '';
    saveDrafts();
    updateWpMetrics();
    flashSaveState('');
  });
  document.getElementById('wpSubmitBtn').addEventListener('click', () => submitParagraph(false));
  document.getElementById('wpEditBtn').addEventListener('click', () => {
    const res = resultFor(currentPrompt().id);
    res.submitted = false;
    res.picks = {};
    res.linkPick = false;
    res.errors = 0;
    renderParagraphResult();
    ta.focus();
  });
  document.getElementById('wpTimerSel').addEventListener('change', resetWpTimer);
  document.getElementById('wpTimerBtn').addEventListener('click', () => {
    if (state.wpTimerRunning) { stopWpTimer(); renderWpTimer(); } else startWpTimer();
  });
  document.getElementById('wpTimerResetBtn').addEventListener('click', resetWpTimer);
  resetWpTimer();
}


// ---------------------------------------------------------------------------
// Google AI (Gemini) Paragraph Grading UI (token stored strictly in localStorage)
// ---------------------------------------------------------------------------
const lastAiFeedback = {};

function renderAiBar() {
  const bar = document.getElementById('wpAiBar');
  const fbHost = document.getElementById('wpAiFeedbackHost');
  if (!bar) return;
  const wp = currentPrompt();
  const res = resultFor(wp.id);
  const hasKey = Boolean(getGeminiKey());
  if (fbHost) fbHost.innerHTML = renderAiFeedbackHtml(lastAiFeedback[wp.id] || null);
  bar.innerHTML = `
    <span class="ai-status-pill ${hasKey ? 'ok' : 'off'}">${icon(hasKey ? 'shield-check' : 'lock')} ${esc(hasKey ? t('ai.hasKey') : t('ai.noKey'))}</span>
    <div class="ai-bar-actions">
      <button type="button" class="btn btn-outline btn-sm" id="wpAiTokenBtn">${icon('settings')} ${esc(t('ai.tokenBtn'))}</button>
      <button type="button" class="btn btn-primary btn-sm" id="wpAiGradeBtn">${icon('sparkles')} ${esc(t('ai.gradeBtn'))}</button>
    </div>`;

  bar.querySelector('#wpAiTokenBtn')?.addEventListener('click', () => {
    openAiTokenModal(() => renderAiBar());
  });
  bar.querySelector('#wpAiGradeBtn')?.addEventListener('click', async () => {
    if (!getGeminiKey()) {
      openAiTokenModal(() => renderAiBar());
      return;
    }
    const ta = document.getElementById('wpTextarea');
    const text = (ta?.value || '').trim();
    if (!text) { toast('Hãy viết đoạn văn trước khi chấm bằng AI.'); return; }
    const btn = bar.querySelector('#wpAiGradeBtn');
    const prevHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `${icon('sparkles')} ${esc(t('ai.grading'))}`;
    try {
      const a = analyzeText(text);
      const smp = chosenSample(wp, res);
      const aiRes = await gradeParagraphWithGemini({
        promptTitle: wp.title,
        promptDesc: wp.prompt || wp.desc || '',
        userText: text,
        sampleText: smp ? smp.text : '',
        wordCount: a.words
      });
      lastAiFeedback[wp.id] = aiRes;
      res.submitted = true;
      res.picks = aiRes.picks;
      res.linkPick = aiRes.linkPick;
      res.errors = aiRes.errors;
      res.rated = true;
      if (fbHost) fbHost.innerHTML = renderAiFeedbackHtml(aiRes);
      renderParagraphResult();
      toast(t('ai.doneToast'));
    } catch (err) {
      toast(err.message || 'Lỗi khi chấm bằng AI.');
    } finally {
      btn.disabled = false;
      btn.innerHTML = prevHtml;
    }
  });
}
