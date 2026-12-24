/**
 * practice.js — Practice Center (MC, True/False, Short Answer)
 * Supports filtering by type, topic, difficulty, random mode, mistakes, bookmarks,
 * instant feedback toggle, and live statistics sync.
 */
const BioPractice = (() => {
  let state = {
    mode: "all",           // all | multiple_choice | true_false | short_answer | mistakes | bookmarks
    topic: "all",
    difficulty: "all",
    shuffle: false,
    queue: [],
    index: 0,
    answers: {},           // qId -> answer
    checked: {},           // qId -> gradeResult
    sessionActive: false
  };

  function getFilteredQuestions() {
    const all = BioApp.getQuestions();
    const store = BioStorage.load();

    let list = all.filter((q) => {
      if (state.mode === "multiple_choice" && q.type !== "multiple_choice") return false;
      if (state.mode === "true_false" && q.type !== "true_false") return false;
      if (state.mode === "short_answer" && q.type !== "short_answer") return false;
      if (state.mode === "essay" && q.type !== "essay") return false;
      if (state.mode === "mistakes") {
        const m = store.mistakes[q.id];
        if (!m || m.wrongCount <= 0 || m.resolved) return false;
      }
      if (state.mode === "bookmarks") {
        if (!store.bookmarks.includes(q.id)) return false;
      }
      if (state.topic !== "all" && q.topic !== state.topic) return false;
      if (state.difficulty !== "all" && q.difficulty !== state.difficulty) return false;
      return true;
    });

    if (state.shuffle) {
      list = [...list].sort(() => Math.random() - 0.5);
    }
    return list;
  }

  function startSession(opts = {}) {
    if (opts.mode) state.mode = opts.mode;
    if (opts.topic !== undefined) state.topic = opts.topic;
    if (opts.difficulty !== undefined) state.difficulty = opts.difficulty;
    if (opts.shuffle !== undefined) state.shuffle = opts.shuffle;

    if (opts.customIds && Array.isArray(opts.customIds)) {
      const qMap = new Map(BioApp.getQuestions().map((q) => [q.id, q]));
      state.queue = opts.customIds.map((id) => qMap.get(id)).filter(Boolean);
    } else {
      state.queue = getFilteredQuestions();
    }

    state.index = 0;
    state.answers = {};
    state.checked = {};
    state.sessionActive = true;
    render();
  }

  function setMode(mode) {
    state.mode = mode;
    state.sessionActive = false;
    render();
  }

  function renderControls() {
    const topics = BioApp.getSubjects().topics || [];
    const store = BioStorage.load();
    const mistakeCount = Object.values(store.mistakes).filter((m) => m.wrongCount > 0 && !m.resolved).length;
    const bookmarkCount = store.bookmarks.length;

    const tabs = [
      { id: "all", label: "Tất cả (46)" },
      { id: "multiple_choice", label: "Trắc nghiệm (24)" },
      { id: "true_false", label: "Đúng / Sai (4)" },
      { id: "short_answer", label: "Trả lời ngắn (12)" },
      { id: "essay", label: "Tự luận (6)" },
      { id: "mistakes", label: `Câu sai (${mistakeCount})` },
      { id: "bookmarks", label: `Yêu thích (${bookmarkCount})` }
    ];

    const instant = store.settings.instantFeedback;

    return `
      <div class="card mb-2">
        <div class="mode-tabs mb-2">
          ${tabs.map((t) => `<button class="tab-btn ${state.mode === t.id ? "active" : ""}" data-pmode="${t.id}">${t.label}</button>`).join("")}
        </div>
        <div class="filter-bar">
          <div>
            <label class="field-label" for="pTopicSelect">Chủ đề</label>
            <select id="pTopicSelect" class="select-field">
              <option value="all">Tất cả chủ đề</option>
              ${topics.map((tp) => `<option value="${tp.name}" ${state.topic === tp.name ? "selected" : ""}>${tp.name} (${tp.question_count})</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="field-label" for="pDiffSelect">Mức độ</label>
            <select id="pDiffSelect" class="select-field">
              <option value="all" ${state.difficulty === "all" ? "selected" : ""}>Mọi mức độ</option>
              <option value="easy" ${state.difficulty === "easy" ? "selected" : ""}>Cơ bản</option>
              <option value="medium" ${state.difficulty === "medium" ? "selected" : ""}>Thông hiểu</option>
              <option value="hard" ${state.difficulty === "hard" ? "selected" : ""}>Vận dụng</option>
            </select>
          </div>
          <div style="display:flex;align-items:flex-end;gap:8px;">
            <label style="display:flex;align-items:center;gap:8px;font-size:0.86rem;font-weight:600;cursor:pointer;padding:10px 0;">
              <input type="checkbox" id="pShuffleCheck" ${state.shuffle ? "checked" : ""}> Trộn ngẫu nhiên
            </label>
          </div>
          <div style="display:flex;align-items:flex-end;gap:8px;justify-content:flex-end;">
            <button class="btn btn-primary" id="pStartBtn" style="width:100%;">Bắt đầu luyện tập</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border-light);">
          <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;color:var(--text-secondary);cursor:pointer;">
            <input type="checkbox" id="pInstantCheck" ${instant ? "checked" : ""}>
            Hiển thị đáp án & giải thích ngay sau khi kiểm tra
          </label>
          <span class="text-small text-muted">Tìm thấy <strong>${getFilteredQuestions().length}</strong> câu hỏi phù hợp</span>
        </div>
      </div>
    `;
  }

  function renderQuestionCard(q, idx, total) {
    const store = BioStorage.load();
    const isBookmarked = store.bookmarks.includes(q.id);
    const ans = state.answers[q.id];
    const res = state.checked[q.id];
    const instant = store.settings.instantFeedback;

    const typeBadge = q.type === "multiple_choice"
      ? `<span class="badge badge-blue">Trắc nghiệm nhiều lựa chọn</span>`
      : q.type === "true_false"
      ? `<span class="badge badge-orange">Đúng / Sai (4 ý)</span>`
      : q.type === "essay"
      ? `<span class="badge badge-blue">Tự luận</span>`
      : `<span class="badge badge-green">Trả lời ngắn</span>`;

    const diffLabel = q.difficulty === "easy" ? "Cơ bản" : q.difficulty === "hard" ? "Vận dụng" : "Thông hiểu";

    let bodyHtml = "";
    if (q.table) {
      bodyHtml += `<div class="data-table-wrap"><table class="data-table"><thead><tr>${q.table.headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${q.table.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    }
    if (q.image) {
      bodyHtml += `<div class="question-image-wrap"><img src="${q.image}" alt="${q.image_alt || "Hình minh họa"}" loading="lazy"></div>`;
    }

    if (q.type === "multiple_choice") {
      bodyHtml += `<div class="options-list">`;
      ["A", "B", "C", "D"].forEach((letter) => {
        let cls = "option-item";
        if (ans === letter) cls += " selected";
        if (res && instant) {
          cls += " locked";
          if (letter === q.correct_answer) cls += " correct";
          else if (ans === letter && ans !== q.correct_answer) cls += " wrong";
        }
        bodyHtml += `
          <button type="button" class="${cls}" data-mc-opt="${letter}" ${res && instant ? "disabled" : ""}>
            <span class="option-letter">${letter}</span>
            <span>${BioApp.escapeHtml(q.options[letter])}</span>
          </button>`;
      });
      bodyHtml += `</div>`;
    } else if (q.type === "true_false") {
      const userMap = ans && typeof ans === "object" ? ans : {};
      bodyHtml += `<div class="tf-list">`;
      q.statements.forEach((s) => {
        const val = userMap[s.key];
        const detail = res && instant ? res.details.find((d) => d.key === s.key) : null;
        let rowCls = "tf-row";
        if (detail) rowCls += detail.isCorrect ? " is-correct" : " is-wrong";
        bodyHtml += `
          <div class="${rowCls}">
            <div class="tf-row-top">
              <div class="tf-text"><strong>${s.key})</strong> ${BioApp.escapeHtml(s.text)}</div>
              <div class="tf-toggle-group">
                <button type="button" class="tf-btn ${val === true ? "selected-true" : ""}" data-tf-key="${s.key}" data-tf-val="true" ${res && instant ? "disabled" : ""}>Đúng</button>
                <button type="button" class="tf-btn ${val === false ? "selected-false" : ""}" data-tf-key="${s.key}" data-tf-val="false" ${res && instant ? "disabled" : ""}>Sai</button>
              </div>
            </div>
            ${detail ? `<div class="tf-sub-exp"><strong>${detail.isCorrect ? "Chính xác" : `Chưa đúng (Đáp án: ${detail.correctAnswer ? "Đúng" : "Sai"})`}:</strong> ${BioApp.escapeHtml(detail.explanation)}</div>` : ""}
          </div>`;
      });
      bodyHtml += `</div>`;
    } else if (q.type === "short_answer") {
      bodyHtml += `
        <div class="sa-wrap">
          <input type="text" id="practiceSaInput" class="input-field sa-input" value="${BioApp.escapeHtml(ans || "")}" placeholder="${q.placeholder || "Nhập đáp án của bạn..."}" ${res && instant ? "disabled" : ""}>
          <button type="button" class="btn btn-primary" id="practiceCheckBtn" ${res && instant ? "disabled" : ""}>Kiểm tra</button>
        </div>`;
    } else if (q.type === "essay") {
      bodyHtml += `
        <div>
          <textarea id="practiceEssayInput" class="essay-textarea" placeholder="Nhập câu trả lời tự luận của bạn tại đây (đầy đủ các ý chính)..." ${res && instant ? "disabled" : ""}>${BioApp.escapeHtml(ans || "")}</textarea>
          <div class="mt-1" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn btn-primary" id="practiceCheckBtn" ${res && instant ? "disabled" : ""}>Chấm theo đáp án mẫu</button>
            <span class="text-small text-muted">Chấm tự động theo ý chính bám sát đáp án gốc trong <strong>sinh.doc</strong> (trang 6).</span>
          </div>
        </div>`;
    }

    let feedbackHtml = "";
    if (res && instant) {
      if (q.type === "essay") {
        const boxCls = res.pct >= 70 ? "success" : "error";
        const rubricHtml = (res.rubricResults || []).map((ri) => `
          <div class="rubric-item ${ri.hit ? "hit" : "miss"}">
            <span><strong>${ri.hit ? "✓ Đạt" : "✗ Thiếu"}:</strong> ${BioApp.escapeHtml(ri.label)}</span>
            <span class="font-mono" style="font-weight:700;white-space:nowrap;">${ri.hit ? ri.weight.toFixed(2) : "0.00"}/${ri.weight.toFixed(2)}đ</span>
          </div>`).join("");
        feedbackHtml = `
          <div class="explanation-box ${boxCls}">
            <strong>Kết quả chấm ý chính: ${res.hitCount}/${res.totalRubric} ý • Điểm ước tính ${res.score.toFixed(2)}/${res.maxScore.toFixed(2)}đ (${res.pct}%)</strong>
            <div class="rubric-list">${rubricHtml}</div>
          </div>
          <div class="sample-answer-box">
            <strong>Đáp án mẫu gốc (sinh.doc – trang 6):</strong>${BioApp.escapeHtml(q.sample_answer)}
          </div>`;
      } else {
        const boxCls = res.isFullCorrect ? "success" : "error";
        const heading = q.type === "true_false"
          ? `Kết quả: đúng ${res.correctCount}/${res.totalStatements} ý (${res.score.toFixed(2)}/${res.maxScore.toFixed(2)} điểm)`
          : res.isFullCorrect
          ? "Chính xác! Rất tốt."
          : `Chưa chính xác. Đáp án chuẩn: ${q.type === "multiple_choice" ? q.correct_answer : q.accepted_answers.slice(0, 2).join(" hoặc ")}`;

        feedbackHtml = `
          <div class="explanation-box ${boxCls}">
            <strong>${heading}</strong>
            ${q.type !== "true_false" ? `<div>${BioApp.escapeHtml(q.explanation)}</div>` : ""}
          </div>`;
      }
    } else if (res && !instant) {
      feedbackHtml = `<div class="explanation-box"><strong>Đã ghi nhận câu trả lời.</strong> Chế độ hiển thị đáp án ngay đang tắt (bật lại ở thanh công cụ nếu muốn xem giải thích).</div>`;
    }

    const showManualCheck = q.type === "true_false" && !(res && instant);

    return `
      <div class="question-card">
        <div class="question-meta">
          <div class="question-tags">
            <span class="badge badge-gray">Câu ${idx + 1} / ${total}</span>
            ${typeBadge}
            <span class="badge badge-gray">${BioApp.escapeHtml(q.topic)}</span>
            <span class="badge badge-gray">${diffLabel}</span>
          </div>
          <button type="button" class="bookmark-btn ${isBookmarked ? "active" : ""}" id="pBookmarkBtn">
            ${isBookmarked ? "★ Đã lưu" : "☆ Lưu câu"}
          </button>
        </div>

        <div class="question-content">${BioApp.escapeHtml(q.content)}</div>
        ${bodyHtml}
        ${showManualCheck ? `<div class="mt-2"><button type="button" class="btn btn-primary" id="practiceCheckBtn">Kiểm tra đáp án</button></div>` : ""}
        ${feedbackHtml}

        <div class="q-footer-nav">
          <span class="text-small text-muted">Nguồn: ${BioApp.escapeHtml(q.source_ref)}</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" id="pPrevBtn" ${idx === 0 ? "disabled" : ""}>← Câu trước</button>
            ${res && q.type !== "true_false" ? `<button type="button" class="btn btn-secondary" id="pRetryBtn">Làm lại câu này</button>` : ""}
            <button type="button" class="btn btn-primary" id="pNextBtn" ${idx >= total - 1 ? "disabled" : ""}>Câu tiếp →</button>
          </div>
        </div>
      </div>`;
  }

  function render() {
    const container = document.getElementById("view-practice");
    if (!container) return;

    let body = "";
    if (!state.sessionActive) {
      const list = getFilteredQuestions();
      if (!list.length) {
        body = `
          <div class="card empty-state">
            <div class="empty-icon">📭</div>
            <h3>Không có câu hỏi phù hợp</h3>
            <p>${state.mode === "mistakes" ? "Tuyệt vời! Bạn chưa có câu sai nào chưa khắc phục." : state.mode === "bookmarks" ? "Bạn chưa đánh dấu câu hỏi yêu thích nào." : "Hãy thử đổi bộ lọc chủ đề hoặc mức độ."}</p>
            <button class="btn btn-primary" id="pResetFilterBtn">Xem tất cả câu hỏi</button>
          </div>`;
      } else {
        body = `
          <div class="card empty-state">
            <div class="empty-icon">🎯</div>
            <h3>Sẵn sàng luyện tập ${list.length} câu hỏi</h3>
            <p>Nhấn nút <strong>Bắt đầu luyện tập</strong> ở trên (hoặc bên dưới) để làm từng câu, lưu tiến độ và nhận phản hồi ngay lập tức.</p>
            <button class="btn btn-primary" id="pStartBtn2">Bắt đầu ngay</button>
          </div>`;
      }
    } else if (!state.queue.length) {
      body = `
        <div class="card empty-state">
          <h3>Danh sách câu hỏi trống</h3>
          <p>Không tìm thấy câu hỏi nào theo bộ lọc đã chọn.</p>
          <button class="btn btn-primary" id="pResetFilterBtn">Đặt lại bộ lọc</button>
        </div>`;
    } else {
      const q = state.queue[state.index];
      const pct = Math.round(((state.index + 1) / state.queue.length) * 100);
      body = `
        <div class="card mb-2" style="padding:14px 18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.84rem;margin-bottom:6px;">
            <strong>Tiến độ phiên luyện tập</strong>
            <span class="font-mono">${state.index + 1} / ${state.queue.length} câu (${pct}%)</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
        ${renderQuestionCard(q, state.index, state.queue.length)}
      `;
    }

    container.innerHTML = renderControls() + body;
    bindEvents(container);
  }

  function submitCurrentQuestion() {
    const q = state.queue[state.index];
    if (!q) return;
    if (q.type === "short_answer") {
      const inp = document.getElementById("practiceSaInput");
      if (inp) state.answers[q.id] = inp.value;
    }
    if (q.type === "essay") {
      const inp = document.getElementById("practiceEssayInput");
      if (inp) state.answers[q.id] = inp.value;
    }
    const res = BioGrading.gradeQuestion(q, state.answers[q.id]);
    if (!res.answered) {
      BioApp.toast("Vui lòng chọn hoặc nhập câu trả lời trước khi kiểm tra.", "warning");
      return;
    }
    state.checked[q.id] = res;
    BioStorage.recordPracticeResult({
      questionId: q.id,
      type: q.type,
      topic: q.topic,
      isCorrect: q.type === "essay" ? res.isCorrect : res.isFullCorrect,
      score: res.score,
      maxScore: res.maxScore,
      userAnswer: res.userAnswer
    });
    BioGrading.playTone((q.type === "essay" ? res.isCorrect : res.isFullCorrect) ? "correct" : "wrong");
    BioApp.refreshDashboardIfNeeded();
    render();
  }

  function bindEvents(container) {
    container.querySelectorAll("[data-pmode]").forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.pmode));
    });
    const topicSel = container.querySelector("#pTopicSelect");
    if (topicSel) topicSel.addEventListener("change", (e) => { state.topic = e.target.value; state.sessionActive = false; render(); });
    const diffSel = container.querySelector("#pDiffSelect");
    if (diffSel) diffSel.addEventListener("change", (e) => { state.difficulty = e.target.value; state.sessionActive = false; render(); });
    const shuf = container.querySelector("#pShuffleCheck");
    if (shuf) shuf.addEventListener("change", (e) => { state.shuffle = e.target.checked; });
    const inst = container.querySelector("#pInstantCheck");
    if (inst) inst.addEventListener("change", (e) => { BioStorage.updateSettings({ instantFeedback: e.target.checked }); render(); });

    ["#pStartBtn", "#pStartBtn2"].forEach((sel) => {
      const b = container.querySelector(sel);
      if (b) b.addEventListener("click", () => startSession());
    });
    const resetBtn = container.querySelector("#pResetFilterBtn");
    if (resetBtn) resetBtn.addEventListener("click", () => { state.mode = "all"; state.topic = "all"; state.difficulty = "all"; state.sessionActive = false; render(); });

    if (!state.sessionActive || !state.queue.length) return;
    const q = state.queue[state.index];

    const bm = container.querySelector("#pBookmarkBtn");
    if (bm) bm.addEventListener("click", () => {
      const added = BioStorage.toggleBookmark(q.id);
      BioApp.toast(added ? "Đã lưu câu hỏi vào danh sách yêu thích." : "Đã bỏ lưu câu hỏi.", "success");
      render();
    });

    container.querySelectorAll("[data-mc-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.checked[q.id] && BioStorage.load().settings.instantFeedback) return;
        state.answers[q.id] = btn.dataset.mcOpt;
        BioGrading.playTone("select");
        submitCurrentQuestion();
      });
    });

    container.querySelectorAll("[data-tf-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.checked[q.id] && BioStorage.load().settings.instantFeedback) return;
        if (!state.answers[q.id] || typeof state.answers[q.id] !== "object") state.answers[q.id] = {};
        state.answers[q.id][btn.dataset.tfKey] = btn.dataset.tfVal === "true";
        BioGrading.playTone("select");
        render();
      });
    });

    const saInput = container.querySelector("#practiceSaInput");
    if (saInput) {
      saInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") submitCurrentQuestion();
      });
    }

    const chk = container.querySelector("#practiceCheckBtn");
    if (chk) chk.addEventListener("click", submitCurrentQuestion);

    const prev = container.querySelector("#pPrevBtn");
    if (prev) prev.addEventListener("click", () => { if (state.index > 0) { state.index--; render(); } });
    const next = container.querySelector("#pNextBtn");
    if (next) next.addEventListener("click", () => { if (state.index < state.queue.length - 1) { state.index++; render(); } });
    const retry = container.querySelector("#pRetryBtn");
    if (retry) retry.addEventListener("click", () => { delete state.answers[q.id]; delete state.checked[q.id]; render(); });
  }

  return { render, startSession, setMode };
})();
