// ==================== C3 EXAM BLUEPRINT & WEIGHTED SCORING ENGINE ====================
import { DEFAULT_BLUEPRINT, TYPE_LABELS, state } from './config.js';
import { LISTEN_PASSAGES, READING_PASSAGES, ADS_DATA, CLOZE_DATA, ARR_DATA, REWRITE_DATA, WPROMPTS, UNITS } from './data.js';
import { saveBlueprint } from './storage.js';
import { esc, shuffle, roundScore, toast } from './utils.js';
import { icon } from './icons.js';
import { t } from './i18n.js';

const unitOf = tag => {
  const m = /Unit\s*(\d)/i.exec(String(tag || ''));
  return m ? Number(m[1]) : null;
};
const allUnitIds = () => UNITS.map(u => u.id);
const unitSetOf = bp => new Set((bp.units && bp.units.length ? bp.units : allUnitIds()).map(Number));

export const READING_SKILLS = Array.from(new Set(READING_PASSAGES.flatMap(r => r.questions.map(q => q.skill))));

// Pick n random items but keep the original order (so questions stay in a natural sequence).
function pickSubset(arr, n) {
  const idx = shuffle(arr.map((_, i) => i)).slice(0, n).sort((a, b) => a - b);
  return idx.map(i => arr[i]);
}

// ---------- Candidate pools (strictly follow the blueprint filters; no silent fallback) ----------
export function getListeningCandidates(bp = state.blueprint) {
  const units = unitSetOf(bp);
  const types = new Set(bp.listeningTypes && bp.listeningTypes.length ? bp.listeningTypes : Object.keys(TYPE_LABELS));
  return LISTEN_PASSAGES
    .filter(p => units.has(p.unit) && (bp.difficulty === 'All' || p.level === bp.difficulty))
    .map(p => ({ passage: p, questions: p.questions.filter(q => types.has(q.type)) }))
    .filter(c => c.questions.length > 0);
}

export function getFilteredListeningPassages(bp = state.blueprint) {
  return getListeningCandidates(bp).map(c => c.passage);
}

export function getReadingCandidates(bp = state.blueprint) {
  const units = unitSetOf(bp);
  const skills = new Set(bp.readingSkills || []);
  return READING_PASSAGES
    .filter(r => {
      const u = unitOf(r.unitTag);
      return u === null || units.has(u);
    })
    .map(r => ({ passage: r, questions: r.questions.filter(q => !skills.size || skills.has(q.skill)) }))
    .filter(c => c.questions.length > 0);
}

export function getArrangeCandidates(bp = state.blueprint) {
  const units = unitSetOf(bp);
  return ARR_DATA.filter(a => {
    const u = unitOf(a.unit);
    return u === null || units.has(u);
  });
}

export function getRewriteCandidates(bp = state.blueprint) {
  const st = new Set(bp.rewriteStructures && bp.rewriteStructures.length ? bp.rewriteStructures : [1, 2, 3]);
  return REWRITE_DATA.filter(r => st.has(r.structure));
}

export function getBlueprintTotalMaxScore(bp = state.blueprint) {
  const s = bp.sections;
  let sum = 0;
  if (s.listening.enabled) sum += Number(s.listening.maxScore) || 0;
  if (s.reading.enabled) sum += Number(s.reading.maxScore) || 0;
  if (s.uoe.enabled) sum += Number(s.uoe.maxScore) || 0;
  if (s.writing.enabled) sum += Number(s.writing.maxScore) || 0;
  if (s.writing.paragraphEnabled) sum += Number(s.writing.paragraphMaxScore) || 0;
  return roundScore(sum);
}

