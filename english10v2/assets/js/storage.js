// ==================== LOCALSTORAGE, SANITIZING & BACKWARD-COMPATIBLE MIGRATION ====================
import { STORAGE_KEYS, SCHEMA_VERSION, DEFAULT_BLUEPRINT, SKILLS_LIST, state } from './config.js';
import { toast } from './utils.js';

// ---------- Safe LocalStorage wrappers ----------
function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn('LocalStorage write failed:', key, e);
    toast(state.lang === 'en'
      ? 'Storage limit reached. Please export a backup or clear old history.'
      : 'Bộ nhớ trình duyệt gần đầy. Vui lòng xuất bản sao lưu hoặc xóa bớt lịch sử cũ.');
    return false;
  }
}

function safeRemove(key) {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}

function safeParseJSON(raw, fallback) {
  if (raw == null || raw === '') return { ok: true, data: fallback };
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: false, data: fallback, raw };
  }
}

// ---------- Sanitizers (used on boot AND on Import: never trust stored / imported JSON) ----------
const num = (v, d = 0, min = -1e9, max = 1e9) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};
const str = (v, max = 400) => String(v ?? '').slice(0, max);
const strArr = (v, maxItems = 50, maxLen = 400) => (Array.isArray(v) ? v.slice(0, maxItems).map(x => str(x, maxLen)) : []);

export function sanitizeParagraph(p) {
  if (!p || typeof p !== 'object') return null;
  const picks = {};
  if (p.picks && typeof p.picks === 'object') {
    for (const k of Object.keys(p.picks).slice(0, 20)) picks[str(k, 20)] = Boolean(p.picks[k]);
  }
  return {
    promptId: str(p.promptId, 60),
    promptTitle: str(p.promptTitle, 200),
    text: str(p.text, 6000),
    picks,
    linkPick: Boolean(p.linkPick),
    errors: num(p.errors, 0, 0, 99),
    rated: Boolean(p.rated),
    sampleIdx: num(p.sampleIdx, -1, -1, 1),
    earned: num(p.earned, 0, 0, 20),
    max: num(p.max, 1, 0, 20)
  };
}

export function sanitizeReport(r) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.sections) || !Array.isArray(r.items)) return null;
  const statusOk = new Set(['correct', 'partial', 'incorrect', 'unanswered']);
  const out = {
    examId: str(r.examId, 60),
    submittedAt: str(r.submittedAt, 40),
    autoSubmitted: Boolean(r.autoSubmitted),
    timeUsedSec: num(r.timeUsedSec, 0, 0, 1e6),
    durationSec: num(r.durationSec, 0, 0, 1e6),
    totalEarned: num(r.totalEarned, 0, 0, 1000),
    totalMax: num(r.totalMax, 0, 0, 1000),
    score10: num(r.score10, 0, 0, 10),
    totalQ: num(r.totalQ, 0, 0, 1e4),
    correctQ: num(r.correctQ, 0, 0, 1e4),
    partialQ: num(r.partialQ, 0, 0, 1e4),
    partialCredit: num(r.partialCredit, 0, 0, 1e4),
    incorrectQ: num(r.incorrectQ, 0, 0, 1e4),
    unansweredQ: num(r.unansweredQ, 0, 0, 1e4),
    accuracy: num(r.accuracy, 0, 0, 100),
    markedCount: num(r.markedCount, 0, 0, 1e4),
    sections: r.sections.slice(0, 8).map(s => ({
      key: str(s?.key, 20),
      name: str(s?.name, 60),
      correct: num(s?.correct, 0, 0, 1e4),
      partial: num(s?.partial, 0, 0, 1e4),
      partialCredit: num(s?.partialCredit, 0, 0, 1e4),
      incorrect: num(s?.incorrect, 0, 0, 1e4),
      unanswered: num(s?.unanswered, 0, 0, 1e4),
      total: num(s?.total, 0, 0, 1e4),
      earned: num(s?.earned, 0, 0, 1000),
      maxScore: num(s?.maxScore, 0, 0, 1000),
      accuracy: num(s?.accuracy, 0, 0, 100),
      pct: num(s?.pct ?? s?.accuracy, 0, 0, 100)
    })),
    errorTypes: Array.isArray(r.errorTypes)
      ? r.errorTypes.slice(0, 30).map(e => [str(Array.isArray(e) ? e[0] : '', 80), num(Array.isArray(e) ? e[1] : 0, 0, 1e4)])
      : [],
    items: r.items.slice(0, 400).map(i => ({
      key: str(i?.key, 60),
      label: str(i?.label, 20),
      section: str(i?.section, 40),
      qType: str(i?.qType, 80),
      prompt: str(i?.prompt, 600),
      userAnswer: str(i?.userAnswer, 600),
      correctAnswer: str(i?.correctAnswer, 600),
      explanation: str(i?.explanation, 900),
      status: statusOk.has(i?.status) ? i.status : 'unanswered',
      marked: Boolean(i?.marked)
    }))
  };
  if (r.paragraph) out.paragraph = sanitizeParagraph(r.paragraph);
  return out;
}

