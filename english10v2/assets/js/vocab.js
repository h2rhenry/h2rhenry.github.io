// ==================== PERSONAL VOCABULARY NOTEBOOK ====================
// The learner selects a hard / new / strange word anywhere in a passage, transcript or question and
// saves it with their OWN explanation. Everything stays in LocalStorage (key eng10_lab_vocab_v1).
// No dictionary API, no network: meanings are written by the learner.
import { state, SKILL_META } from './config.js';
import { saveVocab, sanitizeVocab, normVocabWord, VOCAB_TAGS } from './storage.js';
import { esc, toast, showConfirmModal } from './utils.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { LISTEN_PASSAGES, READING_PASSAGES } from './data.js';

const MAX_SELECTION_CHARS = 60;
const MAX_SELECTION_WORDS = 6;
let editingId = null;
let pendingPrefill = null;
let onChangeCb = null;

const $ = id => document.getElementById(id);
const tagLabel = tag => t(`vocab.tag.${tag}`);

// ---------- Data helpers ----------
export function findVocabByWord(word) {
  const k = normVocabWord(word);
  return state.vocab.find(v => normVocabWord(v.word) === k) || null;
}

export function updateVocabBadge() {
  const el = $('sbVocabCount');
  if (el) el.textContent = String(state.vocab.filter(v => !v.known).length);
}

function notifyChange() {
  updateVocabBadge();
  if (typeof onChangeCb === 'function') onChangeCb();
}

// ---------- Context detection (where did the word come from?) ----------
function currentSource() {
  const tab = state.tab;
  const skillByTab = { listening: 'Listening', reading: 'Reading', uoe: 'Use of English', writing: 'Writing', mock: 'Mock Exam' };
  const out = { skill: skillByTab[tab] || '', source: '', unit: '' };
  if (tab === 'listening') {
    const p = LISTEN_PASSAGES.find(x => x.id === state.lId);
    if (p) { out.source = p.title; out.unit = `Unit ${p.unit}`; }
  } else if (tab === 'reading') {
    const p = READING_PASSAGES[state.rIdx];
    if (p) { out.source = p.title; out.unit = p.unitTag || ''; }
  } else if (tab === 'mock' && state.mock) {
    out.source = state.mock.rp?.title || state.mock.lp?.title || 'Mock Exam';
  }
  return out;
}

function sentenceAround(node, selected) {
  const block = (node.nodeType === 1 ? node : node.parentElement)?.closest('p, li, .q-prompt, .passage-box, .transcript-line, .transcript-box, div');
  const text = (block?.textContent || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const parts = text.split(/(?<=[.!?])\s+/);
  const key = selected.toLowerCase();
  const hit = parts.find(p => p.toLowerCase().includes(key));
  return (hit || '').slice(0, 300);
}

// ---------- Floating "save word" button on text selection ----------
let fab = null;
let lastSel = null;

function ensureFab() {
  if (fab) return fab;
  fab = document.createElement('button');
  fab.type = 'button';
  fab.id = 'vocabFab';
  fab.className = 'vocab-fab vocab-ui hidden';
  fab.addEventListener('mousedown', e => e.preventDefault()); // keep the selection alive
  fab.addEventListener('click', () => {
    if (!lastSel) return;
    const sel = lastSel;
    hideFab();
    window.getSelection()?.removeAllRanges();
    openVocabEditor({ word: sel.text, example: sel.sentence, ...currentSource() });
  });
  document.body.appendChild(fab);
  return fab;
}

function hideFab() {
  fab?.classList.add('hidden');
  lastSel = null;
}

function eligibleSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString().replace(/\s+/g, ' ').trim();
  if (!text || text.length > MAX_SELECTION_CHARS || text.split(' ').length > MAX_SELECTION_WORDS) return null;
  if (!/[A-Za-z]/.test(text)) return null;
  const anchor = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
  const focus = sel.focusNode && (sel.focusNode.nodeType === 1 ? sel.focusNode : sel.focusNode.parentElement);
  if (!anchor || !focus) return null;
  const blocked = 'input, textarea, select, button, .vocab-ui, .sidebar, .topbar, #tab-vocab, #vocabModal, #confirmModal, #kbdModal, [contenteditable="true"]';
  if (anchor.closest(blocked) || focus.closest(blocked)) return null;
  if (!anchor.closest('#mainContent, .drawer, #reportModal')) return null;
  const rect = sel.getRangeAt(0).getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) return null;
  return { text, rect, sentence: sentenceAround(sel.anchorNode, text) };
}

