import { normalizeShortAnswer, extractNumericPart } from '../core/utils.js';

function gradeShortAnswerMatch(studentRaw, question) {
  const normalizedStudent = normalizeShortAnswer(studentRaw);
  if (!normalizedStudent) return false;

  const accepted = Array.isArray(question.acceptedAnswers) && question.acceptedAnswers.length > 0
    ? question.acceptedAnswers
    : [question.answer];

  for (const ans of accepted) {
    if (normalizedStudent === normalizeShortAnswer(ans)) return true;
  }

  // So sánh giá trị số nếu học sinh chỉ nhập số (chấp nhận cả , và .)
  const studentNum = extractNumericPart(normalizedStudent);
  const targetNum = extractNumericPart(question.answer);
  if (studentNum && targetNum) {
    const sVal = Number(studentNum);
    const tVal = Number(targetNum);
    if (Number.isFinite(sVal) && Number.isFinite(tVal) && Math.abs(sVal - tVal) < 1e-9) {
      // Đảm bảo học sinh không gắn sai đơn vị khác hoàn toàn
      const remainder = normalizedStudent.slice(studentNum.length).trim();
      const targetUnit = normalizeShortAnswer(question.unit || '').replace(/\s+/g, '');
      const cleanRem = remainder.replace(/\s+/g, '');
      if (!cleanRem || cleanRem === targetUnit) return true;
    }
  }
  return false;
}

export function gradeObjectiveSections(session) {
  const mcSection = session.config.sections.find((s) => s.key === 'multipleChoice');
  const tfSection = session.config.sections.find((s) => s.key === 'trueFalse');
  const saSection = session.config.sections.find((s) => s.key === 'shortAnswer');

  const mcDetails = [];
  let mcScore = 0;
  for (const q of session.questions.multipleChoice) {
    const userAnswer = session.answers.multipleChoice[q.id] || null;
    const isCorrect = userAnswer === q.answer;
    const earned = isCorrect ? q.maxScore : 0;
    mcScore += earned;
    mcDetails.push({
      id: q.id,
      userAnswer,
      correctAnswer: q.answer,
      status: !userAnswer ? 'unanswered' : isCorrect ? 'correct' : 'wrong',
      score: earned,
      maxScore: q.maxScore,
    });
  }

  const tfRules = tfSection.scoringRules || { 0: 0, 1: 0.1, 2: 0.25, 3: 0.5, 4: 1.0 };
  const tfDetails = [];
  let tfScore = 0;
  for (const q of session.questions.trueFalse) {
    const userMap = session.answers.trueFalse[q.id] || {};
    let correctCount = 0;
    let answeredCount = 0;
    const itemResults = {};
    for (const item of q.items) {
      const userVal = typeof userMap[item.key] === 'boolean' ? userMap[item.key] : null;
      if (userVal !== null) answeredCount += 1;
      const ok = userVal === item.answer;
      if (ok) correctCount += 1;
      itemResults[item.key] = {
        userAnswer: userVal,
        correctAnswer: item.answer,
        isCorrect: ok,
      };
    }
    const earned = Number(tfRules[String(correctCount)] ?? 0);
    tfScore += earned;
    tfDetails.push({
      id: q.id,
      correctCount,
      answeredCount,
      itemResults,
      status: answeredCount === 0 ? 'unanswered' : correctCount === 4 ? 'correct' : 'wrong',
      score: earned,
      maxScore: tfSection.maxScorePerQuestion,
    });
  }

  const saDetails = [];
  let saScore = 0;
  for (const q of session.questions.shortAnswer) {
    const userAnswer = (session.answers.shortAnswer[q.id] || '').trim();
    const isCorrect = gradeShortAnswerMatch(userAnswer, q);
    const earned = isCorrect ? q.maxScore : 0;
    saScore += earned;
    saDetails.push({
      id: q.id,
      userAnswer: userAnswer || null,
      correctAnswer: q.answer,
      unit: q.unit || '',
      status: !userAnswer ? 'unanswered' : isCorrect ? 'correct' : 'wrong',
      score: earned,
      maxScore: q.maxScore,
    });
  }

  const round2 = (n) => Math.round(n * 100) / 100;

  return {
    scores: {
      multipleChoice: round2(mcScore),
      trueFalse: round2(tfScore),
      shortAnswer: round2(saScore),
      objectiveTotal: round2(mcScore + tfScore + saScore),
    },
    details: {
      multipleChoice: mcDetails,
      trueFalse: tfDetails,
      shortAnswer: saDetails,
    },
    maxScores: {
      multipleChoice: mcSection.maxScore,
      trueFalse: tfSection.maxScore,
      shortAnswer: saSection.maxScore,
      objectiveTotal: round2(mcSection.maxScore + tfSection.maxScore + saSection.maxScore),
    },
  };
}
