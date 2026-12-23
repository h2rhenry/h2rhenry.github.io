// ==================== NAVIGATION, THEME, DRAWER & SHORTCUTS ====================
import { state } from './config.js';
import { LISTEN_PASSAGES, READING_PASSAGES, ADS_DATA, CLOZE_DATA } from './data.js';
import { saveTheme } from './storage.js';
import { esc, toast, resolveConfirmModal } from './utils.js';
import { t, setLang } from './i18n.js';
import { icon } from './icons.js';
import { getMockDrawerContent, mockHasDrawerContent } from './mock-exam.js';

const ALL_TABS = ['dashboard', 'listening', 'reading', 'uoe', 'writing', 'mock', 'mistakes', 'vocab', 'stats', 'settings'];
let tabRenderers = {};
let stopAudioHook = null;

export function applyTheme(isDark, announce = false) {
  state.dark = Boolean(isDark);
  document.body.classList.toggle('dark', state.dark);
  const ico = icon(state.dark ? 'sun' : 'moon');
  const label = state.dark ? t('sb.lightMode') : t('sb.darkMode');
  const topBtn = document.getElementById('topThemeBtn');
  const sbIcon = document.getElementById('sbThemeIcon');
  const sbLabel = document.getElementById('sbThemeLabel');
  if (topBtn) topBtn.innerHTML = ico;
  if (sbIcon) sbIcon.innerHTML = ico;
  if (sbLabel) sbLabel.textContent = label;
  saveTheme(state.dark);
  if (announce) toast(state.dark ? t('toast.darkOn') : t('toast.lightOn'));
}

export function toggleTheme() {
  applyTheme(!state.dark, true);
}

const SB_COLLAPSE_KEY = 'eng10_lab_sb_collapsed';

export function updateSidebarToggleBtn() {
  const sb = document.getElementById('sidebar');
  const mobBtn = document.getElementById('mobileMenuBtn');
  const sbBtn = document.getElementById('sbCollapseBtn');
  const brand = document.getElementById('brandHome');
  if (!sb) return;
  const isMobile = window.matchMedia('(max-width: 860px)').matches;
  if (isMobile) {
    const open = sb.classList.contains('mobile-open');
    if (mobBtn) {
      mobBtn.innerHTML = icon(open ? 'panel-left-close' : 'menu');
      mobBtn.setAttribute('aria-expanded', String(open));
      mobBtn.setAttribute('aria-label', open ? t('common.close') : t('topbar.openMenu'));
      mobBtn.title = open ? t('common.close') : t('topbar.openMenu');
      mobBtn.dataset.state = open ? 'open' : 'closed';
    }
    if (sbBtn) {
      sbBtn.innerHTML = icon('panel-left-close');
      sbBtn.setAttribute('aria-expanded', String(open));
      sbBtn.setAttribute('aria-label', t('common.close'));
      sbBtn.title = t('common.close');
    }
    if (brand) {
      brand.removeAttribute('title');
      brand.setAttribute('aria-label', 'English 10 Lab');
    }
  } else {
    const collapsed = sb.classList.contains('collapsed');
    if (sbBtn) {
      sbBtn.innerHTML = icon('panel-left-close');
      sbBtn.setAttribute('aria-expanded', String(!collapsed));
      sbBtn.setAttribute('aria-label', t('sb.collapse'));
      sbBtn.title = t('sb.collapse');
    }
    if (mobBtn) {
      mobBtn.innerHTML = icon(collapsed ? 'panel-left-open' : 'panel-left-close');
      mobBtn.setAttribute('aria-expanded', String(!collapsed));
      mobBtn.setAttribute('aria-label', collapsed ? t('sb.expand') : t('sb.collapse'));
      mobBtn.title = collapsed ? t('sb.expand') : t('sb.collapse');
      mobBtn.dataset.state = collapsed ? 'collapsed' : 'expanded';
    }
    if (brand) {
      if (collapsed) {
        brand.title = t('sb.expand');
        brand.setAttribute('aria-label', t('sb.expand'));
      } else {
        brand.removeAttribute('title');
        brand.setAttribute('aria-label', 'English 10 Lab');
      }
    }
  }
}

export function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('mobile-open');
  document.getElementById('sbOverlay')?.classList.remove('open');
  updateSidebarToggleBtn();
}

export function closeDrawer() {
  document.getElementById('passageDrawer')?.classList.remove('open');
}

export function openDrawerWithContent(title, html) {
  document.getElementById('drawerTitle').textContent = title;
  document.getElementById('drawerBody').innerHTML = html;
  document.getElementById('passageDrawer').classList.add('open');
}