function refreshFab() {
  const s = eligibleSelection();
  if (!s) { hideFab(); return; }
  lastSel = s;
  const b = ensureFab();
  const exists = findVocabByWord(s.text);
  b.innerHTML = `${icon(exists ? 'pencil' : 'book-marked')} <span>${esc(exists ? t('vocab.fabEdit') : t('vocab.fabSave'))}</span>`;
  b.classList.remove('hidden');
  const bw = b.offsetWidth || 120;
  const bh = b.offsetHeight || 36;
  let left = s.rect.left + s.rect.width / 2 - bw / 2;
  left = Math.max(8, Math.min(window.innerWidth - bw - 8, left));
  let top = s.rect.top - bh - 10;
  if (top < 8) top = Math.min(window.innerHeight - bh - 8, s.rect.bottom + 10);
  b.style.left = `${Math.round(left)}px`;
  b.style.top = `${Math.round(top)}px`;
}

// ---------- Editor modal ----------
function setTag(tag) {
  document.querySelectorAll('#vocabTagGroup input').forEach(r => { r.checked = r.value === tag; });
}
function getTag() {
  return document.querySelector('#vocabTagGroup input:checked')?.value || 'new';
}

export function openVocabEditor(prefill = {}) {
  const modal = $('vocabModal');
  if (!modal) return;
  const existing = prefill.id ? state.vocab.find(v => v.id === prefill.id) : (prefill.word ? findVocabByWord(prefill.word) : null);
  editingId = existing ? existing.id : null;
  pendingPrefill = existing ? null : prefill;
  const src = existing || prefill;
  $('vocabWord').value = src.word || '';
  $('vocabMeaning').value = existing ? existing.meaning : '';
  $('vocabExample').value = src.example || '';
  $('vocabNote').value = existing ? existing.note : '';
  setTag(existing ? existing.tag : 'new');
  $('vocabKnown').checked = existing ? existing.known : false;
  $('vocabModalTitle').textContent = t(existing ? 'vocab.editTitle' : 'vocab.addTitle');
  $('vocabExistsNote').classList.toggle('hidden', !(existing && prefill.word && !prefill.id));
  $('vocabDeleteBtn').classList.toggle('hidden', !existing);
  const srcLine = [src.skill, src.source].filter(Boolean).join(' · ');
  $('vocabSourceLine').textContent = srcLine ? `${t('vocab.sourceLabel')}: ${srcLine}` : '';
  modal.classList.add('open');
  setTimeout(() => ($('vocabMeaning').value ? $('vocabWord') : $('vocabMeaning')).focus(), 40);
}

function closeVocabEditor() {
  $('vocabModal')?.classList.remove('open');
  editingId = null;
  pendingPrefill = null;
}

function saveFromEditor() {
  const word = $('vocabWord').value.replace(/\s+/g, ' ').trim();
  if (!word) { toast(t('vocab.needWord')); $('vocabWord').focus(); return; }
  const dup = findVocabByWord(word);
  if (dup && dup.id !== editingId) { toast(t('vocab.duplicate')); return; }
  const now = new Date().toISOString();
  const base = editingId ? state.vocab.find(v => v.id === editingId) : null;
  const rec = sanitizeVocab({
    ...(base || pendingPrefill || {}),
    id: base ? base.id : undefined,
    word,
    meaning: $('vocabMeaning').value,
    example: $('vocabExample').value,
    note: $('vocabNote').value,
    tag: getTag(),
    known: $('vocabKnown').checked,
    createdAt: base ? base.createdAt : now,
    updatedAt: now
  });
  if (!rec) return;
  if (base) state.vocab[state.vocab.indexOf(base)] = rec; else state.vocab.unshift(rec);
  if (!saveVocab()) toast(t('vocab.saveFailed'));
  else toast(t(base ? 'vocab.updated' : 'vocab.saved'));
  closeVocabEditor();
  notifyChange();
  if (state.tab === 'vocab') renderVocab();
}

