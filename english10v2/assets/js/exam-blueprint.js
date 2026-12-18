// ==================== C3 EXAM BLUEPRINT & WEIGHTED SCORING ENGINE ====================
import { DEFAULT_BLUEPRINT, state } from './config.js';
import { LISTEN_PASSAGES, READING_PASSAGES, ADS_DATA, CLOZE_DATA, ARR_DATA, REWRITE_DATA, UNITS } from './data.js';
import { saveBlueprint } from './storage.js';
import { esc, shuffle, roundScore, toast } from './utils.js';
import { t } from './i18n.js';

export function getBlueprintTotalMaxScore(bp = state.blueprint) {
  let sum = 0;
  if (bp.sections.listening.enabled) sum += Number(bp.sections.listening.maxScore) || 0;
  if (bp.sections.reading.enabled) sum += Number(bp.sections.reading.maxScore) || 0;
  if (bp.sections.uoe.enabled) sum += Number(bp.sections.uoe.maxScore) || 0;
  if (bp.sections.writing.enabled) sum += Number(bp.sections.writing.maxScore) || 0;
  return roundScore(sum);
}

export function validateBlueprint(bp = state.blueprint) {
  const errors = [];
  const totalMax = getBlueprintTotalMaxScore(bp);
  const anyEnabled = bp.sections.listening.enabled || bp.sections.reading.enabled || bp.sections.uoe.enabled || bp.sections.writing.enabled;

  if (!anyEnabled || totalMax <= 0) {
    errors.push(t('bp.invalidZero'));
  }
  if (!Number.isFinite(Number(bp.durationMinutes)) || Number(bp.durationMinutes) < 5 || Number(bp.durationMinutes) > 180) {
    errors.push('Duration must be between 5 and 180 minutes.');
  }

  // Check listening availability
  if (bp.sections.listening.enabled) {
    const cands = getFilteredListeningPassages(bp);
    if (!cands.length) {
      errors.push(t('bp.invalidBank') + ' (Listening)');
    }
  }
  if (bp.sections.reading.enabled) {
    const count = Number(bp.sections.reading.count) || 0;
    const maxR = Math.max(...READING_PASSAGES.map(r => r.questions.length));
    if (count < 1 || count > maxR) errors.push(t('bp.invalidBank') + ` (Reading max ${maxR})`);
  }
  if (bp.sections.uoe.enabled) {
    const u = bp.sections.uoe;
    const arrCnt = Number(u.arrangeCount) || 0;
    if (!u.includeAds && !u.includeCloze && arrCnt <= 0) {
      errors.push(t('bp.invalidBank') + ' (Use of English)');
    }
    if (arrCnt > ARR_DATA.length) errors.push(t('bp.invalidBank') + ` (Arrange max ${ARR_DATA.length})`);
  }
  if (bp.sections.writing.enabled) {
    const wCnt = Number(bp.sections.writing.count) || 0;
    if (wCnt < 1 || wCnt > REWRITE_DATA.length) errors.push(t('bp.invalidBank') + ` (Writing max ${REWRITE_DATA.length})`);
  }

  return { valid: errors.length === 0, errors, totalMax };
}

export function getFilteredListeningPassages(bp = state.blueprint) {
  const unitSet = new Set((bp.units && bp.units.length ? bp.units : [1, 2, 3, 4, 5]).map(Number));
  let cands = LISTEN_PASSAGES.filter(p => unitSet.has(p.unit) && (bp.difficulty === 'All' || p.level === bp.difficulty));
  if (!cands.length) {
    cands = LISTEN_PASSAGES.filter(p => unitSet.has(p.unit));
  }
  return cands;
}

/**
 * Generates a randomized, non-duplicate Mock Exam paper strictly following Exam Blueprint.
 */
