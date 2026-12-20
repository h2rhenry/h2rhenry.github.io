// ==================== LISTENING MODULE (UNITS 1–5) ====================
import { state, TYPE_LABELS } from './config.js';
import { UNITS, LISTEN_PASSAGES, AUDIO_FILES } from './data.js';
import { saveHistory } from './storage.js';
import { esc, fmtTime, gradeListenQ, isValueAnswered, toast, highlightCue, roundScore } from './utils.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { renderQuestionNavigator, renderMarkButton, applyMarkedFilterToCards } from './question-navigator.js';
import { recordMistake } from './mistake-notebook.js';

let audioEl, playPauseBtn, seekSlider, curTimeEl, totTimeEl, replayBtn, playCounterEl;
let onDrawerUpdateCb = null;

export function stopMainAudio() {
  if (!audioEl) return;
  audioEl.pause();
  audioEl.currentTime = 0;
  state.lSessionActive = false;
  updatePlayerUI();
}

export function updatePlayerUI() {
  if (!audioEl) return;
  const playing = !audioEl.paused && !audioEl.ended;
  playPauseBtn.innerHTML = icon(playing ? 'pause' : 'play');
  curTimeEl.textContent = fmtTime(audioEl.currentTime);
  if (audioEl.duration > 0) {
    seekSlider.max = audioEl.duration;
    seekSlider.value = audioEl.currentTime;
    totTimeEl.textContent = fmtTime(audioEl.duration);
  }
  if (state.lMode === 'exam' && !state.lSub) {
    seekSlider.disabled = true;
    const rem = Math.max(0, state.lMaxPlays - state.lPlaysUsed);
    playPauseBtn.disabled = rem === 0 && !state.lSessionActive;
    replayBtn.disabled = rem === 0;
    playCounterEl.textContent = state.lSessionActive
      ? t('listen.playingTurn', { used: state.lPlaysUsed, max: state.lMaxPlays })
      : (rem === 0
        ? t('listen.playsOut', { used: state.lPlaysUsed, max: state.lMaxPlays })
        : t('listen.playsLeft', { rem, max: state.lMaxPlays }));
    playCounterEl.classList.toggle('depleted', rem === 0 && !state.lSessionActive);
  } else {
    seekSlider.disabled = false;
    playPauseBtn.disabled = false;
    replayBtn.disabled = false;
    playCounterEl.textContent = state.lPlaysCount > 0 ? t('listen.practiceCount', { n: state.lPlaysCount }) : t('listen.unlimited');
    playCounterEl.classList.remove('depleted');
  }
}

function tryPlayMain() {
  if (state.lMode === 'exam' && !state.lSub && !state.lSessionActive) {
    if (state.lPlaysUsed >= state.lMaxPlays) {
      toast(t('listen.noPlaysToast'));
      return;
    }
    state.lPlaysUsed += 1;
    state.lSessionActive = true;
    audioEl.currentTime = 0;
  }
  if (!(state.lMode === 'exam' && !state.lSub) && (audioEl.currentTime < 0.3 || audioEl.ended)) state.lPlaysCount += 1;
  audioEl.play().catch(() => toast(t('listen.audioError')));
  updatePlayerUI();
}