export function validateBlueprint(bp = state.blueprint) {
  const errors = [];
  const s = bp.sections;
  const totalMax = getBlueprintTotalMaxScore(bp);
  const anyEnabled = s.listening.enabled || s.reading.enabled || s.uoe.enabled || s.writing.enabled || s.writing.paragraphEnabled;

  if (!anyEnabled || totalMax <= 0) errors.push(t('bp.invalidZero'));
  if (!(bp.units || []).length) errors.push(t('bp.err.noUnit'));
  if (s.listening.enabled && !(bp.listeningTypes || []).length) errors.push(t('bp.err.noType'));
  if (s.writing.enabled && !(bp.rewriteStructures || []).length) errors.push(t('bp.err.noStructure'));

  const dur = Number(bp.durationMinutes);
  if (!Number.isFinite(dur) || dur < 5 || dur > 180) errors.push(t('bp.err.duration'));

  ['listening', 'reading', 'uoe', 'writing'].forEach(k => {
    const v = Number(s[k].maxScore);
    if (s[k].enabled && (!Number.isFinite(v) || v < 0)) errors.push(t('bp.err.negative'));
  });

  if (s.listening.enabled) {
    const need = Math.max(1, Number(s.listening.count) || 0);
    const cands = getListeningCandidates(bp);
    if (!cands.length) errors.push(t('bp.err.listenNone'));
    else {
      const max = Math.max(...cands.map(c => c.questions.length));
      if (need > max) errors.push(t('bp.err.listenCount', { max }));
    }
  }
  if (s.reading.enabled) {
    const need = Math.max(1, Number(s.reading.count) || 0);
    const cands = getReadingCandidates(bp);
    if (!cands.length) errors.push(t('bp.err.readNone'));
    else {
      const max = Math.max(...cands.map(c => c.questions.length));
      if (need > max) errors.push(t('bp.err.readCount', { max }));
    }
  }
  if (s.uoe.enabled) {
    const arrCnt = Number(s.uoe.arrangeCount) || 0;
    if (!s.uoe.includeAds && !s.uoe.includeCloze && arrCnt <= 0) errors.push(t('bp.err.uoeNone'));
    const arrPool = getArrangeCandidates(bp).length;
    if (arrCnt > arrPool) errors.push(t('bp.err.arrCount', { max: arrPool }));
  }
  if (s.writing.enabled) {
    const need = Math.max(1, Number(s.writing.count) || 0);
    const pool = getRewriteCandidates(bp).length;
    if (!pool) errors.push(t('bp.err.rewriteNone'));
    else if (need > pool) errors.push(t('bp.err.rewriteCount', { max: pool }));
  }
  if (s.writing.paragraphEnabled && !(Number(s.writing.paragraphMaxScore) > 0)) errors.push(t('bp.err.paragraphMax'));

  return { valid: errors.length === 0, errors, totalMax };
}

/**
 * Generates a randomized, non-duplicate Mock Exam paper strictly following the Exam Blueprint.
 */
export function generateExamPaper(bp = state.blueprint) {
  const check = validateBlueprint(bp);
  if (!check.valid) return { ok: false, errors: check.errors };
  const s = bp.sections;

  const paper = {
    lp: null, lQuestions: [],
    rp: null, rQuestions: [],
    ad: null, cl: null, arrs: [],
    rws: [],
    par: null
  };

  if (s.listening.enabled) {
    const need = Math.max(1, Number(s.listening.count) || 1);
    const pool = getListeningCandidates(bp).filter(c => c.questions.length >= need);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    paper.lp = pick.passage;
    paper.lQuestions = pickSubset(pick.questions, need);
  }

  if (s.reading.enabled) {
    const need = Math.max(1, Number(s.reading.count) || 1);
    const pool = getReadingCandidates(bp).filter(c => c.questions.length >= need);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    paper.rp = pick.passage;
    paper.rQuestions = pickSubset(pick.questions, need);
  }

  if (s.uoe.enabled) {
    if (s.uoe.includeAds) paper.ad = ADS_DATA[Math.floor(Math.random() * ADS_DATA.length)];
    if (s.uoe.includeCloze) paper.cl = CLOZE_DATA[Math.floor(Math.random() * CLOZE_DATA.length)];
    const arrCnt = Math.max(0, Number(s.uoe.arrangeCount) || 0);
    paper.arrs = shuffle(getArrangeCandidates(bp)).slice(0, arrCnt);
  }

  if (s.writing.enabled) {
    const need = Math.max(1, Number(s.writing.count) || 1);
    paper.rws = shuffle(getRewriteCandidates(bp)).slice(0, need);
  }

  if (s.writing.paragraphEnabled) {
    paper.par = WPROMPTS[Math.floor(Math.random() * WPROMPTS.length)];
  }

  return { ok: true, paper };
}

/**
 * Rehydrates an autosaved paper from stored IDs (only IDs are stored, never question text).
 */
export function rehydrateExamPaper(savedIds) {
  if (!savedIds || typeof savedIds !== 'object') return null;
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
  const arrs = Array.isArray(savedIds.arrIds) ? savedIds.arrIds.map(id => ARR_DATA.find(x => x.id === id)).filter(Boolean) : [];
  const rws = Array.isArray(savedIds.rwIds) ? savedIds.rwIds.map(id => REWRITE_DATA.find(x => x.id === id)).filter(Boolean) : [];
  const par = savedIds.parId ? WPROMPTS.find(x => x.id === savedIds.parId) || null : null;

  return { lp, lQuestions, rp, rQuestions, ad, cl, arrs, rws, par };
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
    rwIds: (paper.rws || []).map(x => x.id),
    parId: paper.par ? paper.par.id : null
  };
}

