import { DATA_PATHS } from '../core/constants.js';
import { fetchJson } from '../core/utils.js';
import { generateExamSession } from './question-generator.js';
import { saveActiveExam, getActiveExam, clearActiveExam } from '../services/storage-service.js';

export async function loadExamData() {
  const [config, multipleChoice, trueFalse, shortAnswer, essay] = await Promise.all([
    fetchJson(DATA_PATHS.CONFIG),
    fetchJson(DATA_PATHS.MULTIPLE_CHOICE),
    fetchJson(DATA_PATHS.TRUE_FALSE),
    fetchJson(DATA_PATHS.SHORT_ANSWER),
    fetchJson(DATA_PATHS.ESSAY),
  ]);

  return {
    config,
    bank: { multipleChoice, trueFalse, shortAnswer, essay },
  };
}

export async function createOrResumeExam(forceNew = false) {
  if (!forceNew) {
    const existing = await getActiveExam();
    if (existing && existing.status === 'in_progress') {
      return { session: existing, resumed: true };
    }
  }
  const { config, bank } = await loadExamData();
  const session = generateExamSession(config, bank);
  await saveActiveExam(session);
  return { session, resumed: false };
}

export async function persistSession(session) {
  return saveActiveExam(session);
}

export async function discardActiveExam() {
  return clearActiveExam();
}
