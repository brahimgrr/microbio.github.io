const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createWrongAnswerSession,
  getSessionAnswers,
  getSessionQuestionIds,
  isReviewSessionActive,
  recordSessionAnswer,
} = require('../js/session');

test('createWrongAnswerSession captures only previously incorrect questions', () => {
  const questions = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
  const answers = {
    1: { selected: 'A', isCorrect: true },
    2: { selected: 'B', isCorrect: false },
    3: { selected: 'C', isCorrect: false },
  };

  const session = createWrongAnswerSession(questions, answers);

  assert.deepEqual(session.questionIds, [2, 3]);
  assert.equal(session.currentQuestionId, 2);
  assert.deepEqual(session.answers, {});
});

test('recordSessionAnswer promotes a correct review answer into main practice answers', () => {
  const state = {
    answers: {
      2: { selected: 'B', isCorrect: false },
    },
    reviewSession: createWrongAnswerSession([{ id: 2 }], {
      2: { selected: 'B', isCorrect: false },
    }),
  };

  const nextState = recordSessionAnswer(state, 2, {
    selected: 'A',
    isCorrect: true,
    answeredAt: '2026-06-24T13:00:00.000Z',
  });

  assert.equal(nextState.answers[2].selected, 'A');
  assert.equal(nextState.answers[2].isCorrect, true);
  assert.equal(nextState.reviewSession.answers[2].selected, 'A');
  assert.equal(nextState.reviewSession.answers[2].isCorrect, true);
  assert.deepEqual(nextState.reviewSession.questionIds, []);
  assert.equal(nextState.reviewSession.active, false);
});

test('recordSessionAnswer keeps the main answer incorrect after an incorrect review answer', () => {
  const state = {
    answers: {
      2: { selected: 'B', isCorrect: false },
    },
    reviewSession: createWrongAnswerSession([{ id: 2 }], {
      2: { selected: 'B', isCorrect: false },
    }),
  };

  const nextState = recordSessionAnswer(state, 2, {
    selected: 'C',
    isCorrect: false,
    answeredAt: '2026-06-24T13:00:00.000Z',
  });

  assert.equal(nextState.answers[2].selected, 'B');
  assert.equal(nextState.answers[2].isCorrect, false);
  assert.equal(nextState.reviewSession.answers[2].selected, 'C');
  assert.equal(nextState.reviewSession.answers[2].isCorrect, false);
  assert.deepEqual(nextState.reviewSession.questionIds, [2]);
  assert.equal(nextState.reviewSession.active, true);
});

test('getSessionAnswers returns review answers only while review session is active', () => {
  const state = {
    answers: { 1: { selected: 'A', isCorrect: false } },
    reviewSession: {
      active: true,
      type: 'wrong',
      questionIds: [1],
      currentQuestionId: 1,
      answers: { 1: { selected: 'B', isCorrect: true } },
    },
  };

  assert.equal(isReviewSessionActive(state), true);
  assert.deepEqual(getSessionQuestionIds(state, [{ id: 1 }, { id: 2 }]), [1]);
  assert.deepEqual(getSessionAnswers(state), state.reviewSession.answers);
});
