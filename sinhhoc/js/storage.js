/**
 * storage.js — Versioned LocalStorage state manager
 * Handles Settings, Practice History, Exam History, Mistakes, Bookmarks, Active Exam Session
 */
const BioStorage = (() => {
  const STORAGE_KEY = "bio10_hk1_platform_v1";
  const SCHEMA_VERSION = 1;

  const defaultData = () => ({
    version: SCHEMA_VERSION,
    settings: {
      theme: "light",
      soundEnabled: true,
      reducedMotion: false,
      instantFeedback: true
    },
    practiceHistory: [],     // { id, questionId, type, topic, isCorrect, score, maxScore, userAnswer, timestamp }
    examHistory: [],         // { id, examCode, startedAt, submittedAt, durationSec, totalScore, maxScore, sectionScores, summary, answers }
    mistakes: {},            // questionId -> { wrongCount, lastWrongAt, lastCorrectAt, resolved }
    bookmarks: [],           // array of questionIds
    activeExam: null,        // { attemptId, examCode, questionOrder, currentIndex, answers, flags, startedAt, endsAt, submitted }
    studyDates: {}           // YYYY-MM-DD -> count
  });

  function safeParse(raw) {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaultData();
      const base = defaultData();
      return {
        version: SCHEMA_VERSION,
        settings: { ...base.settings, ...(parsed.settings || {}) },
        practiceHistory: Array.isArray(parsed.practiceHistory) ? parsed.practiceHistory : [],
        examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
        mistakes: parsed.mistakes && typeof parsed.mistakes === "object" ? parsed.mistakes : {},
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        activeExam: parsed.activeExam && typeof parsed.activeExam === "object" ? parsed.activeExam : null,
        studyDates: parsed.studyDates && typeof parsed.studyDates === "object" ? parsed.studyDates : {}
      };
    } catch {
      return defaultData();
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultData();
      return safeParse(raw);
    } catch {
      return defaultData();
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, version: SCHEMA_VERSION }));
      return true;
    } catch (e) {
      console.error("LocalStorage save failed:", e);
      return false;
    }
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function recordPracticeResult(result) {
    const data = load();
    data.practiceHistory.unshift({
      id: "P_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      ...result,
      timestamp: Date.now()
    });
    if (data.practiceHistory.length > 1000) data.practiceHistory.length = 1000;

    const tk = todayKey();
    data.studyDates[tk] = (data.studyDates[tk] || 0) + 1;

    updateMistakeEntry(data, result.questionId, result.isCorrect);
    save(data);
    return data;
  }

  function updateMistakeEntry(data, questionId, isCorrect) {
    const prev = data.mistakes[questionId] || { wrongCount: 0, lastWrongAt: null, lastCorrectAt: null, resolved: false };
    if (isCorrect) {
      prev.lastCorrectAt = Date.now();
      if (prev.wrongCount > 0) prev.resolved = true;
    } else {
      prev.wrongCount += 1;
      prev.lastWrongAt = Date.now();
      prev.resolved = false;
    }
    data.mistakes[questionId] = prev;
  }

  function recordExamResult(examRecord, questionResults) {
    const data = load();
    // Guard against duplicate submission by attemptId
    if (data.examHistory.some((e) => e.attemptId && e.attemptId === examRecord.attemptId)) {
      return data;
    }
    data.examHistory.unshift(examRecord);
    const tk = todayKey();
    data.studyDates[tk] = (data.studyDates[tk] || 0) + questionResults.length;

    questionResults.forEach((qr) => {
      updateMistakeEntry(data, qr.questionId, qr.isFullCorrect);
    });
    data.activeExam = null;
    save(data);
    return data;
  }

  function toggleBookmark(questionId) {
    const data = load();
    const idx = data.bookmarks.indexOf(questionId);
    let added = false;
    if (idx === -1) {
      data.bookmarks.push(questionId);
      added = true;
    } else {
      data.bookmarks.splice(idx, 1);
    }
    save(data);
    return added;
  }

  function saveActiveExam(session) {
    const data = load();
    data.activeExam = session;
    save(data);
  }

  function clearActiveExam() {
    const data = load();
    data.activeExam = null;
    save(data);
  }

  function updateSettings(partial) {
    const data = load();
    data.settings = { ...data.settings, ...partial };
    save(data);
    return data.settings;
  }

  function exportAllJSON() {
    return JSON.stringify(load(), null, 2);
  }

  function importAllJSON(jsonString) {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== "object" || !("settings" in parsed || "practiceHistory" in parsed || "examHistory" in parsed)) {
      throw new Error("Tệp JSON không đúng định dạng sao lưu của BIOLOGY 10.");
    }
    const clean = safeParse(JSON.stringify(parsed));
    save(clean);
    return clean;
  }

  function clearAll() {
    const fresh = defaultData();
    const currentSettings = load().settings;
    fresh.settings = currentSettings;
    save(fresh);
    return fresh;
  }

  return {
    STORAGE_KEY,
    load,
    save,
    recordPracticeResult,
    recordExamResult,
    toggleBookmark,
    saveActiveExam,
    clearActiveExam,
    updateSettings,
    exportAllJSON,
    importAllJSON,
    clearAll
  };
})();
