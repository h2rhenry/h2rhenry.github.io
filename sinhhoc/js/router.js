/**
 * router.js — Simple SPA view router for the 6 main sections
 */
const BioRouter = (() => {
  const VIEW_TITLES = {
    dashboard: "Tổng quan học tập",
    practice: "Trung tâm luyện tập",
    exam: "Thi thử cuối HK1 (45 phút)",
    analytics: "Thống kê & Phân tích năng lực",
    library: "Ngân hàng câu hỏi",
    settings: "Cài đặt & Quản lý dữ liệu"
  };

  let currentView = "dashboard";
  const listeners = [];

  function onNavigate(fn) {
    listeners.push(fn);
  }

  function navigate(view) {
    if (!VIEW_TITLES[view]) view = "dashboard";
    currentView = view;

    document.querySelectorAll(".view-section").forEach((el) => {
      el.classList.toggle("active", el.id === `view-${view}`);
    });
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === view);
    });

    const titleEl = document.getElementById("headerTitle");
    if (titleEl) titleEl.textContent = VIEW_TITLES[view];

    window.scrollTo({ top: 0, behavior: "smooth" });
    listeners.forEach((fn) => fn(view));
  }

  function getCurrent() {
    return currentView;
  }

  return { navigate, onNavigate, getCurrent, VIEW_TITLES };
})();
