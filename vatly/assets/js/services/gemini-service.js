import { GEMINI_CONFIG } from '../core/constants.js';
import { getApiKey, getSelectedModel } from './storage-service.js';

const ESSAY_GRADING_SCHEMA = {
  type: 'OBJECT',
  properties: {
    score: { type: 'NUMBER' },
    maxScore: { type: 'NUMBER' },
    feedback: { type: 'STRING' },
    criteria: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          score: { type: 'NUMBER' },
          maxScore: { type: 'NUMBER' },
          feedback: { type: 'STRING' },
        },
        required: ['name', 'score', 'maxScore', 'feedback'],
      },
    },
    strengths: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    mistakes: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    suggestions: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: ['score', 'maxScore', 'feedback', 'criteria', 'strengths', 'mistakes', 'suggestions'],
};

function parseApiError(status, data) {
  const apiMessage = data?.error?.message || '';
  if (status === 400 && /api key/i.test(apiMessage)) {
    return 'API Key không hợp lệ. Vui lòng kiểm tra lại trong trang Cài đặt.';
  }
  if (status === 401 || status === 403) {
    return 'API Key bị từ chối hoặc chưa được cấp quyền sử dụng model này.';
  }
  if (status === 429) {
    return 'Vượt giới hạn lượt gọi (quota / rate limit) của Gemini API. Vui lòng chờ một lúc rồi thử lại.';
  }
  if (status === 404) {
    return 'Model Gemini đã chọn hiện không khả dụng. Hãy chuyển sang model khác trong Cài đặt.';
  }
  if (status >= 500) {
    return 'Máy chủ Google Gemini đang gặp sự cố tạm thời. Vui lòng thử lại sau.';
  }
  return apiMessage || `Lỗi kết nối Gemini API (HTTP ${status}).`;
}

