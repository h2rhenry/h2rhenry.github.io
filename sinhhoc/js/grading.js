/**
 * grading.js — Strict grading engine & optional Web Audio feedback
 * Rules:
 *  - Multiple Choice: exact match -> 0.25đ (0đ if wrong/blank)
 *  - Short Answer: normalized whitespace/case match against accepted_answers -> 0.25đ
 *  - True / False: GDPT 2018 tiered scoring per question (1.0đ max):
 *      1 đúng = 0.10đ | 2 đúng = 0.25đ | 3 đúng = 0.50đ | 4 đúng = 1.00đ
 */
const BioGrading = (() => {
  const TF_TIERS = { 0: 0, 1: 0.1, 2: 0.25, 3: 0.5, 4: 1.0 };

  function normalizeShortAnswer(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .trim()
      .toLowerCase()
      .replace(/[()]/g, "")
      .replace(/\s+/g, " ")
      .replace(/\s*,\s*/g, ",")
      .replace(/\.+$/g, "");
  }

  function gradeMultipleChoice(question, userAnswer) {
    const answered = userAnswer !== null && userAnswer !== undefined && userAnswer !== "";
    const isCorrect = answered && userAnswer === question.correct_answer;
    const maxScore = question.max_score ?? 0.25;
    return {
      questionId: question.id,
      type: "multiple_choice",
      answered,
      isCorrect,
      isFullCorrect: isCorrect,
      score: isCorrect ? maxScore : 0,
      maxScore,
      correctDisplay: question.correct_answer,
      userAnswer: answered ? userAnswer : null
    };
  }

  function gradeShortAnswer(question, userAnswer) {
    const raw = userAnswer !== null && userAnswer !== undefined ? String(userAnswer).trim() : "";
    const answered = raw.length > 0;
    const normUser = normalizeShortAnswer(raw);
    const accepted = Array.isArray(question.accepted_answers) && question.accepted_answers.length
      ? question.accepted_answers
      : [question.correct_answer];
    const normAccepted = accepted.map(normalizeShortAnswer);
    const isCorrect = answered && normAccepted.includes(normUser);
    const maxScore = question.max_score ?? 0.25;
    return {
      questionId: question.id,
      type: "short_answer",
      answered,
      isCorrect,
      isFullCorrect: isCorrect,
      score: isCorrect ? maxScore : 0,
      maxScore,
      correctDisplay: accepted.slice(0, 2).join(" hoặc "),
      userAnswer: answered ? raw : null
    };
  }

  function gradeTrueFalse(question, userAnswerObj) {
    const map = userAnswerObj && typeof userAnswerObj === "object" ? userAnswerObj : {};
    const stmts = question.statements || [];
    let correctCount = 0;
    let answeredCount = 0;

    const details = stmts.map((s) => {
      const hasAns = typeof map[s.key] === "boolean";
      if (hasAns) answeredCount += 1;
      const isMatch = hasAns && map[s.key] === s.correct_answer;
      if (isMatch) correctCount += 1;
      return {
        key: s.key,
        userAnswer: hasAns ? map[s.key] : null,
        correctAnswer: s.correct_answer,
        isCorrect: isMatch,
        explanation: s.explanation || ""
      };
    });

    const maxScore = question.max_score ?? 1.0;
    const score = TF_TIERS[correctCount] ?? 0;
    const isFullCorrect = correctCount === stmts.length && stmts.length > 0;

    return {
      questionId: question.id,
      type: "true_false",
      answered: answeredCount > 0,
      answeredAll: answeredCount === stmts.length,
      answeredCount,
      correctCount,
      totalStatements: stmts.length,
      isCorrect: isFullCorrect,
      isFullCorrect,
      score,
      maxScore,
      details,
      userAnswer: map
    };
  }


  function stripVietnamese(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9\s\-–μ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function gradeEssay(question, userAnswer) {
    const raw = userAnswer !== null && userAnswer !== undefined ? String(userAnswer).trim() : "";
    const answered = raw.length > 0;
    const norm = stripVietnamese(raw);
    const items = question.rubric_items || [];
    let score = 0;
    let hitCount = 0;

    const rubricResults = items.map((item) => {
      const kws = (item.keywords || []).map(stripVietnamese);
      const matchedKws = kws.filter((kw) => kw && norm.includes(kw));
      const hit = answered && matchedKws.length >= (item.min_hits || 1);
      if (hit) {
        score += item.weight || 0;
        hitCount += 1;
      }
      return {
        id: item.id,
        label: item.label,
        weight: item.weight || 0,
        hit,
        matchedCount: matchedKws.length,
        minHits: item.min_hits || 1
      };
    });

    const maxScore = question.max_score ?? 1.0;
    const finalScore = Math.min(maxScore, Math.round(score * 100) / 100);
    const pct = maxScore > 0 ? Math.round((finalScore / maxScore) * 100) : 0;
    const isFullCorrect = hitCount === items.length && items.length > 0;

    return {
      questionId: question.id,
      type: "essay",
      answered,
      isCorrect: pct >= 70,
      isFullCorrect,
      score: finalScore,
      maxScore,
      pct,
      hitCount,
      totalRubric: items.length,
      rubricResults,
      userAnswer: answered ? raw : null
    };
  }

  function gradeQuestion(question, userAnswer) {
    if (question.type === "multiple_choice") return gradeMultipleChoice(question, userAnswer);
    if (question.type === "short_answer") return gradeShortAnswer(question, userAnswer);
    if (question.type === "true_false") return gradeTrueFalse(question, userAnswer);
    if (question.type === "essay") return gradeEssay(question, userAnswer);
    throw new Error(`Unsupported question type: ${question.type}`);
  }

  function gradeExam(examQuestions, answersMap) {
    const results = [];
    const sectionScores = {
      multiple_choice: { score: 0, maxScore: 0, correct: 0, total: 0 },
      true_false: { score: 0, maxScore: 0, correct: 0, total: 0, subCorrect: 0, subTotal: 0 },
      short_answer: { score: 0, maxScore: 0, correct: 0, total: 0 }
    };
    let totalScore = 0;
    let maxScore = 0;
    let correctQuestions = 0;
    let wrongQuestions = 0;
    let blankQuestions = 0;

    examQuestions.forEach((q) => {
      const res = gradeQuestion(q, answersMap[q.id]);
      results.push(res);
      totalScore += res.score;
      maxScore += res.maxScore;

      const sec = sectionScores[q.type];
      sec.score += res.score;
      sec.maxScore += res.maxScore;
      sec.total += 1;
      if (res.isFullCorrect) sec.correct += 1;
      if (q.type === "true_false") {
        sec.subCorrect += res.correctCount;
        sec.subTotal += res.totalStatements;
      }

      if (!res.answered) blankQuestions += 1;
      else if (res.isFullCorrect) correctQuestions += 1;
      else wrongQuestions += 1;
    });

    // Avoid floating-point drift (round strictly to 2 decimals)
    const r2 = (n) => Math.round(n * 100) / 100;
    totalScore = r2(totalScore);
    maxScore = r2(maxScore);
    Object.values(sectionScores).forEach((s) => {
      s.score = r2(s.score);
      s.maxScore = r2(s.maxScore);
    });

    return {
      totalScore,
      maxScore,
      accuracy: maxScore > 0 ? Math.round((totalScore / maxScore) * 1000) / 10 : 0,
      summary: {
        totalQuestions: examQuestions.length,
        correctQuestions,
        wrongQuestions,
        blankQuestions
      },
      sectionScores,
      results
    };
  }

  // Soft Web Audio sound synthesizer (zero external mp3 failures!)
  let audioCtx = null;
  function getCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
  }

  function playTone(kind) {
    try {
      const settings = BioStorage.load().settings;
      if (!settings.soundEnabled) return;
      const ctx = getCtx();
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (kind === "select") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
      } else if (kind === "correct") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (kind === "wrong") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(195, now + 0.18);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (kind === "finish") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.48);
      }
    } catch {
      // Ignore audio errors silently
    }
  }

  return {
    TF_TIERS,
    normalizeShortAnswer,
    gradeMultipleChoice,
    gradeShortAnswer,
    gradeTrueFalse,
    gradeEssay,
    stripVietnamese,
    gradeQuestion,
    gradeExam,
    playTone
  };
})();
