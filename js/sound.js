(function soundModule(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.ExamSound = api;
})(typeof window !== 'undefined' ? window : globalThis, function createSoundModule() {
  const WRONG_SOUND_SRC = 'source/fahhh_KcgAXfs.mp3';

  function normalizeSoundEnabled(state) {
    return state.soundEnabled !== false;
  }

  function shouldPlayWrongSound(state, isCorrect) {
    return normalizeSoundEnabled(state) && isCorrect === false;
  }

  function createWrongAnswerAudio() {
    if (typeof Audio === 'undefined') return null;
    const audio = new Audio(WRONG_SOUND_SRC);
    audio.preload = 'auto';
    return audio;
  }

  function playWrongSound(state, isCorrect, audio) {
    if (!shouldPlayWrongSound(state, isCorrect) || !audio) return;
    try {
      audio.currentTime = 0;
      const result = audio.play();
      if (result?.catch) result.catch(() => {});
    } catch (error) {
      // Browsers can reject audio playback. The quiz should keep moving.
    }
  }

  return {
    WRONG_SOUND_SRC,
    createWrongAnswerAudio,
    normalizeSoundEnabled,
    playWrongSound,
    shouldPlayWrongSound,
  };
});
