export function recalculateTotalScores(resultRecord) {
  const round2 = (n) => Math.round(n * 100) / 100;
  const objective = resultRecord.scores.objectiveTotal || 0;
  const essays = resultRecord.essayResults || [];

  const gradedEssays = essays.filter((e) => e.status === 'graded' && e.grading);
  const failedEssays = essays.filter((e) => e.status === 'failed');
  const pendingEssays = essays.filter((e) => e.status === 'pending' || e.status === 'grading');

  const allEssaysGraded = essays.length > 0 && gradedEssays.length === essays.length;
  const essayScore = round2(gradedEssays.reduce((sum, e) => sum + (e.grading.score || 0), 0));

  resultRecord.scores.essay = gradedEssays.length > 0 ? essayScore : allEssaysGraded ? 0 : null;
  resultRecord.scores.total = allEssaysGraded ? round2(objective + essayScore) : null;

  if (allEssaysGraded) {
    resultRecord.gradingStatus = 'completed';
  } else if (pendingEssays.length > 0) {
    resultRecord.gradingStatus = 'grading_essay';
  } else if (failedEssays.length > 0) {
    resultRecord.gradingStatus = 'essay_failed';
  } else {
    resultRecord.gradingStatus = 'pending_essay';
  }

  return resultRecord;
}