export function sanitizeHistoryEntry(e) {
  if (!e || typeof e !== 'object') return null;
  if (!SKILLS_LIST.includes(e.skill)) return null;
  const out = {
    id: str(e.id || '', 60) || `h_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    skill: e.skill,
    title: str(e.title, 200).replace(/^(Paragraph|Đoạn văn):\s*\{title\}:\s*/i, '$1: ').replace(/\{title\}:?\s*/gi, ''),
    correct: num(e.correct, 0, 0, 1e5),
    total: num(e.total, 0, 0, 1e5),
    score10: num(e.score10, 0, 0, 10),
    accuracy: num(e.accuracy, 0, 0, 100),
    time: str(e.time, 60),
    at: num(e.at, 0, 0, 4.2e12) || null,
    markedIds: strArr(e.markedIds, 500, 80)
  };
  if (e.report) {
    const rep = sanitizeReport(e.report);
    if (rep) out.report = rep;
  }
  if (e.paragraph) {
    const par = sanitizeParagraph(e.paragraph);
    if (par) out.paragraph = par;
  }
  return out;
}

export function sanitizeRetryData(rd) {
  if (!rd || typeof rd !== 'object') return null;
  switch (rd.kind) {
    case 'mcq':
      return Array.isArray(rd.options) ? { kind: 'mcq', options: strArr(rd.options, 8, 300), answer: num(rd.answer, 0, 0, 7) } : null;
    case 'tf':
      return rd.answer === 'True' || rd.answer === 'False' ? { kind: 'tf', answer: rd.answer } : null;
    case 'rewrite':
      return { kind: 'rewrite', prefix: str(rd.prefix, 200), accepted: strArr(rd.accepted, 12, 300) };
    case 'text':
      return { kind: 'text', answer: str(rd.answer, 300), accepted: strArr(rd.accepted, 12, 300) };
    case 'match':
      return Array.isArray(rd.items) && Array.isArray(rd.choices)
        ? {
          kind: 'match',
          items: rd.items.slice(0, 12).map(i => ({ label: str(i?.label, 200), answer: str(i?.answer, 200) })),
          choices: strArr(rd.choices, 16, 200)
        }
        : null;
    default:
      return null;
  }
}

export function sanitizeMistake(m) {
  if (!m || typeof m !== 'object' || !m.id) return null;
  return {
    id: str(m.id, 120),
    questionText: str(m.questionText, 800),
    contextTitle: str(m.contextTitle, 300),
    skill: str(m.skill || 'General', 40),
    unit: str(m.unit || 'General', 80),
    topic: str(m.topic, 200),
    questionType: str(m.questionType || 'Multiple Choice', 80),
    userAnswer: str(m.userAnswer, 600),
    correctAnswer: str(m.correctAnswer, 600),
    explanation: str(m.explanation, 900),
    lastWrongAt: str(m.lastWrongAt, 40) || new Date().toISOString(),
    mistakeCount: num(m.mistakeCount, 1, 1, 9999),
    status: m.status === 'unanswered' ? 'unanswered' : 'wrong',
    understood: Boolean(m.understood),
    retryData: sanitizeRetryData(m.retryData)
  };
}

export const VOCAB_TAGS = ['hard', 'new', 'strange'];

export function normVocabWord(w) {
  return String(w ?? '').toLowerCase().replace(/[“”"‘’]/g, "'").replace(/\s+/g, ' ').trim();
}

export function sanitizeVocab(v) {
  if (!v || typeof v !== 'object') return null;
  const word = str(v.word, 80).replace(/\s+/g, ' ').trim();
  if (!word) return null;
  const now = new Date().toISOString();
  return {
    id: str(v.id, 60) || `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    word,
    meaning: str(v.meaning, 400),
    note: str(v.note, 800),
    example: str(v.example, 500),
    tag: VOCAB_TAGS.includes(v.tag) ? v.tag : 'new',
    known: Boolean(v.known),
    skill: str(v.skill, 40),
    source: str(v.source, 200),
    unit: str(v.unit, 60),
    createdAt: str(v.createdAt, 40) || now,
    updatedAt: str(v.updatedAt, 40) || now
  };
}

