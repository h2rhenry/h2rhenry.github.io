/**
 * app.js — Main application bootstrap, Dashboard renderer, Library browser, Modal & Toast helpers
 */
const BioApp = (() => {
  let QUESTIONS = [];
  let EXAMS = null;
  let SUBJECTS = null;
  let METADATA = null;

  let libFilter = { search: "", type: "all", topic: "all", special: "all" };

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(message, kind = "info") {
    const wrap = document.getElementById("toastContainer");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function openModal(innerHtml, onReady) {
    closeModal();
    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.id = "activeModal";
    back.innerHTML = `<div class="modal-panel">${innerHtml}</div>`;
    back.addEventListener("click", (e) => {
      if (e.target === back) closeModal();
    });
    document.body.appendChild(back);
    if (onReady) onReady(back.querySelector(".modal-panel"));
  }

  function closeModal() {
    const m = document.getElementById("activeModal");
    if (m) m.remove();
  }

  function renderDashboard() {
    const container = document.getElementById("view-dashboard");
    if (!container) return;

    const st = BioAnalytics.computeStats();
    const store = BioStorage.load();
    const progPct = st.totalQuestionsBank ? Math.round((st.questionsSolved / st.totalQuestionsBank) * 100) : 0;

    const active = store.activeExam;
    const resumeBanner = active && !active.submitted ? `
      <div class="notice-banner info mb-2" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div><strong>Bài thi đang dở:</strong> Mã đề ${active.examCode} chưa nộp bài.</div>
        <button class="btn btn-primary btn-sm" id="dashResumeExam">Tiếp tục thi</button>
      </div>` : "";

    let recentHtml = "";
    const recentItems = [];
    store.examHistory.slice(0, 3).forEach((e) => {
      recentItems.push({
        ts: e.submittedAt,
        title: `Thi thử Mã đề ${e.examCode}`,
        sub: `${new Date(e.submittedAt).toLocaleString("vi-VN")} • ${e.summary.correctQuestions}/${e.summary.totalQuestions} câu đúng`,
        badge: `<span class="badge badge-blue">${e.totalScore.toFixed(2)}đ</span>`
      });
    });
    store.practiceHistory.slice(0, 4).forEach((p) => {
      recentItems.push({
        ts: p.timestamp,
        title: `Luyện tập: ${p.questionId}`,
        sub: `${p.topic} • ${new Date(p.timestamp).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`,
        badge: `<span class="badge ${p.isCorrect ? "badge-green" : "badge-red"}">${p.isCorrect ? "Đúng" : "Sai"}</span>`
      });
    });
    recentItems.sort((a, b) => b.ts - a.ts);

    if (!recentItems.length) {
      recentHtml = `<div class="empty-state" style="padding:20px;"><p>Chưa có hoạt động nào. Hãy bắt đầu luyện tập hoặc làm một đề thi thử!</p></div>`;
    } else {
      recentHtml = `<div class="list-stack">` + recentItems.slice(0, 5).map((it) => `
        <div class="list-item">
          <div class="list-item-main"><strong>${escapeHtml(it.title)}</strong><span>${escapeHtml(it.sub)}</span></div>
          ${it.badge}
        </div>`).join("") + `</div>`;
    }

    let weakHtml = "";
    if (!st.weakTopics.length) {
      weakHtml = `<div class="empty-state" style="padding:20px;"><p>Chủ đề cần ôn sẽ tự động xuất hiện sau khi bạn trả lời câu hỏi.</p></div>`;
    } else {
      weakHtml = `<div class="list-stack">` + st.weakTopics.slice(0, 4).map((t) => `
        <div class="list-item">
          <div class="list-item-main" style="flex:1;">
            <strong>${escapeHtml(t.name)}</strong>
            <div class="progress-track mt-1" style="height:6px;"><div class="progress-fill ${t.pct >= 80 ? "success" : t.pct >= 50 ? "warning" : "error"}" style="width:${t.pct}%"></div></div>
          </div>
          <span class="badge ${t.pct >= 80 ? "badge-green" : t.pct >= 50 ? "badge-orange" : "badge-red"}">${t.pct}%</span>
        </div>`).join("") + `</div>`;
    }

    container.innerHTML = `
      ${resumeBanner}
      <div class="hero-banner mb-3">
        <div class="hero-content">
          <div class="hero-eyebrow">SINH HỌC LỚP 10 • HK1</div>
          <h1>Chinh phục kỳ thi cuối học kì I</h1>
          <p>Nền tảng luyện tập thông minh và thi thử mô phỏng 45 phút bám sát 100% tài liệu ôn tập của lớp. Không cần đăng nhập — dữ liệu tự lưu trên máy bạn.</p>
          <div class="hero-actions">
            <button class="btn btn-white" id="dashGoExam">Vào thi thử 45 phút</button>
            <button class="btn btn-ghost-light" id="dashGoPractice">Luyện tập theo dạng</button>
          </div>
        </div>
        <div class="hero-badge-grid">
          <div class="hero-stat"><strong>46</strong><span>Câu hỏi gốc</span></div>
          <div class="hero-stat"><strong>3</strong><span>Mã đề (101–103)</span></div>
          <div class="hero-stat"><strong>45'</strong><span>Mỗi bài thi</span></div>
          <div class="hero-stat"><strong>${progPct}%</strong><span>Tiến độ học</span></div>
        </div>
      </div>

      <div class="kpi-grid mb-3">
        <div class="kpi-card"><span class="kpi-label">Câu đã luyện</span><span class="kpi-value">${st.questionsSolved}<span style="font-size:0.95rem;color:var(--text-muted);">/${st.totalQuestionsBank}</span></span><span class="kpi-sub">Ngân hàng 46 câu</span></div>
        <div class="kpi-card"><span class="kpi-label">Tỷ lệ trả lời đúng</span><span class="kpi-value">${st.totalPractice ? st.accuracy + "%" : "—"}</span><span class="kpi-sub">${st.totalPractice} lượt luyện</span></div>
        <div class="kpi-card"><span class="kpi-label">Tổng lượt làm bài</span><span class="kpi-value">${st.totalAttempts}</span><span class="kpi-sub">${st.totalExams} bài thi thử</span></div>
        <div class="kpi-card"><span class="kpi-label">Điểm gần nhất</span><span class="kpi-value">${st.latestScore !== null ? st.latestScore.toFixed(2) : "—"}</span><span class="kpi-sub">Thang 10.00đ</span></div>
        <div class="kpi-card"><span class="kpi-label">Điểm cao nhất</span><span class="kpi-value">${st.bestScore !== null ? st.bestScore.toFixed(2) : "—"}</span><span class="kpi-sub">${st.unresolvedMistakes} câu sai cần ôn</span></div>
      </div>

      <div class="card mb-3">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong>Tiến độ hoàn thành ngân hàng câu hỏi</strong>
          <span class="font-mono text-small"><strong>${progPct}%</strong> (${st.questionsSolved}/${st.totalQuestionsBank} câu)</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${progPct}%"></div></div>
      </div>

      <div class="grid-3 mb-3">
        <div class="card card-hover" style="cursor:pointer;" data-quick-mode="multiple_choice">
          <span class="badge badge-blue mb-1">24 câu</span>
          <h3>Trắc nghiệm nhiều lựa chọn</h3>
          <p class="text-small mt-1">Chọn 1 đáp án đúng A, B, C hoặc D. Có giải thích chi tiết từng câu.</p>
        </div>
        <div class="card card-hover" style="cursor:pointer;" data-quick-mode="true_false">
          <span class="badge badge-orange mb-1">4 câu • 16 ý</span>
          <h3>Trắc nghiệm Đúng / Sai</h3>
          <p class="text-small mt-1">Chấm điểm bậc thang chuẩn GDPT 2018 (0.10 / 0.25 / 0.50 / 1.00đ).</p>
        </div>
        <div class="card card-hover" style="cursor:pointer;" data-quick-mode="short_answer">
          <span class="badge badge-green mb-1">12 câu</span>
          <h3>Trắc nghiệm Trả lời ngắn</h3>
          <p class="text-small mt-1">Nhập số/dãy số trực tiếp, hỗ trợ đáp án tương đương và sơ đồ.</p>
        </div>
      </div>
      <div class="card card-hover mb-3" style="cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;" data-quick-mode="essay">
        <div>
          <span class="badge badge-blue mb-1">6 câu • Bổ sung từ sinh.doc</span>
          <h3>Phần II – Tự luận (Chấm theo ý chính & đáp án mẫu)</h3>
          <p class="text-small mt-1">Tự nhập bài làm cho 6 câu tự luận gốc trong file <code>sinh.doc</code> (trang 6), hệ thống tự so khớp ý chính và hiển thị nguyên văn đáp án mẫu.</p>
        </div>
        <span class="btn btn-primary btn-sm">Luyện tự luận →</span>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Hoạt động gần đây</h3></div>
          ${recentHtml}
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Chủ đề cần ôn tập</h3><button class="btn btn-secondary btn-sm" onclick="BioRouter.navigate('analytics')">Xem chi tiết</button></div>
          ${weakHtml}
        </div>
      </div>
    `;

    const de = container.querySelector("#dashGoExam");
    if (de) de.addEventListener("click", () => BioRouter.navigate("exam"));
    const dp = container.querySelector("#dashGoPractice");
    if (dp) dp.addEventListener("click", () => BioRouter.navigate("practice"));
    const dr = container.querySelector("#dashResumeExam");
    if (dr) dr.addEventListener("click", () => BioExam.resumeActiveExam());

    container.querySelectorAll("[data-quick-mode]").forEach((card) => {
      card.addEventListener("click", () => {
        BioRouter.navigate("practice");
        BioPractice.startSession({ mode: card.dataset.quickMode });
      });
    });
  }

  function renderLibrary() {
    const container = document.getElementById("view-library");
    if (!container) return;
    const store = BioStorage.load();
    const topics = SUBJECTS.topics || [];

    const filtered = QUESTIONS.filter((q) => {
      if (libFilter.type !== "all" && q.type !== libFilter.type) return false;
      if (libFilter.topic !== "all" && q.topic !== libFilter.topic) return false;
      if (libFilter.special === "bookmarks" && !store.bookmarks.includes(q.id)) return false;
      if (libFilter.special === "mistakes") {
        const m = store.mistakes[q.id];
        if (!m || m.wrongCount <= 0 || m.resolved) return false;
      }
      if (libFilter.search.trim()) {
        const kw = libFilter.search.trim().toLowerCase();
        const hay = `${q.id} ${q.content} ${q.topic} ${q.source_ref}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    const cards = filtered.map((q) => {
      const bm = store.bookmarks.includes(q.id);
      const tBadge = q.type === "multiple_choice" ? `<span class="badge badge-blue">Trắc nghiệm</span>` : q.type === "true_false" ? `<span class="badge badge-orange">Đúng/Sai</span>` : q.type === "essay" ? `<span class="badge badge-blue">Tự luận</span>` : `<span class="badge badge-green">Trả lời ngắn</span>`;
      let answerHtml = "";
      if (q.type === "multiple_choice") {
        answerHtml = `<div class="text-small mt-1" style="color:var(--success);font-weight:700;">Đáp án: ${q.correct_answer}. ${escapeHtml(q.options[q.correct_answer])}</div>`;
      } else if (q.type === "short_answer") {
        answerHtml = `<div class="text-small mt-1" style="color:var(--success);font-weight:700;">Đáp án: ${escapeHtml(q.accepted_answers.slice(0, 2).join(" hoặc "))}</div>`;
      } else if (q.type === "essay") {
        answerHtml = `<div class="sample-answer-box" style="margin-top:8px;"><strong>Đáp án mẫu gốc:</strong>${escapeHtml(q.sample_answer)}</div>`;
      } else {
        answerHtml = `<div class="mt-1 text-small">${q.statements.map((s) => `<div><strong>${s.key})</strong> ${escapeHtml(s.text)} → <strong style="color:${s.correct_answer ? "var(--success)" : "var(--error)"}">${s.correct_answer ? "ĐÚNG" : "SAI"}</strong></div>`).join("")}</div>`;
      }

      return `
        <div class="card mb-2">
          <div class="question-meta" style="margin-bottom:10px;padding-bottom:8px;">
            <div class="question-tags">
              <span class="badge badge-gray">${q.id}</span>
              ${tBadge}
              <span class="badge badge-gray">${escapeHtml(q.topic)}</span>
              <span class="text-small text-muted">${escapeHtml(q.source_ref)}</span>
            </div>
            <button class="bookmark-btn ${bm ? "active" : ""}" data-lib-bm="${q.id}">${bm ? "★ Đã lưu" : "☆ Lưu"}</button>
          </div>
          <div class="question-content" style="margin-bottom:10px;">${escapeHtml(q.content)}</div>
          ${q.table ? `<div class="data-table-wrap"><table class="data-table"><thead><tr>${q.table.headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${q.table.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
          ${q.image ? `<div class="question-image-wrap"><img src="${q.image}" alt="${q.image_alt || ""}" loading="lazy"></div>` : ""}
          ${answerHtml}
          ${q.explanation ? `<div class="text-small text-muted mt-1"><strong>Giải thích:</strong> ${escapeHtml(q.explanation)}</div>` : ""}
          ${q.audit_note ? `<div class="text-small mt-1" style="color:var(--warning);">⚠ Ghi chú đối chiếu: ${escapeHtml(q.audit_note)}</div>` : ""}
        </div>`;
    }).join("");

    container.innerHTML = `
      <div class="card mb-2">
        <div class="filter-bar">
          <div>
            <label class="field-label" for="libSearch">Tìm kiếm</label>
            <input type="text" id="libSearch" class="input-field" value="${escapeHtml(libFilter.search)}" placeholder="Từ khóa, mã câu...">
          </div>
          <div>
            <label class="field-label" for="libType">Dạng câu hỏi</label>
            <select id="libType" class="select-field">
              <option value="all" ${libFilter.type === "all" ? "selected" : ""}>Tất cả dạng</option>
              <option value="multiple_choice" ${libFilter.type === "multiple_choice" ? "selected" : ""}>Trắc nghiệm</option>
              <option value="true_false" ${libFilter.type === "true_false" ? "selected" : ""}>Đúng / Sai</option>
              <option value="short_answer" ${libFilter.type === "short_answer" ? "selected" : ""}>Trả lời ngắn</option>
              <option value="essay" ${libFilter.type === "essay" ? "selected" : ""}>Tự luận</option>
            </select>
          </div>
          <div>
            <label class="field-label" for="libTopic">Chủ đề</label>
            <select id="libTopic" class="select-field">
              <option value="all">Tất cả chủ đề</option>
              ${topics.map((t) => `<option value="${t.name}" ${libFilter.topic === t.name ? "selected" : ""}>${t.name}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="field-label" for="libSpecial">Bộ lọc riêng</label>
            <select id="libSpecial" class="select-field">
              <option value="all" ${libFilter.special === "all" ? "selected" : ""}>Tất cả câu</option>
              <option value="mistakes" ${libFilter.special === "mistakes" ? "selected" : ""}>Câu hay sai</option>
              <option value="bookmarks" ${libFilter.special === "bookmarks" ? "selected" : ""}>Câu yêu thích</option>
            </select>
          </div>
        </div>
        <div class="text-small text-muted mt-1">Đang hiển thị <strong>${filtered.length}</strong> / ${QUESTIONS.length} câu hỏi</div>
      </div>
      ${cards || `<div class="card empty-state"><h3>Không tìm thấy câu hỏi</h3><p>Hãy thử từ khóa hoặc bộ lọc khác.</p></div>`}
    `;

    container.querySelector("#libSearch").addEventListener("input", (e) => { libFilter.search = e.target.value; renderLibrary(); document.getElementById("libSearch")?.focus(); });
    container.querySelector("#libType").addEventListener("change", (e) => { libFilter.type = e.target.value; renderLibrary(); });
    container.querySelector("#libTopic").addEventListener("change", (e) => { libFilter.topic = e.target.value; renderLibrary(); });
    container.querySelector("#libSpecial").addEventListener("change", (e) => { libFilter.special = e.target.value; renderLibrary(); });
    container.querySelectorAll("[data-lib-bm]").forEach((b) => {
      b.addEventListener("click", () => {
        BioStorage.toggleBookmark(b.dataset.libBm);
        renderLibrary();
      });
    });
  }

  function refreshDashboardIfNeeded() {
    if (BioRouter.getCurrent() === "dashboard") renderDashboard();
  }

  async function init() {
    // Apply saved theme & motion immediately
    const saved = BioStorage.load().settings;
    BioSettings.applyTheme(saved.theme);
    BioSettings.applyMotion(saved.reducedMotion);

    // Bind navigation
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => BioRouter.navigate(btn.dataset.nav));
    });

    const themeBtn = document.getElementById("headerThemeToggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const cur = BioStorage.load().settings.theme;
        const next = cur === "dark" ? "light" : "dark";
        BioStorage.updateSettings({ theme: next });
        BioSettings.applyTheme(next);
        if (BioRouter.getCurrent() === "analytics") BioAnalytics.render();
      });
    }

    BioRouter.onNavigate((view) => {
      if (view === "dashboard") renderDashboard();
      else if (view === "practice") BioPractice.render();
      else if (view === "exam") BioExam.render();
      else if (view === "analytics") BioAnalytics.render();
      else if (view === "library") renderLibrary();
      else if (view === "settings") BioSettings.render();
    });

    // Load JSON data
    try {
      const [qRes, eRes, sRes, mRes] = await Promise.all([
        fetch("data/questions.json"),
        fetch("data/exams.json"),
        fetch("data/subjects.json"),
        fetch("data/metadata.json")
      ]);
      if (!qRes.ok || !eRes.ok || !sRes.ok || !mRes.ok) throw new Error("Không tải được tệp dữ liệu JSON.");
      QUESTIONS = await qRes.json();
      EXAMS = await eRes.json();
      SUBJECTS = await sRes.json();
      METADATA = await mRes.json();

      BioRouter.navigate("dashboard");
    } catch (err) {
      console.error(err);
      document.getElementById("view-dashboard").innerHTML = `
        <div class="card empty-state">
          <div class="empty-icon">⚠️</div>
          <h3>Không thể tải ngân hàng câu hỏi (JSON)</h3>
          <p>Trình duyệt chặn đọc tệp JSON khi mở trực tiếp bằng giao thức <code>file://</code>. Vui lòng chạy qua máy chủ tĩnh cục bộ (ví dụ: <code>python -m http.server 8000</code> hoặc extension Live Server trong VS Code) hoặc triển khai lên GitHub Pages.</p>
        </div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    getQuestions: () => QUESTIONS,
    getExams: () => EXAMS,
    getSubjects: () => SUBJECTS,
    getMetadata: () => METADATA,
    escapeHtml,
    toast,
    openModal,
    closeModal,
    refreshDashboard: renderDashboard,
    refreshDashboardIfNeeded
  };
})();
