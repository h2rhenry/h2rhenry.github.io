import { APP_BASE } from './constants.js';

/**
 * Thoát ký tự HTML để chống XSS khi render nội dung động.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatScore(score, digits = 2) {
  if (typeof score !== 'number' || Number.isNaN(score)) return '—';
  const rounded = Math.round(score * 100) / 100;
  return rounded.toFixed(digits).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1').replace('.', ',');
}

export function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDateTime(isoOrTimestamp) {
  if (!isoOrTimestamp) return '—';
  const date = new Date(isoOrTimestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function generateExamCode(prefix = 'PHY10-') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}${suffix}`;
}

export function normalizeShortAnswer(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/,/g, '.')
    .replace(/²/g, '2')
    .replace(/−/g, '-');
}

export function extractNumericPart(raw) {
  const normalized = normalizeShortAnswer(raw);
  const match = normalized.match(/^-?\d+(?:\.\d+)?/);
  return match ? match[0] : '';
}

export function resolveAppUrl(relativePath) {
  if (!relativePath) return '';
  if (/^(https?:|data:|blob:)/i.test(relativePath)) return relativePath;
  return new URL(relativePath.replace(/^\/+/, ''), APP_BASE).href;
}

export async function fetchJson(path) {
  const response = await fetch(resolveAppUrl(path), { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Không tải được dữ liệu (${path}): HTTP ${response.status}`);
  }
  return response.json();
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getQueryParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}
