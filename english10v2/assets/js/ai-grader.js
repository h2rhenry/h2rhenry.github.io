// ==================== AI PARAGRAPH GRADER (GOOGLE AI / GEMINI, LOCAL TOKEN) ====================
import { esc, toast } from './utils.js';
import { icon } from './icons.js';
import { t } from './i18n.js';

export const AI_KEY_STORAGE = 'eng10_lab_gemini_api_key';
export const AI_MODEL_STORAGE = 'eng10_lab_gemini_model';
export const AI_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Nhanh, khuyên dùng)' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
  { id: 'gemini-3.5-pro', label: 'Gemini 3.5 Pro (Chấm sâu hơn)' }
];

export function getGeminiKey() {
  try { return (localStorage.getItem(AI_KEY_STORAGE) || '').trim(); } catch { return ''; }
}
export function setGeminiKey(key) {
  try {
    const clean = String(key || '').trim();
    if (clean) localStorage.setItem(AI_KEY_STORAGE, clean);
    else localStorage.removeItem(AI_KEY_STORAGE);
  } catch { /* ignore */ }
}
export function getGeminiModel() {
  try {
    const v = localStorage.getItem(AI_MODEL_STORAGE) || '';
    if (AI_MODELS.some(m => m.id === v)) return v;
    localStorage.setItem(AI_MODEL_STORAGE, AI_MODELS[0].id);
    return AI_MODELS[0].id;
  } catch { return AI_MODELS[0].id; }
}
export function setGeminiModel(model) {
  try { localStorage.setItem(AI_MODEL_STORAGE, model); } catch { /* ignore */ }
}

function buildPrompt({ promptTitle, promptDesc, userText, sampleText, wordCount }) {
  return [
    'Bạn là giáo viên Tiếng Anh lớp 10 (Việt Nam, chương trình Global Success). Hãy chấm bài viết đoạn văn (120–150 từ) theo ĐÚNG biểu điểm chính thức sau đây:',
    '',
    'BIỂU ĐIỂM (tổng tối đa 1.0 điểm):',
    '1. topic (0.1 điểm): Có câu chủ đề (topic sentence) rõ ràng, đúng yêu cầu đề.',
    '2. conclusion (0.1 điểm): Có câu kết luận (conclusion sentence) tóm lại ý chính/thông điệp.',
    '3. 4 ways + explanation (0.2 điểm/ý = 0.8 điểm):',
    '   - way1 (0.2đ): Ý/cách thứ 1 + giải thích/ví dụ cụ thể.',
    '   - way2 (0.2đ): Ý/cách thứ 2 + giải thích/ví dụ cụ thể.',
    '   - way3 (0.2đ): Ý/cách thứ 3 + giải thích/ví dụ cụ thể.',
    '   - way4 (0.2đ): Ý/cách thứ 4 + giải thích/ví dụ cụ thể.',
    '4. linkingPenalty (-0.1 điểm nếu TRUE): Thiếu liên kết mạch lạc, thiếu từ nối câu/từ chuyển ý (First, Second, Third, Finally, In conclusion...), hoặc cấu trúc câu đơn điệu không đa dạng.',
    '5. structurePenalty (-0.1 điểm nếu TRUE): Không đúng cấu trúc 1 đoạn văn (bị xuống dòng nhiều đoạn) hoặc không đủ từ (dưới 120 từ).',
    '6. grammarErrors (số nguyên >= 0): Số lỗi chính tả, ngữ pháp không ảnh hưởng nội dung (cứ 3 lỗi bị trừ 0.1đ).',
    '',
    `Đề bài: ${promptTitle}`,
    promptDesc ? `Yêu cầu chi tiết: ${promptDesc}` : '',
    sampleText ? `Bài mẫu học sinh chọn tham khảo:\n"""${sampleText}"""` : '',
    `Số từ hiện tại (đếm tự động): ${wordCount}`,
    `Bài làm của học sinh:\n"""${userText}"""`,
    '',
    'Hãy trả về DUY NHẤT JSON hợp lệ (không kèm markdown fence) theo đúng schema sau:',
    '{',
    '  "topic": true/false,',
    '  "conclusion": true/false,',
    '  "way1": true/false,',
    '  "way2": true/false,',
    '  "way3": true/false,',
    '  "way4": true/false,',
    '  "linkingPenalty": true/false,',
    '  "structurePenalty": true/false,',
    '  "grammarErrors": 0,',
    '  "strengths": ["điểm mạnh ngắn gọn bằng tiếng Việt"],',
    '  "issues": [{"wrong": "đoạn sai", "fix": "cách sửa đúng", "reason": "giải thích ngắn"}],',
    '  "summary": "Nhận xét tổng quát 2-3 câu bằng tiếng Việt giúp học sinh cải thiện bài viết."',
    '}'
  ].filter(Boolean).join('\n');
}

