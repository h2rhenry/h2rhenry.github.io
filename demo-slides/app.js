/**
 * PPTX Single-File Viewer
 * Đổi tên file .pptx của bạn thành "slides.pptx" (đặt cùng cấp index.html)
 * hoặc sửa dòng PPTX_FILE bên dưới.
 */
const PPTX_FILE = "slides.pptx";

const CONFIG = {
  officeViewerBase: "https://view.officeapps.live.com/op/embed.aspx",
  autoPlayIntervalMs: 5000,
  officeLoadTimeoutMs: 18000,
  localViewerScripts: [
    "https://unpkg.com/@meshesha/pptxjs@2.0.0-alpha.0/dist/pptxjs.umd.js",
    "https://cdn.jsdelivr.net/npm/@meshesha/pptxjs@2.0.0-alpha.0/dist/pptxjs.umd.js",
  ],
};

const state = {
  mode: isLocalHostname() ? "local" : "microsoft",
  autoPlay: true,
  localZoom: 1,
  localFitMode: true,
  localSlideIndex: 0,
  localSlideCount: 0,
  localScriptPromise: null,
  localViewerInstance: null,
  officeTimeoutId: null,
  token: 0,
};

const el = {
  title: document.getElementById("active-title"),
  path: document.getElementById("active-path"),
  btnMs: document.getElementById("btn-mode-microsoft"),
  btnLocal: document.getElementById("btn-mode-local"),
  btnAutoPlay: document.getElementById("btn-autoplay"),
  autoPlayLabel: document.getElementById("autoplay-label"),
  zoomControls: document.getElementById("local-zoom-controls"),
  btnZoomOut: document.getElementById("btn-zoom-out"),
  btnZoomIn: document.getElementById("btn-zoom-in"),
  btnZoomFit: document.getElementById("btn-zoom-fit"),
  zoomValue: document.getElementById("zoom-value"),
  btnDownload: document.getElementById("btn-download"),
  btnNewTab: document.getElementById("btn-open-new-tab"),
  btnFullscreen: document.getElementById("btn-fullscreen"),
  banner: document.getElementById("mode-banner"),
  container: document.getElementById("viewer-container"),
  stateLoading: document.getElementById("state-loading"),
  loadingTitle: document.getElementById("loading-title"),
  loadingSubtitle: document.getElementById("loading-subtitle"),
  stateError: document.getElementById("state-error"),
  errorTitle: document.getElementById("error-title"),
  errorMessage: document.getElementById("error-message"),
  btnRetry: document.getElementById("btn-retry"),
  btnFallbackLocal: document.getElementById("btn-fallback-local"),
  iframe: document.getElementById("office-iframe"),
  localWrapper: document.getElementById("local-viewer-wrapper"),
  localHost: document.getElementById("local-viewer-host"),
  btnPrev: document.getElementById("btn-prev-slide"),
  btnNext: document.getElementById("btn-next-slide"),
  slideIndicator: document.getElementById("slide-indicator"),
};

