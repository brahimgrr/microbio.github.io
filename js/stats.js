(function statsModule(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.ExamStats = api;
})(typeof window !== 'undefined' ? window : globalThis, function createStatsModule() {
  function calculateStats(questions, answers) {
    const total = questions.length;
    const answered = questions.filter((question) => Boolean(answers[question.id]?.selected)).length;
    const correct = questions.filter((question) => answers[question.id]?.isCorrect === true).length;
    const incorrect = questions.filter((question) => answers[question.id]?.isCorrect === false).length;
    const scored = correct + incorrect;
    const accuracy = scored === 0 ? 0 : Math.round((correct / scored) * 100);

    return {
      total,
      answered,
      correct,
      incorrect,
      accuracy,
    };
  }

  return {
    calculateStats,
  };
});
