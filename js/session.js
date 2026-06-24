(function sessionModule(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.ExamSession = api;
})(typeof window !== 'undefined' ? window : globalThis, function createSessionModule() {
  function isReviewSessionActive(state) {
    return Boolean(state.reviewSession?.active && state.reviewSession.questionIds?.length);
  }

  function createWrongAnswerSession(questions, answers) {
    const questionIds = questions
      .filter((question) => answers[question.id]?.isCorrect === false)
      .map((question) => question.id);

    return {
      active: questionIds.length > 0,
      type: 'wrong',
      questionIds,
      currentQuestionId: questionIds[0] || null,
      answers: {},
      createdAt: new Date().toISOString(),
    };
  }

  function getSessionQuestionIds(state, questions) {
    if (isReviewSessionActive(state)) return [...state.reviewSession.questionIds];
    return questions.map((question) => question.id);
  }

  function getSessionAnswers(state) {
    return isReviewSessionActive(state) ? state.reviewSession.answers : state.answers;
  }

  function recordSessionAnswer(state, questionId, answer) {
    if (!isReviewSessionActive(state)) {
      return {
        ...state,
        answers: {
          ...state.answers,
          [questionId]: answer,
        },
      };
    }

    const mainAnswers = answer.isCorrect === true
      ? {
          ...state.answers,
          [questionId]: answer,
        }
      : state.answers;
    const questionIds = answer.isCorrect === true
      ? state.reviewSession.questionIds.filter((id) => id !== questionId)
      : state.reviewSession.questionIds;
    const currentQuestionId = questionIds.includes(state.reviewSession.currentQuestionId)
      ? state.reviewSession.currentQuestionId
      : questionIds[0] || null;

    return {
      ...state,
      answers: mainAnswers,
      reviewSession: {
        ...state.reviewSession,
        active: questionIds.length > 0,
        questionIds,
        currentQuestionId,
        answers: {
          ...state.reviewSession.answers,
          [questionId]: answer,
        },
      },
    };
  }

  function updateSessionCurrentQuestion(state, questionId) {
    if (!isReviewSessionActive(state)) {
      return {
        ...state,
        currentQuestionId: questionId,
      };
    }

    return {
      ...state,
      reviewSession: {
        ...state.reviewSession,
        currentQuestionId: questionId,
      },
    };
  }

  function endReviewSession(state) {
    return {
      ...state,
      currentQuestionId: state.reviewSession?.currentQuestionId || state.currentQuestionId,
      reviewSession: null,
    };
  }

  return {
    createWrongAnswerSession,
    endReviewSession,
    getSessionAnswers,
    getSessionQuestionIds,
    isReviewSessionActive,
    recordSessionAnswer,
    updateSessionCurrentQuestion,
  };
});
