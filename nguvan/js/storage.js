/* =========================================================
   Quản lý localStorage (API Key, Model, Bản nháp, Lịch sử)
   ========================================================= */

window.StorageService = (function () {
  const KEYS = {
    API_KEY: "doc_hieu_gemini_api_key",
    MODEL: "doc_hieu_gemini_model",
    CUSTOM_MODEL: "doc_hieu_gemini_custom_model",
    DRAFTS: "doc_hieu_drafts_v1",
    HISTORY: "doc_hieu_history_v1"
  };

  function safeReadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Bỏ qua nếu bộ nhớ đầy hoặc bị chặn
    }
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  return {
    getApiKey() {
      return (localStorage.getItem(KEYS.API_KEY) || "").trim();
    },
    setApiKey(key) {
      const clean = (key || "").trim();
      if (clean) {
        localStorage.setItem(KEYS.API_KEY, clean);
      } else {
        localStorage.removeItem(KEYS.API_KEY);
      }
    },
    getModelSelection() {
      return localStorage.getItem(KEYS.MODEL) || "gemini-3.5-flash-lite";
    },
    getCustomModel() {
      return (localStorage.getItem(KEYS.CUSTOM_MODEL) || "").trim();
    },
    setModel(selection, customValue) {
      localStorage.setItem(KEYS.MODEL, selection || "gemini-3.5-flash-lite");
      localStorage.setItem(KEYS.CUSTOM_MODEL, (customValue || "").trim());
    },
    getActiveModel() {
      const sel = this.getModelSelection();
      if (sel === "custom") {
        return this.getCustomModel() || "gemini-3.5-flash-lite";
      }
      return sel;
    },
    getDraft(examId) {
      const all = safeReadJSON(KEYS.DRAFTS, {});
      return all[examId] || {};
    },
    saveDraft(examId, answersMap) {
      const all = safeReadJSON(KEYS.DRAFTS, {});
      all[examId] = answersMap;
      safeWriteJSON(KEYS.DRAFTS, all);
    },
    clearDraft(examId) {
      const all = safeReadJSON(KEYS.DRAFTS, {});
      delete all[examId];
      safeWriteJSON(KEYS.DRAFTS, all);
    },
    getHistory() {
      return safeReadJSON(KEYS.HISTORY, []);
    },
    addHistoryEntry(entry) {
      const list = this.getHistory();
      list.unshift({
        ...entry,
        dateKey: getTodayKey(),
        createdAt: new Date().toISOString()
      });
      safeWriteJSON(KEYS.HISTORY, list.slice(0, 60));
    },
    clearHistory() {
      localStorage.removeItem(KEYS.HISTORY);
    },
    getTodayStats() {
      const today = getTodayKey();
      const items = this.getHistory().filter((item) => item.dateKey === today);
      const totalTokens = items.reduce(
        (sum, item) => sum + (item.usage?.totalTokenCount || 0),
        0
      );
      return {
        gradedCount: items.length,
        totalTokens
      };
    }
  };
})();
