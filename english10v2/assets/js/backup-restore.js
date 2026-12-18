// ==================== C2 BACKUP & RESTORE + SETTINGS DATA MANAGEMENT ====================
import { DEFAULT_BLUEPRINT, state } from './config.js';
import {
  getAllUserDataForBackup,
  saveHistory,
  saveDrafts,
  saveMistakes,
  saveBlueprint,
  clearMockAutosave,
  saveSafetySnapshot,
  loadSafetySnapshot,
  mergeBlueprintDefaults
} from './storage.js';
import { esc, fmtDateISO, showConfirmModal, toast } from './utils.js';
import { t, setLang } from './i18n.js';

let pendingImportPayload = null;

export function validateBackupPayload(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, reason: 'invalidSchema' };
  }
  // Support both v2 wrapped format ({ app, schemaVersion, data: {...} }) and legacy/v1 flat format
  const data = obj.data && typeof obj.data === 'object' ? obj.data : obj;
  const hasAnyKnownField =
    Array.isArray(data.history) ||
    Array.isArray(data.mistakes) ||
    (data.wpDrafts && typeof data.wpDrafts === 'object') ||
    (data.blueprint && typeof data.blueprint === 'object');

  if (!hasAnyKnownField) {
    return { ok: false, reason: 'invalidSchema' };
  }

  return {
    ok: true,
    version: String(obj.schemaVersion || obj.version || '1.0.0'),
    exportedAt: obj.exportedAt || '',
    normalized: {
      history: Array.isArray(data.history) ? data.history.filter(x => x && typeof x === 'object') : [],
      wpDrafts: data.wpDrafts && typeof data.wpDrafts === 'object' && !Array.isArray(data.wpDrafts) ? data.wpDrafts : {},
      mistakes: Array.isArray(data.mistakes) ? data.mistakes.filter(x => x && typeof x === 'object' && x.id) : [],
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
  // Automatically create a safety snapshot before modifying current data
  saveSafetySnapshot(getAllUserDataForBackup());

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
    state.history = mergedHistory;

    state.wpDrafts = { ...normalized.wpDrafts, ...state.wpDrafts };

    const mMap = new Map(state.mistakes.map(m => [m.id, m]));
    for (const m of normalized.mistakes) {
      if (!mMap.has(m.id)) mMap.set(m.id, m);
    }
    state.mistakes = Array.from(mMap.values());

    if (normalized.blueprint) saveBlueprint(normalized.blueprint);
  } else {
    state.history = normalized.history;
    state.wpDrafts = normalized.wpDrafts;
    state.mistakes = normalized.mistakes;
    if (normalized.blueprint) saveBlueprint(normalized.blueprint);
    if (normalized.preferences.theme === 'dark' || normalized.preferences.theme === 'light') {
      applyTheme(normalized.preferences.theme === 'dark', false);
    }
    if (normalized.preferences.lang === 'vi' || normalized.preferences.lang === 'en') {
      setLang(normalized.preferences.lang, false);
    }
  }

  saveHistory();
  saveDrafts();
  saveMistakes();
  toast(t('bk.importSuccess'));
  if (typeof onRefreshAll === 'function') onRefreshAll();
}

export function renderBackupRestorePanel({ applyTheme, onRefreshAll }) {
  const container = document.getElementById('backupRestorePanel');
  if (!container) return;
  const safety = loadSafetySnapshot();

  container.innerHTML = `
    <div class="panel">
      <h3 style="font-size:15.5px;font-weight:800;margin-bottom:6px;">⬇ ${esc(t('bk.exportTitle'))}</h3>
      <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">${esc(t('bk.exportDesc'))}</p>
      <button type="button" class="btn btn-primary" id="bkExportBtn">${esc(t('bk.exportBtn'))}</button>
    </div>

    <div class="panel">
      <h3 style="font-size:15.5px;font-weight:800;margin-bottom:6px;">⬆ ${esc(t('bk.importTitle'))}</h3>
      <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">${esc(t('bk.importDesc'))}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <label class="btn btn-soft" style="cursor:pointer;">
          ${esc(t('bk.chooseFile'))}
          <input type="file" id="bkFileInput" accept=".json,application/json" style="display:none;" />
        </label>
        ${safety ? `<button type="button" class="btn btn-outline btn-sm" id="bkRestoreSafetyBtn">${esc(t('bk.restoreSafety'))}</button>` : ''}
      </div>
      <div id="bkPreviewBox" class="hidden"></div>
    </div>

    <div class="danger-zone">
      <h3 style="font-size:15px;font-weight:800;color:var(--danger);margin-bottom:10px;">⚠️ ${esc(t('bk.dangerTitle'))}</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline btn-sm" id="bkClearHistoryBtn">${esc(t('bk.clearHistory'))}</button>
        <button type="button" class="btn btn-outline btn-sm" id="bkClearMistakesBtn">${esc(t('bk.clearMistakes'))}</button>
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

  document.getElementById('bkFileInput').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const preview = document.getElementById('bkPreviewBox');
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const res = validateBackupPayload(parsed);
        if (!res.ok) {
          pendingImportPayload = null;
          preview.className = 'backup-preview';
          preview.innerHTML = `<div class="fb-bad">✗ ${esc(t('bk.invalidSchema'))}</div>`;
          toast(t('bk.invalidSchema'));
          return;
        }
        pendingImportPayload = res.normalized;
        preview.className = 'backup-preview';
        preview.innerHTML = `
          <div style="font-weight:700;margin-bottom:6px;">${esc(t('bk.previewTitle'))} ${esc(file.name)}</div>
          <ul style="margin-left:18px;margin-bottom:10px;color:var(--text-muted);">
            <li>Schema Version: <strong>${esc(res.version)}</strong>${res.exportedAt ? ` (${esc(res.exportedAt.slice(0, 10))})` : ''}</li>
            <li>History entries: <strong>${res.normalized.history.length}</strong></li>
            <li>Mistake Notebook items: <strong>${res.normalized.mistakes.length}</strong></li>
            <li>Writing Drafts: <strong>${Object.keys(res.normalized.wpDrafts).length}</strong></li>
          </ul>
          <div style="display:grid;gap:6px;margin-bottom:12px;">
            <label style="display:flex;align-items:center;gap:7px;cursor:pointer;">
              <input type="radio" name="bkImportMode" value="merge" checked /> ${esc(t('bk.modeMerge'))}
            </label>
            <label style="display:flex;align-items:center;gap:7px;cursor:pointer;">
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