async function callGenerateContent({ apiKey, model, payload }) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), GEMINI_CONFIG.REQUEST_TIMEOUT_MS);

  try {
    const endpoint = `${GEMINI_CONFIG.BASE_URL}/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      throw new Error(parseApiError(response.status, data));
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Yêu cầu chấm bài quá thời gian chờ (60 giây). Vui lòng thử lại.');
    }
    if (err instanceof TypeError) {
      throw new Error('Không thể kết nối tới Google Gemini API. Vui lòng kiểm tra kết nối mạng.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function testGeminiApiKey(rawKey, modelId) {
  const apiKey = String(rawKey || '').trim();
  if (!apiKey) {
    throw new Error('Vui lòng nhập Gemini API Key trước khi kiểm tra.');
  }
  const model = modelId || getSelectedModel();
  const data = await callGenerateContent({
    apiKey,
    model,
    payload: {
      contents: [
        {
          role: 'user',
          parts: [{ text: 'Trả lời đúng 1 từ: OK' }],
        },
      ],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 16,
      },
    },
  });

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!text) {
    throw new Error('API phản hồi nhưng không có nội dung văn bản.');
  }
  return { ok: true, model, message: `Kết nối thành công tới ${model}.` };
}

export function validateEssayGradeJson(obj, expectedMaxScore) {
  if (!obj || typeof obj !== 'object') {
    throw new Error('Phản hồi từ Gemini không phải đối tượng JSON hợp lệ.');
  }
  if (typeof obj.score !== 'number' || Number.isNaN(obj.score)) {
    throw new Error('Thiếu hoặc sai kiểu trường "score" trong JSON chấm bài.');
  }
  if (typeof obj.maxScore !== 'number' || Number.isNaN(obj.maxScore)) {
    throw new Error('Thiếu hoặc sai kiểu trường "maxScore" trong JSON chấm bài.');
  }
  if (typeof obj.feedback !== 'string') {
    throw new Error('Thiếu hoặc sai kiểu trường "feedback" trong JSON chấm bài.');
  }
  if (!Array.isArray(obj.criteria) || obj.criteria.length === 0) {
    throw new Error('Thiếu danh sách tiêu chí "criteria" trong JSON chấm bài.');
  }

  for (const c of obj.criteria) {
    if (!c || typeof c.name !== 'string' || typeof c.score !== 'number' || typeof c.maxScore !== 'number' || typeof c.feedback !== 'string') {
      throw new Error('Cấu trúc một tiêu chí trong "criteria" không hợp lệ.');
    }
  }

  const clampedScore = Math.max(0, Math.min(expectedMaxScore, Math.round(obj.score * 100) / 100));

  return {
    score: clampedScore,
    maxScore: expectedMaxScore,
    feedback: obj.feedback.trim(),
    criteria: obj.criteria.map((c) => ({
      name: c.name.trim(),
      score: Math.max(0, Math.min(c.maxScore, Math.round(c.score * 100) / 100)),
      maxScore: c.maxScore,
      feedback: c.feedback.trim(),
    })),
    strengths: Array.isArray(obj.strengths) ? obj.strengths.map((s) => String(s)) : [],
    mistakes: Array.isArray(obj.mistakes) ? obj.mistakes.map((s) => String(s)) : [],
    suggestions: Array.isArray(obj.suggestions) ? obj.suggestions.map((s) => String(s)) : [],
  };
}

export async function gradeEssayWithGemini({ question, studentText, images = [] }) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('Chưa cấu hình Gemini API Key. Vui lòng vào Cài đặt để nhập khóa.');
  }

  const model = getSelectedModel();
  const rubricLines = (question.rubric || [])
    .map((r) => `- ${r.name} (tối đa ${r.maxScore} điểm): ${r.description}`)
    .join('\n');

  const promptText = [
    'Bạn là giáo viên Vật lí lớp 10 tại Việt Nam đang chấm bài kiểm tra cuối học kì I.',
    'Hãy chấm bài làm tự luận của học sinh một cách khách quan, chính xác theo đúng thang điểm đã cho.',
    'YÊU CẦU BẮT BUỘC:',
    '1. Không chỉ dựa vào đáp số cuối cùng để cho điểm.',
    '2. Đánh giá theo đúng 3 tiêu chí đã nêu trong thang điểm bên dưới. Không tự tạo thêm tiêu chí và không tự thay đổi điểm tối đa.',
    '3. Chấp nhận cách giải khác đáp án mẫu nếu phương pháp và lập luận vật lí hợp lý, kết quả đúng.',
    '4. Nếu học sinh nộp ảnh bài làm viết tay, hãy đọc kỹ chữ viết, công thức và hình vẽ trong ảnh.',
    '5. Trả về JSON đúng schema được yêu cầu, ngôn ngữ tiếng Việt rõ ràng.',
    '',
    `=== CÂU HỎI (Tối đa ${question.maxScore} điểm) ===`,
    question.question,
    '',
    '=== ĐÁP ÁN CHUẨN / THAM KHẢO ===',
    question.referenceSolution || '',
    '',
    '=== THANG ĐIỂM & TIÊU CHÍ CHẤM ===',
    rubricLines,
    question.alternativeMethods ? `\nLưu ý chấp nhận cách giải tương đương: ${question.alternativeMethods}` : '',
    '',
    '=== BÀI LÀM VĂN BẢN CỦA HỌC SINH ===',
    studentText && studentText.trim() ? studentText.trim() : '(Không có văn bản — xem ảnh bài làm đính kèm nếu có.)',
  ].join('\n');

  const parts = [{ text: promptText }];
  for (const img of images) {
    if (img?.base64 && img?.mimeType) {
      parts.push({
        inline_data: {
          mime_type: img.mimeType,
          data: img.base64,
        },
      });
    }
  }

  const data = await callGenerateContent({
    apiKey,
    model,
    payload: {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: ESSAY_GRADING_SCHEMA,
      },
    },
  });

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini không trả về kết quả JSON.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Dữ liệu JSON trả về từ Gemini không đúng định dạng. Vui lòng thử chấm lại.');
  }

  const validated = validateEssayGradeJson(parsed, question.maxScore);
  return {
    ...validated,
    model,
    gradedAt: Date.now(),
  };
}
