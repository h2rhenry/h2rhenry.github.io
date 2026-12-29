/* =========================================================
   Điều phối giao diện ứng dụng Ôn tập Đọc hiểu Tự luận
   ========================================================= */

(function () {
  const exams = window.EXAMS_DATA || [];
  const store = window.StorageService;
  const grader = window.GeminiGrader;

  let currentExamId = exams[0]?.id || "de2";
  let timerSeconds = 25 * 60;
  let timerInterval = null;
  let isGrading = false;
  let isUnlocked = false;

  // Gate Elements
  const elSetupGate = document.getElementById("setup-gate");
  const elAppShell = document.getElementById("app-shell");
  const elGateForm = document.getElementById("setup-gate-form");
  const elGateApiKey = document.getElementById("gate-api-key");
  const elGateToggleVis = document.getElementById("btn-gate-toggle-vis");
  const elGateSelectModel = document.getElementById("gate-select-model");
  const elGateCustomGroup = document.getElementById("gate-custom-model-group");
  const elGateCustomModel = document.getElementById("gate-custom-model");
  const elGateStatusMsg = document.getElementById("gate-status-msg");
  const elBtnGateSubmit = document.getElementById("btn-gate-submit");
  const elBtnGateLabel = document.getElementById("btn-gate-label");

  // Main App Elements
  const elExamList = document.getElementById("exam-list");
  const elExamBadge = document.getElementById("exam-badge");
  const elExamTitle = document.getElementById("exam-title");
  const elPassageContent = document.getElementById("passage-content");
  const elPassageSource = document.getElementById("passage-source");
  const elQuestionsContainer = document.getElementById("questions-container");
  const elAnsweredCount = document.getElementById("answered-count");
  const elEssayForm = document.getElementById("essay-form");
  const elBtnSubmitGrade = document.getElementById("btn-submit-grade");
  const elBtnGradeLabel = document.getElementById("btn-grade-label");
  const elBtnClearDraft = document.getElementById("btn-clear-draft");
  const elGradeError = document.getElementById("grade-error");

  const elSamplePanel = document.getElementById("sample-answer-panel");
  const elSampleContent = document.getElementById("sample-answer-content");
  const elBtnToggleSample = document.getElementById("btn-toggle-sample");
  const elToggleSampleText = document.getElementById("toggle-sample-text");
  const elBtnCloseSample = document.getElementById("btn-close-sample");

  const elResultPanel = document.getElementById("result-panel");
  const elTotalScoreVal = document.getElementById("total-score-val");
  const elResultHeadline = document.getElementById("result-headline");
  const elResultOverall = document.getElementById("result-overall-feedback");
  const elResultModelTag = document.getElementById("result-model-tag");
  const elResultTokenTag = document.getElementById("result-token-tag");
  const elResultTimeTag = document.getElementById("result-time-tag");
  const elResultBreakdown = document.getElementById("result-breakdown");

  const elDailyTokensUsed = document.getElementById("daily-tokens-used");
  const elDailyGradedCount = document.getElementById("daily-graded-count");

  // Timer
  const elTimerPill = document.querySelector(".timer-pill");
  const elTimerDisplay = document.getElementById("timer-display");
  const elTimerToggle = document.getElementById("timer-toggle");
  const elTimerPlay = document.getElementById("timer-icon-play");
  const elTimerPause = document.getElementById("timer-icon-pause");
  const elTimerReset = document.getElementById("timer-reset");

  // API Modal
  const elBtnApiSettings = document.getElementById("btn-api-settings");
  const elApiStatusDot = document.getElementById("api-status-dot");
  const elApiStatusLabel = document.getElementById("api-status-label");
  const elApiModal = document.getElementById("api-modal");
  const elBtnCloseApiModal = document.getElementById("btn-close-api-modal");
  const elInputApiKey = document.getElementById("input-api-key");
  const elBtnToggleKeyVis = document.getElementById("btn-toggle-key-vis");
  const elSelectModel = document.getElementById("select-model");
  const elCustomModelGroup = document.getElementById("custom-model-group");
  const elInputCustomModel = document.getElementById("input-custom-model");
  const elApiTestResult = document.getElementById("api-test-result");
  const elBtnTestKey = document.getElementById("btn-test-key");
  const elBtnSaveKey = document.getElementById("btn-save-key");
  const elBtnRemoveKey = document.getElementById("btn-remove-key");

  // History Modal
  const elBtnHistory = document.getElementById("btn-history");
  const elHistoryModal = document.getElementById("history-modal");
  const elBtnCloseHistoryModal = document.getElementById("btn-close-history-modal");
  const elBtnDoneHistory = document.getElementById("btn-done-history");
  const elBtnClearHistory = document.getElementById("btn-clear-history");
  const elHistoryList = document.getElementById("history-list");

  function getCurrentExam() {
    return exams.find((e) => e.id === currentExamId) || exams[0];
  }

  function countWords(text) {
    const clean = (text || "").trim();
    if (!clean) return 0;
    return clean.split(/\s+/).length;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString("vi-VN");
  }

  function formatScore(score) {
    return Number(score || 0).toFixed(2).replace(/\.00$/, ".0");
  }

  function showGateMessage(text, type) {
    elGateStatusMsg.textContent = text;
    elGateStatusMsg.className = `alert alert-${type}`;
    elGateStatusMsg.classList.remove("hidden");
  }

  function syncGateCustomModel() {
    elGateCustomGroup.classList.toggle("hidden", elGateSelectModel.value !== "custom");
  }

  function lockToSetupGate() {
    isUnlocked = false;
    stopTimer();
    elApiModal.classList.add("hidden");
    elHistoryModal.classList.add("hidden");
    elAppShell.classList.add("hidden");
    elSetupGate.classList.remove("hidden");

    elGateApiKey.value = "";
    elGateSelectModel.value = store.getModelSelection();
    elGateCustomModel.value = store.getCustomModel();
    syncGateCustomModel();
    elGateStatusMsg.classList.add("hidden");
    elGateApiKey.focus();
  }

  function unlockWorkspace() {
    isUnlocked = true;
    elSetupGate.classList.add("hidden");
    elAppShell.classList.remove("hidden");
    renderExamSidebar();
    renderCurrentExam();
    renderTimer();
    updateApiBadge();
    updateDailyStats();
  }

  function updateApiBadge() {
    const hasKey = Boolean(store.getApiKey());
    elApiStatusDot.classList.toggle("connected", hasKey);
    elApiStatusDot.classList.toggle("disconnected", !hasKey);
    elApiStatusLabel.textContent = hasKey ? "API cục bộ" : "Nhập API Key";
  }

  function updateDailyStats() {
    const stats = store.getTodayStats();
    elDailyTokensUsed.textContent = formatNumber(stats.totalTokens);
    elDailyGradedCount.textContent = formatNumber(stats.gradedCount);
  }

  // Gate Events
  elGateSelectModel.addEventListener("change", syncGateCustomModel);

  elGateToggleVis.addEventListener("click", () => {
    const isPass = elGateApiKey.type === "password";
    elGateApiKey.type = isPass ? "text" : "password";
    elGateToggleVis.textContent = isPass ? "Ẩn" : "Hiện";
  });

  elGateForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = elGateApiKey.value.trim();
    if (!key) {
      showGateMessage("Bạn bắt buộc phải nhập Gemini API Key cá nhân trước khi vào ôn tập.", "error");
      elGateApiKey.focus();
      return;
    }

    const selection = elGateSelectModel.value;
    const customModel = elGateCustomModel.value.trim();
    const activeModel =
      selection === "custom" ? customModel || "gemini-3.5-flash-lite" : selection;

    elBtnGateSubmit.disabled = true;
    elBtnGateLabel.textContent = "Đang kiểm tra kết nối...";
    const spinner = document.createElement("span");
    spinner.className = "spinner";
    elBtnGateSubmit.prepend(spinner);
    elGateStatusMsg.classList.add("hidden");

    try {
      await grader.testConnection(key, activeModel);
      store.setApiKey(key);
      store.setModel(selection, customModel);
      elGateApiKey.value = "";
      unlockWorkspace();
    } catch (err) {
      showGateMessage(
        err.message || "Không thể xác minh API Key. Vui lòng kiểm tra lại key và mạng Internet.",
        "error"
      );
    } finally {
      spinner.remove();
      elBtnGateSubmit.disabled = false;
      elBtnGateLabel.textContent = "Kiểm tra key & Vào ôn tập";
    }
  });

  function renderExamSidebar() {
    elExamList.innerHTML = exams
      .map((exam) => {
        const activeClass = exam.id === currentExamId ? "active" : "";
        const tagClass = exam.isNew ? "exam-item-tag is-new" : "exam-item-tag";
        const tagLabel = exam.isNew ? "Đề mới" : "5.0 đ";
        return `
          <button type="button" class="exam-item ${activeClass}" data-exam-id="${escapeHtml(exam.id)}">
            <span class="exam-item-top">
              <span class="exam-item-code">${escapeHtml(exam.code)}</span>
              <span class="${tagClass}">${tagLabel}</span>
            </span>
            <span class="exam-item-topic">${escapeHtml(exam.topic)}</span>
          </button>
        `;
      })
      .join("");

    elExamList.querySelectorAll(".exam-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextId = btn.getAttribute("data-exam-id");
        if (nextId && nextId !== currentExamId) {
          currentExamId = nextId;
          renderCurrentExam();
          renderExamSidebar();
          elResultPanel.classList.add("hidden");
          elGradeError.classList.add("hidden");
          elSamplePanel.classList.add("hidden");
          elToggleSampleText.textContent = "Xem đáp án mẫu";
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  }

  function renderCurrentExam() {
    const exam = getCurrentExam();
    if (!exam) return;

    elExamBadge.textContent = `${exam.code} · ${exam.topic}`;
    elExamTitle.textContent = exam.title;
    elPassageContent.innerHTML = exam.paragraphs
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");
    elPassageSource.textContent = exam.source;

    // Sample answers
    elSampleContent.innerHTML = exam.questions
      .map(
        (q) => `
          <div class="sample-item">
            <div class="sample-item-title">Câu ${q.num} (${q.points.toFixed(1)} điểm)</div>
            <p class="sample-item-body">${escapeHtml(q.sampleAnswer)}</p>
          </div>
        `
      )
      .join("");

    // Questions & saved drafts
    const draft = store.getDraft(exam.id);
    elQuestionsContainer.innerHTML = exam.questions
      .map((q) => {
        const savedVal = draft[q.num] || "";
        return `
          <div class="question-box">
            <label class="question-label" for="ans-q-${q.num}">
              <span>Câu ${q.num}: ${escapeHtml(q.prompt)}</span>
              <span class="question-point">${q.points.toFixed(1)} điểm</span>
            </label>
            <textarea
              id="ans-q-${q.num}"
              class="answer-textarea"
              data-q-num="${q.num}"
              placeholder="${escapeHtml(q.placeholder)}"
            >${escapeHtml(savedVal)}</textarea>
            <div class="answer-meta">
              <span>Tự động lưu nháp</span>
              <span id="wc-q-${q.num}">${countWords(savedVal)} từ</span>
            </div>
          </div>
        `;
      })
      .join("");

    elQuestionsContainer.querySelectorAll(".answer-textarea").forEach((ta) => {
      ta.addEventListener("input", () => {
        const qNum = ta.getAttribute("data-q-num");
        const wcEl = document.getElementById(`wc-q-${qNum}`);
        if (wcEl) {
          wcEl.textContent = `${countWords(ta.value)} từ`;
        }
        saveCurrentDraft();
        updateAnsweredCount();
      });
    });

    updateAnsweredCount();
  }

  function collectCurrentAnswers() {
    const map = {};
    elQuestionsContainer.querySelectorAll(".answer-textarea").forEach((ta) => {
      map[ta.getAttribute("data-q-num")] = ta.value;
    });
    return map;
  }

  function saveCurrentDraft() {
    store.saveDraft(currentExamId, collectCurrentAnswers());
  }

  function updateAnsweredCount() {
    const ans = collectCurrentAnswers();
    const count = Object.values(ans).filter((v) => (v || "").trim().length > 0).length;
    elAnsweredCount.textContent = String(count);
  }

  function renderGradingResult(result, exam) {
    const score = Number(result.totalScore || 0);
    elTotalScoreVal.textContent = formatScore(score);

    let headline = "Cần ôn kỹ hơn";
    if (score >= 4.25) headline = "Làm bài rất tốt!";
    else if (score >= 3.25) headline = "Khá vững — bổ sung thêm ý là trọn điểm";
    else if (score >= 2.25) headline = "Đạt yêu cầu cơ bản";

    elResultHeadline.textContent = headline;
    elResultOverall.textContent = result.overallFeedback || "";
    elResultModelTag.textContent = `Model: ${result.model}`;

    const u = result.usage || {};
    elResultTokenTag.textContent = `Token: ${formatNumber(u.totalTokenCount)} (in ${formatNumber(u.promptTokenCount)} / out ${formatNumber(u.candidatesTokenCount)})`;
    elResultTimeTag.textContent = `Lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;

    elResultBreakdown.innerHTML = result.questions
      .map((item) => {
        const qInfo = exam.questions.find((q) => q.num === item.num);
        const chipClass = item.score >= 0.75 ? "high" : item.score >= 0.5 ? "mid" : "low";
        return `
          <div class="result-q-card">
            <div class="result-q-header">
              <span class="result-q-title">Câu ${item.num}: ${escapeHtml(qInfo ? qInfo.prompt : "")}</span>
              <span class="score-chip ${chipClass}">${formatScore(item.score)} / 1.0 đ</span>
            </div>
            <p class="result-q-line"><strong>Nhận xét:</strong> ${escapeHtml(item.feedback)}</p>
            <p class="result-q-line"><strong>Cần bổ sung:</strong> ${escapeHtml(item.missing)}</p>
            <div class="result-suggestion"><strong>Gợi ý chuẩn ý:</strong> ${escapeHtml(item.suggestion)}</div>
          </div>
        `;
      })
      .join("");

    elResultPanel.classList.remove("hidden");
    elResultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showGradeError(message) {
    elGradeError.textContent = message;
    elGradeError.classList.remove("hidden");
  }

  function setGradingLoading(loading) {
    isGrading = loading;
    elBtnSubmitGrade.disabled = loading;
    if (loading) {
      elBtnGradeLabel.innerHTML = "Đang chấm bài...";
      const oldSpinner = elBtnSubmitGrade.querySelector(".spinner");
      if (!oldSpinner) {
        const sp = document.createElement("span");
        sp.className = "spinner";
        elBtnSubmitGrade.prepend(sp);
      }
    } else {
      const oldSpinner = elBtnSubmitGrade.querySelector(".spinner");
      if (oldSpinner) oldSpinner.remove();
      elBtnGradeLabel.textContent = "Chấm bài bằng Gemini AI";
    }
  }

  // Submit Essay
  elEssayForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isGrading || !isUnlocked) return;

    elGradeError.classList.add("hidden");
    const apiKey = store.getApiKey();
    if (!apiKey) {
      lockToSetupGate();
      return;
    }

    const answers = collectCurrentAnswers();
    const filledCount = Object.values(answers).filter((v) => v.trim().length > 0).length;
    if (filledCount === 0) {
      showGradeError("Bạn chưa nhập câu trả lời nào. Hãy làm ít nhất 1 câu trước khi bấm chấm.");
      return;
    }

    const exam = getCurrentExam();
    const model = store.getActiveModel();
    setGradingLoading(true);

    try {
      const result = await grader.gradeExam({
        apiKey,
        model,
        exam,
        studentAnswers: answers
      });

      renderGradingResult(result, exam);
      store.addHistoryEntry({
        examId: exam.id,
        examCode: exam.code,
        topic: exam.topic,
        totalScore: result.totalScore,
        model: result.model,
        usage: result.usage,
        overallFeedback: result.overallFeedback
      });
      updateDailyStats();
    } catch (err) {
      showGradeError(err.message || "Có lỗi xảy ra khi gọi Gemini API.");
    } finally {
      setGradingLoading(false);
    }
  });

  // Clear Draft
  elBtnClearDraft.addEventListener("click", () => {
    const ok = window.confirm("Xóa toàn bộ câu trả lời hiện tại của đề này?");
    if (!ok) return;
    store.clearDraft(currentExamId);
    renderCurrentExam();
    elResultPanel.classList.add("hidden");
    elGradeError.classList.add("hidden");
  });

  // Toggle Sample Answer
  elBtnToggleSample.addEventListener("click", () => {
    const isHidden = elSamplePanel.classList.contains("hidden");
    elSamplePanel.classList.toggle("hidden", !isHidden);
    elToggleSampleText.textContent = isHidden ? "Ẩn đáp án mẫu" : "Xem đáp án mẫu";
    if (isHidden) {
      elSamplePanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });

  elBtnCloseSample.addEventListener("click", () => {
    elSamplePanel.classList.add("hidden");
    elToggleSampleText.textContent = "Xem đáp án mẫu";
  });

  // Timer Functions
  function renderTimer() {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds % 60;
    elTimerDisplay.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    elTimerPill.classList.toggle("warning", timerSeconds <= 300 && timerSeconds > 60);
    elTimerPill.classList.toggle("danger", timerSeconds <= 60);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    elTimerPlay.classList.remove("hidden");
    elTimerPause.classList.add("hidden");
  }

  elTimerToggle.addEventListener("click", () => {
    if (timerInterval) {
      stopTimer();
    } else {
      if (timerSeconds <= 0) timerSeconds = 25 * 60;
      elTimerPlay.classList.add("hidden");
      elTimerPause.classList.remove("hidden");
      timerInterval = setInterval(() => {
        if (timerSeconds > 0) {
          timerSeconds -= 1;
          renderTimer();
        } else {
          stopTimer();
          window.alert("Hết 25 phút làm bài Đọc hiểu! Hãy kiểm tra lại và bấm chấm bài.");
        }
      }, 1000);
    }
  });

  elTimerReset.addEventListener("click", () => {
    stopTimer();
    timerSeconds = 25 * 60;
    renderTimer();
  });

  // API Modal Functions
  function showApiTestMessage(text, type) {
    elApiTestResult.textContent = text;
    elApiTestResult.className = `alert alert-${type}`;
    elApiTestResult.classList.remove("hidden");
  }

  function syncCustomModelVisibility() {
    elCustomModelGroup.classList.toggle("hidden", elSelectModel.value !== "custom");
  }

  function openApiModal() {
    elInputApiKey.value = store.getApiKey();
    elInputApiKey.type = "password";
    elBtnToggleKeyVis.textContent = "Hiện";
    elSelectModel.value = store.getModelSelection();
    elInputCustomModel.value = store.getCustomModel();
    syncCustomModelVisibility();
    elApiTestResult.classList.add("hidden");
    elApiModal.classList.remove("hidden");
  }

  function closeApiModal() {
    elApiModal.classList.add("hidden");
  }

  elBtnApiSettings.addEventListener("click", openApiModal);
  elBtnCloseApiModal.addEventListener("click", closeApiModal);
  elApiModal.addEventListener("click", (e) => {
    if (e.target === elApiModal) closeApiModal();
  });

  elSelectModel.addEventListener("change", syncCustomModelVisibility);

  elBtnToggleKeyVis.addEventListener("click", () => {
    const isPass = elInputApiKey.type === "password";
    elInputApiKey.type = isPass ? "text" : "password";
    elBtnToggleKeyVis.textContent = isPass ? "Ẩn" : "Hiện";
  });

  elBtnSaveKey.addEventListener("click", async () => {
    const key = elInputApiKey.value.trim();
    if (!key) {
      showApiTestMessage("API Key không được để trống. Nếu muốn thoát hãy bấm 'Xóa key & Thoát'.", "error");
      return;
    }
    const sel = elSelectModel.value;
    const custom = elInputCustomModel.value.trim();
    const activeModel = sel === "custom" ? custom || "gemini-3.5-flash-lite" : sel;

    elBtnSaveKey.disabled = true;
    elBtnSaveKey.textContent = "Đang xác minh...";
    try {
      await grader.testConnection(key, activeModel);
      store.setApiKey(key);
      store.setModel(sel, custom);
      updateApiBadge();
      closeApiModal();
    } catch (err) {
      showApiTestMessage(err.message || "Không thể xác minh key mới.", "error");
    } finally {
      elBtnSaveKey.disabled = false;
      elBtnSaveKey.textContent = "Lưu cài đặt";
    }
  });

  elBtnRemoveKey.addEventListener("click", () => {
    const ok = window.confirm("Xóa API Key khỏi trình duyệt này và quay lại màn hình khóa?");
    if (!ok) return;
    store.setApiKey("");
    elInputApiKey.value = "";
    lockToSetupGate();
  });

  elBtnTestKey.addEventListener("click", async () => {
    const key = elInputApiKey.value.trim();
    if (!key) {
      showApiTestMessage("Vui lòng dán API Key trước khi kiểm tra.", "error");
      return;
    }
    const model =
      elSelectModel.value === "custom"
        ? elInputCustomModel.value.trim() || "gemini-3.5-flash-lite"
        : elSelectModel.value;

    elBtnTestKey.disabled = true;
    elBtnTestKey.textContent = "Đang kiểm tra...";
    try {
      await grader.testConnection(key, model);
      showApiTestMessage(`Kết nối thành công với model ${model}!`, "success");
    } catch (err) {
      showApiTestMessage(err.message || "Không thể kết nối API.", "error");
    } finally {
      elBtnTestKey.disabled = false;
      elBtnTestKey.textContent = "Kiểm tra kết nối";
    }
  });

  // History Modal
  function renderHistory() {
    const list = store.getHistory();
    if (!list.length) {
      elHistoryList.innerHTML = `<div class="history-empty">Chưa có bài nào được chấm. Hãy chọn đề và nộp bài đầu tiên!</div>`;
      return;
    }

    elHistoryList.innerHTML = list
      .map((item) => {
        const dt = new Date(item.createdAt);
        const timeStr = dt.toLocaleString("vi-VN", {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit"
        });
        const tok = item.usage?.totalTokenCount || 0;
        const chipClass = item.totalScore >= 4 ? "high" : item.totalScore >= 2.75 ? "mid" : "low";
        return `
          <div class="history-item">
            <div>
              <div class="history-item-title">${escapeHtml(item.examCode)} — ${escapeHtml(item.topic)}</div>
              <div class="history-item-meta">${escapeHtml(timeStr)} · ${escapeHtml(item.model)} · ${formatNumber(tok)} tokens</div>
            </div>
            <span class="score-chip ${chipClass}">${formatScore(item.totalScore)} / 5.0</span>
          </div>
        `;
      })
      .join("");
  }

  function openHistoryModal() {
    renderHistory();
    elHistoryModal.classList.remove("hidden");
  }

  function closeHistoryModal() {
    elHistoryModal.classList.add("hidden");
  }

  elBtnHistory.addEventListener("click", openHistoryModal);
  elBtnCloseHistoryModal.addEventListener("click", closeHistoryModal);
  elBtnDoneHistory.addEventListener("click", closeHistoryModal);
  elHistoryModal.addEventListener("click", (e) => {
    if (e.target === elHistoryModal) closeHistoryModal();
  });

  elBtnClearHistory.addEventListener("click", () => {
    if (!window.confirm("Xóa toàn bộ lịch sử làm bài và thống kê token?")) return;
    store.clearHistory();
    renderHistory();
    updateDailyStats();
  });

  // Boot: Enforce mandatory API setup gate if no local key exists
  if (store.getApiKey()) {
    unlockWorkspace();
  } else {
    lockToSetupGate();
  }
})();