export function generateExamPaper(bp = state.blueprint) {
  const check = validateBlueprint(bp);
  if (!check.valid) return { ok: false, errors: check.errors };

  const paper = {
    lp: null, lQuestions: [],
    rp: null, rQuestions: [],
    ad: null, cl: null, arrs: [],
    rws: []
  };

  if (bp.sections.listening.enabled) {
    const cands = getFilteredListeningPassages(bp);
    const lp = cands[Math.floor(Math.random() * cands.length)];
    const reqCount = Math.min(lp.questions.length, Math.max(1, Number(bp.sections.listening.count) || lp.questions.length));
    paper.lp = lp;
    paper.lQuestions = lp.questions.slice(0, reqCount);
  }

  if (bp.sections.reading.enabled) {
    const reqR = Math.max(1, Number(bp.sections.reading.count) || 6);
    const eligibleR = READING_PASSAGES.filter(r => r.questions.length >= reqR);
    const pool = eligibleR.length ? eligibleR : READING_PASSAGES;
    const rp = pool[Math.floor(Math.random() * pool.length)];
    paper.rp = rp;
    paper.rQuestions = rp.questions.slice(0, Math.min(reqR, rp.questions.length));
  }

  if (bp.sections.uoe.enabled) {
    const u = bp.sections.uoe;
    if (u.includeAds) paper.ad = ADS_DATA[Math.floor(Math.random() * ADS_DATA.length)];
    if (u.includeCloze) paper.cl = CLOZE_DATA[Math.floor(Math.random() * CLOZE_DATA.length)];
    const arrCnt = Math.min(ARR_DATA.length, Math.max(0, Number(u.arrangeCount) || 0));
    paper.arrs = shuffle(ARR_DATA).slice(0, arrCnt);
  }

  if (bp.sections.writing.enabled) {
    const wCnt = Math.min(REWRITE_DATA.length, Math.max(1, Number(bp.sections.writing.count) || 5));
    paper.rws = shuffle(REWRITE_DATA).slice(0, wCnt);
  }

  return { ok: true, paper };
}

/**
 * Rehydrates an autosaved paper from stored IDs.
 */
export function rehydrateExamPaper(savedIds) {
  if (!savedIds) return null;
  const lp = savedIds.lpId ? LISTEN_PASSAGES.find(x => x.id === savedIds.lpId) || null : null;
  const lQuestions = lp && Array.isArray(savedIds.lQIds)
    ? savedIds.lQIds.map(id => lp.questions.find(q => q.id === id)).filter(Boolean)
    : [];

  const rp = savedIds.rpId ? READING_PASSAGES.find(x => x.id === savedIds.rpId) || null : null;
  const rQuestions = rp && Array.isArray(savedIds.rQIds)
    ? savedIds.rQIds.map(id => rp.questions.find(q => q.id === id)).filter(Boolean)
    : [];

  const ad = savedIds.adId ? ADS_DATA.find(x => x.id === savedIds.adId) || null : null;
  const cl = savedIds.clId ? CLOZE_DATA.find(x => x.id === savedIds.clId) || null : null;
  const arrs = Array.isArray(savedIds.arrIds)
    ? savedIds.arrIds.map(id => ARR_DATA.find(x => x.id === id)).filter(Boolean)
    : [];
  const rws = Array.isArray(savedIds.rwIds)
    ? savedIds.rwIds.map(id => REWRITE_DATA.find(x => x.id === id)).filter(Boolean)
    : [];

  return { lp, lQuestions, rp, rQuestions, ad, cl, arrs, rws };
}

export function serializeExamPaper(paper) {
  return {
    lpId: paper.lp ? paper.lp.id : null,
    lQIds: (paper.lQuestions || []).map(q => q.id),
    rpId: paper.rp ? paper.rp.id : null,
    rQIds: (paper.rQuestions || []).map(q => q.id),
    adId: paper.ad ? paper.ad.id : null,
    clId: paper.cl ? paper.cl.id : null,
    arrIds: (paper.arrs || []).map(x => x.id),
    rwIds: (paper.rws || []).map(x => x.id)
  };
}

/**
 * Computes weighted section scores strictly according to Exam Blueprint maxScores.
 */
export function computeWeightedScores(sectionStats, bp) {
  const sections = [];
  let totalEarned = 0;
  let totalMax = 0;

  for (const key of ['listening', 'reading', 'uoe', 'writing']) {
    const cfg = bp.sections[key];
    const st = sectionStats[key];
    if (!cfg || !cfg.enabled || !st || st.total === 0) continue;
    const maxScore = roundScore(Number(cfg.maxScore) || 0);
    const earned = roundScore((st.correct / st.total) * maxScore);
    const accuracy = Math.round((st.correct / st.total) * 100);
    totalEarned += earned;
    totalMax += maxScore;
    sections.push({
      key,
      name: st.name,
      correct: st.correct,
      incorrect: st.incorrect,
      unanswered: st.unanswered,
      total: st.total,
      earned,
      maxScore,
      accuracy
    });
  }

  return {
    sections,
    totalEarned: roundScore(totalEarned),
    totalMax: roundScore(totalMax),
    score10: totalMax > 0 ? roundScore((totalEarned / totalMax) * 10) : 0
  };
}

