// ==================== APPLICATION CONFIGURATION & CONSTANTS ====================

export const APP_VERSION = '2.3.0';
export const SCHEMA_VERSION = '2.1.0';

// Legacy LocalStorage keys preserved for 100% backward compatibility
export const STORAGE_KEYS = {
  HISTORY: 'eng10_hk1_full_hub_v2',
  DRAFTS: 'eng10_hk1_wp_drafts_v2',
  THEME: 'eng10_lab_theme',
  SCHEMA: 'eng10_lab_schema_v2',
  LANG: 'eng10_lab_lang_v2',
  MISTAKES: 'eng10_lab_mistakes_v2',
  AUTOSAVE: 'eng10_lab_mock_autosave_v2',
  BLUEPRINT: 'eng10_lab_blueprint_v2',
  SAFETY_BACKUP: 'eng10_lab_safety_backup_v2',
  LEGACY_BACKUP: 'eng10_lab_legacy_backup_v1',
  PRE_MIGRATION: 'eng10_lab_pre_migration_backup_v1',
  VOCAB: 'eng10_lab_vocab_v1'
};

// Default Exam Blueprint (50 minutes, weighted sections summing to 10.0 pts)
// Note: Default mirrors existing bank structure and can be freely customized by users.
export const DEFAULT_BLUEPRINT = {
  durationMinutes: 50,
  listeningMaxPlays: 2,
  units: [1, 2, 3, 4, 5],
  difficulty: 'All', // 'All' | 'Easy' | 'Medium' | 'Hard' (applies to Listening: the only skill tagged by level)
  listeningTypes: ['mcq', 'tf', 'gap', 'note', 'match', 'short'],
  rewriteStructures: [1, 2, 3],
  readingSkills: [], // empty = all question types
  partialCredit: true, // partial credit for matching items / rewrites that are 1 word off
  sections: {
    listening: { enabled: true, count: 7, maxScore: 2.5 },
    reading: { enabled: true, count: 6, maxScore: 2.5 },
    uoe: {
      enabled: true,
      includeAds: true,
      includeCloze: true,
      arrangeCount: 3,
      maxScore: 3.0
    },
    // Sentence rewrite (count / maxScore) + optional paragraph graded by the 1.0-pt rubric.
    writing: { enabled: true, count: 5, maxScore: 2.0, paragraphEnabled: false, paragraphMaxScore: 1.0 }
  }
};

export const TYPE_LABELS = {
  mcq: 'Multiple Choice',
  tf: 'True / False',
  gap: 'Gap Filling',
  note: 'Note Completion',
  match: 'Matching',
  short: 'Short Answer'
};

export const LINKER_LIST = [
  'first', 'firstly', 'second', 'secondly', 'third', 'thirdly', 'finally', 'lastly',
  'in addition', 'moreover', 'furthermore', 'besides', 'however', 'because', 'since',
  'for example', 'for instance', 'therefore', 'as a result', 'in short', 'in conclusion',
  'to sum up', 'overall'
];

export const SKILLS_LIST = ['Listening', 'Reading', 'Use of English', 'Writing', 'Mock Exam'];

// Writing paragraph rubric (max 1.0). `auto` names the JavaScript heuristic that only produces a HINT;
// content criteria are always confirmed by the learner because JS cannot judge them reliably.
export const RUBRIC_CRITERIA = [
  { id: 'topic', pts: 0.1, auto: 'topic' },
  { id: 'conclusion', pts: 0.1, auto: 'conclusion' },
  { id: 'change1', pts: 0.1, auto: 'ordinal' },
  { id: 'change2', pts: 0.1, auto: 'ordinal' },
  { id: 'change3', pts: 0.1, auto: 'ordinal' },
  { id: 'reason1', pts: 0.1, auto: 'reason' },
  { id: 'reason2', pts: 0.1, auto: 'reason' },
  { id: 'reason3', pts: 0.1, auto: 'reason' },
  { id: 'advice', pts: 0.2, auto: 'advice' }
];
export const RUBRIC_PENALTIES = [
  { id: 'linking', pts: 0.1 },
  { id: 'structure', pts: 0.1 }
];
export const WRITING_LIMITS = { min: 120, max: 150, defaultMinutes: 25 };

export const SKILL_META = {
  Listening: { icon: 'headphones', color: '#7c3aed' },
  Reading: { icon: 'book-open', color: '#0891b2' },
  'Use of English': { icon: 'puzzle', color: '#d97706' },
  Writing: { icon: 'pen-line', color: '#e11d48' },
  'Mock Exam': { icon: 'clipboard-check', color: '#2563eb' }
};

// Shared live application state (no polluted global window variables)
export const state = {
  tab: 'dashboard',
  dark: false,
  lang: 'vi',
  history: [],
  wpDrafts: {},
  mistakes: [],
  blueprint: structuredClone(DEFAULT_BLUEPRINT),

  // Personal vocabulary notebook (words the learner marked as hard / new / strange)
  vocab: [],
  vocabFilter: { q: '', tag: 'all', status: 'all', sort: 'newest' },
  vocabQuiz: false,

  // Listening state
  lUnit: 0,
  lLevel: 'All',
  lSearch: '',
  lId: null,
  lMode: 'practice',
  lSub: false,
  lTrVis: false,
  lCue: '',
  lAns: {},
  lMarked: new Set(),
  lFilterMarked: false,
  lMaxPlays: 2,
  lPlaysCount: 0,
  lPlaysUsed: 0,
  lSessionActive: false,
  lTimer: null,
  lSec: 0,

  // Reading state
  rIdx: 0,
  rSub: false,
  rAns: {},
  rMarked: new Set(),
  rFilterMarked: false,

  // Use of English state
  uoeSub: 'ads',
  adIdx: 0, adSub: false, adAns: {}, adMarked: new Set(), adFilterMarked: false,
  clIdx: 0, clSub: false, clAns: {}, clMarked: new Set(), clFilterMarked: false,
  arrSub: false, arrAns: {}, arrMarked: new Set(), arrFilterMarked: false,

  // Writing state
  wrSub: 'rewrite',
  rwStruct: 0, rwSub: false, rwAns: {}, rwMarked: new Set(), rwFilterMarked: false,
  wpIdx: 0,
  wpResults: {},           // per-prompt paragraph state: { submitted, picks, linkPick, errors, rated, historyId }
  wpTimerSec: 0,
  wpElapsedSec: 0,
  wpTimerRunning: false,
  wpTimerStarted: false,
  wpTimer: null,

  // Mock Exam state
  mock: null,
  mockId: null,
  mockStartedAt: null,
  mockDeadlineAt: null,
  mockDurationSec: 50 * 60,
  mockBlueprint: null,
  mockSub: false,
  mockAns: {},
  mockMarked: new Set(),
  mockFilterMarked: false,
  mockTimer: null,
  mockSec: 0,
  mockPlaysUsed: 0,
  mockSessionActive: false,
  mockWarned: { m10: false, m5: false, m1: false },
  mockLastReport: null,
  mockHistoryId: null,

  // Mistake Notebook filters
  mnSkill: 'All',
  mnUnit: 'All',
  mnType: 'All',
  mnStatus: 'active', // 'all' | 'active' | 'wrong' | 'unanswered' | 'understood'
  mnSearch: '',
  mnRetryId: null
};
