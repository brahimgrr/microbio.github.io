(function appModule(root) {
  const { ExamSound, ExamStorage, ExamStats, ExamSession, ExamUI } = root;
  let questions = [];
  let state = ExamStorage.loadState();
  const wrongAnswerAudio = ExamSound.createWrongAnswerAudio();

  function normalize(value) {
    return String(value || '').toLowerCase();
  }

  function questionMatches(question, search) {
    if (!search) return true;
    const haystack = [
      question.id,
      question.question,
      ...Object.values(question.options),
    ].map(normalize).join(' ');
    return haystack.includes(normalize(search).trim());
  }

  function filteredQuestions() {
    const sessionIds = new Set(ExamSession.getSessionQuestionIds(state, questions));
    return questions.filter((question) => sessionIds.has(question.id) && questionMatches(question, state.search));
  }

  function sessionQuestions() {
    const sessionIds = new Set(ExamSession.getSessionQuestionIds(state, questions));
    return questions.filter((question) => sessionIds.has(question.id));
  }

  function currentQuestion(list = filteredQuestions()) {
    return list.find((question) => question.id === activeCurrentQuestionId()) || list[0] || null;
  }

  function activeCurrentQuestionId() {
    return ExamSession.isReviewSessionActive(state)
      ? state.reviewSession.currentQuestionId
      : state.currentQuestionId;
  }

  function gradeAnswer(question, selected) {
    if (!question.correct) return null;
    return selected === question.correct;
  }

  function gradeExistingAnswers() {
    state.answers = Object.fromEntries(
      Object.entries(state.answers).map(([id, answer]) => {
        const question = questions.find((item) => item.id === Number(id));
        return [
          id,
          {
            ...answer,
            isCorrect: question ? gradeAnswer(question, answer.selected) : null,
          },
        ];
      }),
    );
  }

  function displayAnswersForStats() {
    if (ExamSession.isReviewSessionActive(state)) return state.reviewSession.answers;
    if (state.mode !== 'exam' || state.examSubmitted) return state.answers;
    return Object.fromEntries(
      Object.entries(state.answers).map(([id, answer]) => [
        id,
        {
          ...answer,
          isCorrect: null,
        },
      ]),
    );
  }

  function saveAndRender() {
    const list = filteredQuestions();
    if (list.length > 0 && !list.some((question) => question.id === activeCurrentQuestionId())) {
      state = ExamSession.updateSessionCurrentQuestion(state, list[0].id);
    }

    const question = currentQuestion(list);
    const activeQuestions = ExamSession.isReviewSessionActive(state) ? sessionQuestions() : questions;
    const stats = ExamStats.calculateStats(activeQuestions, displayAnswersForStats());
    const normalStats = ExamStats.calculateStats(questions, state.answers);
    const canStartWrongReview =
      state.mode === 'practice' &&
      !ExamSession.isReviewSessionActive(state) &&
      normalStats.incorrect > 0;
    const uiState = {
      ...state,
      answers: ExamSession.getSessionAnswers(state),
      currentQuestionId: activeCurrentQuestionId(),
    };

    ExamUI.renderStats(stats, { canStartWrongReview });
    ExamUI.renderFilterCount(list.length, activeQuestions.length, state.search);
    ExamUI.renderPalette(activeQuestions, list, uiState);
    ExamUI.renderReviewSession(state, stats);
    ExamUI.renderResults(questions, state);
    ExamUI.elements.searchInput.value = state.search;

    if (!question) {
      ExamUI.elements.questionCard.classList.add('hidden');
      ExamUI.elements.loadingCard.classList.remove('hidden');
      ExamUI.elements.loadingCard.innerHTML = '<p class="muted">No matching questions.</p>';
    } else {
      const position = list.findIndex((item) => item.id === question.id);
      ExamUI.renderQuestion(question, position, list.length, uiState);
    }

    ExamStorage.saveState(state);
  }

  function selectAnswer(optionKey) {
    const question = currentQuestion();
    if (!question) return;
    const shouldGrade = state.mode === 'practice' || state.examSubmitted;
    const isCorrect = shouldGrade ? gradeAnswer(question, optionKey) : null;
    state = ExamSession.recordSessionAnswer(state, question.id, {
      selected: optionKey,
      isCorrect,
      answeredAt: new Date().toISOString(),
    });
    ExamSound.playWrongSound(state, isCorrect, wrongAnswerAudio);
    saveAndRender();
  }

  function move(delta) {
    const list = filteredQuestions();
    const index = list.findIndex((question) => question.id === activeCurrentQuestionId());
    const next = list[index + delta];
    if (next) {
      state = ExamSession.updateSessionCurrentQuestion(state, next.id);
      saveAndRender();
    }
  }

  function jumpToQuestion(id, clearSearch = false) {
    const question = questions.find((item) => item.id === id);
    if (!question) return;
    if (ExamSession.isReviewSessionActive(state) && !state.reviewSession.questionIds.includes(question.id)) return;
    state = ExamSession.updateSessionCurrentQuestion(state, question.id);
    if (clearSearch) state.search = '';
    saveAndRender();
  }

  function startWrongAnswerReview() {
    if (state.mode !== 'practice' || ExamSession.isReviewSessionActive(state)) return;
    const reviewSession = ExamSession.createWrongAnswerSession(questions, state.answers);
    if (!reviewSession.active) return;
    state = {
      ...state,
      reviewSession,
      search: '',
    };
    saveAndRender();
  }

  function exitWrongAnswerReview() {
    if (!ExamSession.isReviewSessionActive(state)) return;
    state = ExamSession.endReviewSession(state);
    saveAndRender();
  }

  function submitExam() {
    state.examSubmitted = true;
    gradeExistingAnswers();
    saveAndRender();
  }

  function switchMode(mode) {
    state.mode = mode;
    state.examSubmitted = false;
    state.reviewSession = null;
    if (mode === 'practice') {
      gradeExistingAnswers();
    } else {
      state.answers = Object.fromEntries(
        Object.entries(state.answers).map(([id, answer]) => [
          id,
          {
            ...answer,
            isCorrect: null,
          },
        ]),
      );
    }
    saveAndRender();
  }

  function resetProgress() {
    if (!confirm('Reset all saved answers and progress?')) return;
    ExamStorage.clearState();
    state = ExamStorage.defaultState();
    saveAndRender();
  }

  function bindEvents() {
    ExamUI.elements.options.addEventListener('click', (event) => {
      const option = event.target.closest('[data-option]');
      if (option) selectAnswer(option.dataset.option);
    });

    ExamUI.elements.palette.addEventListener('click', (event) => {
      const button = event.target.closest('[data-question-id]');
      if (button && !button.disabled) jumpToQuestion(Number(button.dataset.questionId));
    });

    ExamUI.elements.resultsContent.addEventListener('click', (event) => {
      const button = event.target.closest('[data-question-id]');
      if (button) jumpToQuestion(Number(button.dataset.questionId), true);
    });

    ExamUI.elements.prevButton.addEventListener('click', () => move(-1));
    ExamUI.elements.nextButton.addEventListener('click', () => move(1));
    ExamUI.elements.submitButton.addEventListener('click', submitExam);
    ExamUI.elements.resetButton.addEventListener('click', resetProgress);
    ExamUI.elements.incorrectReviewButton.addEventListener('click', startWrongAnswerReview);
    ExamUI.elements.exitReviewButton.addEventListener('click', exitWrongAnswerReview);

    ExamUI.elements.searchInput.addEventListener('input', (event) => {
      state.search = event.target.value;
      saveAndRender();
    });

    ExamUI.elements.jumpForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const id = Number(ExamUI.elements.jumpInput.value);
      if (Number.isInteger(id)) jumpToQuestion(id, true);
      ExamUI.elements.jumpInput.value = '';
    });

    ExamUI.elements.modeInputs.forEach((input) => {
      input.addEventListener('change', (event) => switchMode(event.target.value));
    });

    ExamUI.elements.soundToggle.addEventListener('change', (event) => {
      state.soundEnabled = event.target.checked;
      saveAndRender();
    });

    document.addEventListener('keydown', (event) => {
      if (event.target.matches('input, textarea')) return;
      if (event.key === 'ArrowLeft') move(-1);
      if (event.key === 'ArrowRight') move(1);
    });
  }

  async function init() {
    bindEvents();
    try {
      const response = await fetch('data/questions.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      questions = await response.json();
      if (!Array.isArray(questions) || questions.length === 0) {
        throw new Error('Question dataset is empty.');
      }
      const firstQuestion = questions[0];
      if (!questions.some((question) => question.id === state.currentQuestionId)) {
        state.currentQuestionId = firstQuestion.id;
      }
      saveAndRender();
    } catch (error) {
      ExamUI.showError(`Unable to load questions.json. Start a local static server or deploy to GitHub Pages. Details: ${error.message}`);
    }
  }

  init();
})(window);