function extractJson(text) {
  const clean = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const s = clean.indexOf('{');
  const e = clean.lastIndexOf('}');
  if (s === -1 || e === -1) throw new Error('Phản hồi từ AI không đúng định dạng JSON.');
  return JSON.parse(clean.slice(s, e + 1));
}

export async function gradeParagraphWithGemini({ promptTitle, promptDesc, userText, sampleText, wordCount }) {
  const key = getGeminiKey();
  if (!key) throw new Error(t('ai.noKeyErr'));
  const model = getGeminiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: buildPrompt({ promptTitle, promptDesc, userText, sampleText, wordCount }) }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json'
    }
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Gemini API lỗi: ${msg}`);
  }
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const parsed = extractJson(rawText);
  return {
    picks: {
      topic: Boolean(parsed.topic),
      conclusion: Boolean(parsed.conclusion),
      way1: Boolean(parsed.way1),
      way2: Boolean(parsed.way2),
      way3: Boolean(parsed.way3),
      way4: Boolean(parsed.way4)
    },
    linkPick: Boolean(parsed.linkingPenalty),
    structurePenalty: Boolean(parsed.structurePenalty),
    errors: Math.max(0, Math.min(99, Math.round(Number(parsed.grammarErrors) || 0))),
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 6).map(String) : [],
    issues: Array.isArray(parsed.issues) ? parsed.issues.slice(0, 12) : [],
    summary: String(parsed.summary || ''),
    model
  };
}

export async function testGeminiToken(key, model) {
  const cleanKey = String(key || '').trim();
  if (!cleanKey) throw new Error('Vui lòng dán Google AI API Token trước khi kiểm tra.');
  const m = model || getGeminiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
      generationConfig: { maxOutputTokens: 8 }
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
  return true;
}

export function renderAiFeedbackHtml(aiResult) {
  if (!aiResult) return '';
  const strengths = aiResult.strengths?.length
    ? `<div class="ai-fb-block"><strong>${icon('circle-check')} ${esc(t('ai.strengthsTitle'))}</strong><ul>${aiResult.strengths.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>`
    : '';
  const issues = aiResult.issues?.length
    ? `<div class="ai-fb-block"><strong>${icon('circle-alert')} ${esc(t('ai.issuesTitle'))} (${aiResult.issues.length})</strong><ul class="ai-issues">${aiResult.issues.map(it => `<li><span class="ai-wrong">${esc(it.wrong || '')}</span> → <span class="ai-fix">${esc(it.fix || '')}</span>${it.reason ? ` <small class="muted">(${esc(it.reason)})</small>` : ''}</li>`).join('')}</ul></div>`
    : `<div class="ai-fb-block"><strong>${icon('circle-check')} ${esc(t('ai.noIssues'))}</strong></div>`;
  return `
    <div class="panel ai-feedback-card">
      <div class="panel-head mb-s">
        <h3 class="panel-title">${icon('sparkles')} ${esc(t('ai.feedbackTitle'))}</h3>
        <span class="badge badge-unit">${esc(aiResult.model || getGeminiModel())}</span>
      </div>
      ${aiResult.summary ? `<p class="ai-summary">${esc(aiResult.summary)}</p>` : ''}
      ${strengths}
      ${issues}
    </div>`;
}

export function openAiTokenModal(onSaved) {
  let modal = document.getElementById('aiTokenModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'aiTokenModal';
    modal.className = 'modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'aiTokenModalTitle');
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('open'); });
  }
  const curKey = getGeminiKey();
  const curModel = getGeminiModel();
  modal.innerHTML = `
    <div class="modal-card wide ai-token-modal">
      <div class="panel-head mb">
        <h3 class="modal-title" id="aiTokenModalTitle">${icon('sparkles')} ${esc(t('ai.modalTitle'))}</h3>
        <button type="button" class="icon-btn" id="aiModalCloseBtn" aria-label="Close">${icon('x')}</button>
      </div>
      <div class="ai-privacy-note">${icon('shield-check')} <span>${esc(t('ai.privacyNote'))}</span></div>
      <div class="form-grid mt-m">
        <label class="form-field">
          <span>Google AI API Token (Gemini)</span>
          <div class="ai-key-row">
            <input type="password" id="aiKeyInput" placeholder="AIzaSy..." value="${esc(curKey)}" autocomplete="off" spellcheck="false" />
            <button type="button" class="btn btn-outline btn-sm" id="aiToggleKeyBtn">${icon('eye')}</button>
          </div>
        </label>
        <label class="form-field">
          <span>${esc(t('ai.modelLabel'))}</span>
          <select id="aiModelSel" class="ai-select">
            ${AI_MODELS.map(m => `<option value="${esc(m.id)}" ${m.id === curModel ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div id="aiTestStatus" class="ai-test-status"></div>
      <div class="ai-guide-box">
        <h4>${icon('info')} ${esc(t('ai.guideTitle'))}</h4>
        <ol>
          <li>Mở trang chính thức <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio (aistudio.google.com/apikey)</a> và đăng nhập bằng tài khoản Google.</li>
          <li>Nhấn nút <strong>Create API key</strong> (chọn dự án bất kỳ hoặc để Google tự tạo mới).</li>
          <li>Sao chép mã key bắt đầu bằng <code>AIza...</code> (gói miễn phí có sẵn hạn mức đủ để chấm hàng trăm bài mỗi ngày).</li>
          <li>Dán mã vào ô phía trên, nhấn <strong>Lưu cục bộ</strong>. Mã chỉ nằm trên trình duyệt của bạn (<code>localStorage</code>) và chỉ gửi thẳng tới Google AI khi bạn bấm chấm bài.</li>
        </ol>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-danger btn-sm ${curKey ? '' : 'hidden'}" id="aiClearKeyBtn">${icon('trash-2')} ${esc(t('ai.clearKey'))}</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn-soft btn-sm" id="aiTestKeyBtn">${icon('shield-check')} ${esc(t('ai.testKey'))}</button>
        <button type="button" class="btn btn-primary btn-sm" id="aiSaveKeyBtn">${icon('save')} ${esc(t('ai.saveKey'))}</button>
      </div>
    </div>`;
  modal.classList.add('open');

  const keyEl = modal.querySelector('#aiKeyInput');
  const modelEl = modal.querySelector('#aiModelSel');
  const statusEl = modal.querySelector('#aiTestStatus');

  modal.querySelector('#aiModalCloseBtn').onclick = () => modal.classList.remove('open');
  modal.querySelector('#aiToggleKeyBtn').onclick = () => {
    keyEl.type = keyEl.type === 'password' ? 'text' : 'password';
  };
  modal.querySelector('#aiSaveKeyBtn').onclick = () => {
    setGeminiKey(keyEl.value);
    setGeminiModel(modelEl.value);
    toast(t('ai.savedToast'));
    modal.classList.remove('open');
    if (typeof onSaved === 'function') onSaved();
  };
  modal.querySelector('#aiClearKeyBtn').onclick = () => {
    setGeminiKey('');
    keyEl.value = '';
    toast(t('ai.clearedToast'));
    modal.classList.remove('open');
    if (typeof onSaved === 'function') onSaved();
  };
  modal.querySelector('#aiTestKeyBtn').onclick = async () => {
    statusEl.className = 'ai-test-status is-loading';
    statusEl.textContent = 'Đang kiểm tra kết nối tới Google AI...';
    try {
      await testGeminiToken(keyEl.value, modelEl.value);
      statusEl.className = 'ai-test-status is-ok';
      statusEl.textContent = '✓ Token hợp lệ! Kết nối Gemini thành công.';
    } catch (err) {
      statusEl.className = 'ai-test-status is-err';
      statusEl.textContent = `✕ Không kết nối được: ${err.message}`;
    }
  };
}
