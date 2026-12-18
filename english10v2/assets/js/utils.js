// ==================== SHARED UTILITIES & GRADING HELPERS ====================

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
    const userDisp = answered
      ? q.items.map((it, i) => `${it.label} → ${m[i] || '—'}`).join(' | ')
      : '';
    return {
      ok,
      answered,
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
