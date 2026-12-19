// ==================== STATISTICS & HISTORY MODULE ====================
import { state, SKILLS_LIST, SKILL_META } from './config.js';
import { saveHistory } from './storage.js';
import { esc, showConfirmModal, toast, trendChart } from './utils.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { renderDetailedExamReport } from './mock-exam.js';
import { renderParagraphReview } from './writing.js';

let skillFilter = 'all';
let shown = 20;

const n1 = v => (Number(v) || 0).toFixed(1);

export function renderStats() {
  const h = state.history;
  const attempts = h.length;
  const best = attempts ? n1(Math.max(...h.map(x => Number(x.score10) || 0))) : '—';
  const avg = attempts ? n1(h.reduce((s, x) => s + (Number(x.score10) || 0), 0) / attempts) : '—';

  document.getElementById('statsCards').innerHTML = `
    <div class="stat-card"><span class="stat-ico">${icon('layers')}</span><span>${esc(t('stats.totalAttempts'))}</span><strong>${attempts}</strong></div>
    <div class="stat-card"><span class="stat-ico gold">${icon('trophy')}</span><span>${esc(t('stats.bestScore'))}</span><strong>${best}</strong></div>
    <div class="stat-card"><span class="stat-ico">${icon('target')}</span><span>${esc(t('stats.avgScore'))}</span><strong>${avg}</strong></div>`;

  document.getElementById('skillBars').innerHTML = SKILLS_LIST.map(sk => {
    const items = h.filter(x => x.skill === sk);
    const c = items.reduce((s, x) => s + (Number(x.correct) || 0), 0);
    const tot = items.reduce((s, x) => s + (Number(x.total) || 0), 0);
    const pct = tot > 0 ? Math.round((c / tot) * 100) : 0;
    return `<div class="bar-row"><div class="bar-head"><span>${icon(SKILL_META[sk].icon)} ${esc(sk)}</span><span>${tot > 0 ? `${pct}% (${c}/${tot})` : esc(t('common.notDone'))}</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${SKILL_META[sk].color}"></div></div></div>`;
  }).join('');

  const trendPts = h.slice(0, 15).reverse().map(x => ({ v: Number(x.score10) || 0, label: `${x.skill} · ${x.title}` }));
  const trendHost = document.getElementById('statsTrend');
  if (trendHost) trendHost.innerHTML = trendPts.length >= 2 ? trendChart(trendPts) : `<p class="muted small">${esc(t('stats.trendEmpty'))}</p>`;

  const filters = document.getElementById('statsFilter');
  if (filters) {
    filters.innerHTML = ['all', ...SKILLS_LIST].map(k => `<button type="button" class="diff-pill ${skillFilter === k ? 'active' : ''}" data-sk="${esc(k)}">${esc(k === 'all' ? t('common.all') : k)}</button>`).join('');
    filters.querySelectorAll('.diff-pill').forEach(b => b.addEventListener('click', () => { skillFilter = b.dataset.sk; shown = 20; renderStats(); }));
  }

  const wrap = document.getElementById('historyWrap');
  const list = h.filter(x => skillFilter === 'all' || x.skill === skillFilter);
  if (!list.length) {
    wrap.innerHTML = `<p class="muted small">${esc(t('stats.empty'))}</p>`;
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
        ${list.slice(0, shown).map(x => `
          <tr>
            <td><span class="badge badge-unit">${esc(x.skill)}</span></td>
            <td><strong>${esc(x.title)}</strong>${Array.isArray(x.markedIds) && x.markedIds.length ? ` <span class="badge badge-warn">⚑ ${x.markedIds.length}</span>` : ''}</td>
            <td>${esc(x.correct)}/${esc(x.total)} (${esc(x.accuracy)}%)</td>
            <td><strong>${n1(x.score10)}</strong></td>
            <td>${esc(x.time)}</td>
            <td>${x.report || x.paragraph ? `<button type="button" class="btn btn-soft btn-xs view-hist" data-id="${esc(x.id)}">${esc(x.paragraph && !x.report ? t('wr.reviewBtn') : t('report.viewDetail'))}</button>` : '—'}</td>
          </tr>`).join('')}
      </tbody>
    </table>
    ${list.length > shown ? `<div class="more-row"><button type="button" class="btn btn-outline btn-sm" id="statsMoreBtn">${esc(t('stats.showMore', { n: list.length - shown }))}</button></div>` : ''}`;

  document.getElementById('statsMoreBtn')?.addEventListener('click', () => { shown += 20; renderStats(); });

  wrap.querySelectorAll('.view-hist').forEach(btn => {
    btn.addEventListener('click', () => {
      const entry = state.history.find(x => x.id === btn.dataset.id);
      if (!entry) return;
      const modal = document.getElementById('reportModal');
      const body = document.getElementById('reportModalBody');
      if (!modal || !body) return;
      if (entry.report) renderDetailedExamReport(body, entry.report, { isModal: true, historyId: entry.id });
      else renderParagraphReview(body, entry.paragraph);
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
