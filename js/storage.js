(function storageModule(root) {
  const STORAGE_KEY = 'mcq-exam-simulator-state-v1';

  function defaultState() {
    return {
      currentQuestionId: 1,
      mode: 'practice',
      answers: {},
      examSubmitted: false,
      reviewSession: null,
      soundEnabled: false,
      search: '',
    };
  }

  function loadState() {
    try {
      const raw = root.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return {
        ...defaultState(),
        ...JSON.parse(raw),
      };
    } catch (error) {
      console.warn('Unable to load saved progress.', error);
      return defaultState();
    }
  }

  function saveState(state) {
    try {
      root.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn('Unable to save progress.', error);
    }
  }

  function clearState() {
    try {
      root.localStorage?.removeItem(STORAGE_KEY);
    } catch (error) {
      console.warn('Unable to clear progress.', error);
    }
  }

  root.ExamStorage = {
    loadState,
    saveState,
    clearState,
    defaultState,
  };
})(window);