/**
 * Weighted section scores. Every section is scored out of ITS OWN maxScore (no "all questions equal" rule).
 * The Writing section can combine sentence rewrite (proportional) and the paragraph rubric (absolute points).
 * @param paragraph { earned, max } | null
 */
export function computeWeightedScores(sectionStats, bp, paragraph = null) {
  const sections = [];
  let totalEarned = 0;
  let totalMax = 0;

  for (const key of ['listening', 'reading', 'uoe', 'writing']) {
    const cfg = bp.sections[key];
    const st = sectionStats[key];
    let max = 0;
    let earned = 0;
    const hasQuestions = cfg && cfg.enabled && st && st.total > 0;
    if (hasQuestions) {
      max += roundScore(Number(cfg.maxScore) || 0);
      earned += ((st.correct + (st.partialCredit || 0)) / st.total) * (Number(cfg.maxScore) || 0);
    }
    if (key === 'writing' && paragraph) {
      max += roundScore(paragraph.max);
      earned += paragraph.earned;
    }
    if (!hasQuestions && !(key === 'writing' && paragraph)) continue;

    earned = roundScore(earned);
    max = roundScore(max);
    totalEarned += earned;
    totalMax += max;
    sections.push({
      key,
      name: st.name,
      correct: st.correct,
      partial: st.partial || 0,
      partialCredit: roundScore(st.partialCredit || 0),
      incorrect: st.incorrect,
      unanswered: st.unanswered,
      total: st.total,
      earned,
      maxScore: max,
      accuracy: st.total > 0 ? Math.round(((st.correct + (st.partialCredit || 0)) / st.total) * 100) : 0,
      pct: max > 0 ? Math.round((earned / max) * 100) : 0
    });
  }

  return {
    sections,
    totalEarned: roundScore(totalEarned),
    totalMax: roundScore(totalMax),
    score10: totalMax > 0 ? roundScore((totalEarned / totalMax) * 10) : 0
  };
}

// ---------------------------------------------------------------------------
// Blueprint editor UI
// ---------------------------------------------------------------------------
const chipGroup = (name, items, selected, labelFn) => `
  <div class="chip-group" data-group="${name}">
    ${items.map(v => `<label class="chip-check"><input type="checkbox" class="bp-${name}" value="${esc(v)}" ${selected.includes(v) ? 'checked' : ''} /><span>${esc(labelFn(v))}</span></label>`).join('')}
  </div>`;

