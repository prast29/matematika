/**
 * MathQuestions — Arithmetic Question Generator & Skill Tier Evaluator
 * Supports fixed difficulties and gradual progressive scaling from Easy to Expert+.
 */
window.MathQuestions = (() => {
  const DIFFICULTIES = {
    progressive: {
      label: 'Progressive (Easy → Expert)',
      shortLabel: 'Progressive',
      max: 10,
      mulMaxB: 10,
      isProgressive: true,
    },
    easy: { label: 'Easy (1–10)', shortLabel: 'Easy', max: 10, mulMaxB: 10 },
    medium: { label: 'Medium (1–20)', shortLabel: 'Medium', max: 20, mulMaxB: 12 },
    hard: { label: 'Hard (1–50)', shortLabel: 'Hard', max: 50, mulMaxB: 12 },
    expert: { label: 'Expert (1–100)', shortLabel: 'Expert', max: 100, mulMaxB: 15 },
  };

  const OPERATIONS = {
    addition: { label: 'Addition', symbol: '+', icon: '➕' },
    subtraction: { label: 'Subtraction', symbol: '−', icon: '➖' },
    multiplication: { label: 'Multiplication', symbol: '×', icon: '✖' },
    division: { label: 'Division', symbol: '÷', icon: '➗' },
    mixed: { label: 'Mixed (Random)', symbol: '🎲', icon: '🎲' },
  };

  const BASIC_OPS = ['addition', 'subtraction', 'multiplication', 'division'];

  /**
   * Random integer between min and max inclusive.
   */
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * Resolve gradual difficulty tier based on how many questions were solved correctly.
   * Smoothly steps from Easy (1-10) -> Medium (1-20) -> Hard (1-50) -> Expert (1-100+).
   * @param {number} correctCount
   */
  function getProgressiveTier(correctCount) {
    if (correctCount < 5) {
      return {
        key: 'easy',
        label: 'Easy (1–10)',
        shortLabel: 'Easy',
        max: 10,
        mulMaxB: 10,
        tierStart: 0,
        tierEnd: 5,
        nextLabel: 'Medium',
      };
    }
    if (correctCount < 12) {
      return {
        key: 'medium',
        label: 'Medium (1–20)',
        shortLabel: 'Medium',
        max: 20,
        mulMaxB: 12,
        tierStart: 5,
        tierEnd: 12,
        nextLabel: 'Hard',
      };
    }
    if (correctCount < 22) {
      return {
        key: 'hard',
        label: 'Hard (1–50)',
        shortLabel: 'Hard',
        max: 50,
        mulMaxB: 12,
        tierStart: 12,
        tierEnd: 22,
        nextLabel: 'Expert',
      };
    }
    if (correctCount < 35) {
      return {
        key: 'expert',
        label: 'Expert (1–100)',
        shortLabel: 'Expert',
        max: 100,
        mulMaxB: 15,
        tierStart: 22,
        tierEnd: 35,
        nextLabel: 'Master',
      };
    }

    const extraSteps = Math.floor((correctCount - 35) / 10) + 1;
    const dynamicMax = 100 + extraSteps * 25;
    return {
      key: 'master',
      label: `Master (1–${dynamicMax})`,
      shortLabel: 'Master',
      max: dynamicMax,
      mulMaxB: Math.min(20, 15 + extraSteps),
      tierStart: 35 + (extraSteps - 1) * 10,
      tierEnd: 35 + extraSteps * 10,
      nextLabel: `Master (${dynamicMax + 25})`,
    };
  }

  /**
   * Generate one arithmetic question object for a specific concrete operation and bounds.
   */
  function createSingleQuestion(op, difficultyOrTier) {
    const config =
      typeof difficultyOrTier === 'object' && difficultyOrTier !== null
        ? difficultyOrTier
        : DIFFICULTIES[difficultyOrTier] || DIFFICULTIES.easy;
    const maxVal = config.max;
    let a = 1;
    let b = 1;
    let answer = 0;

    switch (op) {
      case 'addition': {
        a = randInt(1, maxVal);
        b = randInt(1, maxVal);
        answer = a + b;
        break;
      }
      case 'subtraction': {
        const x = randInt(1, maxVal);
        const y = randInt(1, maxVal);
        // Never produce negative answers
        a = Math.max(x, y);
        b = Math.min(x, y);
        answer = a - b;
        break;
      }
      case 'multiplication': {
        const minFactor = maxVal > 10 ? 2 : 1;
        a = randInt(minFactor, maxVal);
        b = randInt(minFactor, config.mulMaxB);
        if (Math.random() < 0.5) {
          [a, b] = [b, a];
        }
        answer = a * b;
        break;
      }
      case 'division': {
        const minFactor = 2;
        const divisor = randInt(minFactor, config.mulMaxB);
        const quotient = randInt(1, maxVal);
        // Whole-number answers guaranteed
        a = divisor * quotient;
        b = divisor;
        answer = quotient;
        break;
      }
      default: {
        a = randInt(1, maxVal);
        b = randInt(1, maxVal);
        answer = a + b;
      }
    }

    const opMeta = OPERATIONS[op];
    return {
      operation: op,
      symbol: opMeta.symbol,
      a,
      b,
      answer,
      text: `${a} ${opMeta.symbol} ${b} = ?`,
    };
  }

  /**
   * Canonical key treating commutative + and × pairs as equivalent (e.g., 3+7 and 7+3).
   */
  function getCanonicalKey(q) {
    if (q.operation === 'addition' || q.operation === 'multiplication') {
      const lo = Math.min(q.a, q.b);
      const hi = Math.max(q.a, q.b);
      return `${q.operation}:${lo},${hi}`;
    }
    return q.text;
  }

  function buildQuestionObj(op, a, b, answer) {
    const opMeta = OPERATIONS[op];
    return {
      operation: op,
      symbol: opMeta.symbol,
      a,
      b,
      answer,
      text: `${a} ${opMeta.symbol} ${b} = ?`,
    };
  }

  /**
   * Enumerate unseen questions for a concrete operation & tier when random sampling collides.
   */
  function findUnseenCandidate(op, tierInfo, checkSet, useCanonical) {
    const maxVal = tierInfo.max;
    const candidates = [];

    if (op === 'addition') {
      const cap = Math.min(maxVal, 100);
      for (let a = 1; a <= cap; a += 1) {
        const bStart = useCanonical ? a : 1;
        for (let b = bStart; b <= cap; b += 1) {
          const q = buildQuestionObj(op, a, b, a + b);
          const key = useCanonical ? getCanonicalKey(q) : q.text;
          if (!checkSet.has(key)) candidates.push(q);
        }
      }
    } else if (op === 'subtraction') {
      const cap = Math.min(maxVal, 100);
      for (let a = 1; a <= cap; a += 1) {
        for (let b = 1; b <= a; b += 1) {
          const q = buildQuestionObj(op, a, b, a - b);
          if (!checkSet.has(q.text)) candidates.push(q);
        }
      }
    } else if (op === 'multiplication') {
      const minF = maxVal > 10 ? 2 : 1;
      const cap = Math.min(maxVal, 100);
      for (let a = minF; a <= cap; a += 1) {
        for (let b = minF; b <= tierInfo.mulMaxB; b += 1) {
          const q = buildQuestionObj(op, a, b, a * b);
          const key = useCanonical ? getCanonicalKey(q) : q.text;
          if (!checkSet.has(key)) candidates.push(q);
        }
      }
    } else if (op === 'division') {
      const cap = Math.min(maxVal, 100);
      for (let divisor = 2; divisor <= tierInfo.mulMaxB; divisor += 1) {
        for (let quotient = 1; quotient <= cap; quotient += 1) {
          const q = buildQuestionObj(op, divisor * quotient, divisor, quotient);
          if (!checkSet.has(q.text)) candidates.push(q);
        }
      }
    }

    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  /**
   * Generate the next non-repeating question dynamically.
   * Tracks seen questions across the entire active session.
   */
  function generateNextQuestion(
    operation,
    difficulty,
    correctCount,
    prevText = '',
    mixedBagRef = [],
    historyTracker = null
  ) {
    let concreteOp = operation;
    if (operation === 'mixed') {
      if (mixedBagRef.length === 0) {
        mixedBagRef.push(...[...BASIC_OPS].sort(() => Math.random() - 0.5));
      }
      concreteOp = mixedBagRef.pop();
    }

    const tierInfo =
      difficulty === 'progressive'
        ? getProgressiveTier(correctCount)
        : DIFFICULTIES[difficulty] || DIFFICULTIES.easy;

    const seenKeys = historyTracker?.seenKeys || new Set();
    const seenCanonical = historyTracker?.seenCanonical || new Set();
    const recentTexts = historyTracker?.recentTexts || [];

    // 1. Fast random sampling avoiding any canonical or exact repeat
    let candidate = null;
    for (let i = 0; i < 30; i += 1) {
      const attempt = createSingleQuestion(concreteOp, tierInfo);
      if (
        attempt.text !== prevText &&
        !seenKeys.has(attempt.text) &&
        !seenCanonical.has(getCanonicalKey(attempt))
      ) {
        candidate = attempt;
        break;
      }
    }

    // 2. Fallback: pick randomly from all remaining unseen canonical pairs in tier
    if (!candidate) {
      candidate = findUnseenCandidate(concreteOp, tierInfo, seenCanonical, true);
    }

    // 3. Fallback: allow commutative variant (e.g. 7+3 after 3+7) if exact text is unseen
    if (!candidate) {
      candidate = findUnseenCandidate(concreteOp, tierInfo, seenKeys, false);
    }

    // 4. Extreme endurance fallback (e.g., 100+ questions on fixed Easy):
    //    preserve recent 15 questions and recycle older pool cleanly without freezing
    if (!candidate) {
      const keepRecent = new Set(recentTexts.slice(-15));
      seenKeys.clear();
      seenCanonical.clear();
      for (const txt of keepRecent) {
        seenKeys.add(txt);
      }
      candidate = findUnseenCandidate(concreteOp, tierInfo, seenKeys, false);
      if (!candidate) {
        candidate = createSingleQuestion(concreteOp, tierInfo);
      }
    }

    seenKeys.add(candidate.text);
    seenCanonical.add(getCanonicalKey(candidate));
    recentTexts.push(candidate.text);

    return candidate;
  }

  /**
   * Generate a full deck of unique, non-repeating questions for fixed-count modes.
   */
  function generateQuestionSet(operation, difficulty, count) {
    const questions = [];
    const mixedBag = [];
    const historyTracker = {
      seenKeys: new Set(),
      seenCanonical: new Set(),
      recentTexts: [],
    };

    for (let i = 0; i < count; i += 1) {
      const prev = questions[i - 1];
      const q = generateNextQuestion(
        operation,
        difficulty,
        i,
        prev ? prev.text : '',
        mixedBag,
        historyTracker
      );
      questions.push(q);
    }

    return questions;
  }

  /**
   * Determine the player's per-game Skill Level badge based on accuracy & challenge context.
   */
  function getSkillLevel(accuracy, context = {}) {
    if (
      accuracy === 100 &&
      (context.difficulty === 'hard' ||
        context.difficulty === 'expert' ||
        (context.correct && context.correct >= 30))
    ) {
      return { title: 'Supreme Math Legend', emoji: '👑', tierClass: 'tier-gold' };
    }
    if (accuracy === 100) {
      return { title: 'Math Genius', emoji: '🏆', tierClass: 'tier-gold' };
    }
    if (accuracy >= 98) {
      return { title: 'Elite Mathematician', emoji: '💎', tierClass: 'tier-gold' };
    }
    if (accuracy >= 95) {
      return { title: 'Math Master', emoji: '🌟', tierClass: 'tier-gold' };
    }
    if (accuracy >= 90) {
      return { title: 'Excellent Calculator', emoji: '🥇', tierClass: 'tier-emerald' };
    }
    if (accuracy >= 85) {
      return { title: 'Rising Star', emoji: '🚀', tierClass: 'tier-emerald' };
    }
    if (accuracy >= 80) {
      return { title: 'Great Counter', emoji: '💪', tierClass: 'tier-emerald' };
    }
    if (accuracy >= 75) {
      return { title: 'Smart Solver', emoji: '✨', tierClass: 'tier-purple' };
    }
    if (accuracy >= 70) {
      return { title: 'Good Learner', emoji: '🙂', tierClass: 'tier-purple' };
    }
    if (accuracy >= 60) {
      return { title: 'Apprentice', emoji: '📘', tierClass: 'tier-purple' };
    }
    if (accuracy >= 50) {
      return { title: 'Beginner', emoji: '🌱', tierClass: 'tier-slate' };
    }
    if (accuracy >= 35) {
      return { title: 'Needs Practice', emoji: '🧩', tierClass: 'tier-slate' };
    }
    return { title: 'Keep Practicing', emoji: '📚', tierClass: 'tier-slate' };
  }

  const CAREER_RANKS = [
    { minCorrect: 0, emoji: '🌱', title: 'Number Seedling' },
    { minCorrect: 25, emoji: '🔍', title: 'Number Scout' },
    { minCorrect: 75, emoji: '➕', title: 'Quick Adder' },
    { minCorrect: 150, emoji: '⚡', title: 'Arithmetic Ace' },
    { minCorrect: 300, emoji: '🎯', title: 'Calculation Pro' },
    { minCorrect: 500, emoji: '🏅', title: 'Math Champion' },
    { minCorrect: 800, emoji: '🌟', title: 'Grand Mathematician' },
    { minCorrect: 1200, emoji: '👑', title: 'Legendary Grandmaster' },
  ];

  /**
   * Determine the player's cumulative Career Arithmetic Rank and next milestone.
   */
  function getCareerRank(totalCorrect) {
    let currentIdx = 0;
    for (let i = 0; i < CAREER_RANKS.length; i += 1) {
      if (totalCorrect >= CAREER_RANKS[i].minCorrect) {
        currentIdx = i;
      }
    }
    const current = CAREER_RANKS[currentIdx];
    const next = CAREER_RANKS[currentIdx + 1] || null;
    const progressPct = next
      ? Math.min(
          100,
          Math.round(
            ((totalCorrect - current.minCorrect) /
              (next.minCorrect - current.minCorrect)) *
              100
          )
        )
      : 100;

    return {
      ...current,
      rankNumber: currentIdx + 1,
      totalRanks: CAREER_RANKS.length,
      totalCorrect,
      nextRank: next,
      progressPct,
    };
  }

  return {
    DIFFICULTIES,
    OPERATIONS,
    BASIC_OPS,
    CAREER_RANKS,
    getProgressiveTier,
    generateNextQuestion,
    generateQuestionSet,
    getSkillLevel,
    getCareerRank,
  };
})();
