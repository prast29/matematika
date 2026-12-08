/**
 * MathStorage — LocalStorage Persistence Layer
 * Stores preferences, statistics, achievements, and top-20 leaderboard locally.
 */
window.MathStorage = (() => {
  const KEYS = {
    PREFS: 'math_skill_challenge_prefs_v1',
    STATS: 'math_skill_challenge_stats_v1',
    LEADERBOARD: 'math_skill_challenge_leaderboard_v1',
    ACHIEVEMENTS: 'math_skill_challenge_achievements_v1',
  };

  const ACHIEVEMENT_DEFS = [
    {
      id: 'perfect_score',
      emoji: '🔥',
      title: 'Perfect Score',
      description: 'Complete a game with 100% accuracy and zero mistakes.',
    },
    {
      id: 'lightning_brain',
      emoji: '⚡',
      title: 'Lightning Brain',
      description: 'Finish a game with an average answer time under 2.0 seconds (70%+ accuracy).',
    },
    {
      id: 'accurate_thinker',
      emoji: '🎯',
      title: 'Accurate Thinker',
      description: 'Achieve over 95% accuracy in a completed challenge.',
    },
    {
      id: 'multiplication_hero',
      emoji: '💯',
      title: 'Multiplication Hero',
      description: 'Solve 100 multiplication questions correctly across all games.',
      target: 100,
    },
    {
      id: 'addition_master',
      emoji: '➕',
      title: 'Addition Master',
      description: 'Score 90% or higher accuracy in an Addition challenge.',
    },
    {
      id: 'subtraction_expert',
      emoji: '➖',
      title: 'Subtraction Expert',
      description: 'Score 90% or higher accuracy in a Subtraction challenge.',
    },
    {
      id: 'multiplication_champion',
      emoji: '✖',
      title: 'Multiplication Champion',
      description: 'Score 90% or higher accuracy in a Multiplication challenge.',
    },
    {
      id: 'division_wizard',
      emoji: '➗',
      title: 'Division Wizard',
      description: 'Score 90% or higher accuracy in a Division challenge.',
    },
    {
      id: 'mixed_legend',
      emoji: '🎲',
      title: 'Mixed Mode Champion',
      description: 'Score 90% or higher accuracy in Mixed (Random) mode.',
    },
    {
      id: 'hot_streak',
      emoji: '⭐',
      title: 'Winning Streak',
      description: 'Answer 15 questions correctly in a row.',
      target: 15,
    },
    {
      id: 'endless_explorer',
      emoji: '♾️',
      title: 'Endless Explorer',
      description: 'Reach Expert level (1–100) in Endless Progressive mode.',
    },
    {
      id: 'first_steps',
      emoji: '🚀',
      title: 'First Steps',
      description: 'Complete your first Math Skill Challenge.',
      target: 1,
    },
    {
      id: 'dedicated_learner',
      emoji: '🏅',
      title: 'Dedicated Learner',
      description: 'Complete 10 Math Skill Challenge games.',
      target: 10,
    },
    {
      id: 'arithmetic_scholar',
      emoji: '🎓',
      title: 'Arithmetic Scholar',
      description: 'Solve 250 math questions correctly across all games.',
      target: 250,
    },
    {
      id: 'calculation_legend',
      emoji: '👑',
      title: 'Calculation Legend',
      description: 'Solve 500 math questions correctly across all games.',
      target: 500,
    },
    {
      id: 'addition_centurion',
      emoji: '➕',
      title: 'Addition Centurion',
      description: 'Solve 100 addition questions correctly across all games.',
      target: 100,
    },
    {
      id: 'subtraction_guardian',
      emoji: '➖',
      title: 'Subtraction Guardian',
      description: 'Solve 100 subtraction questions correctly across all games.',
      target: 100,
    },
    {
      id: 'division_sage',
      emoji: '➗',
      title: 'Division Sage',
      description: 'Solve 100 division questions correctly across all games.',
      target: 100,
    },
    {
      id: 'sonic_reflex',
      emoji: '⚡',
      title: 'Sonic Reflex',
      description: 'Finish a game with average answer time under 1.2s (80%+ accuracy).',
    },
    {
      id: 'unstoppable_streak',
      emoji: '🧠',
      title: 'Unstoppable Streak',
      description: 'Answer 30 questions correctly in a row.',
      target: 30,
    },
  ];

  function createDefaultStats() {
    return {
      gamesPlayed: 0,
      bestScore: 0,
      highestAccuracy: 0,
      totalCorrect: 0,
      totalWrong: 0,
      totalScore: 0,
      totalAccuracySum: 0,
      longestStreak: 0,
      multiplicationCorrectTotal: 0,
      operationPlays: {
        addition: 0,
        subtraction: 0,
        multiplication: 0,
        division: 0,
        mixed: 0,
      },
      operationStats: {
        addition: { correct: 0, total: 0 },
        subtraction: { correct: 0, total: 0 },
        multiplication: { correct: 0, total: 0 },
        division: { correct: 0, total: 0 },
      },
      levelHistory: [],
    };
  }

  function safeRead(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors gracefully
    }
  }

  /* ---------- Preferences ---------- */

  function getPreferences() {
    return {
      theme: 'light',
      muted: false,
      lastPlayerName: '',
      ...safeRead(KEYS.PREFS, {}),
    };
  }

  function savePreferences(partial) {
    const updated = { ...getPreferences(), ...partial };
    safeWrite(KEYS.PREFS, updated);
    return updated;
  }

  /* ---------- Statistics ---------- */

  function getStats() {
    const defaults = createDefaultStats();
    const stored = safeRead(KEYS.STATS, {});
    return {
      ...defaults,
      ...stored,
      operationPlays: {
        ...defaults.operationPlays,
        ...(stored.operationPlays || {}),
      },
      operationStats: {
        ...defaults.operationStats,
        ...(stored.operationStats || {}),
      },
      levelHistory: Array.isArray(stored.levelHistory)
        ? stored.levelHistory
        : [],
    };
  }

  /* ---------- Achievements ---------- */

  function getUnlockedAchievementsMap() {
    return safeRead(KEYS.ACHIEVEMENTS, {});
  }

  function getAchievementsWithState() {
    const unlockedMap = getUnlockedAchievementsMap();
    const stats = getStats();

    return ACHIEVEMENT_DEFS.map((def) => {
      const unlockRecord = unlockedMap[def.id] || null;
      let progress = null;
      if (def.id === 'first_steps' || def.id === 'dedicated_learner') {
        progress = Math.min(def.target, stats.gamesPlayed || 0);
      } else if (def.id === 'arithmetic_scholar' || def.id === 'calculation_legend') {
        progress = Math.min(def.target, stats.totalCorrect || 0);
      } else if (def.id === 'addition_centurion') {
        progress = Math.min(def.target, stats.operationStats.addition?.correct || 0);
      } else if (def.id === 'subtraction_guardian') {
        progress = Math.min(def.target, stats.operationStats.subtraction?.correct || 0);
      } else if (def.id === 'multiplication_hero') {
        progress = Math.min(def.target, stats.multiplicationCorrectTotal || 0);
      } else if (def.id === 'division_sage') {
        progress = Math.min(def.target, stats.operationStats.division?.correct || 0);
      } else if (def.id === 'hot_streak' || def.id === 'unstoppable_streak') {
        progress = Math.min(def.target, stats.longestStreak || 0);
      }

      return {
        ...def,
        unlocked: Boolean(unlockRecord),
        unlockedAt: unlockRecord ? unlockRecord.unlockedAt : null,
        progress,
      };
    });
  }

  /* ---------- Leaderboard ---------- */

  function getLeaderboard() {
    const list = safeRead(KEYS.LEADERBOARD, []);
    return Array.isArray(list) ? list : [];
  }

  /**
   * Record a finished game across Statistics, Leaderboard, and Achievements.
   * Returns newly unlocked achievements for celebration UI.
   */
  function recordGameResult(result) {
    const stats = getStats();
    const unlockedMap = getUnlockedAchievementsMap();
    const nowIso = new Date().toISOString();

    stats.gamesPlayed += 1;
    stats.bestScore = Math.max(stats.bestScore, result.score);
    stats.highestAccuracy = Math.max(stats.highestAccuracy, result.accuracy);
    stats.totalCorrect += result.correct;
    stats.totalWrong += result.wrong;
    stats.totalScore += result.score;
    stats.totalAccuracySum += result.accuracy;
    stats.longestStreak = Math.max(stats.longestStreak, result.maxStreak);

    // Track favorite operation count
    stats.operationPlays[result.operation] =
      (stats.operationPlays[result.operation] || 0) + 1;

    // Track per-question concrete operation accuracy & multiplication total
    for (const entry of result.questionLog) {
      const opStat = stats.operationStats[entry.operation];
      if (opStat) {
        opStat.total += 1;
        if (entry.isCorrect) {
          opStat.correct += 1;
        }
      }
      if (entry.operation === 'multiplication' && entry.isCorrect) {
        stats.multiplicationCorrectTotal += 1;
      }
    }

    // Add to Math Level History (keep newest 50)
    stats.levelHistory.unshift({
      date: nowIso,
      playerName: result.playerName,
      operation: result.operation,
      difficulty: result.difficulty,
      score: result.score,
      accuracy: result.accuracy,
      avgTime: result.avgTime,
      levelTitle: result.skillLevel.title,
      levelEmoji: result.skillLevel.emoji,
      highestTierLabel: result.highestTierLabel || null,
    });
    if (stats.levelHistory.length > 50) {
      stats.levelHistory = stats.levelHistory.slice(0, 50);
    }

    safeWrite(KEYS.STATS, stats);

    // Update Top 20 Leaderboard
    const leaderboard = getLeaderboard();
    leaderboard.push({
      playerName: result.playerName,
      score: result.score,
      accuracy: result.accuracy,
      avgTime: result.avgTime,
      operation: result.operation,
      difficulty: result.difficulty,
      date: nowIso,
    });
    leaderboard.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.avgTime - b.avgTime;
    });
    safeWrite(KEYS.LEADERBOARD, leaderboard.slice(0, 20));

    // Evaluate Achievements
    const newlyUnlocked = [];
    const unlock = (id) => {
      if (!unlockedMap[id]) {
        unlockedMap[id] = { unlockedAt: nowIso };
        const def = ACHIEVEMENT_DEFS.find((d) => d.id === id);
        if (def) newlyUnlocked.push(def);
      }
    };

    if (result.accuracy === 100 && result.wrong === 0) {
      unlock('perfect_score');
    }
    if (result.avgTime < 2.0 && result.accuracy >= 70) {
      unlock('lightning_brain');
    }
    if (result.accuracy > 95) {
      unlock('accurate_thinker');
    }
    if (stats.multiplicationCorrectTotal >= 100) {
      unlock('multiplication_hero');
    }
    if (result.operation === 'addition' && result.accuracy >= 90) {
      unlock('addition_master');
    }
    if (result.operation === 'subtraction' && result.accuracy >= 90) {
      unlock('subtraction_expert');
    }
    if (result.operation === 'multiplication' && result.accuracy >= 90) {
      unlock('multiplication_champion');
    }
    if (result.operation === 'division' && result.accuracy >= 90) {
      unlock('division_wizard');
    }
    if (result.operation === 'mixed' && result.accuracy >= 90) {
      unlock('mixed_legend');
    }
    if (stats.longestStreak >= 15) {
      unlock('hot_streak');
    }
    if (result.reachedExpertInProgressive) {
      unlock('endless_explorer');
    }
    if (stats.gamesPlayed >= 1) {
      unlock('first_steps');
    }
    if (stats.gamesPlayed >= 10) {
      unlock('dedicated_learner');
    }
    if (stats.totalCorrect >= 250) {
      unlock('arithmetic_scholar');
    }
    if (stats.totalCorrect >= 500) {
      unlock('calculation_legend');
    }
    if ((stats.operationStats.addition?.correct || 0) >= 100) {
      unlock('addition_centurion');
    }
    if ((stats.operationStats.subtraction?.correct || 0) >= 100) {
      unlock('subtraction_guardian');
    }
    if ((stats.operationStats.division?.correct || 0) >= 100) {
      unlock('division_sage');
    }
    if (result.avgTime < 1.2 && result.accuracy >= 80) {
      unlock('sonic_reflex');
    }
    if (stats.longestStreak >= 30) {
      unlock('unstoppable_streak');
    }

    safeWrite(KEYS.ACHIEVEMENTS, unlockedMap);

    return { newlyUnlocked };
  }

  /**
   * Clear only the local Top-20 leaderboard entries.
   */
  function clearLeaderboard() {
    safeWrite(KEYS.LEADERBOARD, []);
  }

  /**
   * Reset all locally stored statistics, leaderboard, and achievements.
   */
  function resetAllData() {
    safeWrite(KEYS.STATS, createDefaultStats());
    safeWrite(KEYS.LEADERBOARD, []);
    safeWrite(KEYS.ACHIEVEMENTS, {});
  }

  return {
    ACHIEVEMENT_DEFS,
    getPreferences,
    savePreferences,
    getStats,
    getAchievementsWithState,
    getLeaderboard,
    recordGameResult,
    clearLeaderboard,
    resetAllData,
  };
})();
