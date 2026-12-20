// ==================== SHARED UTILITIES & GRADING HELPERS ====================
import { state } from './config.js';

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function norm(s) {
  return String(s ?? '')
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:"'’“”]/g, '')
    .replace(/\s+/g, ' ');
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m.toString().padStart(2, '0')}:${r.toString().padStart(2, '0')}`;
}

export function fmtDateISO(d = new Date()) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function fmtLocaleTime(ts, lang = 'vi') {
  try {
    return new Date(ts).toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN');
  } catch {
    return String(ts);
  }
}

export function debounce(fn, wait = 250) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

let toastTimer = null;
export function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Preserved exact Listening grading logic
export function checkListenQ(q, val) {
  if (q.type === 'mcq') {
    const answered = typeof val === 'number';
    return {
      ok: val === q.answer,
      answered,
      userDisp: answered && q.options[val] !== undefined ? `${String.fromCharCode(65 + val)}. ${q.options[val]}` : '',
      disp: `${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}`
    };
  }
  if (q.type === 'tf') {
    const answered = val === 'True' || val === 'False';
    return {
      ok: val === q.answer,
      answered,
      userDisp: answered ? val : '',
      disp: q.answer
    };
  }
  if (q.type === 'match') {
    const m = val && typeof val === 'object' ? val : {};
    const answered = q.items.some((_, i) => Boolean(m[i]));
    const ok = q.items.every((it, i) => m[i] === it.answer);
    const hits = q.items.filter((it, i) => m[i] === it.answer).length;
    const userDisp = answered
      ? q.items.map((it, i) => `${it.label} → ${m[i] || '—'}`).join(' | ')
      : '';
    return {
      ok,
      answered,
      partialCredit: q.items.length ? hits / q.items.length : 0,
      userDisp,
      disp: q.items.map(it => `${it.label} → ${it.answer}`).join(' | ')
    };
  }
  const u = norm(val);
  const answered = u.length > 0;
  const ok = answered && (q.accepted || [q.answer]).map(norm).includes(u);
  return {
    ok,
    answered,
    userDisp: answered ? String(val).trim() : '',
    disp: q.answer
  };
}

// Preserved exact Sentence Rewrite grading logic
export function checkRewrite(q, val) {
  const u = norm(val);
  if (!u) return false;
  const fullPrefix = norm(q.prefix);
  const cands = q.accepted.map(norm);
  if (cands.includes(u)) return true;
  if (u.startsWith(fullPrefix + ' ') && cands.includes(u.slice(fullPrefix.length).trim())) return true;
  return false;
}

export function isValueAnswered(val, type = 'mcq') {
  if (type === 'match') {
    if (!val || typeof val !== 'object') return false;
    return Object.values(val).some(v => String(v || '').trim().length > 0);
  }
  if (typeof val === 'number') return !Number.isNaN(val);
  if (typeof val === 'string') return val.trim().length > 0;
  return false;
}

export function roundScore(val) {
  return Math.round((Number(val) || 0) * 100) / 100;
}

// Reusable accessible Confirmation Modal (replaces native confirm())
let confirmResolver = null;
export function showConfirmModal({ title, bodyHtml, confirmLabel, cancelLabel, danger = false }) {
  const modal = document.getElementById('confirmModal');
  const titleEl = document.getElementById('confirmModalTitle');
  const bodyEl = document.getElementById('confirmModalBody');
  const okBtn = document.getElementById('confirmModalOk');
  const cancelBtn = document.getElementById('confirmModalCancel');
  if (!modal) return Promise.resolve(false);

  titleEl.textContent = title || '';
  bodyEl.innerHTML = bodyHtml || '';
  okBtn.textContent = confirmLabel || 'OK';
  cancelBtn.textContent = cancelLabel || 'Cancel';
  okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';

  modal.classList.add('open');
  return new Promise(resolve => {
    confirmResolver = resolve;
  });
}

export function resolveConfirmModal(result) {
  const modal = document.getElementById('confirmModal');
  if (modal) modal.classList.remove('open');
  if (confirmResolver) {
    const fn = confirmResolver;
    confirmResolver = null;
    fn(Boolean(result));
  }
}

export function initConfirmModalEvents() {
  const okBtn = document.getElementById('confirmModalOk');
  const cancelBtn = document.getElementById('confirmModalCancel');
  const closeBtn = document.getElementById('confirmModalClose');
  const backdrop = document.getElementById('confirmModal');
  if (okBtn) okBtn.addEventListener('click', () => resolveConfirmModal(true));
  if (cancelBtn) cancelBtn.addEventListener('click', () => resolveConfirmModal(false));
  if (closeBtn) closeBtn.addEventListener('click', () => resolveConfirmModal(false));
  if (backdrop) backdrop.addEventListener('click', e => { if (e.target === backdrop) resolveConfirmModal(false); });
}

// ==================== OVERLAY ACCESSIBILITY (focus management + Tab trap) ====================
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function initOverlayA11y() {
  const overlays = document.querySelectorAll('.modal-backdrop, .drawer-backdrop');
  overlays.forEach(ov => {
    let lastFocus = null;
    new MutationObserver(() => {
      const open = ov.classList.contains('open');
      if (open) {
        lastFocus = document.activeElement;
        const first = ov.querySelector('.modal-actions .btn-primary, .modal-actions .btn-danger') || ov.querySelector(FOCUSABLE);
        setTimeout(() => first && first.focus && first.focus(), 30);
      } else if (lastFocus && document.contains(lastFocus)) {
        lastFocus.focus();
        lastFocus = null;
      }
    }).observe(ov, { attributes: true, attributeFilter: ['class'] });

    ov.addEventListener('keydown', e => {
      if (e.key !== 'Tab' || !ov.classList.contains('open')) return;
      const items = Array.from(ov.querySelectorAll(FOCUSABLE)).filter(el => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  });
}

// ==================== LIGHTWEIGHT SVG CHARTS (no external library) ====================
/**
 * Radar chart. items: [{ label, value (0..100) }]
 */
export function radarChart(items, { size = 280 } = {}) {
  const n = items.length;
  if (n < 3) return '';
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2 - 46;
  const pt = (i, r) => {
    const a = (-Math.PI / 2) + (i * 2 * Math.PI) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const ring = k => items.map((_, i) => pt(i, (R * k) / 4).map(v => v.toFixed(1)).join(',')).join(' ');
  const poly = items.map((it, i) => pt(i, (R * Math.max(2, Math.min(100, it.value))) / 100).map(v => v.toFixed(1)).join(',')).join(' ');
  const grid = [1, 2, 3, 4].map(k => `<polygon points="${ring(k)}" class="rc-grid"/>`).join('');
  const axes = items.map((_, i) => { const [x, y] = pt(i, R); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="rc-grid"/>`; }).join('');
  const dots = items.map((it, i) => { const [x, y] = pt(i, (R * Math.max(2, Math.min(100, it.value))) / 100); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="rc-dot"/>`; }).join('');
  const labels = items.map((it, i) => {
    const [x, y] = pt(i, R + 22);
    const anchor = Math.abs(x - cx) < 8 ? 'middle' : (x > cx ? 'start' : 'end');
    return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${anchor}" class="rc-label">${esc(it.label)}<tspan x="${x.toFixed(1)}" dy="13" class="rc-val">${Math.round(it.value)}%</tspan></text>`;
  }).join('');
  return `<svg class="radar-chart" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(items.map(i => `${i.label} ${Math.round(i.value)}%`).join(', '))}">${grid}${axes}<polygon points="${poly}" class="rc-area"/>${dots}${labels}</svg>`;
}

