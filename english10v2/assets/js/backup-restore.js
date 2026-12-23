// ==================== C2 BACKUP & RESTORE + SETTINGS DATA MANAGEMENT ====================
import { DEFAULT_BLUEPRINT, SCHEMA_VERSION, STORAGE_KEYS, state } from './config.js';
import {
  getAllUserDataForBackup,
  saveHistory,
  saveDrafts,
  saveMistakes,
  saveVocab,
  sanitizeVocabList,
  normVocabWord,
  saveBlueprint,
  clearMockAutosave,
  saveSafetySnapshot,
  loadSafetySnapshot,
  mergeBlueprintDefaults,
  sanitizeHistoryEntry,
  sanitizeMistake,
  sanitizeDrafts,
  hasPreMigrationBackup,
  restorePreMigrationBackup
} from './storage.js';
import { icon } from './icons.js';
import { esc, fmtDateISO, showConfirmModal, toast } from './utils.js';
import { t, setLang } from './i18n.js';

let pendingImportPayload = null;

const majorOf = v => Number(String(v).split('.')[0]) || 0;

export function validateBackupPayload(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, reason: 'invalidSchema' };
  }
  if (obj.app !== undefined && obj.app !== 'English 10 Lab') return { ok: false, reason: 'invalidApp' };

  // Supports: wrapped v2 format, legacy flat format, and raw LocalStorage dumps of the legacy keys.
  let data = obj.data && typeof obj.data === 'object' ? obj.data : obj;
  const legacyHist = obj[STORAGE_KEYS.HISTORY];
  const legacyDrafts = obj[STORAGE_KEYS.DRAFTS];
  if (legacyHist !== undefined || legacyDrafts !== undefined) {
    const pj = v => { try { return typeof v === 'string' ? JSON.parse(v) : v; } catch { return null; } };
    data = { history: pj(legacyHist), wpDrafts: pj(legacyDrafts) };
  }

  const hasAnyKnownField =
    Array.isArray(data.history) ||
    Array.isArray(data.mistakes) ||
    Array.isArray(data.vocab) ||
    (data.wpDrafts && typeof data.wpDrafts === 'object' && !Array.isArray(data.wpDrafts)) ||
    (data.blueprint && typeof data.blueprint === 'object');
  if (!hasAnyKnownField) return { ok: false, reason: 'invalidSchema' };

  // Each declared collection must have the right type (required fields check)
  if (data.history !== undefined && !Array.isArray(data.history)) return { ok: false, reason: 'invalidSchema' };
  if (data.mistakes !== undefined && !Array.isArray(data.mistakes)) return { ok: false, reason: 'invalidSchema' };

  const version = String(obj.schemaVersion || obj.version || '1.0.0');
  if (majorOf(version) > majorOf(SCHEMA_VERSION)) return { ok: false, reason: 'newerVersion', version };

  // Never trust imported content: every record is rebuilt field by field (no HTML, no code, bounded sizes).
  const history = (Array.isArray(data.history) ? data.history : []).map(sanitizeHistoryEntry).filter(Boolean);
  const mistakes = (Array.isArray(data.mistakes) ? data.mistakes : []).map(sanitizeMistake).filter(Boolean);
  const vocab = Array.isArray(data.vocab) ? sanitizeVocabList(data.vocab) : null;
  const skipped = (Array.isArray(data.vocab) ? data.vocab.length - vocab.length : 0)
    + (Array.isArray(data.history) ? data.history.length : 0) - history.length
    + (Array.isArray(data.mistakes) ? data.mistakes.length : 0) - mistakes.length;

  return {
    ok: true,
    version,
    exportedAt: String(obj.exportedAt || '').slice(0, 40),
    skipped,
    normalized: {
      history,
      wpDrafts: sanitizeDrafts(data.wpDrafts),
      mistakes,
      vocab,
      blueprint: data.blueprint && typeof data.blueprint === 'object' ? mergeBlueprintDefaults(data.blueprint) : null,
      preferences: data.preferences && typeof data.preferences === 'object' ? data.preferences : {}
    }
  };
}