function isSafePptxPath(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim()) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawPath) || rawPath.startsWith("//")) return false;
  if (rawPath.includes("\\") || rawPath.includes("\0")) return false;
  let decoded = rawPath;
  try { decoded = decodeURIComponent(rawPath); } catch { return false; }
  if (decoded.startsWith("/") || /(^|\/)\.\.(\/|$)/.test(decoded)) return false;
  return /\.pptx$/i.test(decoded.split(/[?#]/)[0]);
}

function isLocalHostname() {
  const { protocol, hostname } = window.location;
  return (
    protocol === "file:" ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
  );
}

function hasZipMagicBytes(buffer) {
  if (!buffer || buffer.byteLength < 4) return false;
  const v = new Uint8Array(buffer, 0, 4);
  return v[0] === 0x50 && v[1] === 0x4b && (v[2] === 0x03 || v[2] === 0x05 || v[2] === 0x07);
}

function getAbsoluteUrl() {
  return new URL(PPTX_FILE, window.location.href).href;
}

function buildOfficeUrl(absUrl) {
  const src = encodeURIComponent(absUrl);
  return state.autoPlay
    ? `${CONFIG.officeViewerBase}?src=${src}&action=embedview&wdSlideShowMode=1&wdAutoPlayInterval=${CONFIG.autoPlayIntervalMs}`
    : `${CONFIG.officeViewerBase}?src=${src}&action=embedview&wdSlideShowMode=0`;
}

function setBanner(text, warning = false) {
  el.banner.hidden = !text;
  el.banner.textContent = text || "";
  el.banner.className = `mode-banner${warning ? " is-warning" : ""}`;
}

function showView(kind) {
  el.stateLoading.hidden = kind !== "loading";
  el.stateError.hidden = kind !== "error";
  el.iframe.hidden = kind !== "microsoft";
  el.localWrapper.hidden = kind !== "local";
}

function showError(title, msg, allowFallback = false) {
  el.errorTitle.textContent = title;
  el.errorMessage.textContent = msg;
  el.btnFallbackLocal.hidden = !allowFallback;
  showView("error");
}

function updateUI() {
  const isMs = state.mode === "microsoft";
  el.title.textContent = PPTX_FILE;
  el.path.textContent = "Đặt cùng cấp với index.html";
  el.btnMs.classList.toggle("is-active", isMs);
  el.btnMs.setAttribute("aria-pressed", String(isMs));
  el.btnLocal.classList.toggle("is-active", !isMs);
  el.btnLocal.setAttribute("aria-pressed", String(!isMs));
  el.btnAutoPlay.hidden = !isMs;
  el.autoPlayLabel.textContent = state.autoPlay ? "Tự chạy: Bật" : "Tự chạy: Tắt";
  el.zoomControls.hidden = isMs;
  el.zoomValue.textContent = state.localFitMode ? "Fit" : `${Math.round(state.localZoom * 100)}%`;

  const absUrl = getAbsoluteUrl();
  el.btnDownload.href = absUrl;
  el.btnDownload.download = PPTX_FILE;
  el.btnNewTab.href = isMs && !isLocalHostname() ? buildOfficeUrl(absUrl) : absUrl;
}

function updateSlideIndicator() {
  const total = state.localSlideCount;
  const current = total > 0 ? state.localSlideIndex + 1 : 0;
  el.slideIndicator.textContent = `Slide ${current} / ${total}`;
  el.btnPrev.disabled = current <= 1;
  el.btnNext.disabled = total === 0 || current >= total;
}

function applyLocalZoom() {
  const scale = state.localFitMode ? 1 : state.localZoom;
  if (typeof state.localViewerInstance?.setScale === "function") {
    state.localViewerInstance.setScale(state.localFitMode ? "fit" : scale);
  } else {
    el.localHost.style.transform = scale === 1 ? "" : `scale(${scale})`;
    el.localHost.style.transformOrigin = "top center";
  }
}

function cleanup() {
  if (state.officeTimeoutId) {
    clearTimeout(state.officeTimeoutId);
    state.officeTimeoutId = null;
  }
  el.iframe.removeAttribute("src");
  if (state.localViewerInstance) {
    try { state.localViewerInstance.destroy?.(); } catch {}
    state.localViewerInstance = null;
  }
  el.localHost.innerHTML = "";
  el.localHost.style.transform = "";
  state.localSlideCount = 0;
  state.localSlideIndex = 0;
  updateSlideIndicator();
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error(`Không tải được script từ ${src}`));
    };
    document.head.appendChild(script);
  });
}

