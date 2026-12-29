/* =========================================================
   Gemini API Client — Chấm bài tự luận Đọc hiểu (Thang điểm 5)
   ========================================================= */

window.GeminiGrader = (function () {
  const BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

  function buildPrompt(exam, studentAnswers) {
    const questionsBlock = exam.questions
      .map((q) => {
        const userAns = (studentAnswers[q.num] || "").trim() || "(Học sinh bỏ trống)";
        return [
          `--- CÂU ${q.num} (tối đa ${q.points.toFixed(1)} điểm) ---`,
          `Đề bài: ${q.prompt}`,
          `Đáp án mẫu: ${q.sampleAnswer}`,
          `Hướng dẫn chấm: ${q.rubric}`,
          `Bài làm của học sinh: ${userAns}`
        ].join("\n");
      })
      .join("\n\n");

    return [
      "Bạn là giáo viên Ngữ văn giàu kinh nghiệm ở Việt Nam, chấm phần ĐỌC HIỂU tự luận theo thang điểm 5.0 (5 câu, mỗi câu tối đa 1.0 điểm, chấm bước 0.25 điểm).",
      "Nguyên tắc chấm:",
      "- Công bằng, sát đáp án mẫu nhưng linh hoạt với cách diễn đạt tương đương, đúng ý.",
      "- Nếu học sinh bỏ trống hoặc lạc đề hoàn toàn: 0 điểm.",
      "- Nhận xét ngắn gọn, rõ ràng, chỉ ra đúng ý thiếu và gợi ý câu trả lời cải thiện dễ học thuộc.",
      "- Chỉ trả về đúng JSON theo schema yêu cầu, bằng tiếng Việt.",
      "",
      `NGỮ LIỆU (${exam.code} - ${exam.topic}):`,
      exam.paragraphs.join("\n"),
      "",
      "CHI TIẾT CÂU HỎI, ĐÁP ÁN MẪU VÀ BÀI LÀM:",
      questionsBlock
    ].join("\n");
  }

  const RESPONSE_SCHEMA = {
    type: "OBJECT",
    properties: {
      totalScore: {
        type: "NUMBER",
        description: "Tổng điểm 5 câu trên thang 5.0, làm tròn đến 0.25"
      },
      overallFeedback: {
        type: "STRING",
        description: "Nhận xét tổng quát 1-2 câu ngắn gọn, khích lệ và chỉ rõ điểm cần ưu tiên ôn"
      },
      questions: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            num: { type: "INTEGER" },
            score: {
              type: "NUMBER",
              description: "Điểm câu này từ 0 đến 1.0, bước 0.25"
            },
            feedback: {
              type: "STRING",
              description: "Nhận xét ngắn gọn về bài làm"
            },
            missing: {
              type: "STRING",
              description: "Ý còn thiếu hoặc cần sửa (nếu đủ ý thì ghi 'Không có')"
            },
            suggestion: {
              type: "STRING",
              description: "Gợi ý diễn đạt ngắn gọn, chuẩn ý để đạt điểm tối đa"
            }
          },
          required: ["num", "score", "feedback", "missing", "suggestion"]
        }
      }
    },
    required: ["totalScore", "overallFeedback", "questions"]
  };

  function extractTextFromResponse(data) {
    const parts = data?.candidates?.[0]?.content?.parts || [];
    return parts.map((p) => p.text || "").join("").trim();
  }

  function parseJsonSafely(rawText) {
    if (!rawText) {
      throw new Error("API không trả về nội dung chấm bài.");
    }
    try {
      return JSON.parse(rawText);
    } catch {
      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
      return JSON.parse(cleaned);
    }
  }

  function formatApiError(status, payload) {
    const msg = payload?.error?.message || "";
    if (status === 400) {
      if (/API_KEY_INVALID|invalid/i.test(msg)) {
        return "API Key không hợp lệ. Vui lòng kiểm tra lại key trong Google AI Studio.";
      }
      return `Yêu cầu không hợp lệ (400): ${msg || "Kiểm tra lại tên model hoặc key."}`;
    }
    if (status === 401 || status === 403) {
      return "API Key bị từ chối quyền truy cập (401/403). Vui lòng kiểm tra lại key.";
    }
    if (status === 404) {
      return "Không tìm thấy model đã chọn (404). Hãy đổi sang gemini-3.5-flash-lite trong Cài đặt API.";
    }
    if (status === 429) {
      return "Vượt giới hạn tốc độ / quota (429). Vui lòng đợi khoảng 1 phút rồi thử chấm lại.";
    }
    return `Lỗi Gemini API (${status}): ${msg || "Không thể kết nối máy chủ."}`;
  }

  async function testConnection(apiKey, model) {
    const url = `${BASE_URL}/${encodeURIComponent(model)}:generateContent`;
    const body = {
      contents: [{ parts: [{ text: "Trả lời ngắn gọn đúng 2 chữ: OK." }] }],
      generationConfig: { maxOutputTokens: 16, temperature: 0 }
    };

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(body)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(formatApiError(res.status, data));
    }

    return {
      ok: true,
      model,
      usage: data.usageMetadata || null
    };
  }

  async function gradeExam({ apiKey, model, exam, studentAnswers }) {
    if (!apiKey) {
      throw new Error("Bạn chưa nhập Gemini API Key. Hãy bấm nút 'Cài đặt API' ở góc phải trên.");
    }

    const url = `${BASE_URL}/${encodeURIComponent(model)}:generateContent`;
    const prompt = buildPrompt(exam, studentAnswers);

    const body = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1400,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA
      }
    };

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(body)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(formatApiError(res.status, data));
    }

    const rawText = extractTextFromResponse(data);
    const parsed = parseJsonSafely(rawText);

    // Chuẩn hóa lại điểm theo đúng tổng 5 câu (0..1 mỗi câu)
    const normalizedQuestions = (parsed.questions || []).map((q) => {
      const clamped = Math.max(0, Math.min(1, Number(q.score) || 0));
      const rounded = Math.round(clamped * 4) / 4;
      return {
        num: Number(q.num),
        score: rounded,
        feedback: String(q.feedback || "").trim(),
        missing: String(q.missing || "Không có").trim(),
        suggestion: String(q.suggestion || "").trim()
      };
    });

    normalizedQuestions.sort((a, b) => a.num - b.num);
    const computedTotal = normalizedQuestions.reduce((acc, q) => acc + q.score, 0);

    return {
      totalScore: Math.round(computedTotal * 4) / 4,
      overallFeedback: String(parsed.overallFeedback || "").trim(),
      questions: normalizedQuestions,
      usage: data.usageMetadata || {
        promptTokenCount: 0,
        candidatesTokenCount: 0,
        totalTokenCount: 0
      },
      model
    };
  }

  return {
    testConnection,
    gradeExam
  };
})();
