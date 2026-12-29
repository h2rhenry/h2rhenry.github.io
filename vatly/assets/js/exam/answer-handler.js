export function isQuestionAnswered(session, sectionKey, question) {
  const bucket = session.answers?.[sectionKey] || {};
  const val = bucket[question.id];
  if (sectionKey === 'multipleChoice') {
    return typeof val === 'string' && val.length > 0;
  }
  if (sectionKey === 'trueFalse') {
    if (!val || typeof val !== 'object') return false;
    return question.items.every((it) => typeof val[it.key] === 'boolean');
  }
  if (sectionKey === 'shortAnswer') {
    return typeof val === 'string' && val.trim().length > 0;
  }
  if (sectionKey === 'essay') {
    if (!val || typeof val !== 'object') return false;
    const hasText = typeof val.text === 'string' && val.text.trim().length > 0;
    const hasImages = Array.isArray(val.images) && val.images.length > 0;
    return hasText || hasImages;
  }
  return false;
}

export function setMultipleChoiceAnswer(session, questionId, optionKey) {
  session.answers.multipleChoice[questionId] = optionKey;
}

export function setTrueFalseAnswer(session, questionId, itemKey, boolValue) {
  if (!session.answers.trueFalse[questionId]) {
    session.answers.trueFalse[questionId] = {};
  }
  session.answers.trueFalse[questionId][itemKey] = boolValue;
}

export function setShortAnswer(session, questionId, text) {
  session.answers.shortAnswer[questionId] = text;
}

export function setEssayText(session, questionId, text) {
  if (!session.answers.essay[questionId]) {
    session.answers.essay[questionId] = { text: '', images: [] };
  }
  session.answers.essay[questionId].text = text;
}

export function addEssayImage(session, questionId, imageObj) {
  if (!session.answers.essay[questionId]) {
    session.answers.essay[questionId] = { text: '', images: [] };
  }
  session.answers.essay[questionId].images.push(imageObj);
}

export function removeEssayImage(session, questionId, imageId) {
  const entry = session.answers.essay[questionId];
  if (!entry || !Array.isArray(entry.images)) return;
  entry.images = entry.images.filter((img) => img.id !== imageId);
}

export function toggleFlag(session, questionId) {
  if (session.flags[questionId]) {
    delete session.flags[questionId];
  } else {
    session.flags[questionId] = true;
  }
}
