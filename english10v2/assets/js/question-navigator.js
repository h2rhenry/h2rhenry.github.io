// ==================== A1 QUESTION NAVIGATOR & A2 MARK FOR REVIEW ====================
import { icon } from './icons.js';
import { esc } from './utils.js';
import { t } from './i18n.js';

/**
 * Renders a reusable Question Navigator panel (flat or grouped by section).
 * @param {HTMLElement} container
 * @param {Object} opts
 *   - groups: [{ label?: string, items: [{ key, label, domId, answered, marked, result?: 'correct'|'incorrect'|'unanswered' }] }]
 *   - filterMarked: boolean
 *   - submitted: boolean
 *   - onToggleFilter: (onlyMarked: boolean) => void
 *   - onJump?: (item) => void
 */
export function renderQuestionNavigator(container, opts) {
  if (!container) return;
  const groups = opts.groups || [];
  const allItems = groups.flatMap(g => g.items || []);
  const total = allItems.length;
  const answeredCount = allItems.filter(it => it.answered).length;
  const unansweredCount = total - answeredCount;
  const markedCount = allItems.filter(it => it.marked).length;
  const filterMarked = Boolean(opts.filterMarked);

  let bodyHtml = '';
  for (const g of groups) {
    const visibleItems = filterMarked ? g.items.filter(it => it.marked) : g.items;
    if (!visibleItems.length) continue;
    if (g.label) {
      bodyHtml += `<div class="qnav-group-label">${esc(g.label)}</div>`;
    }
    bodyHtml += `<div class="qnav-grid">${visibleItems.map(it => {
      const classes = ['qnav-btn'];
      if (opts.submitted && it.result) {
        classes.push(`res-${it.result}`);
        if (it.marked) classes.push('marked');
      } else {
        if (it.answered) classes.push('answered');
        if (it.marked) classes.push('marked');
      }
      const ariaParts = [it.label];
      if (it.answered) ariaParts.push(t('qnav.answered'));
      else ariaParts.push(t('qnav.unanswered'));
      if (it.marked) ariaParts.push(t('qnav.marked'));
      return `<button type="button" class="${classes.join(' ')}" data-jump="${esc(it.domId)}" data-key="${esc(it.key)}" aria-label="${esc(ariaParts.join(' - '))}" title="${esc(ariaParts.join(' · '))}">${esc(it.label)}</button>`;
    }).join('')}</div>`;
  }

  if (!bodyHtml) {
    bodyHtml = `<p style="font-size:12.5px;color:var(--text-light);padding:6px 0;">${esc(t('qnav.noMarked'))}</p>`;
  }

  container.innerHTML = `
    <div class="qnav-panel">
      <div class="qnav-head">
        <span class="qnav-title">${icon('compass')} ${esc(t('qnav.title'))}</span>
        <span class="badge badge-unit">${answeredCount}/${total}</span>
      </div>
      <div class="qnav-summary">
        <span>${esc(t('qnav.answered'))}: <strong>${answeredCount}</strong></span>
        <span>${esc(t('qnav.unanswered'))}: <strong>${unansweredCount}</strong></span>
        <span>${esc(t('qnav.marked'))}: <strong style="color:var(--orange);">${markedCount}</strong></span>
      </div>
      <div class="qnav-filter-row">
        <button type="button" class="btn btn-xs ${!filterMarked ? 'btn-primary' : 'btn-outline'} qnav-fbtn" data-f="all">${esc(t('qnav.filterAll'))}</button>
        <button type="button" class="btn btn-xs ${filterMarked ? 'btn-warn' : 'btn-outline'} qnav-fbtn" data-f="marked">⚑ ${esc(t('qnav.filterMarked'))} (${markedCount})</button>
      </div>
      <div style="margin-top:8px;">${bodyHtml}</div>
      <div class="qnav-legend">
        <span><span class="qnav-dot unans"></span>${esc(t('qnav.legendUnans'))}</span>
        <span><span class="qnav-dot ans"></span>${esc(t('qnav.legendAns'))}</span>
        <span><span class="qnav-dot mk"></span>${esc(t('qnav.legendMark'))}</span>
      </div>
    </div>`;

  container.querySelectorAll('.qnav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.jump);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('flash-focus');
        setTimeout(() => target.classList.remove('flash-focus'), 1000);
      }
      if (typeof opts.onJump === 'function') opts.onJump(btn.dataset.key);
    });
  });

  container.querySelectorAll('.qnav-fbtn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (typeof opts.onToggleFilter === 'function') {
        opts.onToggleFilter(btn.dataset.f === 'marked');
      }
    });
  });

  // Update mobile floating button if provided
  if (opts.mobileFabId) {
    const fab = document.getElementById(opts.mobileFabId);
    if (fab) {
      fab.textContent = t('qnav.mobileBtn', { done: answeredCount, total });
    }
  }
}

export function renderMarkButton(key, isMarked, disabled = false) {
  if (disabled) {
    return isMarked ? `<span class="badge badge-warn">${esc(t('mark.badge'))}</span>` : '';
  }
  return `<button type="button" class="mark-btn ${isMarked ? 'active' : ''}" data-mark-key="${esc(key)}" aria-pressed="${isMarked ? 'true' : 'false'}" title="${esc(isMarked ? t('mark.remove') : t('mark.add'))}">${esc(isMarked ? t('mark.remove') : t('mark.add'))}</button>`;
}

export function applyMarkedFilterToCards(containerEl, markedSet, onlyMarked) {
  if (!containerEl) return;
  containerEl.querySelectorAll('.q-card[data-qkey]').forEach(card => {
    const isMk = markedSet.has(card.dataset.qkey);
    card.classList.toggle('marked-card', isMk);
    card.classList.toggle('hidden', onlyMarked && !isMk);
  });
}
