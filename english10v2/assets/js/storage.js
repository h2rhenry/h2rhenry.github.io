// ==================== LOCALSTORAGE & BACKWARD-COMPATIBLE MIGRATION ====================
import { STORAGE_KEYS, SCHEMA_VERSION, DEFAULT_BLUEPRINT, state } from './config.js';
import { toast } from './utils.js';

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
  try { localStorage.removeItem(key); } catch {}
}

function safeParseJSON(raw, fallback) {
  if (raw == null || raw === '') return { ok: true, data: fallback };
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: false, data: fallback, raw };
  }
}

// Backward-compatible schema migration preserving legacy keys:
// eng10_hk1_full_hub_v2, eng10_hk1_wp_drafts_v2, eng10_lab_theme
export function loadAndMigrateStorage() {
  const rawHistory = safeGet(STORAGE_KEYS.HISTORY);
  const rawDrafts = safeGet(STORAGE_KEYS.DRAFTS);
  const rawTheme = safeGet(STORAGE_KEYS.THEME);
  const rawSchema = safeGet(STORAGE_KEYS.SCHEMA);

  const parsedH = safeParseJSON(rawHistory, []);
  if (parsedH.ok && Array.isArray(parsedH.data)) {
    state.history = parsedH.data;
  } else if (!parsedH.ok) {
    // Preserve corrupt legacy payload safely before falling back
    safeSet(STORAGE_KEYS.LEGACY_BACKUP, JSON.stringify({
      backedUpAt: new Date().toISOString(),
      rawHistory: parsedH.raw
    }));
    state.history = [];
  }

  const parsedD = safeParseJSON(rawDrafts, {});
  if (parsedD.ok && parsedD.data && typeof parsedD.data === 'object' && !Array.isArray(parsedD.data)) {
    state.wpDrafts = parsedD.data;
  } else {
    state.wpDrafts = {};
  }

  state.dark = rawTheme === 'dark';

  const savedLang = safeGet(STORAGE_KEYS.LANG);
  state.lang = savedLang === 'en' ? 'en' : 'vi';

  const parsedM = safeParseJSON(safeGet(STORAGE_KEYS.MISTAKES), []);
  state.mistakes = parsedM.ok && Array.isArray(parsedM.data) ? parsedM.data : [];

  const parsedBp = safeParseJSON(safeGet(STORAGE_KEYS.BLUEPRINT), null);
  if (parsedBp.ok && parsedBp.data && typeof parsedBp.data === 'object') {
    state.blueprint = mergeBlueprintDefaults(parsedBp.data);
  } else {
    state.blueprint = structuredClone(DEFAULT_BLUEPRINT);
  }

  // Record schema version metadata if first v2 boot
  if (!rawSchema) {
    safeSet(STORAGE_KEYS.SCHEMA, JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      migratedAt: new Date().toISOString(),
      legacyKeysPreserved: [STORAGE_KEYS.HISTORY, STORAGE_KEYS.DRAFTS, STORAGE_KEYS.THEME]
    }));
  }
}

export function mergeBlueprintDefaults(raw) {
  const def = structuredClone(DEFAULT_BLUEPRINT);
  if (!raw || typeof raw !== 'object') return def;
  return {
    durationMinutes: Number(raw.durationMinutes) > 0 ? Number(raw.durationMinutes) : def.durationMinutes,
    listeningMaxPlays: Number(raw.listeningMaxPlays) >= 1 ? Number(raw.listeningMaxPlays) : def.listeningMaxPlays,
    units: Array.isArray(raw.units) && raw.units.length ? raw.units.map(Number).filter(u => u >= 1 && u <= 5) : def.units,
    difficulty: ['All', 'Easy', 'Medium', 'Hard'].includes(raw.difficulty) ? raw.difficulty : def.difficulty,
    sections: {
      listening: { ...def.sections.listening, ...(raw.sections?.listening || {}) },
      reading: { ...def.sections.reading, ...(raw.sections?.reading || {}) },
      uoe: { ...def.sections.uoe, ...(raw.sections?.uoe || {}) },
      writing: { ...def.sections.writing, ...(raw.sections?.writing || {}) }
    }
  };
}

export function saveHistory(entry = null) {
  if (entry) state.history.unshift(entry);
  state.history = state.history.slice(0, 150);
  safeSet(STORAGE_KEYS.HISTORY, JSON.stringify(state.history));
}

export function saveDrafts() {
  safeSet(STORAGE_KEYS.DRAFTS, JSON.stringify(state.wpDrafts));
}

export function saveTheme(isDark) {
  safeSet(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
}

export function saveLang(lang) {
  safeSet(STORAGE_KEYS.LANG, lang === 'en' ? 'en' : 'vi');
}

export function saveMistakes() {
  safeSet(STORAGE_KEYS.MISTAKES, JSON.stringify(state.mistakes));
}

export function saveBlueprint(bp) {
  state.blueprint = mergeBlueprintDefaults(bp);
  safeSet(STORAGE_KEYS.BLUEPRINT, JSON.stringify(state.blueprint));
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
      blueprint: state.blueprint,
      preferences: {
        lang: state.lang,
        theme: state.dark ? 'dark' : 'light'
      }
    }
  };
}