async function ensureLocalViewerLoaded() {
  if (window.PPTXjs?.PptxViewer) return window.PPTXjs;
  if (!state.localScriptPromise) {
    state.localScriptPromise = (async () => {
      let lastErr = null;
      for (const url of CONFIG.localViewerScripts) {
        try {
          await loadScriptOnce(url);
          if (window.PPTXjs?.PptxViewer) return window.PPTXjs;
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error("Không thể tải thư viện PPTXjs từ CDN.");
    })();
  }
  return state.localScriptPromise;
}

async function load() {
  const token = ++state.token;
  cleanup();
  updateUI();

  if (!isSafePptxPath(PPTX_FILE)) {
    showError("Đường dẫn không hợp lệ", "Chỉ chấp nhận file .pptx đặt cùng cấp với index.html.");
    return;
  }

  if (state.mode === "microsoft") {
    const absUrl = getAbsoluteUrl();
    if (isLocalHostname()) {
      setBanner("Đang chạy local: Microsoft Viewer không truy cập được localhost. Hãy dùng chế độ Cục bộ.", true);
      showError(
        "Microsoft Viewer yêu cầu URL công khai",
        `URL ${absUrl} không truy cập được từ Internet.`,
        true
      );
      return;
    }

    setBanner("Chế độ Microsoft Office Online: yêu cầu file public (không sau đăng nhập).");
    el.loadingTitle.textContent = "Đang mở bằng Microsoft Office Online...";
    el.loadingSubtitle.textContent = "Đang khởi tạo khung trình chiếu.";
    showView("loading");

    el.iframe.src = buildOfficeUrl(absUrl);
    el.iframe.hidden = false;
    state.officeTimeoutId = setTimeout(() => {
      if (token !== state.token || el.stateLoading.hidden) return;
      showError(
        "Quá thời gian chờ Microsoft Office Online",
        "Không nhận được phản hồi. Bạn có thể chuyển sang xem cục bộ.",
        true
      );
    }, CONFIG.officeLoadTimeoutMs);
    return;
  }

  setBanner("Chế độ xem cục bộ: xử lý hoàn toàn trong trình duyệt (không gửi file lên Microsoft).");
  el.loadingTitle.textContent = "Đang tải bài trình bày cục bộ...";
  el.loadingSubtitle.textContent = `Đang đọc ${PPTX_FILE} và tải PPTXjs UMD (single-file).`;
  showView("loading");

  try {
    const [res, lib] = await Promise.all([
      fetch(getAbsoluteUrl(), { cache: "no-store" }),
      ensureLocalViewerLoaded(),
    ]);
    if (token !== state.token) return;

    if (!res.ok) throw new Error(`Không tìm thấy "${PPTX_FILE}" (HTTP ${res.status}).`);
    const bytes = await res.arrayBuffer();
    if (!hasZipMagicBytes(bytes)) {
      throw new Error(`"${PPTX_FILE}" không phải file .pptx hợp lệ.`);
    }

    showView("local");

    const viewer = new lib.PptxViewer(el.localHost, {
      mode: "slideshow",
      scale: "fit",
    });

    if (typeof viewer.on === "function") {
      viewer.on("load", ({ presentation } = {}) => {
        if (token !== state.token) return;
        state.localSlideCount = presentation?.slides?.length || 0;
        state.localSlideIndex = 0;
        updateSlideIndicator();
      });
      viewer.on("slidechange", (payload) => {
        if (token !== state.token) return;
        const idx = typeof payload === "number" ? payload : payload?.index;
        if (typeof idx === "number") {
          state.localSlideIndex = idx;
          updateSlideIndicator();
        }
      });
      viewer.on("error", (payload) => {
        if (token !== state.token) return;
        const msg = payload?.error?.message || payload?.message || "Không thể render file .pptx.";
        showError("Lỗi render slide", String(msg));
      });
    }

    state.localViewerInstance = viewer;
    await viewer.load(bytes);
    if (token !== state.token) return;

    // Cập nhật số slide nếu sự kiện load chưa bắn count
    if (state.localSlideCount === 0 && typeof viewer.getSlideCount === "function") {
      state.localSlideCount = viewer.getSlideCount() || 0;
      updateSlideIndicator();
    }
  } catch (err) {
    if (token !== state.token) return;
    state.localScriptPromise = null;
    showError(
      "Không thể mở file cục bộ",
      `${err?.message || "Lỗi không xác định."} Kiểm tra kết nối mạng hoặc thử tải lại trang.`
    );
  }
}

el.iframe.addEventListener("load", () => {
  if (!el.iframe.getAttribute("src")) return;
  if (state.officeTimeoutId) {
    clearTimeout(state.officeTimeoutId);
    state.officeTimeoutId = null;
  }
  if (state.mode === "microsoft") showView("microsoft");
});

el.btnMs.addEventListener("click", () => { if (state.mode !== "microsoft") { state.mode = "microsoft"; load(); } });
el.btnLocal.addEventListener("click", () => { if (state.mode !== "local") { state.mode = "local"; load(); } });
el.btnAutoPlay.addEventListener("click", () => { state.autoPlay = !state.autoPlay; if (state.mode === "microsoft") load(); });
el.btnRetry.addEventListener("click", load);
el.btnFallbackLocal.addEventListener("click", () => { state.mode = "local"; load(); });

el.btnZoomOut.addEventListener("click", () => {
  if (!state.localViewerInstance) return;
  state.localFitMode = false;
  state.localZoom = Math.max(0.5, Number((state.localZoom - 0.15).toFixed(2)));
  applyLocalZoom();
  updateUI();
});
el.btnZoomIn.addEventListener("click", () => {
  if (!state.localViewerInstance) return;
  state.localFitMode = false;
  state.localZoom = Math.min(2.5, Number((state.localZoom + 0.15).toFixed(2)));
  applyLocalZoom();
  updateUI();
});
el.btnZoomFit.addEventListener("click", () => {
  if (!state.localViewerInstance) return;
  state.localFitMode = true;
  state.localZoom = 1;
  applyLocalZoom();
  updateUI();
});

function goPrev() {
  if (!state.localViewerInstance) return;
  if (typeof state.localViewerInstance.prev === "function") state.localViewerInstance.prev();
  else if (typeof state.localViewerInstance.previous === "function") state.localViewerInstance.previous();
}
function goNext() {
  if (!state.localViewerInstance) return;
  if (typeof state.localViewerInstance.next === "function") state.localViewerInstance.next();
}

el.btnPrev.addEventListener("click", goPrev);
el.btnNext.addEventListener("click", goNext);

el.btnFullscreen.addEventListener("click", async () => {
  if (state.mode === "local" && typeof state.localViewerInstance?.toggleFullscreen === "function") {
    try { await state.localViewerInstance.toggleFullscreen(); return; } catch {}
  }
  if (document.fullscreenElement) await document.exitFullscreen();
  else await el.container.requestFullscreen?.();
});

document.addEventListener("keydown", (e) => {
  if (state.mode !== "local" || !state.localViewerInstance) return;
  if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); goNext(); }
  else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); goPrev(); }
});

load();