export function renderListenBank() {
  const strip = document.getElementById('unitStrip');
  if (!strip) return;
  const uBtns = [{ id: 0, label: t('listen.allUnits') }].concat(UNITS.map(u => ({ id: u.id, label: `${u.code}: ${u.title}` })));
  strip.innerHTML = uBtns.map(b => `<button type="button" class="unit-btn ${state.lUnit === b.id ? 'active' : ''}" data-u="${b.id}">${esc(b.label)}</button>`).join('');
  strip.querySelectorAll('.unit-btn').forEach(b => b.addEventListener('click', () => {
    state.lUnit = Number(b.dataset.u);
    renderListenBank();
  }));

  const q = state.lSearch.trim().toLowerCase();
  const list = LISTEN_PASSAGES.filter(p =>
    (state.lUnit === 0 || p.unit === state.lUnit) &&
    (state.lLevel === 'All' || p.level === state.lLevel) &&
    (!q || `${p.title} ${p.topic} ${p.description}`.toLowerCase().includes(q))
  );
  const grid = document.getElementById('listenGrid');
  grid.innerHTML = list.map(p => {
    const cls = p.level === 'Easy' ? 'badge-easy' : (p.level === 'Medium' ? 'badge-medium' : 'badge-hard');
    return `
      <article class="card">
        <div class="badges"><span class="badge badge-unit">Unit ${p.unit}</span><span class="badge ${cls}">${p.level}</span><span class="badge badge-tts">${esc(t('listen.src.tts'))}</span></div>
        <h4>${esc(p.title)}</h4>
        <p class="card-desc">${esc(p.description)}</p>
        <div class="card-meta"><span>${icon('timer')} ${p.durationLabel}</span><span>${icon('list-checks')} ${p.questions.length} ${esc(t('common.questions'))}</span><span>${icon('volume-2')} ${esc(p.format)}</span></div>
        <div class="card-actions">
          <button type="button" class="btn btn-soft btn-sm l-open" data-id="${p.id}" data-mode="practice">${icon('headphones')} Practice</button>
          <button type="button" class="btn btn-primary btn-sm l-open" data-id="${p.id}" data-mode="exam">${icon('clipboard-check')} Exam</button>
        </div>
      </article>`;
  }).join('') || `<div class="panel">${esc(t('listen.empty'))}</div>`;

  grid.querySelectorAll('.l-open').forEach(b => b.addEventListener('click', () => openListening(b.dataset.id, b.dataset.mode)));
}

