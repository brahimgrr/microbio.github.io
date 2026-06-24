(function uiModule(root) {
  function byId(id) {
    return document.getElementById(id);
  }

  const elements = {
    loadingCard: byId('loading-card'),
    questionCard: byId('question-card'),
    questionPosition: byId('question-position'),
    questionTitle: byId('question-title'),
    options: byId('options'),
    feedback: byId('feedback'),
    explanationText: byId('explanation-text'),
    palette: byId('palette'),
    filterCount: byId('filter-count'),
    searchInput: byId('search-input'),
    jumpInput: byId('jump-input'),
    jumpForm: byId('jump-form'),
    prevButton: byId('prev-button'),
    nextButton: byId('next-button'),
    resetButton: byId('reset-button'),
    incorrectReviewButton: byId('incorrect-review-button'),
    reviewSessionCard: byId('review-session-card'),
    reviewSessionTitle: byId('review-session-title'),
    reviewSessionSummary: byId('review-session-summary'),
    exitReviewButton: byId('exit-review-button'),
    submitButton: byId('submit-button'),
    examResults: byId('exam-results'),
    resultsContent: byId('results-content'),
    modeBadge: byId('mode-badge'),
    soundToggle: byId('sound-toggle'),
    modeInputs: [...document.querySelectorAll('input[name="mode"]')],
    stats: {
      total: byId('stat-total'),
      answered: byId('stat-answered'),
      correct: byId('stat-correct'),
      incorrect: byId('stat-incorrect'),
      accuracy: byId('stat-accuracy'),
    },
  };

  function setHidden(element, hidden) {
    element.classList.toggle('hidden', hidden);
  }

  function renderStats(stats, options = {}) {
    elements.stats.total.textContent = stats.total;
    elements.stats.answered.textContent = stats.answered;
    elements.stats.correct.textContent = stats.correct;
    elements.stats.incorrect.textContent = stats.incorrect;
    elements.stats.accuracy.textContent = `${stats.accuracy}%`;
    elements.incorrectReviewButton.disabled = !options.canStartWrongReview;
    elements.incorrectReviewButton.title = options.canStartWrongReview
      ? 'Practice only the questions you answered incorrectly.'
      : 'Answer some questions incorrectly in Practice mode to start a wrong-answer session.';
  }

  function answerStatus(question, answer, mode, examSubmitted) {
    if (!answer?.selected) return 'unanswered';
    if (mode === 'exam' && !examSubmitted) return 'answered';
    if (!question.correct) return 'unscored';
    return answer.isCorrect ? 'correct' : 'incorrect';
  }

  function renderPalette(questions, filteredQuestions, state) {
    const filteredIds = new Set(filteredQuestions.map((question) => question.id));
    elements.palette.innerHTML = '';

    questions.forEach((question) => {
      const answer = state.answers[question.id];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `palette-button ${answerStatus(question, answer, state.mode, state.examSubmitted)}`;
      button.textContent = question.id;
      button.dataset.questionId = question.id;
      button.disabled = !filteredIds.has(question.id);
      button.setAttribute('aria-label', `Question ${question.id}`);
      if (question.id === state.currentQuestionId) {
        button.classList.add('active');
        button.setAttribute('aria-current', 'true');
      }
      elements.palette.appendChild(button);
    });
  }

  function renderReviewSession(state, reviewStats) {
    const active = Boolean(state.reviewSession?.active);
    setHidden(elements.reviewSessionCard, !active);
    if (!active) return;

    const total = state.reviewSession.questionIds.length;
    const complete = total > 0 && reviewStats.answered === total;
    elements.reviewSessionTitle.textContent = complete
      ? 'Review complete'
      : `${total} previous wrong ${total === 1 ? 'question' : 'questions'}`;
    elements.reviewSessionSummary.textContent = complete
      ? 'You have answered every question in this wrong-answer session. Your original wrong-answer history is still preserved.'
      : `${reviewStats.answered} of ${total} answered in this session. Your original wrong-answer history is preserved.`;
  }

  function optionClass(question, answer, optionKey, state) {
    if (!answer?.selected) return '';
    const shouldReveal = state.mode === 'practice' || state.examSubmitted;
    if (!shouldReveal) return optionKey === answer.selected ? 'selected' : '';
    if (!question.correct) return optionKey === answer.selected ? 'selected unscored' : '';
    if (optionKey === question.correct) return 'correct';
    if (optionKey === answer.selected && answer.selected !== question.correct) return 'incorrect';
    return '';
  }

  function feedbackHtml(question, answer, state) {
    if (!answer?.selected) return '';
    if (state.mode === 'exam' && !state.examSubmitted) {
      return '<strong>Answer saved.</strong> Correction is hidden until submission.';
    }
    if (!question.correct) {
      return '<strong>Answer key unavailable.</strong> This question is saved but not scored.';
    }
    if (answer.isCorrect) {
      return '<strong>✓ Correct</strong>';
    }
    return `<strong>✗ Incorrect</strong><br>Correct answer: ${question.correct}`;
  }

  function renderQuestion(question, position, total, state) {
    setHidden(elements.loadingCard, true);
    setHidden(elements.questionCard, false);
    setHidden(elements.examResults, state.mode !== 'exam' || Boolean(state.reviewSession?.active));

    elements.questionPosition.textContent = `Question ${position + 1} of ${total} · #${question.id}`;
    elements.questionTitle.textContent = question.question;
    elements.modeBadge.textContent = state.reviewSession?.active ? 'Wrong Practice' : state.mode === 'exam' ? 'Exam' : 'Practice';
    elements.soundToggle.checked = state.soundEnabled !== false;
    elements.explanationText.textContent = question.explanation || 'No explanation available yet.';
    elements.prevButton.disabled = position === 0;
    elements.nextButton.disabled = position === total - 1;
    elements.modeInputs.forEach((input) => {
      input.checked = input.value === state.mode;
    });

    const answer = state.answers[question.id];
    elements.options.innerHTML = '';
    Object.entries(question.options).forEach(([key, value]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `option-card ${optionClass(question, answer, key, state)}`;
      button.dataset.option = key;
      button.setAttribute('aria-pressed', answer?.selected === key ? 'true' : 'false');
      button.innerHTML = `<span class="option-key">${key}</span><span>${value}</span>`;
      elements.options.appendChild(button);
    });

    const feedback = feedbackHtml(question, answer, state);
    elements.feedback.innerHTML = feedback;
    setHidden(elements.feedback, !feedback);
  }

  function renderFilterCount(filteredCount, totalCount, search) {
    elements.filterCount.textContent = search
      ? `${filteredCount} of ${totalCount} questions match`
      : `${totalCount} questions loaded`;
  }

  function renderResults(questions, state) {
    if (state.mode !== 'exam') return;
    elements.submitButton.disabled = state.examSubmitted;
    elements.submitButton.textContent = state.examSubmitted ? 'Exam Submitted' : 'Submit Exam';

    if (!state.examSubmitted) {
      elements.resultsContent.innerHTML = '<p class="muted">Submit the exam to reveal correction and missed questions.</p>';
      return;
    }

    const scored = questions.filter((question) => question.correct);
    const correct = scored.filter((question) => state.answers[question.id]?.isCorrect === true);
    const incorrect = scored.filter((question) => state.answers[question.id]?.isCorrect === false);
    const unanswered = scored.filter((question) => !state.answers[question.id]?.selected);
    const unscored = questions.filter((question) => !question.correct);
    const rows = [...incorrect, ...unanswered].map((question) => {
      const selected = state.answers[question.id]?.selected || 'No answer';
      return `<li><button type="button" data-question-id="${question.id}">Q${question.id}</button><span>Your answer: ${selected}</span><strong>Correct: ${question.correct}</strong></li>`;
    });

    elements.resultsContent.innerHTML = `
      <div class="score-line">
        <strong>${correct.length} / ${scored.length}</strong>
        <span>Scored questions correct</span>
      </div>
      <p class="muted">${unscored.length} questions have no answer key and were not scored.</p>
      <h3>Incorrect or unanswered</h3>
      ${rows.length ? `<ul class="missed-list">${rows.join('')}</ul>` : '<p>No missed scored questions.</p>'}
    `;
  }

  function showError(message) {
    elements.loadingCard.innerHTML = `<p class="error-text">${message}</p>`;
  }

  root.ExamUI = {
    elements,
    renderStats,
    renderPalette,
    renderReviewSession,
    renderQuestion,
    renderFilterCount,
    renderResults,
    showError,
  };
})(window);
