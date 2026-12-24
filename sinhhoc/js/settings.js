/**
 * settings.js — Settings & LocalStorage Backup/Restore Management
 */
const BioSettings = (() => {
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const icon = document.getElementById("headerThemeIcon");
    if (icon) icon.textContent = theme === "dark" ? "☀️" : "🌙";
  }

  function applyMotion(reduced) {
    document.body.classList.toggle("reduced-motion", Boolean(reduced));
  }

  function render() {
    const container = document.getElementById("view-settings");
    if (!container) return;
    const store = BioStorage.load();
    const s = store.settings;
    const meta = BioApp.getMetadata();

    container.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Giao diện & Trải nghiệm</h3></div>
          <div class="switch-row">
            <div><strong>Chế độ tối (Dark Mode)</strong><div class="text-small text-muted">Nền navy đậm dịu mắt khi ôn tập ban đêm</div></div>
            <label class="switch"><input type="checkbox" id="setDarkTheme" ${s.theme === "dark" ? "checked" : ""}><span class="switch-slider"></span></label>
          </div>
          <div class="switch-row">
            <div><strong>Hiệu ứng âm thanh</strong><div class="text-small text-muted">Âm báo nhẹ khi chọn đáp án, đúng/sai hoặc nộp bài</div></div>
            <label class="switch"><input type="checkbox" id="setSound" ${s.soundEnabled ? "checked" : ""}><span class="switch-slider"></span></label>
          </div>
          <div class="switch-row">
            <div><strong>Giảm hiệu ứng chuyển động</strong><div class="text-small text-muted">Tối ưu cho máy cấu hình nhẹ hoặc người nhạy cảm chuyển động</div></div>
            <label class="switch"><input type="checkbox" id="setMotion" ${s.reducedMotion ? "checked" : ""}><span class="switch-slider"></span></label>
          </div>
          <div class="switch-row">
            <div><strong>Hiển thị đáp án ngay khi luyện tập</strong><div class="text-small text-muted">Bật để xem đúng/sai và lời giải tức thì sau mỗi câu</div></div>
            <label class="switch"><input type="checkbox" id="setInstant" ${s.instantFeedback ? "checked" : ""}><span class="switch-slider"></span></label>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">Sao lưu & Quản lý dữ liệu</h3></div>
          <p class="text-small text-muted mb-2">Toàn bộ tiến độ, câu sai, yêu thích và lịch sử thi thử được lưu cục bộ trên trình duyệt của bạn (LocalStorage). Không gửi dữ liệu lên máy chủ.</p>
          <div class="list-stack">
            <button class="btn btn-secondary" id="btnExportJson">⬇ Xuất dữ liệu sao lưu (.json)</button>
            <label class="btn btn-secondary" style="cursor:pointer;">
              ⬆ Khôi phục từ tệp JSON
              <input type="file" id="inputImportJson" accept=".json,application/json" class="hidden">
            </label>
            <button class="btn btn-danger" id="btnClearData">🗑 Xóa toàn bộ dữ liệu học tập</button>
          </div>
        </div>
      </div>

      <div class="card mt-2">
        <div class="card-header"><h3 class="card-title">Thông tin nền tảng & Kiểm định dữ liệu</h3></div>
        <div class="grid-3">
          <div class="list-item"><div class="list-item-main"><strong>Nguồn đề chính thức</strong><span>${meta.source_document} (${meta.source_pages} trang)</span></div></div>
          <div class="list-item"><div class="list-item-main"><strong>Ngân hàng câu hỏi</strong><span>${meta.data_audit.total_questions} câu (${meta.data_audit.multiple_choice_count} TN • ${meta.data_audit.true_false_count} Đ/S • ${meta.data_audit.short_answer_count} TLN • ${meta.data_audit.essay_count || 0} Tự luận)</span></div></div>
          <div class="list-item"><div class="list-item-main"><strong>Phiên bản dữ liệu</strong><span>v${meta.version} • Không cần đăng nhập</span></div></div>
        </div>
        <div class="notice-banner mt-2">
          <div><strong>Lưu ý kiểm định:</strong> ${meta.data_audit.scoring_verification}</div>
        </div>
      </div>
    `;

    container.querySelector("#setDarkTheme").addEventListener("change", (e) => {
      const theme = e.target.checked ? "dark" : "light";
      BioStorage.updateSettings({ theme });
      applyTheme(theme);
    });
    container.querySelector("#setSound").addEventListener("change", (e) => {
      BioStorage.updateSettings({ soundEnabled: e.target.checked });
      BioApp.toast(e.target.checked ? "Đã bật âm thanh." : "Đã tắt âm thanh.", "success");
    });
    container.querySelector("#setMotion").addEventListener("change", (e) => {
      BioStorage.updateSettings({ reducedMotion: e.target.checked });
      applyMotion(e.target.checked);
    });
    container.querySelector("#setInstant").addEventListener("change", (e) => {
      BioStorage.updateSettings({ instantFeedback: e.target.checked });
    });

    container.querySelector("#btnExportJson").addEventListener("click", () => {
      const blob = new Blob([BioStorage.exportAllJSON()], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `biology10-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      BioApp.toast("Đã tải tệp sao lưu JSON.", "success");
    });

    container.querySelector("#inputImportJson").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          BioStorage.importAllJSON(reader.result);
          const newSettings = BioStorage.load().settings;
          applyTheme(newSettings.theme);
          applyMotion(newSettings.reducedMotion);
          BioApp.toast("Khôi phục dữ liệu thành công!", "success");
          BioApp.refreshDashboard();
          render();
        } catch (err) {
          BioApp.toast(err.message || "Tệp JSON không hợp lệ.", "error");
        }
      };
      reader.readAsText(file, "utf-8");
    });

    container.querySelector("#btnClearData").addEventListener("click", () => {
      BioApp.openModal(`
        <h3 style="margin-bottom:8px;">Xác nhận xóa toàn bộ dữ liệu?</h3>
        <p class="text-small">Lịch sử luyện tập, lịch sử thi thử, danh sách câu sai và câu yêu thích trên trình duyệt này sẽ bị xóa vĩnh viễn.</p>
        <div class="modal-actions">
          <button class="btn btn-secondary" id="clrCancel">Hủy</button>
          <button class="btn btn-danger" id="clrConfirm">Xóa ngay</button>
        </div>
      `, (panel) => {
        panel.querySelector("#clrCancel").addEventListener("click", BioApp.closeModal);
        panel.querySelector("#clrConfirm").addEventListener("click", () => {
          BioStorage.clearAll();
          BioApp.closeModal();
          BioApp.toast("Đã xóa toàn bộ dữ liệu học tập.", "success");
          BioApp.refreshDashboard();
          render();
        });
      });
    });
  }

  return { applyTheme, applyMotion, render };
})();