export function openListening(id, mode) {
  const p = LISTEN_PASSAGES.find(x => x.id === id);
  if (!p) return;
  stopMainAudio();
  clearInterval(state.lTimer);

  state.lId = p.id;
  state.lMode = mode;
  state.lSub = false;
  state.lTrVis = false;
  state.lCue = '';
  state.lAns = {};
  state.lMarked = new Set();
  state.lFilterMarked = false;
  state.lPlaysUsed = 0;
  state.lPlaysCount = 0;
  state.lSessionActive = false;

  audioEl.src = AUDIO_FILES[p.id];
  audioEl.playbackRate = 1;
  document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', b.dataset.rate === '1'));
  audioEl.load();
  totTimeEl.textContent = p.durationLabel;
  curTimeEl.textContent = '0:00';
  seekSlider.value = 0;

  document.getElementById('listen-bank-view').classList.add('hidden');
  document.getElementById('listen-workspace-view').classList.remove('hidden');
  document.getElementById('listenResultBox').classList.add('hidden');
  document.getElementById('listenSubmitBtn').disabled = false;

  syncListenHeaderUI(p);
  if (mode === 'exam') {
    document.getElementById('cfgPlays').value = String(state.lMaxPlays);
    document.getElementById('cfgMins').value = String(p.examMinutes || 5);
    startListenTimer(p.examMinutes || 5);
  } else {
    document.getElementById('listenTimer').classList.add('hidden');
  }

  renderListenTranscript();
  renderListenQuestions();
  updatePlayerUI();
  if (onDrawerUpdateCb) onDrawerUpdateCb();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function syncListenHeaderUI(p = LISTEN_PASSAGES.find(x => x.id === state.lId)) {
  if (!p) return;
  const badge = document.getElementById('listenModeBadge');
  const swBtn = document.getElementById('listenSwitchModeBtn');
  const cfgRow = document.getElementById('examCfgRow');
  if (state.lMode === 'exam') {
    badge.textContent = t('listen.modeExam');
    badge.className = 'badge badge-hard';
    swBtn.textContent = t('listen.toPractice');
    cfgRow.classList.remove('hidden');
  } else {
    badge.textContent = t('listen.modePractice');
    badge.className = 'badge badge-unit';
    swBtn.textContent = t('listen.toExam');
    cfgRow.classList.add('hidden');
  }
  document.getElementById('wsBadges').innerHTML = `<span class="badge badge-unit">Unit ${p.unit}</span><span class="badge badge-tts">${p.level}</span><span class="badge badge-tts">${esc(t('listen.src.tts'))}</span>`;
  document.getElementById('wsTitle').textContent = p.title;
  document.getElementById('wsDesc').textContent = p.description;
}

export function startListenTimer(mins) {
  clearInterval(state.lTimer);
  state.lSec = mins * 60;
  const el = document.getElementById('listenTimer');
  el.classList.remove('hidden', 'warning');
  const tick = () => {
    el.innerHTML = `${icon('timer')} ${fmtTime(state.lSec)}`;
    el.classList.toggle('warning', state.lSec <= 60);
    if (state.lSec <= 0) {
      clearInterval(state.lTimer);
      if (!state.lSub) {
        toast(t('listen.timeUp'));
        submitListening();
      }
      return;
    }
    state.lSec -= 1;
  };
  tick();
  state.lTimer = setInterval(tick, 1000);
}

export function renderListenTranscript() {
  const p = LISTEN_PASSAGES.find(x => x.id === state.lId);
  if (!p) return;
  const btn = document.getElementById('listenTranscriptBtn');
  const trBadge = document.getElementById('trBadge');
  const trNote = document.getElementById('trNote');
  const trBody = document.getElementById('trBody');
  const locked = state.lMode === 'exam' && !state.lSub;
  btn.disabled = locked;
  if (locked) {
    btn.textContent = t('listen.lockedTr');
    trBadge.textContent = t('listen.trLockedBadge');
    trNote.classList.remove('hidden');
    trBody.classList.add('hidden');
    return;
  }
  btn.textContent = state.lTrVis ? t('listen.hideTr') : t('listen.showTr');
  trBadge.textContent = state.lTrVis ? t('listen.trVisible') : t('listen.trHidden');
  trNote.classList.toggle('hidden', state.lTrVis);
  trBody.classList.toggle('hidden', !state.lTrVis);
  if (state.lTrVis) {
    const html = highlightCue(p.transcript, state.lCue);
    trBody.innerHTML = html;
  }
}

export function renderListenNav() {
  const p = LISTEN_PASSAGES.find(x => x.id === state.lId);
  if (!p) return;
  const navEl = document.getElementById('listenQNav');
  const items = p.questions.map((q, idx) => {
    const val = state.lAns[q.id];
    const answered = isValueAnswered(val, q.type);
    let result = null;
    if (state.lSub) {
      result = gradeListenQ(q, val).status;
    }
    return {
      key: q.id,
      label: String(idx + 1),
      domId: `lq_card_${q.id}`,
      answered,
      marked: state.lMarked.has(q.id),
      result
    };
  });
  renderQuestionNavigator(navEl, {
    groups: [{ items }],
    filterMarked: state.lFilterMarked,
    submitted: state.lSub,
    onToggleFilter: onlyMarked => {
      state.lFilterMarked = onlyMarked;
      renderListenNav();
      applyMarkedFilterToCards(document.getElementById('listenQuestions'), state.lMarked, state.lFilterMarked);
    }
  });
}

export function renderListenQuestions() {
  const p = LISTEN_PASSAGES.find(x => x.id === state.lId);
  if (!p) return;
  const box = document.getElementById('listenQuestions');
  const dis = state.lSub ? 'disabled' : '';

  box.innerHTML = p.questions.map((q, idx) => {
    const val = state.lAns[q.id];
    const isMarked = state.lMarked.has(q.id);
    let body = '';
    if (q.type === 'mcq') {
      body = `<div class="opt-list">${q.options.map((o, i) => `<label class="opt-label ${val === i ? 'selected' : ''}"><input type="radio" name="lq_${q.id}" value="${i}" ${val === i ? 'checked' : ''} ${dis} data-qid="${q.id}" data-qt="mcq" /><span><strong>${String.fromCharCode(65 + i)}.</strong> ${esc(o)}</span></label>`).join('')}</div>`;
    } else if (q.type === 'tf') {
      body = `<div class="tf-row">${['True', 'False'].map(c => `<label class="opt-label ${val === c ? 'selected' : ''}"><input type="radio" name="lq_${q.id}" value="${c}" ${val === c ? 'checked' : ''} ${dis} data-qid="${q.id}" data-qt="tf" /><span>${c}</span></label>`).join('')}</div>`;
    } else if (q.type === 'match') {
      const m = val && typeof val === 'object' ? val : {};
      body = q.items.map((it, mi) => `<div class="match-row"><div class="u-label">${esc(it.label)}</div><select class="match-select" ${dis} data-qid="${q.id}" data-mi="${mi}"><option value="">${esc(t('common.selectPlaceholder'))}</option>${q.choices.map(c => `<option value="${esc(c)}" ${m[mi] === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>`).join('');
    } else {
      body = `<input type="text" class="text-answer" placeholder="${esc(t('common.typeAnswer'))}" value="${esc(val || '')}" ${dis} data-qid="${q.id}" />`;
    }
    let fb = '', cls = `q-card${isMarked ? ' marked-card' : ''}`;
    if (state.lSub) {
      const ck = gradeListenQ(q, val);
      cls += ck.status === 'unanswered' ? ' unanswered-card' : (ck.status === 'correct' ? ' correct' : (ck.status === 'partial' ? ' partial' : ' incorrect'));
      const statusTxt = ck.status === 'unanswered'
        ? `${t('common.unanswered')} — ${t('common.answer')}: ${esc(ck.disp)}`
        : (ck.status === 'correct' ? t('common.correct')
          : (ck.status === 'partial'
            ? `${t('common.partial', { pct: Math.round(ck.credit * 100) })} — ${t('common.answer')}: ${esc(ck.disp)}`
            : `${t('common.incorrect')} — ${t('common.answer')}: ${esc(ck.disp)}`));
      fb = `<div class="q-feedback"><div class="${ck.status === 'correct' ? 'fb-ok' : (ck.status === 'unanswered' ? 'fb-blank' : (ck.status === 'partial' ? 'fb-partial' : 'fb-bad'))}">${statusTxt}</div><div>${esc(q.explanation)}</div>${q.cue ? `<button type="button" class="btn btn-soft btn-sm l-cue mt-xs" data-cue="${esc(q.cue)}">${esc(t('listen.viewCue'))}</button>` : ''}</div>`;
    }
    return `
      <div class="${cls}" id="lq_card_${esc(q.id)}" data-qkey="${esc(q.id)}">
        <div class="q-head">
          <div class="q-head-main"><span class="q-num">${idx + 1}</span><div class="q-prompt">${esc(q.prompt)}</div></div>
          <div class="q-head-actions">
            ${renderMarkButton(q.id, isMarked, state.lSub)}
            <span class="q-type-tag">${esc(TYPE_LABELS[q.type] || q.type)}</span>
          </div>
        </div>
        ${body}${fb}
      </div>`;
  }).join('');

  box.querySelectorAll('input[type="radio"]').forEach(el => el.addEventListener('change', () => {
    state.lAns[el.dataset.qid] = el.dataset.qt === 'mcq' ? Number(el.value) : el.value;
    el.closest('.q-card').querySelectorAll('.opt-label').forEach(l => l.classList.remove('selected'));
    el.closest('.opt-label').classList.add('selected');
    renderListenNav();
  }));
  box.querySelectorAll('input.text-answer').forEach(el => el.addEventListener('input', () => {
    state.lAns[el.dataset.qid] = el.value;
    renderListenNav();
  }));
  box.querySelectorAll('select.match-select').forEach(el => el.addEventListener('change', () => {
    if (!state.lAns[el.dataset.qid]) state.lAns[el.dataset.qid] = {};
    state.lAns[el.dataset.qid][Number(el.dataset.mi)] = el.value;
    renderListenNav();
  }));
  box.querySelectorAll('.mark-btn').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.markKey;
    if (state.lMarked.has(k)) state.lMarked.delete(k);
    else state.lMarked.add(k);
    btn.classList.toggle('active', state.lMarked.has(k));
    btn.textContent = state.lMarked.has(k) ? t('mark.remove') : t('mark.add');
    btn.setAttribute('aria-pressed', String(state.lMarked.has(k)));
    applyMarkedFilterToCards(box, state.lMarked, state.lFilterMarked);
    renderListenNav();
  }));
  box.querySelectorAll('.l-cue').forEach(el => el.addEventListener('click', () => {
    state.lTrVis = true;
    state.lCue = el.dataset.cue;
    renderListenTranscript();
  }));

  applyMarkedFilterToCards(box, state.lMarked, state.lFilterMarked);
  renderListenNav();
}

export function submitListening() {
  if (state.lSub) return;
  const p = LISTEN_PASSAGES.find(x => x.id === state.lId);
  if (!p) return;
  clearInterval(state.lTimer);
  state.lSub = true;
  state.lTrVis = true;

  let c = 0;
  p.questions.forEach(q => {
    const ck = gradeListenQ(q, state.lAns[q.id]);
    c += ck.credit;
    if (!ck.ok) {
      const retryData = q.type === 'mcq'
        ? { kind: 'mcq', options: q.options, answer: q.answer }
        : (q.type === 'tf'
          ? { kind: 'tf', answer: q.answer }
          : (q.type === 'match'
            ? { kind: 'match', items: q.items, choices: q.choices }
            : { kind: 'text', answer: q.answer, accepted: q.accepted || [q.answer] }));
      recordMistake({
        id: `Listening_${p.id}_${q.id}`,
        questionText: q.prompt,
        contextTitle: `Listening — ${p.title}`,
        skill: 'Listening',
        unit: `Unit ${p.unit}`,
        topic: p.topic,
        questionType: TYPE_LABELS[q.type] || q.type,
        userAnswer: ck.userDisp,
        correctAnswer: ck.disp,
        explanation: q.explanation,
        status: ck.answered ? 'wrong' : 'unanswered',
        retryData
      });
    }
  });

  c = roundScore(c);
  const tot = p.questions.length;
  const sc = Math.round((c / tot) * 100) / 10;
  const acc = Math.round((c / tot) * 100);
  saveHistory({
    skill: 'Listening',
    title: p.title,
    correct: c,
    total: tot,
    score10: sc,
    accuracy: acc,
    markedIds: Array.from(state.lMarked),
    time: new Date().toLocaleString(state.lang === 'en' ? 'en-GB' : 'vi-VN')
  });

  const rb = document.getElementById('listenResultBox');
  rb.classList.remove('hidden');
  rb.innerHTML = `<div class="result-box"><div class="score-circle"><strong>${sc.toFixed(1)}</strong><span>/ 10${esc(t('common.pts'))}</span></div><div><h3 class="u-title-l">${esc(t('listen.doneTitle'))}</h3><p class="sub-text">${esc(t('listen.doneDesc', { c, tot, acc }))}</p></div></div>`;
  document.getElementById('listenSubmitBtn').disabled = true;
  renderListenTranscript();
  renderListenQuestions();
  updatePlayerUI();
}

export function initListeningModule({ onBackToBank, onDrawerUpdate }) {
  onDrawerUpdateCb = onDrawerUpdate;
  audioEl = document.getElementById('audioEl');
  playPauseBtn = document.getElementById('playPauseBtn');
  seekSlider = document.getElementById('seekSlider');
  curTimeEl = document.getElementById('curTime');
  totTimeEl = document.getElementById('totTime');
  replayBtn = document.getElementById('replayBtn');
  playCounterEl = document.getElementById('playCounter');

  playPauseBtn.addEventListener('click', () => {
    if (!audioEl.paused && !audioEl.ended) { audioEl.pause(); updatePlayerUI(); }
    else tryPlayMain();
  });
  replayBtn.addEventListener('click', () => {
    if (state.lMode === 'exam' && !state.lSub) {
      if (state.lPlaysUsed >= state.lMaxPlays) { toast(t('listen.noPlaysToast')); return; }
      audioEl.pause(); audioEl.currentTime = 0; state.lSessionActive = false; tryPlayMain();
    } else { audioEl.currentTime = 0; tryPlayMain(); }
  });
  seekSlider.addEventListener('input', () => {
    if (state.lMode === 'exam' && !state.lSub) return;
    audioEl.currentTime = Number(seekSlider.value);
  });
  document.getElementById('volSlider').addEventListener('input', e => {
    audioEl.volume = Number(e.target.value);
    audioEl.muted = audioEl.volume === 0;
    document.getElementById('muteBtn').innerHTML = audioEl.muted ? icon('volume-x') : icon('volume-2');
  });
  document.getElementById('muteBtn').addEventListener('click', () => {
    audioEl.muted = !audioEl.muted;
    document.getElementById('muteBtn').innerHTML = audioEl.muted ? icon('volume-x') : icon('volume-2');
  });
  document.querySelectorAll('.speed-btn').forEach(b => b.addEventListener('click', () => {
    audioEl.playbackRate = Number(b.dataset.rate);
    document.querySelectorAll('.speed-btn').forEach(x => x.classList.toggle('active', x === b));
  }));
  audioEl.addEventListener('timeupdate', updatePlayerUI);
  audioEl.addEventListener('loadedmetadata', updatePlayerUI);
  audioEl.addEventListener('ended', () => { state.lSessionActive = false; updatePlayerUI(); });

  document.querySelectorAll('#diffPills .diff-pill').forEach(b => b.addEventListener('click', () => {
    state.lLevel = b.dataset.level;
    document.querySelectorAll('#diffPills .diff-pill').forEach(x => x.classList.toggle('active', x === b));
    renderListenBank();
  }));
  document.getElementById('listenSearch').addEventListener('input', e => {
    state.lSearch = e.target.value;
    renderListenBank();
  });
  document.getElementById('listenBackBtn').addEventListener('click', () => {
    stopMainAudio();
    clearInterval(state.lTimer);
    if (onBackToBank) onBackToBank();
  });
  document.getElementById('listenSwitchModeBtn').addEventListener('click', () => openListening(state.lId, state.lMode === 'practice' ? 'exam' : 'practice'));
  document.getElementById('applyCfgBtn').addEventListener('click', () => {
    state.lMaxPlays = Number(document.getElementById('cfgPlays').value) || 2;
    const mins = Number(document.getElementById('cfgMins').value) || 5;
    openListening(state.lId, 'exam');
    document.getElementById('cfgMins').value = String(mins);
    startListenTimer(mins);
    toast(t('listen.cfgApplied', { plays: state.lMaxPlays, mins }));
  });
  document.getElementById('listenSubmitBtn').addEventListener('click', submitListening);
  document.getElementById('listenTranscriptBtn').addEventListener('click', () => {
    if (state.lMode === 'exam' && !state.lSub) return;
    state.lTrVis = !state.lTrVis;
    renderListenTranscript();
  });
  document.getElementById('listenRetryBtn').addEventListener('click', () => openListening(state.lId, state.lMode));
}