export function sanitizeVocabList(list) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list.slice(0, 5000) : []) {
    const v = sanitizeVocab(raw);
    if (!v) continue;
    const k = normVocabWord(v.word);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

export function sanitizeDrafts(d) {
  const out = {};
  if (d && typeof d === 'object' && !Array.isArray(d)) {
    for (const k of Object.keys(d).slice(0, 50)) {
      if (typeof d[k] === 'string') out[str(k, 60)] = d[k].slice(0, 8000);
    }
  }
  return out;
}

export function mergeBlueprintDefaults(raw) {
  const def = structuredClone(DEFAULT_BLUEPRINT);
  if (!raw || typeof raw !== 'object') return def;
  const types = ['mcq', 'tf', 'gap', 'note', 'match', 'short'];
  const pickTypes = Array.isArray(raw.listeningTypes) ? raw.listeningTypes.filter(x => types.includes(x)) : [];
  const pickStruct = Array.isArray(raw.rewriteStructures) ? raw.rewriteStructures.map(Number).filter(x => [1, 2, 3].includes(x)) : [];
  return {
    durationMinutes: Number(raw.durationMinutes) > 0 ? Number(raw.durationMinutes) : def.durationMinutes,
    listeningMaxPlays: Number(raw.listeningMaxPlays) >= 1 ? Number(raw.listeningMaxPlays) : def.listeningMaxPlays,
    units: Array.isArray(raw.units) && raw.units.length ? raw.units.map(Number).filter(u => u >= 1 && u <= 5) : def.units,
    difficulty: ['All', 'Easy', 'Medium', 'Hard'].includes(raw.difficulty) ? raw.difficulty : def.difficulty,
    listeningTypes: pickTypes.length ? pickTypes : def.listeningTypes,
    rewriteStructures: pickStruct.length ? pickStruct : def.rewriteStructures,
    readingSkills: Array.isArray(raw.readingSkills) ? raw.readingSkills.slice(0, 20).map(x => str(x, 60)) : [],
    partialCredit: raw.partialCredit !== false,
    sections: {
      listening: { ...def.sections.listening, ...(raw.sections?.listening || {}) },
      reading: { ...def.sections.reading, ...(raw.sections?.reading || {}) },
      uoe: { ...def.sections.uoe, ...(raw.sections?.uoe || {}) },
      writing: { ...def.sections.writing, ...(raw.sections?.writing || {}) }
    }
  };
}

// ---------- Pre-migration backup (raw legacy strings, never modified) ----------
const MIGRATED_KEYS = ['HISTORY', 'DRAFTS', 'THEME', 'MISTAKES', 'BLUEPRINT', 'LANG'];

function writePreMigrationBackup(fromVersion) {
  if (safeGet(STORAGE_KEYS.PRE_MIGRATION)) return true; // keep the FIRST untouched original
  const data = {};
  MIGRATED_KEYS.forEach(k => { data[k] = safeGet(STORAGE_KEYS[k]); });
  return safeSet(STORAGE_KEYS.PRE_MIGRATION, JSON.stringify({
    createdAt: new Date().toISOString(),
    fromVersion,
    toVersion: SCHEMA_VERSION,
    data
  }));
}

export function hasPreMigrationBackup() {
  return Boolean(safeGet(STORAGE_KEYS.PRE_MIGRATION));
}

export function restorePreMigrationBackup() {
  const parsed = safeParseJSON(safeGet(STORAGE_KEYS.PRE_MIGRATION), null);
  if (!parsed.ok || !parsed.data?.data) return false;
  try {
    for (const k of MIGRATED_KEYS) {
      const v = parsed.data.data[k];
      if (typeof v === 'string') localStorage.setItem(STORAGE_KEYS[k], v);
      else localStorage.removeItem(STORAGE_KEYS[k]);
    }
    localStorage.removeItem(STORAGE_KEYS.SCHEMA);
    return true;
  } catch {
    return false;
  }
}

// ---------- Migration steps: each one is pure and works on a COPY of the data ----------
const MIGRATIONS = [
  {
    to: '2.1.0',
    run(data) {
      // v2.0 -> v2.1: history/mistakes are re-validated; the blueprint gains paragraph + filter fields.
      data.history = data.history.map(sanitizeHistoryEntry).filter(Boolean);
      data.mistakes = data.mistakes.map(sanitizeMistake).filter(Boolean);
      data.blueprint = mergeBlueprintDefaults(data.blueprint);
      return data;
    }
  }
];

// Backward-compatible loader. Legacy keys are preserved verbatim:
// eng10_hk1_full_hub_v2, eng10_hk1_wp_drafts_v2, eng10_lab_theme
export function loadAndMigrateStorage() {
  const rawHistory = safeGet(STORAGE_KEYS.HISTORY);
  const rawDrafts = safeGet(STORAGE_KEYS.DRAFTS);
  const rawTheme = safeGet(STORAGE_KEYS.THEME);
  const rawSchema = safeGet(STORAGE_KEYS.SCHEMA);
  const savedLang = safeGet(STORAGE_KEYS.LANG);

  const schemaRec = safeParseJSON(rawSchema, null).data;
  const fromVersion = schemaRec?.schemaVersion || ((rawHistory || rawDrafts || rawTheme) ? 'legacy' : null);
  const needsMigration = fromVersion !== SCHEMA_VERSION;

  const parsedH = safeParseJSON(rawHistory, []);
  const parsedD = safeParseJSON(rawDrafts, {});
  const parsedM = safeParseJSON(safeGet(STORAGE_KEYS.MISTAKES), []);
  const parsedBp = safeParseJSON(safeGet(STORAGE_KEYS.BLUEPRINT), null);

  // Corrupt JSON is kept aside, never silently discarded.
  if (!parsedH.ok) {
    safeSet(STORAGE_KEYS.LEGACY_BACKUP, JSON.stringify({ backedUpAt: new Date().toISOString(), rawHistory: parsedH.raw }));
  }

  let data = {
    history: parsedH.ok && Array.isArray(parsedH.data) ? parsedH.data : [],
    drafts: parsedD.ok ? parsedD.data : {},
    mistakes: parsedM.ok && Array.isArray(parsedM.data) ? parsedM.data : [],
    blueprint: parsedBp.ok ? parsedBp.data : null
  };

  let migrationOk = true;
  const hasStoredData = Boolean(rawHistory || rawDrafts || rawTheme || safeGet(STORAGE_KEYS.MISTAKES) || safeGet(STORAGE_KEYS.BLUEPRINT));
  const backupOk = !needsMigration || !hasStoredData || writePreMigrationBackup(fromVersion);

  try {
    // Always sanitize in memory (defends against tampered storage); persist only when safe.
    data = MIGRATIONS.reduce((acc, step) => step.run(acc), data);
    data.drafts = sanitizeDrafts(data.drafts);
  } catch (e) {
    migrationOk = false;
    console.error('Migration failed, original data left untouched:', e);
    data = {
      history: data.history.filter(x => x && typeof x === 'object'),
      drafts: sanitizeDrafts(data.drafts),
      mistakes: data.mistakes.filter(x => x && typeof x === 'object' && x.id),
      blueprint: mergeBlueprintDefaults(data.blueprint)
    };
    toast(savedLang === 'en'
      ? 'Data upgrade failed. Your original data was kept untouched.'
      : 'Nâng cấp dữ liệu thất bại. Dữ liệu gốc của bạn vẫn được giữ nguyên.');
  }

  state.history = data.history;
  state.wpDrafts = data.drafts;
  state.mistakes = data.mistakes;
  state.vocab = sanitizeVocabList(safeParseJSON(safeGet(STORAGE_KEYS.VOCAB), []).data);
  state.blueprint = data.blueprint;
  state.dark = rawTheme === 'dark';
  state.lang = savedLang === 'en' ? 'en' : 'vi';

  // Persist the upgraded structure ONLY when a verified backup of the original exists.
  if (needsMigration && migrationOk && backupOk) {
    const okWrites = [
      !hasStoredData || safeSet(STORAGE_KEYS.HISTORY, JSON.stringify(state.history)),
      !rawDrafts || safeSet(STORAGE_KEYS.DRAFTS, JSON.stringify(state.wpDrafts)),
      !safeGet(STORAGE_KEYS.MISTAKES) || safeSet(STORAGE_KEYS.MISTAKES, JSON.stringify(state.mistakes)),
      !safeGet(STORAGE_KEYS.BLUEPRINT) || safeSet(STORAGE_KEYS.BLUEPRINT, JSON.stringify(state.blueprint))
    ].every(Boolean);
    if (okWrites) {
      safeSet(STORAGE_KEYS.SCHEMA, JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        migratedFrom: fromVersion,
        migratedAt: new Date().toISOString(),
        legacyKeysPreserved: [STORAGE_KEYS.HISTORY, STORAGE_KEYS.DRAFTS, STORAGE_KEYS.THEME]
      }));
    }
  }
}