export function renderBlueprintEditor(onUpdated) {
  const container = document.getElementById('blueprintEditor');
  if (!container) return;
  const bp = state.blueprint;
  const s = bp.sections;
  const validation = validateBlueprint(bp);
  const typeKeys = Object.keys(TYPE_LABELS);

  container.innerHTML = `
    <div class="panel">
      <h3 class="panel-title">${icon('compass')} ${esc(t('bp.title'))}</h3>
      <p class="muted small bp-lead">${esc(t('bp.desc'))}</p>

      <div class="bp-total-bar ${validation.valid ? '' : 'invalid'}" id="bpTotalBar" role="status" aria-live="polite">
        <span>${esc(t('bp.totalLabel'))} <strong id="bpTotalScoreVal">${validation.totalMax.toFixed(2)} ${esc(t('common.pts'))}</strong></span>
        <span id="bpValidMsg" class="small">${validation.valid ? `✓ ${esc(t('bp.validNote'))}` : `✗ ${esc(validation.errors[0])}`}</span>
      </div>
      <ul class="bp-errors ${validation.valid ? 'hidden' : ''}" id="bpErrorList">${validation.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>

      <div class="bp-grid">
        <div class="bp-section-card">
          <h4>${icon('timer')} ${esc(t('bp.general'))}</h4>
          <div class="bp-field"><label for="bpDuration">${esc(t('bp.duration'))}</label>
            <input type="number" id="bpDuration" class="num-input" min="5" max="180" value="${bp.durationMinutes}" /></div>
          <div class="bp-field"><label for="bpPlays">${esc(t('bp.plays'))}</label>
            <input type="number" id="bpPlays" class="num-input" min="1" max="5" value="${bp.listeningMaxPlays}" /></div>
          <div class="bp-field"><label for="bpDiff">${esc(t('bp.difficulty'))}</label>
            <select id="bpDiff">${['All', 'Easy', 'Medium', 'Hard'].map(lv => `<option value="${lv}" ${bp.difficulty === lv ? 'selected' : ''}>${lv === 'All' ? esc(t('common.all')) : lv}</option>`).join('')}</select></div>
          <p class="muted tiny">${esc(t('bp.diffNote'))}</p>
          <div class="bp-field"><label><input type="checkbox" id="bpPartial" ${bp.partialCredit !== false ? 'checked' : ''} /> ${esc(t('bp.partialCredit'))}</label></div>
          <p class="muted tiny">${esc(t('bp.partialNote'))}</p>
        </div>

        <div class="bp-section-card sk-listening">
          <h4>${icon('headphones')} Listening</h4>
          <div class="bp-field"><label><input type="checkbox" id="bpLEn" ${s.listening.enabled ? 'checked' : ''} /> ${esc(t('bp.enabled'))}</label></div>
          <div class="bp-field"><label for="bpLCount">${esc(t('bp.qCount'))}</label>
            <input type="number" id="bpLCount" class="num-input" min="1" max="12" value="${s.listening.count}" /></div>
          <div class="bp-field"><label for="bpLMax">${esc(t('bp.maxScore'))}</label>
            <input type="number" id="bpLMax" class="num-input" min="0" max="20" step="0.25" value="${s.listening.maxScore}" /></div>
          <div class="bp-sub"><span class="bp-sub-label">${esc(t('bp.types'))}</span>
            ${chipGroup('ltype', typeKeys, bp.listeningTypes, k => TYPE_LABELS[k])}</div>
        </div>

        <div class="bp-section-card sk-reading">
          <h4>${icon('book-open')} Reading</h4>
          <div class="bp-field"><label><input type="checkbox" id="bpREn" ${s.reading.enabled ? 'checked' : ''} /> ${esc(t('bp.enabled'))}</label></div>
          <div class="bp-field"><label for="bpRCount">${esc(t('bp.qCount'))}</label>
            <input type="number" id="bpRCount" class="num-input" min="1" max="10" value="${s.reading.count}" /></div>
          <div class="bp-field"><label for="bpRMax">${esc(t('bp.maxScore'))}</label>
            <input type="number" id="bpRMax" class="num-input" min="0" max="20" step="0.25" value="${s.reading.maxScore}" /></div>
          <details class="bp-sub"><summary>${esc(t('bp.skills'))} <span class="muted tiny">(${esc(t('bp.emptyAll'))})</span></summary>
            ${chipGroup('rskill', READING_SKILLS, bp.readingSkills || [], k => k)}</details>
        </div>

        <div class="bp-section-card sk-uoe">
          <h4>${icon('puzzle')} Use of English</h4>
          <div class="bp-field"><label><input type="checkbox" id="bpUEn" ${s.uoe.enabled ? 'checked' : ''} /> ${esc(t('bp.enabled'))}</label></div>
          <div class="bp-field"><label><input type="checkbox" id="bpUAds" ${s.uoe.includeAds ? 'checked' : ''} /> ${esc(t('bp.includeAds'))}</label></div>
          <div class="bp-field"><label><input type="checkbox" id="bpUCloze" ${s.uoe.includeCloze ? 'checked' : ''} /> ${esc(t('bp.includeCloze'))}</label></div>
          <div class="bp-field"><label for="bpUArr">${esc(t('bp.arrangeCount'))}</label>
            <input type="number" id="bpUArr" class="num-input" min="0" max="9" value="${s.uoe.arrangeCount}" /></div>
          <div class="bp-field"><label for="bpUMax">${esc(t('bp.maxScore'))}</label>
            <input type="number" id="bpUMax" class="num-input" min="0" max="20" step="0.25" value="${s.uoe.maxScore}" /></div>
        </div>

        <div class="bp-section-card sk-writing">
          <h4>${icon('pen-line')} Writing</h4>
          <div class="bp-field"><label><input type="checkbox" id="bpWEn" ${s.writing.enabled ? 'checked' : ''} /> ${esc(t('bp.rewriteEnabled'))}</label></div>
          <div class="bp-field"><label for="bpWCount">${esc(t('bp.qCount'))}</label>
            <input type="number" id="bpWCount" class="num-input" min="1" max="25" value="${s.writing.count}" /></div>
          <div class="bp-field"><label for="bpWMax">${esc(t('bp.maxScore'))}</label>
            <input type="number" id="bpWMax" class="num-input" min="0" max="20" step="0.25" value="${s.writing.maxScore}" /></div>
          <div class="bp-sub"><span class="bp-sub-label">${esc(t('bp.structures'))}</span>
            ${chipGroup('wstruct', [1, 2, 3], bp.rewriteStructures, k => `${t('wr.structTag', { n: k })}`)}</div>
          <hr class="bp-hr" />
          <div class="bp-field"><label><input type="checkbox" id="bpPEn" ${s.writing.paragraphEnabled ? 'checked' : ''} /> ${esc(t('bp.paragraph'))}</label></div>
          <div class="bp-field"><label for="bpPMax">${esc(t('bp.paragraphMax'))}</label>
            <input type="number" id="bpPMax" class="num-input" min="0" max="10" step="0.25" value="${s.writing.paragraphMaxScore}" /></div>
          <p class="muted tiny">${esc(t('bp.paragraphNote'))}</p>
        </div>
      </div>

      <div class="bp-units">
        <div class="bp-sub-label">${esc(t('bp.units'))}</div>
        <div class="chip-group">
          ${UNITS.map(u => `<label class="chip-check"><input type="checkbox" class="bp-unit-cb" value="${u.id}" ${bp.units.includes(u.id) ? 'checked' : ''} /><span>${esc(u.code)}: ${esc(u.title)}</span></label>`).join('')}
        </div>
        <p class="muted tiny">${esc(t('bp.unitNote'))}</p>
      </div>

      <div class="bp-actions">
        <button type="button" class="btn btn-primary" id="bpSaveBtn">${icon('save')} ${esc(t('bp.saveBtn'))}</button>
        <button type="button" class="btn btn-outline" id="bpResetBtn">${icon('rotate-ccw')} ${esc(t('bp.resetBtn'))}</button>
      </div>
      <p class="muted tiny">${esc(t('bp.disclaimer'))}</p>
    </div>`;

  const checked = sel => Array.from(container.querySelectorAll(`${sel}:checked`)).map(c => c.value);
  const readDraftFromForm = () => {
    const selectedUnits = checked('.bp-unit-cb').map(Number);
    const q = id => document.getElementById(id);
    return {
      durationMinutes: Number(q('bpDuration').value) || 0,
      listeningMaxPlays: Math.max(1, Number(q('bpPlays').value) || 2),
      difficulty: q('bpDiff').value || 'All',
      partialCredit: q('bpPartial').checked,
      units: selectedUnits,
      listeningTypes: checked('.bp-ltype'),
      readingSkills: checked('.bp-rskill'),
      rewriteStructures: checked('.bp-wstruct').map(Number),
      sections: {
        listening: { enabled: q('bpLEn').checked, count: Number(q('bpLCount').value) || 0, maxScore: Number(q('bpLMax').value) || 0 },
        reading: { enabled: q('bpREn').checked, count: Number(q('bpRCount').value) || 0, maxScore: Number(q('bpRMax').value) || 0 },
        uoe: {
          enabled: q('bpUEn').checked,
          includeAds: q('bpUAds').checked,
          includeCloze: q('bpUCloze').checked,
          arrangeCount: Number(q('bpUArr').value) || 0,
          maxScore: Number(q('bpUMax').value) || 0
        },
        writing: {
          enabled: q('bpWEn').checked,
          count: Number(q('bpWCount').value) || 0,
          maxScore: Number(q('bpWMax').value) || 0,
          paragraphEnabled: q('bpPEn').checked,
          paragraphMaxScore: Number(q('bpPMax').value) || 0
        }
      }
    };
  };

  const liveValidate = () => {
    const draft = readDraftFromForm();
    const res = validateBlueprint(draft);
    document.getElementById('bpTotalBar')?.classList.toggle('invalid', !res.valid);
    const valEl = document.getElementById('bpTotalScoreVal');
    const msgEl = document.getElementById('bpValidMsg');
    const list = document.getElementById('bpErrorList');
    if (valEl) valEl.textContent = `${res.totalMax.toFixed(2)} ${t('common.pts')}`;
    if (msgEl) msgEl.textContent = res.valid ? `✓ ${t('bp.validNote')}` : `✗ ${res.errors[0]}`;
    if (list) {
      list.classList.toggle('hidden', res.valid);
      list.innerHTML = res.errors.map(e => `<li>${esc(e)}</li>`).join('');
    }
    return { valid: res.valid, errors: res.errors, draft };
  };

  container.querySelectorAll('input, select').forEach(el => {
    el.addEventListener('input', liveValidate);
    el.addEventListener('change', liveValidate);
  });

  document.getElementById('bpSaveBtn').addEventListener('click', () => {
    const { valid, errors, draft } = liveValidate();
    if (!valid) {
      toast(errors[0]);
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
