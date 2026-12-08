/**
 * MathApp — Main Game State Machine & Event Controller
 * Supports Endless Progressive (until mistake/timeout, Easy -> Expert+) and Fixed modes.
 */
(() => {
  const DEFAULT_THINKING_SEC = 5;
  const POINTS_PER_CORRECT = 10;

  const state = {
    phase: 'MENU', // 'MENU' | 'PLAYING' | 'PAUSED' | 'FEEDBACK' | 'RESULTS'
    config: {
      playerName: '',
      operation: 'addition',
      difficulty: 'progressive',
      questionCount: 'endless', // 'endless' | 10 | 20 | 30 | 50
      thinkingTimeSec: DEFAULT_THINKING_SEC,
    },
    questionTimeMs: DEFAULT_THINKING_SEC * 1000,
    isEndless: true,
    questions: [],
    mixedBag: [],
    questionHistory: {
      seenKeys: new Set(),
      seenCanonical: new Set(),
      recentTexts: [],
    },
    currentQuestion: null,
    currentIndex: 0,
    correctCount: 0,
    wrongCount: 0,
    score: 0,
    currentStreak: 0,
    maxStreak: 0,
    totalAnswerTimeMs: 0,
    questionLog: [],
    currentTierKey: 'easy',
    highestTierLabel: 'Easy (1–10)',
    reachedExpertInProgressive: false,
    // Timer tracking
    questionStartPerf: 0,
    elapsedBeforePauseMs: 0,
    lastSecondDisplayed: DEFAULT_THINKING_SEC,
    rafId: null,
    feedbackTimeoutId: null,
    leaderboardFilter: 'all',
  };

  /* ---------- DOM References ---------- */
  const els = {
    setupForm: document.getElementById('game-setup-form'),
    playerNameInput: document.getElementById('player-name-input'),
    nameError: document.getElementById('name-error'),
    questionCountSelect: document.getElementById('question-count-select'),
    thinkingTimeSelect: document.getElementById('thinking-time-select'),
    questionExpression: document.getElementById('question-expression'),
    answerForm: document.getElementById('answer-form'),
    answerInput: document.getElementById('answer-input'),
    submitAnswerBtn: document.getElementById('submit-answer-btn'),
    gamePlayerMeta: document.getElementById('game-player-meta'),
    pauseOverlay: document.getElementById('pause-overlay'),
  };

  /* ---------- Initialization ---------- */
  function init() {
    window.MathUI.initFloatingBackground();

    const prefs = window.MathStorage.getPreferences();
    window.MathUI.applyTheme(prefs.theme);
    window.MathAudio.setMuted(prefs.muted);
    window.MathUI.applySoundState(prefs.muted);
    if (prefs.lastPlayerName) {
      els.playerNameInput.value = prefs.lastPlayerName;
    }

    bindNavigation();
    bindTopBarUtilities();
    bindSetupControls();
    bindGameplayControls();
    bindResultsAndDataControls();

    window.MathUI.renderStats();
    window.MathUI.renderLeaderboard(state.leaderboardFilter);
    window.MathUI.renderAchievements();
  }

  /* ---------- Navigation ---------- */
  function navigateTo(viewName) {
    if (state.phase === 'PLAYING' || state.phase === 'FEEDBACK') {
      pauseGame();
      window.MathUI.showConfirmModal({
        title: 'Leave Current Challenge?',
        message: 'Your current game progress will be lost if you leave now.',
        confirmLabel: 'Leave Game',
        onConfirm: () => {
          abortGameplay();
          openView(viewName);
        },
      });
      return;
    }
    if (state.phase === 'PAUSED') {
      abortGameplay();
    }
    openView(viewName);
  }

  function openView(viewName) {
    if (viewName === 'stats') window.MathUI.renderStats();
    if (viewName === 'leaderboard') {
      window.MathUI.renderLeaderboard(state.leaderboardFilter);
    }
    if (viewName === 'achievements') window.MathUI.renderAchievements();
    if (viewName === 'home') state.phase = 'MENU';
    window.MathUI.showView(viewName);
  }

  function bindNavigation() {
    document.getElementById('brand-home-btn').addEventListener('click', () => {
      window.MathAudio.playClick();
      navigateTo('home');
    });

    document.querySelectorAll('.nav-link[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.MathAudio.playClick();
        navigateTo(btn.getAttribute('data-view'));
      });
    });
  }

  /* ---------- Top Bar Utilities (Sound, Theme, Fullscreen) ---------- */
  function bindTopBarUtilities() {
    document
      .getElementById('sound-toggle-btn')
      .addEventListener('click', () => {
        const nextMuted = !window.MathAudio.isMuted();
        window.MathAudio.setMuted(nextMuted);
        window.MathStorage.savePreferences({ muted: nextMuted });
        window.MathUI.applySoundState(nextMuted);
        if (!nextMuted) window.MathAudio.playClick();
      });

    document
      .getElementById('theme-toggle-btn')
      .addEventListener('click', () => {
        window.MathAudio.playClick();
        const current =
          document.documentElement.getAttribute('data-theme') || 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        window.MathUI.applyTheme(next);
        window.MathStorage.savePreferences({ theme: next });
      });

    document
      .getElementById('fullscreen-toggle-btn')
      .addEventListener('click', () => {
        window.MathAudio.playClick();
        try {
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
          } else {
            document.exitFullscreen().catch(() => {});
          }
        } catch {
          // Safe no-op if fullscreen is blocked
        }
      });
  }

  /* ---------- Home / Setup Form ---------- */
  function bindSetupControls() {
    document.querySelectorAll('[data-operation]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.MathAudio.playClick();
        state.config.operation = btn.getAttribute('data-operation');
        document.querySelectorAll('[data-operation]').forEach((el) => {
          const selected = el === btn;
          el.classList.toggle('selected', selected);
          el.setAttribute('aria-checked', String(selected));
        });
      });
    });

    document.querySelectorAll('[data-difficulty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.MathAudio.playClick();
        state.config.difficulty = btn.getAttribute('data-difficulty');
        document.querySelectorAll('[data-difficulty]').forEach((el) => {
          const selected = el === btn;
          el.classList.toggle('selected', selected);
          el.setAttribute('aria-checked', String(selected));
        });
      });
    });

    els.playerNameInput.addEventListener('input', () => {
      if (els.playerNameInput.value.trim().length > 0) {
        els.playerNameInput.classList.remove('invalid');
        els.nameError.hidden = true;
      }
    });

    els.setupForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawName = els.playerNameInput.value.trim();
      if (!rawName) {
        window.MathAudio.playWrong();
        els.playerNameInput.classList.add('invalid');
        els.nameError.hidden = false;
        els.playerNameInput.focus();
        return;
      }

      window.MathAudio.playClick();
      state.config.playerName = rawName;
      const rawCount = els.questionCountSelect.value;
      state.config.questionCount =
        rawCount === 'endless' ? 'endless' : Number(rawCount) || 10;
      const chosenSec = Number(els.thinkingTimeSelect.value) || DEFAULT_THINKING_SEC;
      state.config.thinkingTimeSec = chosenSec;
      state.questionTimeMs = chosenSec * 1000;
      window.MathStorage.savePreferences({ lastPlayerName: rawName });
      startNewGame();
    });
  }

  /* ---------- Tier Helpers ---------- */
  function getCurrentTierInfo() {
    if (state.config.difficulty === 'progressive') {
      return window.MathQuestions.getProgressiveTier(state.correctCount);
    }
    const fixed =
      window.MathQuestions.DIFFICULTIES[state.config.difficulty] ||
      window.MathQuestions.DIFFICULTIES.easy;
    return {
      key: state.config.difficulty,
      label: fixed.label,
      shortLabel: fixed.shortLabel,
      tierStart: 0,
      tierEnd: 1,
    };
  }

  function getTierProgressPercent(tierInfo) {
    if (state.config.difficulty !== 'progressive') {
      return 100;
    }
    const span = Math.max(1, tierInfo.tierEnd - tierInfo.tierStart);
    const done = Math.max(0, state.correctCount - tierInfo.tierStart);
    return Math.min(100, Math.round((done / span) * 100));
  }

  /* ---------- Gameplay Lifecycle ---------- */
  function startNewGame() {
    clearTimers();

    state.isEndless = state.config.questionCount === 'endless';
    state.mixedBag = [];
    state.questionHistory = {
      seenKeys: new Set(),
      seenCanonical: new Set(),
      recentTexts: [],
    };
    state.currentQuestion = null;
    state.questions = state.isEndless
      ? []
      : window.MathQuestions.generateQuestionSet(
          state.config.operation,
          state.config.difficulty,
          Number(state.config.questionCount)
        );

    state.currentIndex = 0;
    state.correctCount = 0;
    state.wrongCount = 0;
    state.score = 0;
    state.currentStreak = 0;
    state.maxStreak = 0;
    state.totalAnswerTimeMs = 0;
    state.questionLog = [];
    state.reachedExpertInProgressive = false;

    const initialTier = getCurrentTierInfo();
    state.currentTierKey = initialTier.key;
    state.highestTierLabel = initialTier.label;
    state.phase = 'PLAYING';

    const opMeta = window.MathQuestions.OPERATIONS[state.config.operation];
    const diffMeta = window.MathQuestions.DIFFICULTIES[state.config.difficulty];
    els.gamePlayerMeta.textContent = `${state.config.playerName} · ${opMeta.icon} ${opMeta.label} · ${diffMeta.shortLabel} · ${state.config.thinkingTimeSec}s`;
    els.pauseOverlay.hidden = true;

    window.MathUI.showView('game');
    loadCurrentQuestion(false);
  }

  function loadCurrentQuestion(didTierUp = false) {
    clearTimers();
    state.phase = 'PLAYING';
    state.elapsedBeforePauseMs = 0;
    state.lastSecondDisplayed = state.config.thinkingTimeSec;

    const tierInfo = getCurrentTierInfo();
    if (state.isEndless) {
      const prevText = state.currentQuestion ? state.currentQuestion.text : '';
      state.currentQuestion = window.MathQuestions.generateNextQuestion(
        state.config.operation,
        state.config.difficulty,
        state.correctCount,
        prevText,
        state.mixedBag,
        state.questionHistory
      );
    } else {
      state.currentQuestion = state.questions[state.currentIndex];
    }

    els.questionExpression.textContent = state.currentQuestion.text;
    els.answerInput.value = '';
    els.answerInput.disabled = false;
    els.submitAnswerBtn.disabled = false;
    window.MathUI.hideFeedback();

    window.MathUI.updateLiveStats({
      currentIndex: state.currentIndex,
      totalQuestions: state.questions.length,
      isEndless: state.isEndless,
      tierLabel: tierInfo.label,
      tierProgressPct: getTierProgressPercent(tierInfo),
      didTierUp,
      correct: state.correctCount,
      wrong: state.wrongCount,
      score: state.score,
    });

    window.MathUI.updateTimerDisplay(state.questionTimeMs, state.questionTimeMs, true);

    state.questionStartPerf = performance.now();
    startTimerLoop();

    window.requestAnimationFrame(() => {
      els.answerInput.focus();
    });
  }

  function startTimerLoop() {
    const tick = () => {
      if (state.phase !== 'PLAYING') return;

      const elapsedMs =
        state.elapsedBeforePauseMs +
        (performance.now() - state.questionStartPerf);
      const remainingMs = Math.max(0, state.questionTimeMs - elapsedMs);
      const secondsLeft = Math.ceil(remainingMs / 1000);

      let didSecondDrop = false;
      if (secondsLeft < state.lastSecondDisplayed && secondsLeft > 0) {
        didSecondDrop = true;
        state.lastSecondDisplayed = secondsLeft;
        if (secondsLeft <= 5) {
          window.MathAudio.playCountdownBeep(secondsLeft);
        }
      }

      window.MathUI.updateTimerDisplay(
        remainingMs,
        state.questionTimeMs,
        didSecondDrop
      );

      if (remainingMs <= 0) {
        handleTimeout();
        return;
      }

      state.rafId = window.requestAnimationFrame(tick);
    };

    state.rafId = window.requestAnimationFrame(tick);
  }

  function clearTimers() {
    if (state.rafId !== null) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    if (state.feedbackTimeoutId !== null) {
      window.clearTimeout(state.feedbackTimeoutId);
      state.feedbackTimeoutId = null;
    }
  }

  function evaluateAnswer(submittedRaw, timedOut = false) {
    if (state.phase !== 'PLAYING') return;
    clearTimers();
    state.phase = 'FEEDBACK';

    const elapsedMs = timedOut
      ? state.questionTimeMs
      : Math.min(
          state.questionTimeMs,
          state.elapsedBeforePauseMs +
            (performance.now() - state.questionStartPerf)
        );
    state.totalAnswerTimeMs += elapsedMs;

    const q = state.currentQuestion;
    const parsed = Number.parseInt(submittedRaw, 10);
    const isCorrect = !timedOut && !Number.isNaN(parsed) && parsed === q.answer;

    els.answerInput.disabled = true;
    els.submitAnswerBtn.disabled = true;

    state.questionLog.push({
      operation: q.operation,
      isCorrect,
    });

    let didTierUp = false;

    if (isCorrect) {
      state.correctCount += 1;
      state.score += POINTS_PER_CORRECT;
      state.currentStreak += 1;
      state.maxStreak = Math.max(state.maxStreak, state.currentStreak);

      const nextTier = getCurrentTierInfo();
      if (
        state.config.difficulty === 'progressive' &&
        nextTier.key !== state.currentTierKey
      ) {
        didTierUp = true;
        state.currentTierKey = nextTier.key;
        state.highestTierLabel = nextTier.label;
        if (nextTier.key === 'expert' || nextTier.key === 'master') {
          state.reachedExpertInProgressive = true;
        }
        window.MathAudio.playLevelUp();
        window.MathUI.showTierUpToast(nextTier.label);
      } else {
        window.MathAudio.playCorrect();
      }

      window.MathConfetti.burstSmall();
      window.MathUI.showFeedback(
        true,
        'Correct!',
        `+${POINTS_PER_CORRECT} points · Great job!`
      );
    } else {
      state.wrongCount += 1;
      state.currentStreak = 0;

      window.MathAudio.playWrong();
      window.MathUI.showFeedback(
        false,
        timedOut ? "Time's Up! Incorrect!" : 'Incorrect!',
        state.isEndless
          ? `Correct answer: ${q.answer} · Game Over!`
          : `Correct answer: ${q.answer}`
      );
    }

    const updatedTier = getCurrentTierInfo();
    window.MathUI.updateLiveStats({
      currentIndex: state.currentIndex + 1,
      totalQuestions: state.questions.length,
      isEndless: state.isEndless,
      tierLabel: updatedTier.label,
      tierProgressPct: getTierProgressPercent(updatedTier),
      didTierUp,
      correct: state.correctCount,
      wrong: state.wrongCount,
      score: state.score,
      animateScore: isCorrect,
    });

    // In Endless mode, any mistake or timeout ends the run after brief feedback
    if (state.isEndless && !isCorrect) {
      state.feedbackTimeoutId = window.setTimeout(() => {
        finishGame();
      }, 1450);
      return;
    }

    const delayMs = isCorrect ? 850 : 1200;
    state.feedbackTimeoutId = window.setTimeout(() => {
      advanceQuestion(didTierUp);
    }, delayMs);
  }

  function handleTimeout() {
    evaluateAnswer('', true);
  }

  function advanceQuestion(didTierUp = false) {
    state.currentIndex += 1;
    if (!state.isEndless && state.currentIndex >= state.questions.length) {
      finishGame();
    } else {
      loadCurrentQuestion(didTierUp);
    }
  }

  function pauseGame() {
    if (state.phase !== 'PLAYING') return;
    state.elapsedBeforePauseMs += performance.now() - state.questionStartPerf;
    clearTimers();
    state.phase = 'PAUSED';
    els.pauseOverlay.hidden = false;
  }

  function resumeGame() {
    if (state.phase !== 'PAUSED') return;
    els.pauseOverlay.hidden = true;
    state.phase = 'PLAYING';
    state.questionStartPerf = performance.now();
    startTimerLoop();
    els.answerInput.focus();
  }

  function abortGameplay() {
    clearTimers();
    els.pauseOverlay.hidden = true;
    state.phase = 'MENU';
  }

  function finishGame() {
    clearTimers();
    state.phase = 'RESULTS';

    const total = Math.max(1, state.questionLog.length);
    const accuracy = Math.round((state.correctCount / total) * 100);
    const avgTime = state.totalAnswerTimeMs / total / 1000;
    const skillLevel = window.MathQuestions.getSkillLevel(accuracy, {
      difficulty: state.config.difficulty,
      correct: state.correctCount,
    });

    const result = {
      playerName: state.config.playerName,
      operation: state.config.operation,
      difficulty: state.config.difficulty,
      isEndless: state.isEndless,
      highestTierLabel:
        state.config.difficulty === 'progressive'
          ? state.highestTierLabel
          : null,
      reachedExpertInProgressive:
        state.isEndless && state.reachedExpertInProgressive,
      total,
      correct: state.correctCount,
      wrong: state.wrongCount,
      accuracy,
      score: state.score,
      avgTime,
      maxStreak: state.maxStreak,
      skillLevel,
      questionLog: state.questionLog,
    };

    const { newlyUnlocked } = window.MathStorage.recordGameResult(result);

    window.MathUI.renderResults(result, newlyUnlocked);
    window.MathUI.showView('results');

    if (accuracy >= 80 || (state.isEndless && state.correctCount >= 10)) {
      window.MathConfetti.burstCelebration();
      window.MathAudio.playLevelUp();
    } else {
      window.MathAudio.playGameComplete();
    }

    if (newlyUnlocked.length > 0) {
      newlyUnlocked.forEach((ach, idx) => {
        window.setTimeout(() => {
          window.MathAudio.playAchievement();
          window.MathUI.showAchievementToast(ach);
        }, 500 + idx * 700);
      });
    }
  }

  /* ---------- Bind Gameplay Controls ---------- */
  function bindGameplayControls() {
    els.answerInput.addEventListener('input', () => {
      els.answerInput.value = els.answerInput.value.replace(/[^0-9]/g, '');
      els.answerInput.classList.remove('shake');
    });

    els.answerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (state.phase !== 'PLAYING') return;
      const val = els.answerInput.value.trim();
      if (!val) {
        els.answerInput.classList.remove('shake');
        void els.answerInput.offsetWidth;
        els.answerInput.classList.add('shake');
        els.answerInput.focus();
        return;
      }
      evaluateAnswer(val, false);
    });

    document.querySelectorAll('.numpad-key').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.phase !== 'PLAYING') return;
        window.MathAudio.playClick();
        const key = btn.getAttribute('data-key');
        if (key === 'clear') {
          els.answerInput.value = '';
        } else if (key === 'backspace') {
          els.answerInput.value = els.answerInput.value.slice(0, -1);
        } else if (els.answerInput.value.length < 6) {
          els.answerInput.value += key;
        }
        els.answerInput.focus();
      });
    });

    document.getElementById('pause-btn').addEventListener('click', () => {
      window.MathAudio.playClick();
      pauseGame();
    });

    document.getElementById('resume-btn').addEventListener('click', () => {
      window.MathAudio.playClick();
      resumeGame();
    });

    const handleRestart = () => {
      window.MathAudio.playClick();
      startNewGame();
    };

    document
      .getElementById('restart-btn')
      .addEventListener('click', handleRestart);
    document
      .getElementById('pause-restart-btn')
      .addEventListener('click', handleRestart);

    document.getElementById('quit-btn').addEventListener('click', () => {
      window.MathAudio.playClick();
      navigateTo('home');
    });

    document.getElementById('pause-home-btn').addEventListener('click', () => {
      window.MathAudio.playClick();
      abortGameplay();
      openView('home');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (state.phase === 'PLAYING') {
          pauseGame();
        } else if (state.phase === 'PAUSED') {
          resumeGame();
        }
      }
    });
  }

  /* ---------- Bind Results, Stats & Leaderboard Controls ---------- */
  function bindResultsAndDataControls() {
    document.getElementById('play-again-btn').addEventListener('click', () => {
      window.MathAudio.playClick();
      startNewGame();
    });

    document
      .getElementById('results-home-btn')
      .addEventListener('click', () => {
        window.MathAudio.playClick();
        openView('home');
      });

    document
      .getElementById('results-stats-btn')
      .addEventListener('click', () => {
        window.MathAudio.playClick();
        openView('stats');
      });

    document
      .getElementById('results-leaderboard-btn')
      .addEventListener('click', () => {
        window.MathAudio.playClick();
        openView('leaderboard');
      });

    document
      .querySelectorAll('#leaderboard-filter .filter-tab')
      .forEach((tab) => {
        tab.addEventListener('click', () => {
          window.MathAudio.playClick();
          state.leaderboardFilter = tab.getAttribute('data-filter') || 'all';
          document
            .querySelectorAll('#leaderboard-filter .filter-tab')
            .forEach((t) => {
              const active = t === tab;
              t.classList.toggle('active', active);
              t.setAttribute('aria-selected', String(active));
            });
          window.MathUI.renderLeaderboard(state.leaderboardFilter);
        });
      });

    document
      .getElementById('clear-leaderboard-btn')
      .addEventListener('click', () => {
        window.MathAudio.playClick();
        window.MathUI.showConfirmModal({
          title: 'Clear Leaderboard?',
          message:
            'This will remove all Top 20 leaderboard entries saved on this device. Your personal statistics and achievements will remain intact.',
          confirmLabel: 'Clear Leaderboard',
          onConfirm: () => {
            window.MathStorage.clearLeaderboard();
            window.MathUI.renderLeaderboard(state.leaderboardFilter);
          },
        });
      });

    document.getElementById('reset-stats-btn').addEventListener('click', () => {
      window.MathAudio.playClick();
      window.MathUI.showConfirmModal({
        title: 'Reset All Statistics?',
        message:
          'This will clear your saved game history, leaderboard entries, and unlocked achievements on this device. This cannot be undone.',
        confirmLabel: 'Reset Everything',
        onConfirm: () => {
          window.MathStorage.resetAllData();
          window.MathUI.renderStats();
          window.MathUI.renderLeaderboard(state.leaderboardFilter);
          window.MathUI.renderAchievements();
        },
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
