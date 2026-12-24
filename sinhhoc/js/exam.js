/**
 * exam.js — Mock Examination Engine
 * Fixed codes: 101, 102, 103 | 45:00 timestamp-based resilient countdown timer
 * Zero answer leak during exam | Reload recovery | Auto-submit on timeout | Duplicate-submit guard
 */
const BioExam = (() => {
  let timerInterval = null;
  let currentResult = null;
  let reviewMode = false;
  let reviewIndex = 0;

  function getExamByCode(code) {
    return (BioApp.getExams().exams || []).find((e) => e.code === String(code));
  }

  function buildExamQuestions(examDef) {
    const qMap = new Map(BioApp.getQuestions().map((q) => [q.id, q]));
    const orderedIds = [
      ...examDef.sections.multiple_choice,
      ...examDef.sections.true_false,
      ...examDef.sections.short_answer
    ];
    return orderedIds.map((id) => qMap.get(id)).filter(Boolean);
  }

  function isQuestionAnswered(q, ans) {
    if (ans === undefined || ans === null) return false;
    if (q.type === "multiple_choice") return ans !== "";
    if (q.type === "short_answer") return String(ans).trim().length > 0;
    if (q.type === "true_false") return typeof ans === "object" && Object.keys(ans).length > 0;
    return false;
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function startExam(code) {
    const examDef = getExamByCode(code);
    if (!examDef) return;
    const examQs = buildExamQuestions(examDef);
    const now = Date.now();
    const durationMs = examDef.duration_minutes * 60 * 1000;

    const session = {
      attemptId: "EX_" + code + "_" + now,
      examCode: examDef.code,
      questionOrder: examQs.map((q) => q.id),
      currentIndex: 0,
      answers: {},
      flags: [],
      startedAt: now,
      endsAt: now + durationMs,
      submitted: false
    };
    currentResult = null;
    reviewMode = false;
    BioStorage.saveActiveExam(session);
    startTimerLoop();
    render();
  }

  function resumeActiveExam() {
    const active = BioStorage.load().activeExam;
    if (!active || active.submitted) return;
    currentResult = null;
    reviewMode = false;
    BioRouter.navigate("exam");
    startTimerLoop();
    render();
  }

  function startTimerLoop() {
    stopTimerLoop();
    tickTimer();
    timerInterval = setInterval(tickTimer, 500);
  }

  function stopTimerLoop() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function tickTimer() {
    const active = BioStorage.load().activeExam;
    if (!active || active.submitted) {
      stopTimerLoop();
      return;
    }
    const remSec = Math.ceil((active.endsAt - Date.now()) / 1000);
    const pill = document.getElementById("examTimerPill");
    if (pill) {
      pill.textContent = `⏱ ${formatMMSS(remSec)}`;
      pill.classList.toggle("warning", remSec <= 300 && remSec > 60);
      pill.classList.toggle("danger", remSec <= 60);
    }
    if (remSec <= 0) {
      stopTimerLoop();
      BioApp.toast("Đã hết thời gian làm bài! Hệ thống tự động nộp bài.", "warning");
      finalizeSubmission();
    }
  }

  function requestSubmit() {
    const active = BioStorage.load().activeExam;
    if (!active || active.submitted) return;
    const examDef = getExamByCode(active.examCode);
    const qs = buildExamQuestions(examDef);
    const unanswered = qs.filter((q) => !isQuestionAnswered(q, active.answers[q.id])).length;

    const modalHtml = `
      <h3 style="margin-bottom:8px;">Xác nhận nộp bài – Mã đề ${active.examCode}</h3>
      <p class="text-small" style="margin-bottom:10px;">Sau khi nộp bài, bạn không thể chỉnh sửa câu trả lời của lượt thi này.</p>
      ${unanswered > 0 ? `<div class="notice-banner">⚠️ Hiện còn <strong>${unanswered} câu chưa trả lời</strong>. Bạn vẫn chắc chắn muốn nộp bài chứ?</div>` : `<div class="notice-banner info">✅ Bạn đã trả lời đầy đủ tất cả ${qs.length} câu hỏi!</div>`}
      <div class="modal-actions">
        <button class="btn btn-secondary" id="modalCancelBtn">Tiếp tục làm bài</button>
        <button class="btn btn-primary" id="modalConfirmBtn">Nộp bài ngay</button>
      </div>
    `;
    BioApp.openModal(modalHtml, (panel) => {
      panel.querySelector("#modalCancelBtn").addEventListener("click", BioApp.closeModal);
      panel.querySelector("#modalConfirmBtn").addEventListener("click", () => {
        BioApp.closeModal();
        finalizeSubmission();
      });
    });
  }

  function finalizeSubmission() {
    const active = BioStorage.load().activeExam;
    if (!active || active.submitted) return;
    stopTimerLoop();

    // Mark submitted immediately to guard against duplicate submission
    active.submitted = true;
    BioStorage.saveActiveExam(active);

    const examDef = getExamByCode(active.examCode);
    const qs = buildExamQuestions(examDef);
    const graded = BioGrading.gradeExam(qs, active.answers);
    const submittedAt = Date.now();
    const durationSec = Math.min(
      examDef.duration_minutes * 60,
      Math.max(1, Math.round((submittedAt - active.startedAt) / 1000))
    );

    const record = {
      attemptId: active.attemptId,
      examCode: active.examCode,
      startedAt: active.startedAt,
      submittedAt,
      durationSec,
      totalScore: graded.totalScore,
      maxScore: graded.maxScore,
      accuracy: graded.accuracy,
      sectionScores: graded.sectionScores,
      summary: graded.summary,
      answers: active.answers,
      results: graded.results
    };

    BioStorage.recordExamResult(record, graded.results);
    BioGrading.playTone("finish");
    currentResult = record;
    reviewMode = false;
    reviewIndex = 0;
    BioApp.refreshDashboardIfNeeded();
    render();
  }

  function renderPreExam(container) {
    const examsData = BioApp.getExams();
    const active = BioStorage.load().activeExam;
    const history = BioStorage.load().examHistory || [];

    const resumeBanner = active && !active.submitted ? `
      <div class="notice-banner info mb-2" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <strong>Bạn đang có bài thi chưa nộp (Mã đề ${active.examCode})</strong>
          <div class="text-small">Thời gian còn lại: <strong class="font-mono">${formatMMSS(Math.max(0, Math.ceil((active.endsAt - Date.now()) / 1000)))}</strong></div>
        </div>
        <button class="btn btn-primary btn-sm" id="resumeExamBtn">Tiếp tục làm bài</button>
      </div>` : "";

    const cardsHtml = examsData.exams.map((ex) => {
      const tries = history.filter((h) => h.examCode === ex.code);
      const best = tries.length ? Math.max(...tries.map((t) => t.totalScore)).toFixed(2) : null;
      return `
        <div class="card card-hover" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="badge badge-blue">MÃ ĐỀ ${ex.code}</span>
            ${best !== null ? `<span class="badge badge-green">Cao nhất: ${best}đ</span>` : `<span class="badge badge-gray">Chưa thi</span>`}
          </div>
          <h3>${ex.title}</h3>
          <p class="text-small">${ex.description}</p>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px;border-radius:10px;background:var(--bg-subtle);text-align:center;font-size:0.78rem;">
            <div><strong style="display:block;font-size:0.95rem;">45'</strong>Thời gian</div>
            <div><strong style="display:block;font-size:0.95rem;">28 câu</strong>Cấu trúc</div>
            <div><strong style="display:block;font-size:0.95rem;">10.0đ</strong>Thang điểm</div>
          </div>
          <button class="btn btn-primary" data-start-exam="${ex.code}" style="margin-top:auto;">Bắt đầu thi Mã đề ${ex.code}</button>
        </div>`;
    }).join("");

    container.innerHTML = `
      ${resumeBanner}
      <div class="card mb-2">
        <div class="card-header" style="margin-bottom:10px;">
          <h2 class="card-title">Cấu trúc & Hướng dẫn thi thử cuối Học kì I</h2>
          <span class="badge badge-orange">NEEDS_VERIFICATION</span>
        </div>
        <div class="grid-3" style="gap:12px;margin-bottom:12px;">
          <div class="list-item"><div class="list-item-main"><strong>Phần I – Trắc nghiệm</strong><span>16 câu × 0.25đ = 4.00 điểm</span></div></div>
          <div class="list-item"><div class="list-item-main"><strong>Phần II – Đúng / Sai</strong><span>4 câu (16 ý) × 1.00đ = 4.00 điểm</span></div></div>
          <div class="list-item"><div class="list-item-main"><strong>Phần III – Trả lời ngắn</strong><span>8 câu × 0.25đ = 2.00 điểm</span></div></div>
        </div>
        <p class="text-small text-muted">
          <strong>Lưu ý thang điểm:</strong> ${examsData.scoring_note}<br>
          Đồng hồ <strong>45:00</strong> tự động lưu mốc thời gian thực — tải lại trang không làm đặt lại đồng hồ. Trong khi thi tuyệt đối không hiển thị đáp án hay lời giải.
        </p>
      </div>

      <div class="grid-3 mb-3">${cardsHtml}</div>
    `;

    const rb = container.querySelector("#resumeExamBtn");
    if (rb) rb.addEventListener("click", resumeActiveExam);
    container.querySelectorAll("[data-start-exam]").forEach((btn) => {
      btn.addEventListener("click", () => startExam(btn.dataset.startExam));
    });
  }

  function renderActiveExam(container, active) {
    const examDef = getExamByCode(active.examCode);
    const qs = buildExamQuestions(examDef);
    const q = qs[active.currentIndex];
    const isFlagged = active.flags.includes(q.id);
    const answeredCount = qs.filter((item) => isQuestionAnswered(item, active.answers[item.id])).length;
    const remSec = Math.max(0, Math.ceil((active.endsAt - Date.now()) / 1000));

    const secLabel = q.type === "multiple_choice"
      ? "PHẦN I • TRẮC NGHIỆM NHIỀU LỰA CHỌN"
      : q.type === "true_false"
      ? "PHẦN II • TRẮC NGHIỆM ĐÚNG / SAI"
      : "PHẦN III • TRẮC NGHIỆM TRẢ LỜI NGẮN";

    let bodyHtml = "";
    if (q.table) {
      bodyHtml += `<div class="data-table-wrap"><table class="data-table"><thead><tr>${q.table.headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${q.table.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    }
    if (q.image) {
      bodyHtml += `<div class="question-image-wrap"><img src="${q.image}" alt="${q.image_alt || "Hình minh họa"}"></div>`;
    }

    const ans = active.answers[q.id];
    if (q.type === "multiple_choice") {
      bodyHtml += `<div class="options-list">`;
      ["A", "B", "C", "D"].forEach((letter) => {
        bodyHtml += `
          <button type="button" class="option-item ${ans === letter ? "selected" : ""}" data-ex-mc="${letter}">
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
        bodyHtml += `
          <div class="tf-row">
            <div class="tf-row-top">
              <div class="tf-text"><strong>${s.key})</strong> ${BioApp.escapeHtml(s.text)}</div>
              <div class="tf-toggle-group">
                <button type="button" class="tf-btn ${val === true ? "selected-true" : ""}" data-ex-tf-key="${s.key}" data-ex-tf-val="true">Đúng</button>
                <button type="button" class="tf-btn ${val === false ? "selected-false" : ""}" data-ex-tf-key="${s.key}" data-ex-tf-val="false">Sai</button>
              </div>
            </div>
          </div>`;
      });
      bodyHtml += `</div>`;
    } else if (q.type === "short_answer") {
      bodyHtml += `
        <div class="sa-wrap">
          <input type="text" id="examSaInput" class="input-field sa-input" value="${BioApp.escapeHtml(ans || "")}" placeholder="${q.placeholder || "Nhập đáp án của bạn..."}">
        </div>
        <p class="text-small text-muted mt-1">Câu trả lời được tự động lưu khi bạn gõ.</p>`;
    }

    const navButtons = qs.map((item, idx) => {
      let cls = "nav-num";
      if (isQuestionAnswered(item, active.answers[item.id])) cls += " answered";
      if (idx === active.currentIndex) cls += " current";
      if (active.flags.includes(item.id)) cls += " flagged";
      return `<button type="button" class="${cls}" data-ex-jump="${idx}">${idx + 1}</button>`;
    }).join("");

    container.innerHTML = `
      <div class="exam-bar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span class="badge badge-blue">MÃ ĐỀ ${active.examCode}</span>
          <span class="text-small">Đã làm: <strong>${answeredCount}/${qs.length}</strong> câu</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <div id="examTimerPill" class="timer-pill ${remSec <= 60 ? "danger" : remSec <= 300 ? "warning" : ""}">⏱ ${formatMMSS(remSec)}</div>
          <button class="btn btn-primary btn-sm" id="examSubmitBtn">Nộp bài</button>
        </div>
      </div>

      <div class="exam-layout">
        <div class="question-card">
          <div class="question-meta">
            <div class="question-tags">
              <span class="badge badge-blue">Câu ${active.currentIndex + 1} / ${qs.length}</span>
              <span class="badge badge-gray">${secLabel}</span>
            </div>
            <button type="button" class="bookmark-btn ${isFlagged ? "active" : ""}" id="examFlagBtn">
              ${isFlagged ? "🚩 Đã đánh dấu" : "⚐ Đánh dấu"}
            </button>
          </div>
          <div class="question-content">${BioApp.escapeHtml(q.content)}</div>
          ${bodyHtml}
          <div class="q-footer-nav">
            <span class="text-small text-muted">Không hiển thị đáp án trong khi thi</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary" id="examPrevBtn" ${active.currentIndex === 0 ? "disabled" : ""}>← Câu trước</button>
              <button type="button" class="btn btn-primary" id="examNextBtn" ${active.currentIndex >= qs.length - 1 ? "disabled" : ""}>Câu tiếp →</button>
            </div>
          </div>
        </div>

        <div class="card navigator-card">
          <h3 style="margin-bottom:4px;">Danh sách câu hỏi</h3>
          <p class="text-small text-muted">Bấm số câu để chuyển nhanh</p>
          <div class="nav-grid">${navButtons}</div>
          <div class="legend-row">
            <span><span class="legend-dot" style="background:var(--blue-primary);"></span>Đã làm</span>
            <span><span class="legend-dot" style="background:var(--bg-subtle);border:1px solid var(--border-medium);"></span>Chưa làm</span>
            <span><span class="legend-dot" style="background:var(--warning);"></span>Đánh dấu</span>
          </div>
        </div>
      </div>
    `;

    container.querySelector("#examSubmitBtn").addEventListener("click", requestSubmit);
    container.querySelector("#examFlagBtn").addEventListener("click", () => {
      const idx = active.flags.indexOf(q.id);
      if (idx === -1) active.flags.push(q.id); else active.flags.splice(idx, 1);
      BioStorage.saveActiveExam(active);
      render();
    });
    container.querySelectorAll("[data-ex-jump]").forEach((b) => {
      b.addEventListener("click", () => { active.currentIndex = Number(b.dataset.exJump); BioStorage.saveActiveExam(active); render(); });
    });
    const prev = container.querySelector("#examPrevBtn");
    if (prev) prev.addEventListener("click", () => { if (active.currentIndex > 0) { active.currentIndex--; BioStorage.saveActiveExam(active); render(); } });
    const next = container.querySelector("#examNextBtn");
    if (next) next.addEventListener("click", () => { if (active.currentIndex < qs.length - 1) { active.currentIndex++; BioStorage.saveActiveExam(active); render(); } });

    container.querySelectorAll("[data-ex-mc]").forEach((b) => {
      b.addEventListener("click", () => {
        active.answers[q.id] = b.dataset.exMc;
        BioGrading.playTone("select");
        BioStorage.saveActiveExam(active);
        render();
      });
    });
    container.querySelectorAll("[data-ex-tf-key]").forEach((b) => {
      b.addEventListener("click", () => {
        if (!active.answers[q.id] || typeof active.answers[q.id] !== "object") active.answers[q.id] = {};
        active.answers[q.id][b.dataset.exTfKey] = b.dataset.exTfVal === "true";
        BioGrading.playTone("select");
        BioStorage.saveActiveExam(active);
        render();
      });
    });
    const sa = container.querySelector("#examSaInput");
    if (sa) {
      sa.addEventListener("input", (e) => {
        active.answers[q.id] = e.target.value;
        BioStorage.saveActiveExam(active);
      });
    }
  }

  function renderResult(container, rec) {
    const qMap = new Map(BioApp.getQuestions().map((q) => [q.id, q]));
    const s = rec.sectionScores;
    const wrongIds = rec.results.filter((r) => !r.isFullCorrect).map((r) => r.questionId);

    let reviewHtml = "";
    if (reviewMode) {
      const r = rec.results[reviewIndex];
      const q = qMap.get(r.questionId);
      const navBtns = rec.results.map((item, idx) => {
        let cls = "nav-num";
        if (item.isFullCorrect) cls += " review-correct";
        else if (item.score > 0) cls += " review-partial";
        else cls += " review-wrong";
        if (idx === reviewIndex) cls += " current";
        return `<button class="${cls}" data-rev-jump="${idx}">${idx + 1}</button>`;
      }).join("");

      let body = "";
      if (q.table) body += `<div class="data-table-wrap"><table class="data-table"><thead><tr>${q.table.headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${q.table.rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      if (q.image) body += `<div class="question-image-wrap"><img src="${q.image}" alt="${q.image_alt || ""}"></div>`;

      if (q.type === "multiple_choice") {
        body += `<div class="options-list">` + ["A", "B", "C", "D"].map((l) => {
          let cls = "option-item locked";
          if (l === q.correct_answer) cls += " correct";
          else if (r.userAnswer === l) cls += " wrong";
          return `<div class="${cls}"><span class="option-letter">${l}</span><span>${BioApp.escapeHtml(q.options[l])}</span></div>`;
        }).join("") + `</div>`;
      } else if (q.type === "true_false") {
        body += `<div class="tf-list">` + q.statements.map((st) => {
          const d = r.details.find((x) => x.key === st.key);
          return `
            <div class="tf-row ${d.isCorrect ? "is-correct" : "is-wrong"}">
              <div class="tf-row-top">
                <div class="tf-text"><strong>${st.key})</strong> ${BioApp.escapeHtml(st.text)}</div>
                <div style="font-size:0.8rem;font-weight:700;white-space:nowrap;">
                  Bạn: ${d.userAnswer === null ? "Bỏ trống" : d.userAnswer ? "Đúng" : "Sai"} | ĐA: ${d.correctAnswer ? "Đúng" : "Sai"}
                </div>
              </div>
              <div class="tf-sub-exp">${BioApp.escapeHtml(d.explanation)}</div>
            </div>`;
        }).join("") + `</div>`;
      } else {
        body += `<p class="text-small"><strong>Bạn trả lời:</strong> ${r.userAnswer ? BioApp.escapeHtml(r.userAnswer) : "<em>Bỏ trống</em>"} &nbsp;•&nbsp; <strong>Đáp án chuẩn:</strong> ${q.accepted_answers.slice(0, 2).join(" hoặc ")}</p>`;
      }

      reviewHtml = `
        <div class="exam-layout mt-2">
          <div class="question-card">
            <div class="question-meta">
              <div class="question-tags">
                <span class="badge badge-blue">Câu ${reviewIndex + 1} / ${rec.results.length}</span>
                <span class="badge ${r.isFullCorrect ? "badge-green" : r.score > 0 ? "badge-orange" : "badge-red"}">${r.score.toFixed(2)} / ${r.maxScore.toFixed(2)}đ</span>
                <span class="badge badge-gray">${BioApp.escapeHtml(q.topic)}</span>
              </div>
              <span class="text-small text-muted">${q.source_ref}</span>
            </div>
            <div class="question-content">${BioApp.escapeHtml(q.content)}</div>
            ${body}
            ${q.type !== "true_false" ? `<div class="explanation-box ${r.isFullCorrect ? "success" : "error"}"><strong>Giải thích:</strong> ${BioApp.escapeHtml(q.explanation)}</div>` : ""}
            <div class="q-footer-nav">
              <span></span>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-secondary" id="revPrevBtn" ${reviewIndex === 0 ? "disabled" : ""}>← Câu trước</button>
                <button class="btn btn-primary" id="revNextBtn" ${reviewIndex >= rec.results.length - 1 ? "disabled" : ""}>Câu tiếp →</button>
              </div>
            </div>
          </div>
          <div class="card navigator-card">
            <h3>Xem lại bài thi</h3>
            <div class="nav-grid">${navBtns}</div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="score-hero mb-2">
        <div>
          <div class="hero-eyebrow">KẾT QUẢ THI THỬ • MÃ ĐỀ ${rec.examCode}</div>
          <h1 style="color:#fff;">Hoàn thành bài thi trong ${formatMMSS(rec.durationSec)}</h1>
          <p style="color:rgba(255,255,255,0.88);margin-top:6px;">
            Đúng trọn vẹn: <strong>${rec.summary.correctQuestions}</strong> • Sai/thiếu ý: <strong>${rec.summary.wrongQuestions}</strong> • Bỏ trống: <strong>${rec.summary.blankQuestions}</strong> • Tỷ lệ đạt: <strong>${rec.accuracy}%</strong>
          </p>
        </div>
        <div class="score-circle">
          <strong>${rec.totalScore.toFixed(2)}</strong>
          <span>/ ${rec.maxScore.toFixed(2)} điểm</span>
        </div>
      </div>

      <div class="grid-3 mb-2">
        <div class="kpi-card"><span class="kpi-label">Phần I – Trắc nghiệm</span><span class="kpi-value">${s.multiple_choice.score.toFixed(2)}đ</span><span class="kpi-sub">${s.multiple_choice.correct}/${s.multiple_choice.total} câu đúng</span></div>
        <div class="kpi-card"><span class="kpi-label">Phần II – Đúng / Sai</span><span class="kpi-value">${s.true_false.score.toFixed(2)}đ</span><span class="kpi-sub">${s.true_false.subCorrect}/${s.true_false.subTotal} ý đúng</span></div>
        <div class="kpi-card"><span class="kpi-label">Phần III – Trả lời ngắn</span><span class="kpi-value">${s.short_answer.score.toFixed(2)}đ</span><span class="kpi-sub">${s.short_answer.correct}/${s.short_answer.total} câu đúng</span></div>
      </div>

      <div class="card mb-2" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button class="btn btn-primary" id="toggleReviewBtn">${reviewMode ? "Ẩn xem lại" : "Xem lại bài thi & lời giải"}</button>
          ${wrongIds.length ? `<button class="btn btn-warning" id="retryWrongBtn">Luyện lại ${wrongIds.length} câu sai</button>` : ""}
          <button class="btn btn-secondary" id="exportPdfBtn">Xuất báo cáo PDF</button>
        </div>
        <button class="btn btn-secondary" id="backToExamListBtn">Về danh sách mã đề</button>
      </div>
      ${reviewHtml}
    `;

    container.querySelector("#toggleReviewBtn").addEventListener("click", () => { reviewMode = !reviewMode; render(); });
    container.querySelector("#exportPdfBtn").addEventListener("click", () => BioExport.exportExamPDF(rec, BioApp.getQuestions()));
    container.querySelector("#backToExamListBtn").addEventListener("click", () => { currentResult = null; reviewMode = false; render(); });
    const rw = container.querySelector("#retryWrongBtn");
    if (rw) rw.addEventListener("click", () => {
      BioRouter.navigate("practice");
      BioPractice.startSession({ mode: "all", customIds: wrongIds });
    });
    container.querySelectorAll("[data-rev-jump]").forEach((b) => {
      b.addEventListener("click", () => { reviewIndex = Number(b.dataset.revJump); render(); });
    });
    const rp = container.querySelector("#revPrevBtn");
    if (rp) rp.addEventListener("click", () => { if (reviewIndex > 0) { reviewIndex--; render(); } });
    const rn = container.querySelector("#revNextBtn");
    if (rn) rn.addEventListener("click", () => { if (reviewIndex < rec.results.length - 1) { reviewIndex++; render(); } });
  }

  function render() {
    const container = document.getElementById("view-exam");
    if (!container) return;
    if (currentResult) {
      renderResult(container, currentResult);
      return;
    }
    const active = BioStorage.load().activeExam;
    if (active && !active.submitted) {
      startTimerLoop();
      renderActiveExam(container, active);
      return;
    }
    stopTimerLoop();
    renderPreExam(container);
  }

  return { render, startExam, resumeActiveExam, stopTimerLoop };
})();
