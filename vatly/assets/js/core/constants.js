export const APP_BASE = new URL('../../../', import.meta.url).href;

export const APP_NAME = 'Physics 10 Exam';
export const APP_VERSION = '1.0.0';

export const STORAGE_KEYS = {
  API_KEY: 'phy10_gemini_api_key',
  MODEL: 'phy10_gemini_model',
  API_PROMPT_DISMISSED: 'phy10_api_prompt_dismissed',
  API_STATUS: 'phy10_api_last_status',
  ACTIVE_EXAM_ID: 'phy10_active_exam_id',
};

export const DB_CONFIG = {
  NAME: 'physics10_exam_db',
  VERSION: 1,
  STORES: {
    ACTIVE_EXAM: 'activeExam',
    RESULTS: 'results',
  },
};

export const GEMINI_CONFIG = {
  BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/models',
  DEFAULT_MODEL: 'gemini-3.5-flash-lite',
  MODELS: [
    {
      id: 'gemini-3.5-flash-lite',
      label: 'Gemini 3.5 Flash-Lite (Mặc định – Nhanh, tiết kiệm)',
      description: 'Ổn định, hỗ trợ ảnh & JSON schema, phù hợp chấm tự luận hằng ngày.',
    },
    {
      id: 'gemini-3.8-flash',
      label: 'Gemini 3.8 Flash (Suy luận sâu hơn cho Vật lí)',
      description: 'Ổn định, thay thế gemini-2.5-pro, chất lượng lập luận STEM cao.',
    },
    {
      id: 'gemini-helium',
      label: 'Gemini Helium (Gemini 4 – Cân bằng tốc độ & độ chính xác)',
      description: 'Hỗ trợ đa phương thức và đầu ra có cấu trúc JSON.',
    },
  ],
  REQUEST_TIMEOUT_MS: 60000,
};

export const IMAGE_LIMITS = {
  MAX_COUNT: 4,
  MAX_FILE_SIZE_BYTES: 4 * 1024 * 1024, // 4 MB mỗi ảnh gốc
  MAX_DIMENSION: 1600,
  JPEG_QUALITY: 0.85,
  ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
};

export const DATA_PATHS = {
  CONFIG: 'data/exam-config.json',
  MULTIPLE_CHOICE: 'data/questions/multiple-choice.json',
  TRUE_FALSE: 'data/questions/true-false.json',
  SHORT_ANSWER: 'data/questions/short-answer.json',
  ESSAY: 'data/questions/essay.json',
};

export const BACKUP_SCHEMA_VERSION = 1;