async function deleteVocab(id) {
  const v = state.vocab.find(x => x.id === id);
  if (!v) return;
  const ok = await showConfirmModal({
    title: t('vocab.deleteTitle'),
    bodyHtml: `<p>${esc(t('vocab.deleteBody', { word: v.word }))}</p>`,
    confirmLabel: t('common.delete'),
    cancelLabel: t('common.cancel'),
    danger: true
  });
  if (!ok) return;
  state.vocab = state.vocab.filter(x => x.id !== id);
  saveVocab();
  closeVocabEditor();
  notifyChange();
  if (state.tab === 'vocab') renderVocab();
  toast(t('vocab.deleted'));
}

// ---------- Vocabulary tab ----------
function highlightWord(text, word) {
  if (!text) return '';
  const w = word.trim();
  if (!w) return esc(text);
  const re = new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig');
  return text.split(re).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join('');
}

function filteredVocab() {
  const f = state.vocabFilter;
  const q = f.q.trim().toLowerCase();
  let list = state.vocab.filter(v => {
    if (f.tag !== 'all' && v.tag !== f.tag) return false;
    if (f.status === 'learning' && v.known) return false;
    if (f.status === 'known' && !v.known) return false;
    if (q && !`${v.word} ${v.meaning} ${v.note} ${v.example} ${v.source}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const by = {
    newest: (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)),
    oldest: (a, b) => String(a.createdAt).localeCompare(String(b.createdAt)),
    az: (a, b) => a.word.localeCompare(b.word, 'en', { sensitivity: 'base' })
  }[f.sort] || (() => 0);
  list = [...list].sort(by);
  return list;
}

function vocabCard(v) {
  const color = SKILL_META[v.skill]?.color;
  const quiz = state.vocabQuiz;
  return `
    <article class="vocab-card tag-${esc(v.tag)}${v.known ? ' is-known' : ''}" data-id="${esc(v.id)}">
      <header class="vocab-card-head">
        <h3 class="vocab-word">${esc(v.word)}</h3>
        <span class="vocab-tag tag-${esc(v.tag)}">${esc(tagLabel(v.tag))}</span>
      </header>
      <div class="vocab-body${quiz ? ' is-hidden' : ''}" data-reveal>
        ${v.meaning ? `<p class="vocab-meaning">${esc(v.meaning)}</p>` : `<p class="vocab-meaning muted">${esc(t('vocab.noMeaning'))}</p>`}
        ${v.example ? `<p class="vocab-example">${highlightWord(v.example, v.word)}</p>` : ''}
        ${v.note ? `<p class="vocab-note">${icon('lightbulb')} <span>${esc(v.note)}</span></p>` : ''}
      </div>
      ${quiz ? `<button type="button" class="btn btn-soft btn-sm vocab-reveal">${icon('eye')} ${esc(t('vocab.reveal'))}</button>` : ''}
      <footer class="vocab-card-foot">
        <span class="vocab-src"${color ? ` style="--c:${esc(color)}"` : ''}>${esc([v.skill, v.source].filter(Boolean).join(' · ') || t('vocab.manual'))}</span>
        <div class="vocab-actions">
          <button type="button" class="icon-btn vocab-known-btn" aria-pressed="${v.known}" title="${esc(t(v.known ? 'vocab.markLearning' : 'vocab.markKnown'))}">${icon(v.known ? 'circle-check' : 'check')}</button>
          <button type="button" class="icon-btn vocab-edit-btn" title="${esc(t('common.edit'))}">${icon('pencil')}</button>
          <button type="button" class="icon-btn vocab-del-btn" title="${esc(t('common.delete'))}">${icon('trash-2')}</button>
        </div>
      </footer>
    </article>`;
}

export function renderVocab() {
  const f = state.vocabFilter;
  const total = state.vocab.length;
  const known = state.vocab.filter(v => v.known).length;
  const counts = tag => state.vocab.filter(v => v.tag === tag).length;

  $('vocabStats').innerHTML = `
    <div class="stat-card"><span class="stat-ico">${icon('book-marked')}</span><span>${esc(t('vocab.statTotal'))}</span><strong>${total}</strong></div>
    <div class="stat-card"><span class="stat-ico gold">${icon('flame')}</span><span>${esc(t('vocab.statLearning'))}</span><strong>${total - known}</strong></div>
    <div class="stat-card"><span class="stat-ico green">${icon('circle-check')}</span><span>${esc(t('vocab.statKnown'))}</span><strong>${known}</strong></div>`;

  $('vocabTagFilter').innerHTML = ['all', ...VOCAB_TAGS].map(k => {
    const label = k === 'all' ? `${t('common.all')} (${total})` : `${tagLabel(k)} (${counts(k)})`;
    return `<button type="button" class="diff-pill${f.tag === k ? ' active' : ''}" data-tag="${k}">${esc(label)}</button>`;
  }).join('');

  $('vocabSearch').value = f.q;
  $('vocabStatus').value = f.status;
  $('vocabSort').value = f.sort;
  $('vocabQuizBtn').classList.toggle('active', state.vocabQuiz);
  $('vocabQuizBtn').setAttribute('aria-pressed', String(state.vocabQuiz));

  const list = filteredVocab();
  const grid = $('vocabGrid');
  if (!total) {
    grid.innerHTML = `<div class="vocab-empty">${icon('book-marked')}<h3>${esc(t('vocab.emptyTitle'))}</h3><p>${esc(t('vocab.emptyBody'))}</p></div>`;
  } else if (!list.length) {
    grid.innerHTML = `<div class="vocab-empty">${icon('search')}<p>${esc(t('vocab.noMatch'))}</p></div>`;
  } else {
    grid.innerHTML = list.map(vocabCard).join('');
  }
}

function bindVocabTab() {
  const f = state.vocabFilter;
  $('vocabSearch').addEventListener('input', e => { f.q = e.target.value; renderVocab(); $('vocabSearch').focus(); });
  $('vocabStatus').addEventListener('change', e => { f.status = e.target.value; renderVocab(); });
  $('vocabSort').addEventListener('change', e => { f.sort = e.target.value; renderVocab(); });
  $('vocabTagFilter').addEventListener('click', e => {
    const b = e.target.closest('[data-tag]');
    if (b) { f.tag = b.dataset.tag; renderVocab(); }
  });
  $('vocabQuizBtn').addEventListener('click', () => { state.vocabQuiz = !state.vocabQuiz; renderVocab(); });
  $('vocabAddBtn').addEventListener('click', () => openVocabEditor({}));

  $('vocabGrid').addEventListener('click', e => {
    const card = e.target.closest('.vocab-card');
    if (!card) return;
    const id = card.dataset.id;
    if (e.target.closest('.vocab-reveal')) {
      card.querySelector('[data-reveal]').classList.remove('is-hidden');
      e.target.closest('.vocab-reveal').remove();
    } else if (e.target.closest('.vocab-edit-btn')) {
      openVocabEditor({ id });
    } else if (e.target.closest('.vocab-del-btn')) {
      deleteVocab(id);
    } else if (e.target.closest('.vocab-known-btn')) {
      const v = state.vocab.find(x => x.id === id);
      if (v) { v.known = !v.known; v.updatedAt = new Date().toISOString(); saveVocab(); notifyChange(); renderVocab(); }
    }
  });
}

export function initVocabModule({ onChange } = {}) {
  onChangeCb = onChange;
  bindVocabTab();
  updateVocabBadge();

  ['mouseup', 'keyup', 'touchend'].forEach(ev => document.addEventListener(ev, () => setTimeout(refreshFab, 15)));
  document.addEventListener('mousedown', e => { if (!e.target.closest('#vocabFab')) hideFab(); });
  document.addEventListener('scroll', hideFab, true);
  window.addEventListener('resize', hideFab);

  $('vocabSaveBtn').addEventListener('click', saveFromEditor);
  $('vocabCancelBtn').addEventListener('click', closeVocabEditor);
  $('vocabCloseBtn').addEventListener('click', closeVocabEditor);
  $('vocabDeleteBtn').addEventListener('click', () => { if (editingId) deleteVocab(editingId); });
  $('vocabModal').addEventListener('click', e => { if (e.target === $('vocabModal')) closeVocabEditor(); });
  $('vocabModal').addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); closeVocabEditor(); }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) saveFromEditor();
  });
}