// ---------- Persistence helpers (all return true on success) ----------
let historySeq = 0;
function newHistoryId() {
  historySeq += 1;
  return `h_${Date.now().toString(36)}_${historySeq}`;
}

export function saveHistory(entry = null) {
  if (entry) {
    entry.id = entry.id || newHistoryId();
    entry.at = entry.at || Date.now();
    state.history.unshift(entry);
  }
  // Unlimited history (bounded only by browser localStorage quota)
  return safeSet(STORAGE_KEYS.HISTORY, JSON.stringify(state.history));
}

export function updateHistoryEntry(id, patch) {
  const idx = state.history.findIndex(h => h.id === id);
  if (idx === -1) return false;
  state.history[idx] = { ...state.history[idx], ...patch };
  return saveHistory();
}

export function saveDrafts() {
  return safeSet(STORAGE_KEYS.DRAFTS, JSON.stringify(state.wpDrafts));
}

export function saveTheme(isDark) {
  return safeSet(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
}

export function saveLang(lang) {
  return safeSet(STORAGE_KEYS.LANG, lang === 'en' ? 'en' : 'vi');
}

export function saveMistakes() {
  return safeSet(STORAGE_KEYS.MISTAKES, JSON.stringify(state.mistakes));
}

export function saveVocab() {
  return safeSet(STORAGE_KEYS.VOCAB, JSON.stringify(state.vocab));
}

export function saveBlueprint(bp) {
  state.blueprint = mergeBlueprintDefaults(bp);
  return safeSet(STORAGE_KEYS.BLUEPRINT, JSON.stringify(state.blueprint));
}

// C1: Exam Autosave persistence
export function saveMockAutosave(payload) {
  if (!payload) {
    safeRemove(STORAGE_KEYS.AUTOSAVE);
    return true;
  }
  return safeSet(STORAGE_KEYS.AUTOSAVE, JSON.stringify(payload));
}

export function loadMockAutosave() {
  const parsed = safeParseJSON(safeGet(STORAGE_KEYS.AUTOSAVE), null);
  if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') return null;
  return parsed.data;
}

export function clearMockAutosave() {
  safeRemove(STORAGE_KEYS.AUTOSAVE);
}

// C2: Safety snapshot before destructive import/replace
export function saveSafetySnapshot(snapshotObj) {
  return safeSet(STORAGE_KEYS.SAFETY_BACKUP, JSON.stringify(snapshotObj));
}

export function loadSafetySnapshot() {
  const parsed = safeParseJSON(safeGet(STORAGE_KEYS.SAFETY_BACKUP), null);
  return parsed.ok ? parsed.data : null;
}

export function getAllUserDataForBackup() {
  return {
    app: 'English 10 Lab',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      history: state.history,
      wpDrafts: state.wpDrafts,
      mistakes: state.mistakes,
      vocab: state.vocab,
      blueprint: state.blueprint,
      preferences: {
        lang: state.lang,
        theme: state.dark ? 'dark' : 'light'
      }
    }
  };
}