/**
 * Score trend line chart. points: [{ v (0..10), label }]  (oldest -> newest)
 */
export function trendChart(points, { w = 560, h = 190 } = {}) {
  if (!points.length) return '';
  const pad = { l: 30, r: 14, t: 14, b: 26 };
  const iw = w - pad.l - pad.r;
  const ih = h - pad.t - pad.b;
  const x = i => pad.l + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const y = v => pad.t + ih - (Math.max(0, Math.min(10, v)) / 10) * ih;
  const grid = [0, 2.5, 5, 7.5, 10].map(v => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="tc-grid"/><text x="${pad.l - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" class="tc-axis">${v}</text>`).join('');
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;
  const dots = points.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.6" class="tc-dot"><title>${esc(p.label)}: ${p.v.toFixed(1)}</title></circle>`).join('');
  return `<svg class="trend-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Score trend">${grid}<path d="${area}" class="tc-area"/><path d="${line}" class="tc-line"/>${dots}</svg>`;
}

// Escapes the transcript and wraps the first occurrence of `cue` in <mark> (evidence location).
export function highlightCue(text, cue) {
  let html = esc(text);
  if (cue) {
    const cEsc = esc(cue);
    const i = html.toLowerCase().indexOf(cEsc.toLowerCase());
    if (i !== -1) html = html.slice(0, i) + `<mark>${html.slice(i, i + cEsc.length)}</mark>` + html.slice(i + cEsc.length);
  }
  return html;
}


// ==================== PARTIAL CREDIT ====================
// Deterministic, explainable rules only:
//  - Matching: each correctly matched item earns an equal share of the question.
//  - Sentence rewrite: an answer that is exactly ONE word away from an accepted answer
//    (wrong, missing or extra word; at least 4 words long) earns REWRITE_PARTIAL_CREDIT.
export const REWRITE_PARTIAL_CREDIT = 0.5;

export function partialEnabled() {
  return state.blueprint?.partialCredit !== false;
}

function wordDistanceAtMostOne(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (i === a.length && i === b.length) return true;
  const restA = a.slice(i), restB = b.slice(i);
  if (a.length === b.length) return restA.slice(1).join(' ') === restB.slice(1).join(' ');
  const [longer, shorter] = a.length > b.length ? [restA, restB] : [restB, restA];
  return longer.slice(1).join(' ') === shorter.join(' ');
}

export function gradeListenQ(q, val) {
  const ck = checkListenQ(q, val);
  let credit = ck.ok ? 1 : 0;
  if (!ck.ok && ck.answered && q.type === 'match' && partialEnabled()) credit = ck.partialCredit || 0;
  credit = Math.round(credit * 1000) / 1000;
  const status = !ck.answered ? 'unanswered' : (ck.ok ? 'correct' : (credit > 0 ? 'partial' : 'incorrect'));
  return { ...ck, credit, status };
}

export function gradeRewrite(q, val) {
  const answered = norm(val).length > 0;
  if (!answered) return { ok: false, answered, credit: 0, status: 'unanswered' };
  if (checkRewrite(q, val)) return { ok: true, answered, credit: 1, status: 'correct' };
  let credit = 0;
  if (partialEnabled()) {
    let u = norm(val);
    const pre = norm(q.prefix);
    if (u.startsWith(pre + ' ')) u = u.slice(pre.length).trim();
    const uw = u.split(' ');
    const near = (q.accepted || []).some(c => {
      const cw = norm(c).split(' ');
      return cw.length >= 4 && wordDistanceAtMostOne(uw, cw);
    });
    if (near) credit = REWRITE_PARTIAL_CREDIT;
  }
  return { ok: false, answered, credit, status: credit > 0 ? 'partial' : 'incorrect' };
}
