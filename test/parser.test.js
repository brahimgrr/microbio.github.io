const test = require('node:test');
const assert = require('node:assert/strict');

const {
  parseQuestions,
  parseAnswerKey,
  mergeQuestionsWithAnswers,
  validateDataset,
} = require('../tools/pdf-parser');

test('parseQuestions extracts wrapped question and option text', () => {
  const text = `
1. Quale affermazione è corretta?
a) Prima opzione
   su due righe.
b) Seconda opzione.

2. Domanda successiva
continua qui?
a) Alfa.
b) Beta.
`;

  const questions = parseQuestions(text);

  assert.equal(questions.length, 2);
  assert.deepEqual(questions[0], {
    id: 1,
    question: 'Quale affermazione è corretta?',
    options: {
      A: 'Prima opzione su due righe.',
      B: 'Seconda opzione.',
    },
  });
  assert.equal(questions[1].question, 'Domanda successiva continua qui?');
});

test('parseQuestions ignores intro mentions of the answer key', () => {
  const text = `
Questions and answer options only. Correct answers are removed from the question section and placed in the
answer key at the end.

1. Visible question?
a) First.
b) Second.

Answer Key
Q Ans
1 B
`;

  const questions = parseQuestions(text);

  assert.equal(questions.length, 1);
  assert.equal(questions[0].id, 1);
  assert.equal(questions[0].question, 'Visible question?');
});

test('parseAnswerKey reads multi-column answer tables and blank entries', () => {
  const text = `
Answer Key
Q     Ans     Q     Ans
1      B     191     E
66     -     257     -
100    C     290     C
`;

  const answers = parseAnswerKey(text);

  assert.equal(answers.get(1), 'B');
  assert.equal(answers.get(191), 'E');
  assert.equal(answers.get(66), null);
  assert.equal(answers.get(257), null);
});

test('mergeQuestionsWithAnswers associates correct answers by question id', () => {
  const questions = parseQuestions(`
1. First?
a) One.
b) Two.
2. Second?
a) Three.
b) Four.
`);
  const answers = new Map([
    [1, 'B'],
    [2, 'A'],
  ]);

  const merged = mergeQuestionsWithAnswers(questions, answers);

  assert.deepEqual(
    merged.map((question) => question.correct),
    ['B', 'A'],
  );
});

test('validateDataset reports missing answers, duplicates, and orphan keys', () => {
  const questions = [
    { id: 1, question: 'One?', options: { A: 'A', B: 'B' }, correct: 'A' },
    { id: 1, question: 'Duplicate?', options: { A: 'A', B: 'B' }, correct: 'B' },
    { id: 2, question: 'Missing?', options: { A: 'A', B: 'B' }, correct: null },
  ];
  const report = validateDataset(questions, new Map([[1, 'A'], [2, null], [3, 'C']]));

  assert.deepEqual(report.duplicateQuestionIds, [1]);
  assert.deepEqual(report.missingAnswers, [2]);
  assert.deepEqual(report.orphanAnswerKeys, [3]);
  assert.equal(report.valid, false);
});