export function togglePassageDrawer() {
  const dr = document.getElementById('passageDrawer');
  if (!dr) return;
  if (dr.classList.contains('open')) { closeDrawer(); return; }

  if (state.tab === 'reading') {
    const r = READING_PASSAGES[state.rIdx];
    openDrawerWithContent(r.title, `<div class="passage-box">${r.paragraphs.map((p, i) => `<p><span class="para-num">${esc(t('common.para'))} ${i + 1}</span>${p}</p>`).join('')}</div>`);
  } else if (state.tab === 'uoe' && (state.uoeSub === 'ads' || state.uoeSub === 'cloze')) {
    const item = state.uoeSub === 'ads' ? ADS_DATA[state.adIdx] : CLOZE_DATA[state.clIdx];
    openDrawerWithContent(item.title, `<div class="passage-box pre">${item.text}</div>`);
  } else if (state.tab === 'listening' && state.lId && !document.getElementById('listen-workspace-view').classList.contains('hidden')) {
    if (state.lMode === 'exam' && !state.lSub) {
      toast(t('drawer.locked'));
      return;
    }
    const p = LISTEN_PASSAGES.find(x => x.id === state.lId);
    if (!p) return;
    state.lTrVis = true;
    if (tabRenderers.refreshListenTranscript) tabRenderers.refreshListenTranscript();
    openDrawerWithContent(`Transcript — ${p.title}`, `<div class="transcript-box">${esc(p.transcript)}</div>`);
  } else if (state.tab === 'mock' && state.mock) {
    const c = getMockDrawerContent();
    if (c) openDrawerWithContent(c.title, c.html);
    else toast(t('drawer.hint'));
  } else {
    toast(t('drawer.hint'));
  }
}

export function toggleShortcutsModal(forceClose = false) {
  const m = document.getElementById('shortcutsModal');
  if (!m) return;
  if (forceClose) { m.classList.remove('open'); return; }
  m.classList.toggle('open');
}

export function updateTopbarTitle() {
  const el = document.getElementById('topbarTitle');
  if (el) el.textContent = t(`title.${state.tab}`);
}

export function updateTopbarDrawerBtn() {
  const btn = document.getElementById('topbarDrawerBtn');
  if (!btn) return;
  if (state.tab === 'reading') {
    btn.classList.remove('hidden');
    btn.textContent = t('topbar.drawerReading');
  } else if (state.tab === 'uoe' && (state.uoeSub === 'ads' || state.uoeSub === 'cloze')) {
    btn.classList.remove('hidden');
    btn.textContent = t('topbar.drawerPassage');
  } else if (state.tab === 'listening' && state.lId && !document.getElementById('listen-workspace-view').classList.contains('hidden')) {
    btn.classList.remove('hidden');
    btn.textContent = t('topbar.drawerTranscript');
  } else if (state.tab === 'mock' && mockHasDrawerContent()) {
    btn.classList.remove('hidden');
    btn.textContent = t('topbar.drawerReading');
  } else {
    btn.classList.add('hidden');
  }
}