export function exportBackupJSON() {
  const payload = getAllUserDataForBackup();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `English-10-Lab-Backup-${fmtDateISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast(t('bk.exported'));
}

export function applyValidatedImport(normalized, mode, { applyTheme, onRefreshAll }) {
  // Safety snapshot BEFORE touching anything; used to roll back if any write fails.
  const snapshot = getAllUserDataForBackup();
  saveSafetySnapshot(snapshot);
  const prevBlueprint = structuredClone(state.blueprint);

  try {
    if (mode === 'merge') {
      const existingKeys = new Set(state.history.map(h => `${h.skill}|${h.title}|${h.time}|${h.score10}`));
      const mergedHistory = [...state.history];
      for (const item of normalized.history) {
        const k = `${item.skill}|${item.title}|${item.time}|${item.score10}`;
        if (!existingKeys.has(k)) {
          mergedHistory.push(item);
          existingKeys.add(k);
        }
      }
      // newest first (entries without timestamps stay in place at the end)
      state.history = mergedHistory.sort((a, b) => (b.at || 0) - (a.at || 0));
      state.wpDrafts = { ...normalized.wpDrafts, ...state.wpDrafts };
      const mMap = new Map(state.mistakes.map(m => [m.id, m]));
      for (const m of normalized.mistakes) if (!mMap.has(m.id)) mMap.set(m.id, m);
      state.mistakes = Array.from(mMap.values());
      if (normalized.vocab) {
        const have = new Set(state.vocab.map(v => normVocabWord(v.word)));
        for (const v of normalized.vocab) if (!have.has(normVocabWord(v.word))) { state.vocab.push(v); have.add(normVocabWord(v.word)); }
      }
      // merge keeps the learner's CURRENT blueprint and preferences
    } else {
      state.history = normalized.history;
      state.wpDrafts = normalized.wpDrafts;
      state.mistakes = normalized.mistakes;
      if (normalized.vocab) state.vocab = normalized.vocab; // old backups without a vocab field keep the current notebook
      if (normalized.blueprint) state.blueprint = normalized.blueprint;
    }

    const writes = [saveHistory(), saveDrafts(), saveMistakes(), saveVocab(), saveBlueprint(state.blueprint)];
    if (!writes.every(Boolean)) throw new Error('storage write failed');

    if (mode !== 'merge') {
      if (normalized.preferences.theme === 'dark' || normalized.preferences.theme === 'light') {
        applyTheme(normalized.preferences.theme === 'dark', false);
      }
      if (normalized.preferences.lang === 'vi' || normalized.preferences.lang === 'en') {
        setLang(normalized.preferences.lang, false);
      }
    }
  } catch (e) {
    console.error('Import failed, rolling back:', e);
    state.history = snapshot.data.history;
    state.wpDrafts = snapshot.data.wpDrafts;
    state.mistakes = snapshot.data.mistakes;
    state.vocab = snapshot.data.vocab || state.vocab;
    state.blueprint = prevBlueprint;
    saveHistory(); saveDrafts(); saveMistakes(); saveVocab(); saveBlueprint(prevBlueprint);
    toast(t('bk.importFailedRollback'));
    return false;
  }

  toast(t('bk.importSuccess'));
  if (typeof onRefreshAll === 'function') onRefreshAll();
  return true;
}

export function renderBackupRestorePanel({ applyTheme, onRefreshAll }) {
  const container = document.getElementById('backupRestorePanel');
  if (!container) return;
  const safety = loadSafetySnapshot();

  container.innerHTML = `
    <div class="panel">
      <h3 class="panel-title">${icon('download')} ${esc(t('bk.exportTitle'))}</h3>
      <p class="muted small mb">${esc(t('bk.exportDesc'))}</p>
      <button type="button" class="btn btn-primary" id="bkExportBtn">${esc(t('bk.exportBtn'))}</button>
    </div>

    <div class="panel">
      <h3 class="panel-title">${icon('upload')} ${esc(t('bk.importTitle'))}</h3>
      <p class="muted small mb">${esc(t('bk.importDesc'))}</p>
      <div class="inline-actions">
        <label class="btn btn-soft file-btn">
          ${esc(t('bk.chooseFile'))}
          <input type="file" id="bkFileInput" accept=".json,application/json" class="visually-hidden" />
        </label>
        ${safety ? `<button type="button" class="btn btn-outline btn-sm" id="bkRestoreSafetyBtn">${esc(t('bk.restoreSafety'))}</button>` : ''}
        ${hasPreMigrationBackup() ? `<button type="button" class="btn btn-outline btn-sm" id="bkRestorePreMigBtn">${esc(t('bk.restorePreMigration'))}</button>` : ''}
      </div>
      <div id="bkPreviewBox" class="hidden"></div>
    </div>

    <div class="danger-zone">
      <h3 class="panel-title danger-title">${icon('triangle-alert')} ${esc(t('bk.dangerTitle'))}</h3>
      <div class="inline-actions">
        <button type="button" class="btn btn-outline btn-sm" id="bkClearHistoryBtn">${esc(t('bk.clearHistory'))}</button>
        <button type="button" class="btn btn-outline btn-sm" id="bkClearMistakesBtn">${esc(t('bk.clearMistakes'))}</button>
        <button type="button" class="btn btn-outline btn-sm" id="bkClearVocabBtn">${esc(t('bk.clearVocab'))}</button>
        <button type="button" class="btn btn-outline btn-sm" id="bkResetDefaultsBtn">${esc(t('bk.resetDefaults'))}</button>
        <button type="button" class="btn btn-danger btn-sm" id="bkClearAllBtn">${esc(t('bk.clearAll'))}</button>
      </div>
    </div>`;

  document.getElementById('bkExportBtn').addEventListener('click', exportBackupJSON);

  const safetyBtn = document.getElementById('bkRestoreSafetyBtn');
  if (safetyBtn) {
    safetyBtn.addEventListener('click', async () => {
      const snap = loadSafetySnapshot();
      if (!snap) { toast(t('bk.noSafety')); return; }
      const v = validateBackupPayload(snap);
      if (!v.ok) { toast(t('bk.invalidSchema')); return; }
      const ok = await showConfirmModal({
        title: t('bk.restoreSafety'),
        bodyHtml: `<p>${esc(t('bk.modeReplace'))}</p>`,
        confirmLabel: t('common.confirm'),
        cancelLabel: t('common.cancel')
      });
      if (!ok) return;
      applyValidatedImport(v.normalized, 'replace', { applyTheme, onRefreshAll });
      toast(t('bk.safetyRestored'));
      renderBackupRestorePanel({ applyTheme, onRefreshAll });
    });
  }

  document.getElementById('bkRestorePreMigBtn')?.addEventListener('click', async () => {
    const ok = await showConfirmModal({
      title: t('bk.restorePreMigration'),
      bodyHtml: `<p>${esc(t('bk.restorePreMigrationBody'))}</p>`,
      confirmLabel: t('common.confirm'),
      cancelLabel: t('common.cancel'),
      danger: true
    });
    if (!ok) return;
    if (restorePreMigrationBackup()) location.reload();
    else toast(t('bk.importFailedRollback'));
  });

  document.getElementById('bkFileInput').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast(t('bk.tooLarge')); e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const preview = document.getElementById('bkPreviewBox');
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const res = validateBackupPayload(parsed);
        if (!res.ok) {
          pendingImportPayload = null;
          preview.className = 'backup-preview';
          const msgKey = res.reason === 'newerVersion' ? 'bk.newerVersion' : (res.reason === 'invalidApp' ? 'bk.invalidApp' : 'bk.invalidSchema');
          preview.innerHTML = `<div class="fb-bad">✗ ${esc(t(msgKey, { v: res.version || '' }))}</div>`;
          toast(t(msgKey, { v: res.version || '' }));
          return;
        }
        pendingImportPayload = res.normalized;
        preview.className = 'backup-preview';
        preview.innerHTML = `
          <div class="preview-title">${esc(t('bk.previewTitle'))} ${esc(file.name)}</div>
          <ul class="preview-list">
            <li>${esc(t('bk.schemaVersion'))}: <strong>${esc(res.version)}</strong>${res.exportedAt ? ` (${esc(res.exportedAt.slice(0, 10))})` : ''}</li>
            <li>${esc(t('bk.entriesHistory'))}: <strong>${res.normalized.history.length}</strong></li>
            <li>${esc(t('bk.entriesMistakes'))}: <strong>${res.normalized.mistakes.length}</strong></li>
            <li>${esc(t('bk.entriesVocab'))}: <strong>${res.normalized.vocab ? res.normalized.vocab.length : 0}</strong></li>
            <li>${esc(t('bk.entriesDrafts'))}: <strong>${Object.keys(res.normalized.wpDrafts).length}</strong></li>${res.skipped > 0 ? `<li class="fb-blank">${esc(t('bk.skipped', { n: res.skipped }))}</li>` : ''}
          </ul>
          <div class="preview-modes">
            <label class="radio-line">
              <input type="radio" name="bkImportMode" value="merge" checked /> ${esc(t('bk.modeMerge'))}
            </label>
            <label class="radio-line">
              <input type="radio" name="bkImportMode" value="replace" /> ${esc(t('bk.modeReplace'))}
            </label>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="bkApplyImportBtn">${esc(t('bk.applyImport'))}</button>`;

        document.getElementById('bkApplyImportBtn').addEventListener('click', async () => {
          if (!pendingImportPayload) return;
          const mode = preview.querySelector('input[name="bkImportMode"]:checked')?.value || 'merge';
          const confirmed = await showConfirmModal({
            title: t('bk.applyImport'),
            bodyHtml: `<p>${esc(mode === 'replace' ? t('bk.modeReplace') : t('bk.modeMerge'))}</p>`,
            confirmLabel: t('common.confirm'),
            cancelLabel: t('common.cancel'),
            danger: mode === 'replace'
          });
          if (!confirmed) return;
          applyValidatedImport(pendingImportPayload, mode, { applyTheme, onRefreshAll });
          pendingImportPayload = null;
          renderBackupRestorePanel({ applyTheme, onRefreshAll });
        });
      } catch {
        pendingImportPayload = null;
        preview.className = 'backup-preview';
        preview.innerHTML = `<div class="fb-bad">✗ ${esc(t('bk.invalidJson'))}</div>`;
        toast(t('bk.invalidJson'));
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('bkClearHistoryBtn').addEventListener('click', async () => {
    const ok = await showConfirmModal({
      title: t('stats.clearConfirmTitle'),
      bodyHtml: `<p>${esc(t('stats.clearConfirmBody'))}</p>`,
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      danger: true
    });
    if (!ok) return;
    state.history = [];
    saveHistory();
    toast(t('stats.cleared'));
    if (typeof onRefreshAll === 'function') onRefreshAll();
  });

  document.getElementById('bkClearMistakesBtn').addEventListener('click', async () => {
    const ok = await showConfirmModal({
      title: t('bk.clearMistakes'),
      bodyHtml: `<p>${esc(t('bk.confirmClearMistakes'))}</p>`,
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      danger: true
    });
    if (!ok) return;
    state.mistakes = [];
    saveMistakes();
    toast(t('bk.doneClearMistakes'));
    if (typeof onRefreshAll === 'function') onRefreshAll();
  });

  document.getElementById('bkClearVocabBtn').addEventListener('click', async () => {
    const ok = await showConfirmModal({
      title: t('bk.clearVocab'),
      bodyHtml: `<p>${esc(t('bk.confirmClearVocab'))}</p>`,
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      danger: true
    });
    if (!ok) return;
    state.vocab = [];
    saveVocab();
    toast(t('bk.doneClearVocab'));
    if (typeof onRefreshAll === 'function') onRefreshAll();
  });

  document.getElementById('bkResetDefaultsBtn').addEventListener('click', async () => {
    const ok = await showConfirmModal({
      title: t('bk.resetDefaults'),
      bodyHtml: `<p>${esc(t('bk.confirmResetDefaults'))}</p>`,
      confirmLabel: t('common.confirm'),
      cancelLabel: t('common.cancel')
    });
    if (!ok) return;
    saveBlueprint(structuredClone(DEFAULT_BLUEPRINT));
    applyTheme(false, false);
    setLang('vi', false);
    toast(t('bk.doneResetDefaults'));
    if (typeof onRefreshAll === 'function') onRefreshAll();
  });

  document.getElementById('bkClearAllBtn').addEventListener('click', async () => {
    const ok = await showConfirmModal({
      title: t('bk.clearAll'),
      bodyHtml: `<p>${esc(t('bk.confirmClearAll'))}</p>`,
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      danger: true
    });
    if (!ok) return;
    saveSafetySnapshot(getAllUserDataForBackup());
    state.history = [];
    state.mistakes = [];
    state.wpDrafts = {};
    clearMockAutosave();
    saveHistory();
    saveMistakes();
    saveDrafts();
    toast(t('bk.doneClearAll'));
    if (typeof onRefreshAll === 'function') onRefreshAll();
  });
}
