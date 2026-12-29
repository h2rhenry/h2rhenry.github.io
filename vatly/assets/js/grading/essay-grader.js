import { gradeEssayWithGemini } from '../services/gemini-service.js';
import { getApiKey } from '../services/storage-service.js';

const inFlightIds = new Set();

export function isEssayGradingInFlight(resultId) {
  return inFlightIds.has(resultId);
}

/**
 * Chấm từng câu tự luận chưa được chấm thành công (không gửi lại câu đã 'graded').
 */
export async function gradePendingEssays(resultRecord, { onProgress } = {}) {
  if (inFlightIds.has(resultRecord.id)) {
    return resultRecord;
  }

  if (!getApiKey()) {
    for (const item of resultRecord.essayResults) {
      if (item.status !== 'graded') {
        item.status = 'failed';
        item.error = 'Chưa cấu hình Gemini API Key. Hãy nhập API Key trong trang Cài đặt rồi nhấn "Thử chấm lại".';
      }
    }
    return resultRecord;
  }

  inFlightIds.add(resultRecord.id);
  try {
    const questions = resultRecord.questions.essay || [];
    for (const q of questions) {
      const entry = resultRecord.essayResults.find((r) => r.id === q.id);
      if (!entry || entry.status === 'graded') continue;

      const ans = resultRecord.answers.essay?.[q.id] || { text: '', images: [] };
      const hasContent = (ans.text && ans.text.trim().length > 0) || (Array.isArray(ans.images) && ans.images.length > 0);

      if (!hasContent) {
        entry.status = 'graded';
        entry.error = null;
        entry.grading = {
          score: 0,
          maxScore: q.maxScore,
          feedback: 'Học sinh chưa nhập bài làm hoặc đính kèm ảnh cho câu hỏi này.',
          criteria: (q.rubric || []).map((r) => ({
            name: r.name,
            score: 0,
            maxScore: r.maxScore,
            feedback: 'Chưa có bài làm.',
          })),
          strengths: [],
          mistakes: ['Bỏ trống câu tự luận.'],
          suggestions: ['Đọc kỹ đề và trình bày các công thức liên quan để nhận điểm thành phần.'],
          model: 'local-empty-check',
          gradedAt: Date.now(),
        };
        if (typeof onProgress === 'function') await onProgress(resultRecord);
        continue;
      }

      entry.status = 'grading';
      entry.error = null;
      if (typeof onProgress === 'function') await onProgress(resultRecord);

      try {
        const grading = await gradeEssayWithGemini({
          question: q,
          studentText: ans.text || '',
          images: ans.images || [],
        });
        entry.status = 'graded';
        entry.error = null;
        entry.grading = grading;
      } catch (err) {
        entry.status = 'failed';
        entry.error = err.message || 'Lỗi không xác định khi chấm tự luận.';
      }

      if (typeof onProgress === 'function') await onProgress(resultRecord);
    }
  } finally {
    inFlightIds.delete(resultRecord.id);
  }

  return resultRecord;
}