export function switchTab(tab) {
  if (!ALL_TABS.includes(tab)) tab = 'dashboard';
  if (stopAudioHook) stopAudioHook();
  clearInterval(state.lTimer);
  closeDrawer();
  closeMobileSidebar();

  // Hide mobile mock QNav FAB when leaving active mock exam
  const mobFab = document.getElementById('mobileMockQNavBtn');
  if (mobFab) {
    mobFab.classList.toggle('visible', tab === 'mock' && Boolean(state.mock));
  }

  state.tab = tab;
  ALL_TABS.forEach(tb => {
    document.getElementById(`tab-${tb}`)?.classList.toggle('hidden', tb !== tab);
  });
  document.querySelectorAll('.sb-item[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  updateTopbarTitle();

  if (tab === 'listening') {
    document.getElementById('listen-bank-view').classList.remove('hidden');
    document.getElementById('listen-workspace-view').classList.add('hidden');
  }

  if (tabRenderers[tab]) tabRenderers[tab]();
  updateTopbarDrawerBtn();
  try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch { window.scrollTo(0, 0); }
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

export function initNavigation({ renderers, onStopAudio }) {
  tabRenderers = renderers || {};
  stopAudioHook = onStopAudio;

  document.querySelectorAll('.sb-item[data-tab]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.querySelectorAll('.quick-nav').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.go)));
  document.getElementById('brandHome')?.addEventListener('click', e => {
    e.preventDefault();
    const sb = document.getElementById('sidebar');
    const isMobile = window.matchMedia('(max-width: 860px)').matches;
    if (!isMobile && sb?.classList.contains('collapsed')) {
      sb.classList.remove('collapsed');
      try { localStorage.setItem(SB_COLLAPSE_KEY, '0'); } catch { /* ignore */ }
      updateSidebarToggleBtn();
      return;
    }
    switchTab('dashboard');
  });

  document.getElementById('sbCollapseBtn')?.addEventListener('click', () => {
    const sb = document.getElementById('sidebar');
    if (!sb) return;
    if (window.matchMedia('(max-width: 860px)').matches) {
      closeMobileSidebar();
    } else {
      const collapsed = sb.classList.toggle('collapsed');
      try { localStorage.setItem(SB_COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ }
      updateSidebarToggleBtn();
    }
  });

  // Sidebar collapse & mobile drawer with saved desktop preference & dynamic icon
  try {
    if (localStorage.getItem(SB_COLLAPSE_KEY) === '1' && !window.matchMedia('(max-width: 860px)').matches) {
      document.getElementById('sidebar')?.classList.add('collapsed');
    }
  } catch { /* ignore storage errors */ }
  updateSidebarToggleBtn();

  document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
    const sb = document.getElementById('sidebar');
    if (!sb) return;
    if (window.matchMedia('(max-width: 860px)').matches) {
      const willOpen = !sb.classList.contains('mobile-open');
      sb.classList.toggle('mobile-open', willOpen);
      document.getElementById('sbOverlay')?.classList.toggle('open', willOpen);
    } else {
      const collapsed = sb.classList.toggle('collapsed');
      try { localStorage.setItem(SB_COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ }
    }
    updateSidebarToggleBtn();
  });

  const sbMq = window.matchMedia('(max-width: 860px)');
  if (sbMq.addEventListener) sbMq.addEventListener('change', updateSidebarToggleBtn);
  else if (sbMq.addListener) sbMq.addListener(updateSidebarToggleBtn);
  document.getElementById('sbOverlay')?.addEventListener('click', closeMobileSidebar);

  // Theme & Language Switcher
  document.getElementById('topThemeBtn')?.addEventListener('click', toggleTheme);
  document.getElementById('sbThemeBtn')?.addEventListener('click', toggleTheme);
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => setLang(btn.dataset.lang, true));
  });

  // Shortcuts & Passage Drawer
  document.getElementById('openShortcutsBtn')?.addEventListener('click', () => toggleShortcutsModal());
  document.getElementById('topShortcutsBtn')?.addEventListener('click', () => toggleShortcutsModal());
  document.getElementById('closeShortcutsBtn')?.addEventListener('click', () => toggleShortcutsModal(true));
  document.getElementById('shortcutsModal')?.addEventListener('click', e => { if (e.target.id === 'shortcutsModal') toggleShortcutsModal(true); });

  document.getElementById('topbarDrawerBtn')?.addEventListener('click', togglePassageDrawer);
  document.getElementById('openReadingDrawerBtn')?.addEventListener('click', togglePassageDrawer);
  document.getElementById('openUoeDrawerBtn')?.addEventListener('click', togglePassageDrawer);
  document.getElementById('closeDrawerBtn')?.addEventListener('click', closeDrawer);
  document.getElementById('passageDrawer')?.addEventListener('click', e => { if (e.target.id === 'passageDrawer') closeDrawer(); });

  // Global Keyboard Shortcuts (D, P, Space, Esc, ?)
  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);

    if (e.key === 'Escape') {
      closeDrawer();
      toggleShortcutsModal(true);
      closeMobileSidebar();
      resolveConfirmModal(false);
      document.getElementById('reportModal')?.classList.remove('open');
      document.getElementById('mockQNavAside')?.classList.remove('mobile-open');
      return;
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      toggleTheme();
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      togglePassageDrawer();
    } else if (e.key === '?') {
      e.preventDefault();
      toggleShortcutsModal();
    } else if (e.code === 'Space') {
      if (state.tab === 'listening' && state.lId && !document.getElementById('listen-workspace-view').classList.contains('hidden')) {
        e.preventDefault();
        document.getElementById('playPauseBtn')?.click();
      } else if (state.tab === 'mock' && state.mock && !document.getElementById('mockActive').classList.contains('hidden')) {
        const btn = document.getElementById('mockPlayBtn');
        if (btn) { e.preventDefault(); btn.click(); }
      }
    }
  });
}
