// ==================== DASHBOARD MODULE ====================
import { state, SKILLS_LIST, SKILL_META } from './config.js';
import { esc, radarChart, trendChart } from './utils.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { getActiveAutosaveSummary, renderResumeBannerHtml, bindResumeBannerButtons } from './mock-exam.js';

const n1 = v => (Number(v) || 0).toFixed(1);

export function renderDashboard() {
  const h = state.history;
  const attempts = h.length;
  const avg = attempts ? n1(h.reduce((s, x) => s + (Number(x.score10) || 0), 0) / attempts) : '—';
  const best = attempts ? n1(Math.max(...h.map(x => Number(x.score10) || 0))) : '—';
  const totalQ = h.reduce((s, x) => s + (Number(x.total) || 0), 0);
  const activeMistakes = state.mistakes.filter(m => !m.understood).length;

  const mockBtn = document.getElementById('dashStartMockBtn');
  if (mockBtn) mockBtn.querySelector('span').textContent = t('dash.startMock', { mins: state.blueprint.durationMinutes });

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
    <div class="stat-card"><span class="stat-ico">${icon('layers')}</span><span>${esc(t('dash.statAttempts'))}</span><strong>${attempts}</strong></div>
    <div class="stat-card"><span class="stat-ico">${icon('target')}</span><span>${esc(t('dash.statAvg'))}</span><strong>${avg}</strong></div>
    <div class="stat-card"><span class="stat-ico gold">${icon('trophy')}</span><span>${esc(t('dash.statBest'))}</span><strong>${best}</strong></div>
    <div class="stat-card"><span class="stat-ico">${icon('list-checks')}</span><span>${esc(t('dash.statTotalQ'))}</span><strong>${totalQ}</strong></div>
    <div class="stat-card"><span class="stat-ico ${activeMistakes > 0 ? 'red' : 'green'}">${icon('notebook-pen')}</span><span>${esc(t('dash.statMistakes'))}</span><strong class="${activeMistakes > 0 ? 'neg' : 'pos'}">${activeMistakes}</strong></div>`;

  const skillPct = SKILLS_LIST.filter(sk => sk !== 'Mock Exam').map(sk => {
    const items = h.filter(x => x.skill === sk);
    const c = items.reduce((s, x) => s + (Number(x.correct) || 0), 0);
    const tot = items.reduce((s, x) => s + (Number(x.total) || 0), 0);
    return { sk, c, tot, pct: tot > 0 ? Math.round((c / tot) * 100) : 0 };
  });

  const radar = document.getElementById('dashRadar');
  if (radar) radar.innerHTML = attempts ? radarChart(skillPct.map(s => ({ label: s.sk, value: s.pct }))) : `<p class="muted small">${esc(t('dash.noHistory'))}</p>`;

  document.getElementById('dashSkillBars').innerHTML = SKILLS_LIST.map(sk => {
    const items = h.filter(x => x.skill === sk);
    const c = items.reduce((s, x) => s + (Number(x.correct) || 0), 0);
    const tot = items.reduce((s, x) => s + (Number(x.total) || 0), 0);
    const pct = tot > 0 ? Math.round((c / tot) * 100) : 0;
    return `<div class="bar-row"><div class="bar-head"><span>${icon(SKILL_META[sk].icon)} ${esc(sk)}</span><span>${tot > 0 ? `${pct}% (${c}/${tot})` : esc(t('common.notDone'))}</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${SKILL_META[sk].color}"></div></div></div>`;
  }).join('');

  const trend = document.getElementById('dashTrend');
  if (trend) {
    const pts = h.slice(0, 12).reverse().map(x => ({ v: Number(x.score10) || 0, label: `${x.skill} · ${x.title}` }));
    trend.innerHTML = pts.length >= 2 ? trendChart(pts) : `<p class="muted small">${esc(t('stats.trendEmpty'))}</p>`;
  }

  document.getElementById('dashRecentHistory').innerHTML = h.length
    ? h.slice(0, 6).map(x => `<div class="recent-row"><div class="recent-main"><span class="recent-ico" style="--c:${SKILL_META[x.skill]?.color || '#2563eb'}">${icon(SKILL_META[x.skill]?.icon || 'layers')}</span><div><strong>${esc(x.title)}</strong><small>${esc(x.skill)} · ${esc(x.time)}</small></div></div><div class="recent-score"><strong>${n1(x.score10)}${esc(t('common.pts'))}</strong><small>${esc(x.correct)}/${esc(x.total)}</small></div></div>`).join('')
    : `<p class="muted small">${esc(t('dash.noHistory'))}</p>`;
}
