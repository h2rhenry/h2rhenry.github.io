import { DB_CONFIG, STORAGE_KEYS, GEMINI_CONFIG, BACKUP_SCHEMA_VERSION } from '../core/constants.js';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
      return;
    }
    const request = indexedDB.open(DB_CONFIG.NAME, DB_CONFIG.VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(DB_CONFIG.STORES.ACTIVE_EXAM)) {
        db.createObjectStore(DB_CONFIG.STORES.ACTIVE_EXAM, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(DB_CONFIG.STORES.RESULTS)) {
        const store = db.createObjectStore(DB_CONFIG.STORES.RESULTS, { keyPath: 'id' });
        store.createIndex('finishedAt', 'finishedAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Không mở được IndexedDB.'));
  });
  return dbPromise;
}

function runTx(storeName, mode, handler) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let requestResult;
        try {
          const req = handler(store);
          if (req && typeof req.onsuccess !== 'undefined') {
            req.onsuccess = () => {
              requestResult = req.result;
            };
          }
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve(requestResult);
        tx.onerror = () => reject(tx.error || new Error('Lỗi giao dịch IndexedDB.'));
        tx.onabort = () => reject(tx.error || new Error('Giao dịch IndexedDB bị hủy.'));
      })
  );
}

/* ===== Active Exam ===== */
export async function saveActiveExam(session) {
  return runTx(DB_CONFIG.STORES.ACTIVE_EXAM, 'readwrite', (store) =>
    store.put({ ...session, id: 'current' })
  );
}

export async function getActiveExam() {
  return runTx(DB_CONFIG.STORES.ACTIVE_EXAM, 'readonly', (store) => store.get('current'));
}

export async function clearActiveExam() {
  return runTx(DB_CONFIG.STORES.ACTIVE_EXAM, 'readwrite', (store) => store.delete('current'));
}

/* ===== Results / History ===== */
export async function saveResult(result) {
  return runTx(DB_CONFIG.STORES.RESULTS, 'readwrite', (store) => store.put(result));
}

export async function getResultById(id) {
  return runTx(DB_CONFIG.STORES.RESULTS, 'readonly', (store) => store.get(id));
}

export async function getAllResults() {
  const list = await runTx(DB_CONFIG.STORES.RESULTS, 'readonly', (store) => store.getAll());
  return (list || []).sort((a, b) => (b.finishedAt || b.startedAt || 0) - (a.finishedAt || a.startedAt || 0));
}

export async function deleteResultById(id) {
  return runTx(DB_CONFIG.STORES.RESULTS, 'readwrite', (store) => store.delete(id));
}

export async function clearAllResults() {
  return runTx(DB_CONFIG.STORES.RESULTS, 'readwrite', (store) => store.clear());
}

/* ===== Storage Quota ===== */
export async function getStorageEstimate() {
  if (navigator.storage && typeof navigator.storage.estimate === 'function') {
    return navigator.storage.estimate();
  }
  return null;
}

/* ===== Export / Import Backup (KHÔNG lưu API Key) ===== */
export async function exportHistoryBackup() {
  const results = await getAllResults();
  return {
    app: 'Physics 10 Exam',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    results,
  };
}

export function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Tệp sao lưu không phải đối tượng JSON hợp lệ.');
  }
  if (!Array.isArray(payload.results)) {
    throw new Error('Thiếu danh sách kết quả ("results") trong tệp sao lưu.');
  }
  for (const item of payload.results) {
    if (!item || typeof item !== 'object' || !item.id || !item.examCode) {
      throw new Error('Một bản ghi lịch sử thiếu mã định danh (id) hoặc mã đề (examCode).');
    }
  }
  return true;
}

export async function importHistoryBackup(payload) {
  validateBackupPayload(payload);
  let importedCount = 0;
  for (const item of payload.results) {
    await saveResult(item);
    importedCount += 1;
  }
  return importedCount;
}

/* ===== Settings / API Key (localStorage) ===== */
export function getApiKey() {
  return (localStorage.getItem(STORAGE_KEYS.API_KEY) || '').trim();
}

export function setApiKey(key) {
  const cleaned = String(key || '').trim();
  if (cleaned) {
    localStorage.setItem(STORAGE_KEYS.API_KEY, cleaned);
  } else {
    localStorage.removeItem(STORAGE_KEYS.API_KEY);
  }
}

export function removeApiKey() {
  localStorage.removeItem(STORAGE_KEYS.API_KEY);
  localStorage.removeItem(STORAGE_KEYS.API_STATUS);
}

export function getSelectedModel() {
  const saved = localStorage.getItem(STORAGE_KEYS.MODEL);
  const valid = GEMINI_CONFIG.MODELS.some((m) => m.id === saved);
  return valid ? saved : GEMINI_CONFIG.DEFAULT_MODEL;
}

export function setSelectedModel(modelId) {
  localStorage.setItem(STORAGE_KEYS.MODEL, modelId);
}

export function getLastApiStatus() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.API_STATUS) || 'null');
  } catch {
    return null;
  }
}

export function setLastApiStatus(statusObj) {
  localStorage.setItem(STORAGE_KEYS.API_STATUS, JSON.stringify({
    ok: Boolean(statusObj?.ok),
    message: String(statusObj?.message || ''),
    checkedAt: Date.now(),
  }));
}

export function isApiPromptDismissed() {
  return localStorage.getItem(STORAGE_KEYS.API_PROMPT_DISMISSED) === '1';
}

export function setApiPromptDismissed(val) {
  if (val) {
    localStorage.setItem(STORAGE_KEYS.API_PROMPT_DISMISSED, '1');
  } else {
    localStorage.removeItem(STORAGE_KEYS.API_PROMPT_DISMISSED);
  }
}
