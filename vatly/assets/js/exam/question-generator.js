import { shuffleArray, generateExamCode, generateId } from '../core/utils.js';

function isValidMultipleChoice(q) {
  return Boolean(q?.id && q?.question && q?.options && q?.answer && q.options[q.answer]);
}

function isValidTrueFalse(q) {
  return Boolean(q?.id && q?.context && Array.isArray(q?.items) && q.items.length === 4 && q.items.every((it) => typeof it.answer === 'boolean'));
}

function isValidShortAnswer(q) {
  return Boolean(q?.id && q?.question && q?.answer !== undefined && q?.answer !== null && String(q.answer).trim() !== '');
}

function isValidEssay(q) {
  return Boolean(q?.id && q?.question && q?.referenceSolution && Array.isArray(q?.rubric) && q.rubric.length > 0);
}

/**
 * Chọn đúng targetCount câu Phần III mà không tách rời các câu dùng chung dữ kiện (groupId).
 */
function pickShortAnswerWithGroups(pool, targetCount) {
  const validPool = pool.filter(isValidShortAnswer);
  if (validPool.length < targetCount) {
    throw new Error(`Ngân hàng câu trả lời ngắn không đủ (${validPool.length}/${targetCount} câu hợp lệ).`);
  }

  const groupMap = new Map();
  const units = [];

  for (const q of validPool) {
    if (q.groupId) {
      if (!groupMap.has(q.groupId)) {
        const list = [];
        groupMap.set(q.groupId, list);
        units.push({ isGroup: true, groupId: q.groupId, items: list });
      }
      groupMap.get(q.groupId).push(q);
    } else {
      units.push({ isGroup: false, items: [q] });
    }
  }

  const shuffledUnits = shuffleArray(units);

  // Backtracking tìm tổ hợp unit có tổng đúng bằng targetCount
  function findCombo(index, remaining, chosen) {
    if (remaining === 0) return chosen;
    if (remaining < 0 || index >= shuffledUnits.length) return null;

    const unit = shuffledUnits[index];
    if (unit.items.length <= remaining) {
      chosen.push(unit);
      const found = findCombo(index + 1, remaining - unit.items.length, chosen);
      if (found) return found;
      chosen.pop();
    }
    return findCombo(index + 1, remaining, chosen);
  }

  const selectedUnits = findCombo(0, targetCount, []);
  if (!selectedUnits) {
    throw new Error(`Không thể chọn tổ hợp đúng ${targetCount} câu trả lời ngắn mà vẫn giữ nguyên các nhóm dữ kiện.`);
  }

  // Giữ thứ tự trong từng nhóm, chỉ trộn thứ tự giữa các nhóm/câu lẻ
  const flattened = [];
  for (const unit of shuffleArray(selectedUnits)) {
    for (const q of unit.items) {
      flattened.push(structuredClone(q));
    }
  }
  return flattened;
}

function randomizeMcOptions(question) {
  const cloned = structuredClone(question);
  if (cloned.allowShuffleOptions === false) {
    return cloned;
  }
  const originalKeys = ['A', 'B', 'C', 'D'];
  const entries = originalKeys.map((key) => ({
    oldKey: key,
    text: cloned.options[key],
  }));
  const shuffled = shuffleArray(entries);
  const newOptions = {};
  let newAnswer = cloned.answer;

  shuffled.forEach((entry, idx) => {
    const newKey = originalKeys[idx];
    newOptions[newKey] = entry.text;
    if (entry.oldKey === cloned.answer) {
      newAnswer = newKey;
    }
  });

  cloned.options = newOptions;
  cloned.answer = newAnswer;
  return cloned;
}

export function generateExamSession(config, bank) {
  const mcSection = config.sections.find((s) => s.key === 'multipleChoice');
  const tfSection = config.sections.find((s) => s.key === 'trueFalse');
  const saSection = config.sections.find((s) => s.key === 'shortAnswer');
  const esSection = config.sections.find((s) => s.key === 'essay');

  const validMc = (bank.multipleChoice || []).filter(isValidMultipleChoice);
  const validTf = (bank.trueFalse || []).filter(isValidTrueFalse);
  const validEs = (bank.essay || []).filter(isValidEssay);

  if (validMc.length < mcSection.questionCount) {
    throw new Error(`Ngân hàng Phần I không đủ câu hỏi (${validMc.length}/${mcSection.questionCount}).`);
  }
  if (validTf.length < tfSection.questionCount) {
    throw new Error(`Ngân hàng Phần II không đủ câu hỏi (${validTf.length}/${tfSection.questionCount}).`);
  }
  if (validEs.length < esSection.questionCount) {
    throw new Error(`Ngân hàng Phần IV không đủ câu hỏi (${validEs.length}/${esSection.questionCount}).`);
  }

  const mcQuestions = shuffleArray(validMc)
    .slice(0, mcSection.questionCount)
    .map((q) => (mcSection.shuffleOptions ? randomizeMcOptions(q) : structuredClone(q)));

  const tfQuestions = shuffleArray(validTf)
    .slice(0, tfSection.questionCount)
    .map((q) => structuredClone(q));

  const saQuestions = pickShortAnswerWithGroups(bank.shortAnswer || [], saSection.questionCount);

  const esQuestions = shuffleArray(validEs)
    .slice(0, esSection.questionCount)
    .map((q) => structuredClone(q));

  const startedAt = Date.now();
  const durationSeconds = config.durationSeconds || 2700;

  return {
    sessionId: generateId('exam'),
    examCode: generateExamCode(config.codePrefix || 'PHY10-'),
    config,
    startedAt,
    expiresAt: startedAt + durationSeconds * 1000,
    durationSeconds,
    status: 'in_progress',
    currentSectionKey: 'multipleChoice',
    currentIndex: 0,
    questions: {
      multipleChoice: mcQuestions,
      trueFalse: tfQuestions,
      shortAnswer: saQuestions,
      essay: esQuestions,
    },
    answers: {
      multipleChoice: {},
      trueFalse: {},
      shortAnswer: {},
      essay: {},
    },
    flags: {},
  };
}
