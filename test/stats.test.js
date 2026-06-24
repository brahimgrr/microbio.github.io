const test = require('node:test');
const assert = require('node:assert/strict');

const { calculateStats } = require('../js/stats');

test('calculateStats counts answered, correct, incorrect, and accuracy', () => {
  const questions = [
    { id: 1, correct: 'A' },
    { id: 2, correct: 'B' },
    { id: 3, correct: null },
  ];
  const answers = {
    1: { selected: 'A', isCorrect: true },
    2: { selected: 'C', isCorrect: false },
    3: { selected: 'B', isCorrect: null },
  };

  assert.deepEqual(calculateStats(questions, answers), {
    total: 3,
    answered: 3,
    correct: 1,
    incorrect: 1,
    accuracy: 50,
  });
});

test('calculateStats returns zero accuracy when no answer can be scored', () => {
  assert.equal(calculateStats([{ id: 1, correct: 'A' }], {}).accuracy, 0);
});
