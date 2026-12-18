// ==================== ENGLISH 10 LAB — MAIN ENTRY POINT (ES MODULE) ====================
import { state } from './config.js';
import { loadAndMigrateStorage } from './storage.js';
import { initConfirmModalEvents } from './utils.js';
import { applyStaticI18n, onLangChange } from './i18n.js';
import { initNavigation, applyTheme, switchTab, updateTopbarTitle, updateTopbarDrawerBtn } from './navigation.js';
import { renderDashboard } from './dashboard.js';
import { initListeningModule, renderListenBank, stopMainAudio, syncListenHeaderUI, renderListenTranscript, renderListenQuestions, updatePlayerUI } from './listening.js';
import { initReadingModule, renderReading } from './reading.js';
import { initUoEModule, renderUoE } from './use-of-english.js';
import { initWritingModule, renderWriting, calcRubric } from './writing.js';
import { initMockExamModule, renderMockIntro, startMockExam, renderMockBody, renderDetailedExamReport, checkAutosaveOnBoot } from './mock-exam.js';
import { initMistakeNotebookEvents, renderMistakeNotebook, updateMistakeBadge } from './mistake-notebook.js';
import { initStatsModule, renderStats } from './statistics.js';
import { renderBlueprintEditor } from './exam-blueprint.js';
import { renderBackupRestorePanel } from './backup-restore.js';

let settingsSub = 'blueprint';

function renderSettings() {
  document.querySelectorAll('#settingsSubtabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.set === settingsSub));
  document.getElementById('set-blueprint-view')?.classList.toggle('hidden', settingsSub !== 'blueprint');
  document.getElementById('set-backup-view')?.classList.toggle('hidden', settingsSub !== 'backup');

  if (settingsSub === 'blueprint') {
    renderBlueprintEditor(() => {
      renderMockIntro();
      renderDashboard();
    });
  } else {
    renderBackupRestorePanel({
      applyTheme,
      onRefreshAll: refreshActiveView
    });
  }
}

function refreshActiveView() {
  updateMistakeBadge();
  updateTopbarTitle();
  updateTopbarDrawerBtn();
  applyTheme(state.dark, false);

  if (state.tab === 'dashboard') renderDashboard();
  else if (state.tab === 'listening') {
    if (!document.getElementById('listen-workspace-view').classList.contains('hidden') && state.lId) {
      syncListenHeaderUI();
      renderListenTranscript();
      renderListenQuestions();
      updatePlayerUI();
    } else {
      renderListenBank();
    }
  } else if (state.tab === 'reading') renderReading();
  else if (state.tab === 'uoe') renderUoE();
  else if (state.tab === 'writing') { renderWriting(); calcRubric(); }
  else if (state.tab === 'mock') {
    if (state.mock) {
      renderMockBody();
      if (state.mockSub && state.mockLastReport) {
        renderDetailedExamReport(document.getElementById('mockResultBox'), state.mockLastReport, { isModal: false });
      }
    } else {
      renderMockIntro();
    }
  } else if (state.tab === 'mistakes') renderMistakeNotebook();
  else if (state.tab === 'stats') renderStats();
  else if (state.tab === 'settings') renderSettings();
}

function bootstrap() {
  loadAndMigrateStorage();
  initConfirmModalEvents();
  applyStaticI18n();
  applyTheme(state.dark, false);

  // Initialize all feature modules
  initNavigation({
    renderers: {
      dashboard: renderDashboard,
      listening: renderListenBank,
      reading: renderReading,
      uoe: renderUoE,
      writing: renderWriting,
      mock: () => { if (!state.mock) renderMockIntro(); else renderMockBody(); },
      mistakes: renderMistakeNotebook,
      stats: renderStats,
      settings: renderSettings,
      refreshListenTranscript: renderListenTranscript
    },
    onStopAudio: stopMainAudio
  });

  initListeningModule({
    onBackToBank: () => switchTab('listening'),
    onDrawerUpdate: updateTopbarDrawerBtn
  });
  initReadingModule();
  initUoEModule({ onDrawerUpdate: updateTopbarDrawerBtn });
  initWritingModule();
  initMockExamModule({
    onGoTab: switchTab,
    onResumeBannerChange: () => {
      if (state.tab === 'dashboard') renderDashboard();
    }
  });
  initMistakeNotebookEvents();
  initStatsModule();

  // Settings subtabs
  document.querySelectorAll('#settingsSubtabs .subtab').forEach(b => b.addEventListener('click', () => {
    settingsSub = b.dataset.set;
    renderSettings();
  }));

  // Dashboard quick-start Mock Exam button
  document.getElementById('dashStartMockBtn')?.addEventListener('click', () => {
    switchTab('mock');
    startMockExam();
  });

  // Live bilingual UI re-render without page reload or losing answers
  onLangChange(() => refreshActiveView());

  updateMistakeBadge();
  renderMockIntro();

  // Check for expired autosaved exam first; otherwise render Dashboard (with Resume Banner if active)
  const autoSubmitted = checkAutosaveOnBoot();
  if (!autoSubmitted) {
    renderDashboard();
  }
}

document.addEventListener('DOMContentLoaded', bootstrap);
