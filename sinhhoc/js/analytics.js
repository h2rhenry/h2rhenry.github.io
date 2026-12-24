/**
 * analytics.js — Performance Analytics & Chart.js Visualizations
 * Computes all KPIs and charts strictly from real LocalStorage data.
 */
const BioAnalytics = (() => {
  let charts = [];

  function destroyCharts() {
    charts.forEach((c) => { try { c.destroy(); } catch {} });
    charts = [];
  }

  function computeStats() {
    const store = BioStorage.load();
    const pHist = store.practiceHistory || [];
    const eHist = store.examHistory || [];
    const qMap = new Map(BioApp.getQuestions().map((q) => [q.id, q]));

    const totalPractice = pHist.length;
    const practiceCorrect = pHist.filter((p) => p.isCorrect).length;
    const accuracy = totalPractice > 0 ? Math.round((practiceCorrect / totalPractice) * 1000) / 10 : 0;

    const avgScore = eHist.length ? Math.round((eHist.reduce((s, e) => s + e.totalScore, 0) / eHist.length) * 100) / 100 : null;
    const bestScore = eHist.length ? Math.max(...eHist.map((e) => e.totalScore)) : null;
    const latestScore = eHist.length ? eHist[0].totalScore : null;

    // Distinct solved questions
    const solvedSet = new Set(pHist.map((p) => p.questionId));
    eHist.forEach((e) => (e.results || []).forEach((r) => { if (r.answered) solvedSet.add(r.questionId); }));

    // By type
    const byType = {
      multiple_choice: { ok: 0, total: 0 },
      true_false: { ok: 0, total: 0 },
      short_answer: { ok: 0, total: 0 },
      essay: { ok: 0, total: 0 }
    };
    // By topic
    const byTopic = {};
    pHist.forEach((p) => {
      if (byType[p.type]) {
        byType[p.type].total += 1;
        if (p.isCorrect) byType[p.type].ok += 1;
      }
      if (!byTopic[p.topic]) byTopic[p.topic] = { ok: 0, total: 0 };
      byTopic[p.topic].total += 1;
      if (p.isCorrect) byTopic[p.topic].ok += 1;
    });
    eHist.forEach((e) => {
      (e.results || []).forEach((r) => {
        if (!r.answered) return;
        const q = qMap.get(r.questionId);
        if (!q) return;
        if (byType[q.type]) {
          byType[q.type].total += 1;
          if (r.isFullCorrect) byType[q.type].ok += 1;
        }
        if (!byTopic[q.topic]) byTopic[q.topic] = { ok: 0, total: 0 };
        byTopic[q.topic].total += 1;
        if (r.isFullCorrect) byTopic[q.topic].ok += 1;
      });
    });

    const weakTopics = Object.entries(byTopic)
      .map(([name, st]) => ({ name, ...st, pct: Math.round((st.ok / st.total) * 100) }))
      .filter((t) => t.total >= 1)
      .sort((a, b) => a.pct - b.pct);

    const unresolvedMistakes = Object.values(store.mistakes).filter((m) => m.wrongCount > 0 && !m.resolved).length;

    return {
      totalAttempts: totalPractice + eHist.length,
      totalPractice,
      totalExams: eHist.length,
      questionsSolved: solvedSet.size,
      totalQuestionsBank: BioApp.getQuestions().length,
      accuracy,
      avgScore,
      bestScore,
      latestScore,
      bookmarkedCount: store.bookmarks.length,
      unresolvedMistakes,
      byType,
      byTopic,
      weakTopics,
      studyDates: store.studyDates || {},
      examHistory: eHist,
      practiceHistory: pHist
    };
  }

  function renderCharts(st) {
    destroyCharts();
    if (typeof Chart === "undefined") return;

    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const textCol = isDark ? "#B4C4DC" : "#425573";
    const gridCol = isDark ? "rgba(255,255,255,0.08)" : "rgba(11,23,48,0.07)";

    Chart.defaults.color = textCol;
    Chart.defaults.font.family = '"Be Vietnam Pro", Inter, sans-serif';

    // 1. Exam Score History
    const c1 = document.getElementById("chartExamScores");
    if (c1 && st.examHistory.length) {
      const hist = [...st.examHistory].reverse().slice(-10);
      charts.push(new Chart(c1, {
        type: "line",
        data: {
          labels: hist.map((e, i) => `L${i + 1} (${e.examCode})`),
          datasets: [{
            label: "Điểm thi thử",
            data: hist.map((e) => e.totalScore),
            borderColor: "#1769AA",
            backgroundColor: "rgba(72,169,232,0.18)",
            fill: true,
            tension: 0.35,
            pointRadius: 5,
            pointBackgroundColor: "#1769AA"
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          scales: { y: { min: 0, max: 10, grid: { color: gridCol } }, x: { grid: { display: false } } }
        }
      }));
    }

    // 2. Question Type Accuracy
    const c2 = document.getElementById("chartByType");
    if (c2) {
      const pct = (o) => o.total ? Math.round((o.ok / o.total) * 100) : 0;
      charts.push(new Chart(c2, {
        type: "bar",
        data: {
          labels: ["Trắc nghiệm", "Đúng / Sai", "Trả lời ngắn", "Tự luận"],
          datasets: [{
            label: "Tỷ lệ đúng (%)",
            data: [pct(st.byType.multiple_choice), pct(st.byType.true_false), pct(st.byType.short_answer), pct(st.byType.essay)],
            backgroundColor: ["#1769AA", "#E6A23C", "#16A36A", "#48A9E8"],
            borderRadius: 8
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          scales: { y: { min: 0, max: 100, grid: { color: gridCol } }, x: { grid: { display: false } } },
          plugins: { legend: { display: false } }
        }
      }));
    }

    // 3. Topic Performance
    const c3 = document.getElementById("chartByTopic");
    if (c3 && st.weakTopics.length) {
      charts.push(new Chart(c3, {
        type: "bar",
        data: {
          labels: st.weakTopics.map((t) => t.name.length > 22 ? t.name.slice(0, 22) + "…" : t.name),
          datasets: [{
            label: "Độ chính xác (%)",
            data: st.weakTopics.map((t) => t.pct),
            backgroundColor: st.weakTopics.map((t) => t.pct >= 80 ? "#16A36A" : t.pct >= 50 ? "#E6A23C" : "#D65C5C"),
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: "y",
          responsive: true, maintainAspectRatio: false,
          scales: { x: { min: 0, max: 100, grid: { color: gridCol } }, y: { grid: { display: false } } },
          plugins: { legend: { display: false } }
        }
      }));
    }

    // 4. Study Activity (Last 7 days)
    const c4 = document.getElementById("chartActivity");
    if (c4) {
      const labels = [];
      const vals = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        labels.push(`${d.getDate()}/${d.getMonth() + 1}`);
        vals.push(st.studyDates[key] || 0);
      }
      charts.push(new Chart(c4, {
        type: "bar",
        data: {
          labels,
          datasets: [{
            label: "Số câu đã làm",
            data: vals,
            backgroundColor: "#48A9E8",
            borderRadius: 7
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: gridCol } }, x: { grid: { display: false } } },
          plugins: { legend: { display: false } }
        }
      }));
    }
  }

  function render() {
    const container = document.getElementById("view-analytics");
    if (!container) return;
    const st = computeStats();
    const progPct = st.totalQuestionsBank ? Math.round((st.questionsSolved / st.totalQuestionsBank) * 100) : 0;

    if (st.totalAttempts === 0) {
      destroyCharts();
      container.innerHTML = `
        <div class="card empty-state">
          <div class="empty-icon">📊</div>
          <h3>Chưa có dữ liệu thống kê</h3>
          <p>Hãy hoàn thành ít nhất một câu luyện tập hoặc một bài thi thử. Hệ thống sẽ tự động phân tích điểm số, biểu đồ tiến bộ và những chủ đề cần củng cố.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button class="btn btn-primary" onclick="BioRouter.navigate('practice')">Bắt đầu luyện tập</button>
            <button class="btn btn-secondary" onclick="BioRouter.navigate('exam')">Vào phòng thi thử</button>
          </div>
        </div>`;
      return;
    }

    const weakHtml = st.weakTopics.slice(0, 4).map((t) => `
      <div class="list-item">
        <div class="list-item-main">
          <strong>${BioApp.escapeHtml(t.name)}</strong>
          <span>${t.ok}/${t.total} câu đúng • ${t.pct}% chính xác</span>
        </div>
        <button class="btn btn-secondary btn-sm" data-practice-topic="${BioApp.escapeHtml(t.name)}">Ôn ngay</button>
      </div>`).join("");

    container.innerHTML = `
      <div class="kpi-grid mb-2">
        <div class="kpi-card"><span class="kpi-label">Câu đã làm qua</span><span class="kpi-value">${st.questionsSolved}/${st.totalQuestionsBank}</span><span class="kpi-sub">Tiến độ ${progPct}%</span></div>
        <div class="kpi-card"><span class="kpi-label">Tỷ lệ đúng (Luyện)</span><span class="kpi-value">${st.accuracy}%</span><span class="kpi-sub">${st.totalPractice} lượt trả lời</span></div>
        <div class="kpi-card"><span class="kpi-label">Điểm TB thi thử</span><span class="kpi-value">${st.avgScore !== null ? st.avgScore.toFixed(2) : "—"}</span><span class="kpi-sub">${st.totalExams} lượt thi</span></div>
        <div class="kpi-card"><span class="kpi-label">Điểm cao nhất</span><span class="kpi-value">${st.bestScore !== null ? st.bestScore.toFixed(2) : "—"}</span><span class="kpi-sub">Thang 10.00đ</span></div>
        <div class="kpi-card"><span class="kpi-label">Cần ôn lại</span><span class="kpi-value">${st.unresolvedMistakes}</span><span class="kpi-sub">${st.bookmarkedCount} câu yêu thích</span></div>
      </div>

      <div class="grid-2 mb-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Lịch sử điểm thi thử</h3></div>
          ${st.examHistory.length ? `<div class="chart-wrap"><canvas id="chartExamScores"></canvas></div>` : `<div class="empty-state" style="padding:20px;"><p>Bạn chưa hoàn thành bài thi thử nào.</p></div>`}
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Phân tích theo dạng câu hỏi</h3></div>
          <div class="chart-wrap"><canvas id="chartByType"></canvas></div>
        </div>
      </div>

      <div class="grid-2 mb-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Độ chính xác theo chủ đề</h3></div>
          <div class="chart-wrap"><canvas id="chartByTopic"></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Hoạt động 7 ngày gần đây</h3></div>
          <div class="chart-wrap"><canvas id="chartActivity"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Đề xuất chủ đề cần củng cố</h3></div>
        <div class="list-stack">${weakHtml}</div>
      </div>
    `;

    container.querySelectorAll("[data-practice-topic]").forEach((btn) => {
      btn.addEventListener("click", () => {
        BioRouter.navigate("practice");
        BioPractice.startSession({ mode: "all", topic: btn.dataset.practiceTopic });
      });
    });

    setTimeout(() => renderCharts(st), 30);
  }

  return { computeStats, render, destroyCharts };
})();
