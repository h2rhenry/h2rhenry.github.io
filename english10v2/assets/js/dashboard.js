// ==================== DASHBOARD MODULE ====================
import { state, SKILLS_LIST } from './config.js';
import { esc } from './utils.js';
import { t } from './i18n.js';
import { getActiveAutosaveSummary, renderResumeBannerHtml, bindResumeBannerButtons } from './mock-exam.js';

export function renderDashboard() {
  const h = state.history;
  const attempts = h.length;
  const avg = attempts ? (h.reduce((s, x) => s + (Number(x.score10) || 0), 0) / attempts).toFixed(1) : '—';
  const best = attempts ? Math.max(...h.map(x => Number(x.score10) || 0)).toFixed(1) : '—';
  const totalQ = h.reduce((s, x) => s + (Number(x.total) || 0), 0);
  const activeMistakes = state.mistakes.filter(m => !m.understood).length;

  const mockBtn = document.getElementById('dashStartMockBtn');
  if (mockBtn) {
    mockBtn.textContent = t('dash.startMock', { mins: state.blueprint.durationMinutes });
  }

  // Resume Exam Banner on Dashboard if an active autosaved exam exists
  const resumeHost = document.getElementById('dashResumeHost');
  if (resumeHost) {
    const summary = getActiveAutosaveSummary();
    if (summary && !summary.expired) {
      resumeHost.innerHTML = renderResumeBannerHtml(summary);
      bindResumeBannerButtons(resumeHost);
    } else {
      resumeHost.innerHTML = '';
    }
  }

  document.getElementById('dashStatsGrid').innerHTML = `
    <div class="stat-card"><span>${esc(t('dash.statAttempts'))}</span><strong>${attempts}</strong></div>
    <div class="stat-card"><span>${esc(t('dash.statAvg'))}</span><strong>${avg}</strong></div>
    <div class="stat-card"><span>${esc(t('dash.statBest'))}</span><strong>${best}</strong></div>
    <div class="stat-card"><span>${esc(t('dash.statTotalQ'))}</span><strong>${totalQ}</strong></div>
    <div class="stat-card"><span>${esc(t('dash.statMistakes'))}</span><strong style="color:${activeMistakes > 0 ? 'var(--danger)' : 'var(--success)'};">${activeMistakes}</strong></div>`;

  document.getElementById('dashSkillBars').innerHTML = SKILLS_LIST.map(sk => {
    const items = h.filter(x => x.skill === sk);
    const c = items.reduce((s, x) => s + (Number(x.correct) || 0), 0);
    const tot = items.reduce((s, x) => s + (Number(x.total) || 0), 0);
    const pct = tot > 0 ? Math.round((c / tot) * 100) : 0;
    return `<div class="bar-row"><div class="bar-head"><span>${esc(sk)}</span><span>${tot > 0 ? `${pct}% (${c}/${tot})` : esc(t('common.notDone'))}</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
  }).join('');

  document.getElementById('dashRecentHistory').innerHTML = h.length
    ? h.slice(0, 6).map(x => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);font-size:12.8px;"><div><span class="badge badge-unit">${esc(x.skill)}</span> <strong>${esc(x.title)}</strong></div><div style="white-space:nowrap;"><strong>${(Number(x.score10) || 0).toFixed(1)}${esc(t('common.pts'))}</strong> (${x.correct}/${x.total})</div></div>`).join('')
    : `<p style="font-size:13px;color:var(--text-light);">${esc(t('dash.noHistory'))}</p>`;
}
