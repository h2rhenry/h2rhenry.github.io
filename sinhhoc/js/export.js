/**
 * export.js — Export Exam Result as Vietnamese-safe PDF report
 * Uses a clean printable report window (full native Vietnamese Unicode fonts, zero garbled accents!)
 * with optional jsPDF fallback notice.
 */
const BioExport = (() => {
  function formatDate(ts) {
    const d = new Date(ts);
    return d.toLocaleString("vi-VN", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit"
    });
  }

  function formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function exportExamPDF(examRecord, allQuestions) {
    const qMap = new Map(allQuestions.map((q) => [q.id, q]));
    const rowsHtml = (examRecord.results || []).map((r, i) => {
      const q = qMap.get(r.questionId);
      const typeName = r.type === "multiple_choice" ? "Trắc nghiệm" : r.type === "true_false" ? "Đúng/Sai" : "Trả lời ngắn";
      let statusLabel = "Bỏ trống";
      let statusColor = "#6c7e99";
      if (r.answered) {
        if (r.isFullCorrect) { statusLabel = "Đúng"; statusColor = "#16a36a"; }
        else if (r.score > 0) { statusLabel = `Đúng ${r.correctCount}/${r.totalStatements} ý`; statusColor = "#e6a23c"; }
        else { statusLabel = "Sai"; statusColor = "#d65c5c"; }
      }
      const shortTopic = q ? q.topic : "";
      return `
        <tr>
          <td style="text-align:center;">${i + 1}</td>
          <td>${r.questionId}</td>
          <td>${typeName}</td>
          <td>${shortTopic}</td>
          <td style="color:${statusColor};font-weight:700;">${statusLabel}</td>
          <td style="text-align:right;font-weight:700;">${r.score.toFixed(2)} / ${r.maxScore.toFixed(2)}</td>
        </tr>
      `;
    }).join("");

    const s = examRecord.sectionScores;
    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<title>BIOLOGY 10 – Kết quả Mã đề ${examRecord.examCode}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Be Vietnam Pro", "Segoe UI", Arial, sans-serif; color: #0B1730; padding: 28px; line-height: 1.5; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #1769AA; padding-bottom: 14px; margin-bottom: 20px; }
  .brand { font-size: 20px; font-weight: 800; color: #0B1730; }
  .sub { font-size: 12px; color: #526582; }
  .score-box { background: #EAF5FF; border: 1.5px solid #48A9E8; border-radius: 12px; padding: 12px 22px; text-align: center; }
  .score-box strong { display: block; font-size: 28px; color: #1769AA; }
  .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
  .meta-item { background: #F4F8FC; border: 1px solid #DDE7F2; border-radius: 8px; padding: 10px 12px; font-size: 12px; }
  .meta-item strong { display: block; font-size: 15px; margin-top: 2px; }
  h3 { font-size: 14px; margin: 18px 0 8px; color: #1769AA; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
  th, td { border: 1px solid #DDE7F2; padding: 7px 10px; text-align: left; }
  th { background: #EAF5FF; color: #0B1730; font-weight: 700; }
  .note { font-size: 11px; color: #6C7E99; margin-top: 16px; border-top: 1px dashed #CBD7E6; padding-top: 10px; }
  @media print { .no-print { display: none; } body { padding: 10px; } }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">BIOLOGY 10 – FINAL EXAM PREPARATION</div>
      <div class="sub">Báo cáo kết quả thi thử cuối Học kì I • Mã đề ${examRecord.examCode} • ${formatDate(examRecord.submittedAt)}</div>
    </div>
    <div class="score-box">
      <span class="sub">TỔNG ĐIỂM</span>
      <strong>${examRecord.totalScore.toFixed(2)} / ${examRecord.maxScore.toFixed(2)}</strong>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-item">Thời gian làm bài<strong>${formatDuration(examRecord.durationSec)}</strong></div>
    <div class="meta-item">Số câu đúng hoàn toàn<strong style="color:#16a36a;">${examRecord.summary.correctQuestions} / ${examRecord.summary.totalQuestions}</strong></div>
    <div class="meta-item">Số câu sai / chưa trọn vẹn<strong style="color:#d65c5c;">${examRecord.summary.wrongQuestions}</strong></div>
    <div class="meta-item">Số câu bỏ trống<strong>${examRecord.summary.blankQuestions}</strong></div>
  </div>

  <h3>Điểm từng phần</h3>
  <table>
    <thead><tr><th>Phần</th><th>Số câu đúng</th><th>Điểm đạt được</th></tr></thead>
    <tbody>
      <tr><td>Phần I – Trắc nghiệm nhiều lựa chọn</td><td>${s.multiple_choice.correct} / ${s.multiple_choice.total}</td><td><strong>${s.multiple_choice.score.toFixed(2)} / ${s.multiple_choice.maxScore.toFixed(2)}</strong></td></tr>
      <tr><td>Phần II – Đúng / Sai</td><td>${s.true_false.subCorrect} / ${s.true_false.subTotal} ý (${s.true_false.correct}/${s.true_false.total} câu trọn vẹn)</td><td><strong>${s.true_false.score.toFixed(2)} / ${s.true_false.maxScore.toFixed(2)}</strong></td></tr>
      <tr><td>Phần III – Trả lời ngắn</td><td>${s.short_answer.correct} / ${s.short_answer.total}</td><td><strong>${s.short_answer.score.toFixed(2)} / ${s.short_answer.maxScore.toFixed(2)}</strong></td></tr>
    </tbody>
  </table>

  <h3>Bảng tổng kết chi tiết</h3>
  <table>
    <thead><tr><th style="width:46px;text-align:center;">STT</th><th>Mã câu</th><th>Dạng</th><th>Chủ đề</th><th>Kết quả</th><th style="text-align:right;">Điểm</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="note">
    Nguồn câu hỏi: ONTAPHK1KHOI10CODAPAN.pdf (40 câu khách quan). Lưu ý: File PDF nguồn không quy định thang điểm chính thức; báo cáo áp dụng thang 10 điểm tham khảo chuẩn GDPT 2018 (NEEDS_VERIFICATION).
  </div>
  <div class="no-print" style="margin-top:20px;text-align:right;">
    <button onclick="window.print()" style="padding:10px 18px;background:#1769AA;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">In / Lưu thành PDF</button>
  </div>
</body>
</html>`;

    const win = window.open("", "_blank", "width=900,height=720");
    if (!win) {
      BioApp.toast("Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép popup để xuất PDF.", "warning");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      try { win.print(); } catch {}
    }, 350);
  }

  return { exportExamPDF };
})();