export function renderBlueprintEditor(onUpdated) {
  const container = document.getElementById('blueprintEditor');
  if (!container) return;
  const bp = state.blueprint;
  const validation = validateBlueprint(bp);

  container.innerHTML = `
    <div class="panel">
      <h3 style="font-size:16px;font-weight:800;margin-bottom:6px;">📐 ${esc(t('bp.title'))}</h3>
      <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px;">${esc(t('bp.desc'))}</p>

      <div class="bp-total-bar ${validation.valid ? '' : 'invalid'}" id="bpTotalBar">
        <span>${esc(t('bp.totalLabel'))} <strong id="bpTotalScoreVal">${validation.totalMax.toFixed(2)} ${esc(t('common.pts'))}</strong></span>
        <span id="bpValidMsg" style="font-size:12.5px;">${validation.valid ? '✓ ' + esc(t('bp.validNote')) : '✗ ' + esc(validation.errors[0])}</span>
      </div>

      <div class="bp-grid">
        <div class="bp-section-card">
          <h4>⏱ ${esc(t('bp.duration'))} & Audio</h4>
          <div class="bp-field">
            <label for="bpDuration">${esc(t('bp.duration'))}</label>
            <input type="number" id="bpDuration" class="num-input" min="5" max="180" value="${bp.durationMinutes}" />
          </div>
          <div class="bp-field">
            <label for="bpPlays">${esc(t('bp.plays'))}</label>
            <input type="number" id="bpPlays" class="num-input" min="1" max="5" value="${bp.listeningMaxPlays}" />
          </div>
          <div class="bp-field">
            <label for="bpDiff">${esc(t('bp.difficulty'))}</label>
            <select id="bpDiff">
              ${['All', 'Easy', 'Medium', 'Hard'].map(lv => `<option value="${lv}" ${bp.difficulty === lv ? 'selected' : ''}>${lv === 'All' ? esc(t('common.all')) : lv}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="bp-section-card">
          <h4>🎧 Listening</h4>
          <div class="bp-field">
            <label><input type="checkbox" id="bpLEn" ${bp.sections.listening.enabled ? 'checked' : ''} /> ${esc(t('bp.enabled'))}</label>
          </div>
          <div class="bp-field">
            <label for="bpLCount">${esc(t('bp.qCount'))} (1–7)</label>
            <input type="number" id="bpLCount" class="num-input" min="1" max="7" value="${bp.sections.listening.count}" />
          </div>
          <div class="bp-field">
            <label for="bpLMax">${esc(t('bp.maxScore'))}</label>
            <input type="number" id="bpLMax" class="num-input" min="0" max="20" step="0.25" value="${bp.sections.listening.maxScore}" />
          </div>
        </div>

        <div class="bp-section-card">
          <h4>📖 Reading</h4>
          <div class="bp-field">
            <label><input type="checkbox" id="bpREn" ${bp.sections.reading.enabled ? 'checked' : ''} /> ${esc(t('bp.enabled'))}</label>
          </div>
          <div class="bp-field">
            <label for="bpRCount">${esc(t('bp.qCount'))} (1–10)</label>
            <input type="number" id="bpRCount" class="num-input" min="1" max="10" value="${bp.sections.reading.count}" />
          </div>
          <div class="bp-field">
            <label for="bpRMax">${esc(t('bp.maxScore'))}</label>
            <input type="number" id="bpRMax" class="num-input" min="0" max="20" step="0.25" value="${bp.sections.reading.maxScore}" />
          </div>
        </div>

        <div class="bp-section-card">
          <h4>🧩 Use of English</h4>
          <div class="bp-field">
            <label><input type="checkbox" id="bpUEn" ${bp.sections.uoe.enabled ? 'checked' : ''} /> ${esc(t('bp.enabled'))}</label>
          </div>
          <div class="bp-field">
            <label><input type="checkbox" id="bpUAds" ${bp.sections.uoe.includeAds ? 'checked' : ''} /> ${esc(t('bp.includeAds'))}</label>
          </div>
          <div class="bp-field">
            <label><input type="checkbox" id="bpUCloze" ${bp.sections.uoe.includeCloze ? 'checked' : ''} /> ${esc(t('bp.includeCloze'))}</label>
          </div>
          <div class="bp-field">
            <label for="bpUArr">${esc(t('bp.arrangeCount'))}</label>
            <input type="number" id="bpUArr" class="num-input" min="0" max="9" value="${bp.sections.uoe.arrangeCount}" />
          </div>
          <div class="bp-field">
            <label for="bpUMax">${esc(t('bp.maxScore'))}</label>
            <input type="number" id="bpUMax" class="num-input" min="0" max="20" step="0.25" value="${bp.sections.uoe.maxScore}" />
          </div>
        </div>

        <div class="bp-section-card">
          <h4>✍️ Writing (Rewrite)</h4>
          <div class="bp-field">
            <label><input type="checkbox" id="bpWEn" ${bp.sections.writing.enabled ? 'checked' : ''} /> ${esc(t('bp.enabled'))}</label>
          </div>
          <div class="bp-field">
            <label for="bpWCount">${esc(t('bp.qCount'))} (1–25)</label>
            <input type="number" id="bpWCount" class="num-input" min="1" max="25" value="${bp.sections.writing.count}" />
          </div>
          <div class="bp-field">
            <label for="bpWMax">${esc(t('bp.maxScore'))}</label>
            <input type="number" id="bpWMax" class="num-input" min="0" max="20" step="0.25" value="${bp.sections.writing.maxScore}" />
          </div>
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <div style="font-size:13px;font-weight:700;margin-bottom:6px;">${esc(t('bp.units'))}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          ${UNITS.map(u => `<label style="display:inline-flex;align-items:center;gap:5px;font-size:13px;padding:5px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface-soft);cursor:pointer;">
            <input type="checkbox" class="bp-unit-cb" value="${u.id}" ${bp.units.includes(u.id) ? 'checked' : ''} /> ${esc(u.code)}: ${esc(u.title)}
          </label>`).join('')}
        </div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <button type="button" class="btn btn-primary" id="bpSaveBtn">${esc(t('bp.saveBtn'))}</button>
        <button type="button" class="btn btn-outline" id="bpResetBtn">${esc(t('bp.resetBtn'))}</button>
      </div>
      <p style="font-size:12px;color:var(--text-light);">${esc(t('bp.disclaimer'))}</p>
    </div>`;

  const readDraftFromForm = () => {
    const selectedUnits = Array.from(container.querySelectorAll('.bp-unit-cb:checked')).map(c => Number(c.value));
    return {
      durationMinutes: Number(document.getElementById('bpDuration').value) || 50,
      listeningMaxPlays: Number(document.getElementById('bpPlays').value) || 2,
      difficulty: document.getElementById('bpDiff').value || 'All',
      units: selectedUnits.length ? selectedUnits : [1, 2, 3, 4, 5],
      sections: {
        listening: {
          enabled: document.getElementById('bpLEn').checked,
          count: Number(document.getElementById('bpLCount').value) || 7,
          maxScore: Number(document.getElementById('bpLMax').value) || 0
        },
        reading: {
          enabled: document.getElementById('bpREn').checked,
          count: Number(document.getElementById('bpRCount').value) || 6,
          maxScore: Number(document.getElementById('bpRMax').value) || 0
        },
        uoe: {
          enabled: document.getElementById('bpUEn').checked,
          includeAds: document.getElementById('bpUAds').checked,
          includeCloze: document.getElementById('bpUCloze').checked,
          arrangeCount: Number(document.getElementById('bpUArr').value) || 0,
          maxScore: Number(document.getElementById('bpUMax').value) || 0
        },
        writing: {
          enabled: document.getElementById('bpWEn').checked,
          count: Number(document.getElementById('bpWCount').value) || 5,
          maxScore: Number(document.getElementById('bpWMax').value) || 0
        }
      }
    };
  };

  const liveValidate = () => {
    const draft = readDraftFromForm();
    const res = validateBlueprint(draft);
    const bar = document.getElementById('bpTotalBar');
    const valEl = document.getElementById('bpTotalScoreVal');
    const msgEl = document.getElementById('bpValidMsg');
    if (bar) bar.classList.toggle('invalid', !res.valid);
    if (valEl) valEl.textContent = `${res.totalMax.toFixed(2)} ${t('common.pts')}`;
    if (msgEl) msgEl.textContent = res.valid ? `✓ ${t('bp.validNote')}` : `✗ ${res.errors[0]}`;
  };

  container.querySelectorAll('input, select').forEach(el => {
    el.addEventListener('input', liveValidate);
    el.addEventListener('change', liveValidate);
  });

  document.getElementById('bpSaveBtn').addEventListener('click', () => {
    const draft = readDraftFromForm();
    const res = validateBlueprint(draft);
    if (!res.valid) {
      toast(res.errors[0]);
      return;
    }
    saveBlueprint(draft);
    toast(t('bp.saved'));
    if (typeof onUpdated === 'function') onUpdated();
  });

  document.getElementById('bpResetBtn').addEventListener('click', () => {
    saveBlueprint(structuredClone(DEFAULT_BLUEPRINT));
    renderBlueprintEditor(onUpdated);
    toast(t('bp.resetDone'));
    if (typeof onUpdated === 'function') onUpdated();
  });
}
