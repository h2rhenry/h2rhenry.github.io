// ==================== STATISTICS & HISTORY MODULE ====================
import { state, SKILLS_LIST } from './config.js';
import { saveHistory } from './storage.js';
import { esc, showConfirmModal, toast } from './utils.js';
import { t } from './i18n.js';
import { renderDetailedExamReport } from './mock-exam.js';

export function renderStats() {
  const h = state.history;
  const attempts = h.length;
  const best = attempts ? Math.max(...h.map(x => Number(x.score10) || 0)).toFixed(1) : '—';
  const avg = attempts ? (h.reduce((s, x) => s + (Number(x.score10) || 0), 0) / attempts).toFixed(1) : '—';

  document.getElementById('statsCards').innerHTML = `
    <div class="stat-card"><span>${esc(t('stats.totalAttempts'))}</span><strong>${attempts}</strong></div>
    <div class="stat-card"><span>${esc(t('stats.bestScore'))}</span><strong>${best}</strong></div>
    <div class="stat-card"><span>${esc(t('stats.avgScore'))}</span><strong>${avg}</strong></div>`;

  document.getElementById('skillBars').innerHTML = SKILLS_LIST.map(sk => {
    const items = h.filter(x => x.skill === sk);
    const c = items.reduce((s, x) => s + (Number(x.correct) || 0), 0);
    const tot = items.reduce((s, x) => s + (Number(x.total) || 0), 0);
    const pct = tot > 0 ? Math.round((c / tot) * 100) : 0;
    return `<div class="bar-row"><div class="bar-head"><span>${esc(sk)}</span><span>${tot > 0 ? `${pct}% (${c}/${tot})` : esc(t('common.notDone'))}</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
  }).join('');

  const wrap = document.getElementById('historyWrap');
  if (!h.length) {
    wrap.innerHTML = `<p style="font-size:13px;color:var(--text-light);">${esc(t('stats.empty'))}</p>`;
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>${esc(t('stats.colSkill'))}</th>
          <th>${esc(t('stats.colTitle'))}</th>
          <th>${esc(t('stats.colCorrect'))}</th>
          <th>${esc(t('stats.colScore'))}</th>
          <th>${esc(t('stats.colTime'))}</th>
          <th>${esc(t('stats.colAction'))}</th>
        </tr>
      </thead>
      <tbody>
        ${h.slice(0, 60).map((x, idx) => `
          <tr>
            <td><span class="badge badge-unit">${esc(x.skill)}</span></td>
            <td><strong>${esc(x.title)}</strong>${Array.isArray(x.markedIds) && x.markedIds.length ? ` <span class="badge badge-warn">⚑ ${x.markedIds.length}</span>` : ''}</td>
            <td>${x.correct}/${x.total} (${x.accuracy}%)</td>
            <td><strong>${(Number(x.score10) || 0).toFixed(1)}</strong></td>
            <td>${esc(x.time)}</td>
            <td>${x.report ? `<button type="button" class="btn btn-soft btn-xs view-hist-report" data-hi="${idx}">${esc(t('report.viewDetail'))}</button>` : '—'}</td>
          </tr>`).join('')}
      </tbody>
    </table>`;

  wrap.querySelectorAll('.view-hist-report').forEach(btn => {
    btn.addEventListener('click', () => {
      const entry = state.history[Number(btn.dataset.hi)];
      if (!entry?.report) return;
      const modal = document.getElementById('reportModal');
      const body = document.getElementById('reportModalBody');
      if (!modal || !body) return;
      renderDetailedExamReport(body, entry.report, { isModal: true });
      modal.classList.add('open');
    });
  });
}

export function initStatsModule() {
  document.getElementById('clearStatsBtn')?.addEventListener('click', async () => {
    const ok = await showConfirmModal({
      title: t('stats.clearConfirmTitle'),
      bodyHtml: `<p>${esc(t('stats.clearConfirmBody'))}</p>`,
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      danger: true
    });
    if (!ok) return;
    state.history = [];
    saveHistory();
    renderStats();
    toast(t('stats.cleared'));
  });

  const modal = document.getElementById('reportModal');
  document.getElementById('closeReportModalBtn')?.addEventListener('click', () => modal?.classList.remove('open'));
  modal?.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('open'); });
}
