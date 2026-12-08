/**
 * MathUI — DOM Rendering, Floating Background, Modals, and Screen Updates
 * Uses safe textContent / HTML escaping for all user-supplied player names.
 */
window.MathUI = (() => {
  const RING_CIRCUMFERENCE = 2 * Math.PI * 52; // r = 52 -> 326.73

  const VIEWS = ['home', 'game', 'results', 'stats', 'leaderboard', 'achievements'];

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function formatDate(isoStr) {
    try {
      const date = new Date(isoStr);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '—';
    }
  }

  /**
   * Populate the animated floating background with subtle numbers & math symbols.
   */
  function initFloatingBackground() {
    const layer = document.getElementById('bg-layer');
    if (!layer) return;

    const glyphs = ['+', '−', '×', '÷', '=', '★', '7', '12', '24', '9', '5', '100', '3', '8'];
    const placements = [
      { left: '5%', top: '14%', size: '2.6rem', dur: '17s', delay: '-2s', alt: false },
      { left: '16%', top: '72%', size: '2.2rem', dur: '21s', delay: '-6s', alt: true },
      { left: '26%', top: '28%', size: '1.9rem', dur: '19s', delay: '-4s', alt: false },
      { left: '42%', top: '12%', size: '2.4rem', dur: '23s', delay: '-9s', alt: true },
      { left: '54%', top: '82%', size: '2.7rem', dur: '18s', delay: '-1s', alt: false },
      { left: '68%', top: '20%', size: '2.1rem', dur: '20s', delay: '-7s', alt: true },
      { left: '78%', top: '65%', size: '2.8rem', dur: '22s', delay: '-3s', alt: false },
      { left: '89%', top: '34%', size: '2.3rem', dur: '16s', delay: '-5s', alt: true },
      { left: '92%', top: '84%', size: '2.1rem', dur: '24s', delay: '-8s', alt: false },
      { left: '8%', top: '44%', size: '2rem', dur: '20s', delay: '-11s', alt: true },
      { left: '35%', top: '60%', size: '1.8rem', dur: '19s', delay: '-12s', alt: false },
      { left: '62%', top: '48%', size: '2.2rem', dur: '21s', delay: '-10s', alt: true },
    ];

    const fragment = document.createDocumentFragment();
    placements.forEach((p, idx) => {
      const span = document.createElement('span');
      span.className = `floating-glyph${p.alt ? ' alt' : ''}`;
      span.textContent = glyphs[idx % glyphs.length];
      span.style.left = p.left;
      span.style.top = p.top;
      span.style.fontSize = p.size;
      span.style.setProperty('--float-duration', p.dur);
      span.style.setProperty('--float-delay', p.delay);
      fragment.appendChild(span);
    });
    layer.appendChild(fragment);
  }

  /**
   * Switch active screen view and update nav link state.
   */
  function showView(viewName) {
    VIEWS.forEach((v) => {
      const el = document.getElementById(`view-${v}`);
      if (el) {
        el.classList.toggle('active', v === viewName);
      }
    });

    const navLinks = document.querySelectorAll('.nav-link[data-view]');
    navLinks.forEach((btn) => {
      const target = btn.getAttribute('data-view');
      const activeTarget = viewName === 'game' || viewName === 'results' ? 'home' : viewName;
      btn.classList.toggle('active', target === activeTarget);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /**
   * Apply light or dark theme to document root.
   */
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const icon = document.getElementById('theme-icon');
    const label = document.getElementById('theme-label');
    const btn = document.getElementById('theme-toggle-btn');
    if (icon) icon.textContent = isDark ? '☀️' : '🌙';
    if (label) label.textContent = isDark ? 'Light' : 'Dark';
    if (btn) {
      btn.setAttribute(
        'aria-label',
        isDark ? 'Switch to light mode' : 'Switch to dark mode'
      );
    }
  }

  /**
   * Update sound mute button UI.
   */
  function applySoundState(isMuted) {
    const icon = document.getElementById('sound-icon');
    const label = document.getElementById('sound-label');
    const btn = document.getElementById('sound-toggle-btn');
    if (icon) icon.textContent = isMuted ? '🔇' : '🔊';
    if (label) label.textContent = isMuted ? 'Muted' : 'Sound On';
    if (btn) {
      btn.setAttribute(
        'aria-label',
        isMuted ? 'Unmute sound effects' : 'Mute sound effects'
      );
    }
  }

  /**
   * Update circular SVG countdown ring & large countdown number.
   */
  function updateTimerDisplay(remainingMs, totalMs, pulseSecond = false) {
    const ring = document.getElementById('timer-progress-ring');
    const numEl = document.getElementById('timer-number');
    const liveTimeEl = document.getElementById('live-remaining-t');

    const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
    const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
    const offset = RING_CIRCUMFERENCE * (1 - ratio);

    if (ring) {
      ring.style.strokeDashoffset = String(offset);
      ring.classList.toggle('warn', secondsLeft === 2);
      ring.classList.toggle('critical', secondsLeft <= 1);
    }

    if (numEl) {
      numEl.textContent = String(secondsLeft);
      numEl.classList.toggle('critical', secondsLeft <= 1);
      if (pulseSecond) {
        numEl.classList.remove('pulse');
        void numEl.offsetWidth; // trigger reflow for animation replay
        numEl.classList.add('pulse');
      }
    }

    if (liveTimeEl) {
      liveTimeEl.textContent = `${secondsLeft}s`;
      liveTimeEl.classList.toggle('text-danger', secondsLeft <= 1);
    }
  }

  /**
   * Update all live gameplay metrics and progress bar.
   */
  function updateLiveStats({
    currentIndex,
    totalQuestions,
    isEndless = false,
    tierLabel = '',
    tierProgressPct = 0,
    didTierUp = false,
    correct,
    wrong,
    score,
    animateScore = false,
  }) {
    const answered = correct + wrong;
    const accuracy = answered === 0 ? 100 : Math.round((correct / answered) * 100);
    const questionNumber = isEndless
      ? currentIndex + 1
      : Math.min(totalQuestions, currentIndex + 1);
    const remainingQ = isEndless
      ? '∞'
      : String(Math.max(0, totalQuestions - currentIndex));
    const progressPct = isEndless
      ? tierProgressPct
      : Math.round((questionNumber / totalQuestions) * 100);

    document.getElementById('question-counter').textContent = isEndless
      ? `Question #${questionNumber}`
      : `Question ${questionNumber} / ${totalQuestions}`;

    const tierEl = document.getElementById('tier-indicator');
    if (tierEl && tierLabel) {
      tierEl.textContent = `Level: ${tierLabel}`;
      if (didTierUp) {
        tierEl.classList.remove('level-up');
        void tierEl.offsetWidth;
        tierEl.classList.add('level-up');
      }
    }

    const fill = document.getElementById('progress-bar-fill');
    const track = document.getElementById('progress-bar-container');
    if (fill) fill.style.width = `${progressPct}%`;
    if (track) track.setAttribute('aria-valuenow', String(progressPct));

    document.getElementById('live-correct').textContent = String(correct);
    document.getElementById('live-wrong').textContent = String(wrong);
    document.getElementById('live-accuracy').textContent = `${accuracy}%`;
    document.getElementById('live-remaining-q').textContent = remainingQ;

    const scoreEl = document.getElementById('live-score');
    if (scoreEl) {
      scoreEl.textContent = String(score);
      if (animateScore) {
        scoreEl.classList.remove('score-pop');
        void scoreEl.offsetWidth;
        scoreEl.classList.add('score-pop');
      }
    }
  }

  /**
   * Show feedback banner below question input.
   */
  function showFeedback(isCorrect, title, detail) {
    const banner = document.getElementById('feedback-banner');
    const icon = document.getElementById('feedback-icon');
    const titleEl = document.getElementById('feedback-title');
    const detailEl = document.getElementById('feedback-detail');
    const card = document.getElementById('question-card');

    if (!banner || !icon || !titleEl || !detailEl) return;

    banner.hidden = false;
    banner.classList.toggle('is-correct', isCorrect);
    banner.classList.toggle('is-wrong', !isCorrect);
    icon.textContent = isCorrect ? '✅' : '❌';
    titleEl.textContent = title;
    detailEl.textContent = detail;

    if (card) {
      card.classList.remove('anim-correct', 'anim-wrong');
      void card.offsetWidth;
      card.classList.add(isCorrect ? 'anim-correct' : 'anim-wrong');
    }
  }

  function hideFeedback() {
    const banner = document.getElementById('feedback-banner');
    const card = document.getElementById('question-card');
    if (banner) banner.hidden = true;
    if (card) card.classList.remove('anim-correct', 'anim-wrong');
  }

  /**
   * Render Final Results view with Skill Level Badge and any newly unlocked achievements.
   */
  function renderResults(result, newlyUnlocked) {
    const opMeta = window.MathQuestions.OPERATIONS[result.operation];
    const diffMeta = window.MathQuestions.DIFFICULTIES[result.difficulty];
    const badgeCard = document.getElementById('skill-badge-card');

    if (badgeCard) {
      badgeCard.className = `skill-badge-card ${result.skillLevel.tierClass}`;
    }

    document.getElementById('skill-badge-emoji').textContent =
      result.skillLevel.emoji;
    document.getElementById('results-heading').textContent =
      result.skillLevel.title;
    document.getElementById('results-player-summary').textContent =
      result.isEndless
        ? `${result.playerName} solved ${result.correct} in a row (${result.accuracy}% accuracy)${result.highestTierLabel ? ` · Reached ${result.highestTierLabel}` : ''}!`
        : `${result.playerName} scored ${result.accuracy}% accuracy across ${result.total} questions!`;
    document.getElementById('result-final-score').textContent = String(
      result.score
    );

    document.getElementById('res-player').textContent = result.playerName;
    document.getElementById('res-operation').textContent =
      `${opMeta.icon} ${opMeta.label}`;
    document.getElementById('res-difficulty').textContent = result.highestTierLabel
      ? `${diffMeta.shortLabel} (${result.highestTierLabel})`
      : diffMeta.label;
    document.getElementById('res-total').textContent = result.isEndless
      ? `${result.total} (Endless)`
      : String(result.total);
    document.getElementById('res-correct').textContent = String(result.correct);
    document.getElementById('res-wrong').textContent = String(result.wrong);
    document.getElementById('res-accuracy').textContent = `${result.accuracy}%`;
    document.getElementById('res-avg-time').textContent =
      `${result.avgTime.toFixed(2)}s`;

    const unlockedSection = document.getElementById('results-unlocked-section');
    const unlockedList = document.getElementById('results-unlocked-list');

    if (newlyUnlocked && newlyUnlocked.length > 0) {
      unlockedSection.hidden = false;
      unlockedList.innerHTML = newlyUnlocked
        .map(
          (ach) => `
          <div class="achievement-card unlocked">
            <div class="ach-icon" aria-hidden="true">${escapeHtml(ach.emoji)}</div>
            <div class="ach-body">
              <h3 class="ach-title">${escapeHtml(ach.title)}</h3>
              <p class="ach-desc">${escapeHtml(ach.description)}</p>
              <div class="ach-status">Unlocked just now</div>
            </div>
          </div>
        `
        )
        .join('');
    } else {
      unlockedSection.hidden = true;
      unlockedList.innerHTML = '';
    }
  }

  /**
   * Render Statistics Dashboard from LocalStorage.
   */
  function renderStats() {
    const stats = window.MathStorage.getStats();
    const games = stats.gamesPlayed;

    const avgAccuracy =
      games > 0 ? Math.round(stats.totalAccuracySum / games) : 0;
    const avgScore = games > 0 ? Math.round(stats.totalScore / games) : 0;

    // Determine Favorite Operation
    let favoriteOpLabel = '—';
    let maxPlays = 0;
    for (const [opKey, count] of Object.entries(stats.operationPlays)) {
      if (count > maxPlays) {
        maxPlays = count;
        const meta = window.MathQuestions.OPERATIONS[opKey];
        if (meta) favoriteOpLabel = `${meta.icon} ${meta.label}`;
      }
    }

    document.getElementById('stat-games-played').textContent = String(games);
    document.getElementById('stat-best-score').textContent = String(
      stats.bestScore
    );
    document.getElementById('stat-highest-accuracy').textContent =
      `${stats.highestAccuracy}%`;
    document.getElementById('stat-favorite-op').textContent = favoriteOpLabel;
    document.getElementById('stat-total-correct').textContent = String(
      stats.totalCorrect
    );
    document.getElementById('stat-total-wrong').textContent = String(
      stats.totalWrong
    );
    document.getElementById('stat-longest-streak').textContent = String(
      stats.longestStreak
    );
    document.getElementById('stat-avg-accuracy').textContent =
      `${avgAccuracy}%`;
    document.getElementById('stat-avg-score').textContent = String(avgScore);

    // Operation Breakdown Bars
    const breakdownEl = document.getElementById('operation-breakdown');
    if (breakdownEl) {
      breakdownEl.innerHTML = window.MathQuestions.BASIC_OPS.map((opKey) => {
        const meta = window.MathQuestions.OPERATIONS[opKey];
        const opStat = stats.operationStats[opKey] || { correct: 0, total: 0 };
        const pct =
          opStat.total > 0
            ? Math.round((opStat.correct / opStat.total) * 100)
            : 0;
        return `
          <div class="op-bar-item">
            <div class="op-bar-top">
              <span>${meta.icon} ${meta.label}</span>
              <span>${opStat.total > 0 ? `${pct}% (${opStat.correct}/${opStat.total})` : 'No data yet'}</span>
            </div>
            <div class="op-bar-track">
              <div class="op-bar-fill" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Math Level History Table
    const historyBody = document.getElementById('history-table-body');
    const historyEmpty = document.getElementById('history-empty');
    const historyWrap = document.getElementById('history-table-wrap');

    if (stats.levelHistory.length === 0) {
      historyEmpty.hidden = false;
      historyWrap.hidden = true;
      historyBody.innerHTML = '';
    } else {
      historyEmpty.hidden = true;
      historyWrap.hidden = false;
      historyBody.innerHTML = stats.levelHistory
        .map((row) => {
          const opMeta = window.MathQuestions.OPERATIONS[row.operation] || {
            icon: '',
            label: row.operation,
          };
          const diffMeta = window.MathQuestions.DIFFICULTIES[row.difficulty] || {
            shortLabel: row.difficulty,
          };
          return `
            <tr>
              <td>${escapeHtml(formatDate(row.date))}</td>
              <td><strong>${escapeHtml(row.playerName)}</strong></td>
              <td>${escapeHtml(opMeta.icon)} ${escapeHtml(opMeta.label)}</td>
              <td>${escapeHtml(diffMeta.shortLabel)}</td>
              <td><strong>${escapeHtml(row.score)}</strong></td>
              <td>${escapeHtml(row.accuracy)}%</td>
              <td>${escapeHtml(row.levelEmoji)} ${escapeHtml(row.levelTitle)}</td>
            </tr>
          `;
        })
        .join('');
    }
  }

  /**
   * Render Top 20 Leaderboard filtered by operation.
   */
  function renderLeaderboard(filterOp = 'all') {
    const list = window.MathStorage.getLeaderboard();
    const clearBtn = document.getElementById('clear-leaderboard-btn');
    if (clearBtn) {
      clearBtn.disabled = list.length === 0;
    }

    const filtered =
      filterOp === 'all'
        ? list
        : list.filter((item) => item.operation === filterOp);

    const emptyEl = document.getElementById('leaderboard-empty');
    const wrapEl = document.getElementById('leaderboard-table-wrap');
    const bodyEl = document.getElementById('leaderboard-table-body');

    if (filtered.length === 0) {
      emptyEl.hidden = false;
      wrapEl.hidden = true;
      bodyEl.innerHTML = '';
      return;
    }

    emptyEl.hidden = true;
    wrapEl.hidden = false;

    bodyEl.innerHTML = filtered
      .slice(0, 20)
      .map((entry, idx) => {
        const rank = idx + 1;
        const rankDisplay =
          rank === 1 ? '🥇 #1' : rank === 2 ? '🥈 #2' : rank === 3 ? '🥉 #3' : `#${rank}`;
        const opMeta = window.MathQuestions.OPERATIONS[entry.operation] || {
          icon: '',
          label: entry.operation,
        };
        return `
          <tr>
            <td class="rank-cell">${rankDisplay}</td>
            <td><strong>${escapeHtml(entry.playerName)}</strong></td>
            <td><strong>${escapeHtml(entry.score)}</strong></td>
            <td>${escapeHtml(entry.accuracy)}%</td>
            <td>${escapeHtml(opMeta.icon)} ${escapeHtml(opMeta.label)}</td>
            <td>${escapeHtml(formatDate(entry.date))}</td>
          </tr>
        `;
      })
      .join('');
  }

  /**
   * Render Achievements Gallery with lock status and cumulative progress bars.
   */
  function renderAchievements() {
    const achievements = window.MathStorage.getAchievementsWithState();
    const stats = window.MathStorage.getStats();
    const rankInfo = window.MathQuestions.getCareerRank(stats.totalCorrect || 0);
    const unlockedCount = achievements.filter((a) => a.unlocked).length;

    const summaryEl = document.getElementById('achievements-summary');
    if (summaryEl) {
      summaryEl.textContent = `${unlockedCount} / ${achievements.length} Unlocked`;
    }

    const rankCardEl = document.getElementById('career-rank-card');
    if (rankCardEl) {
      const nextText = rankInfo.nextRank
        ? `Next: ${rankInfo.nextRank.emoji} ${rankInfo.nextRank.title} (${rankInfo.totalCorrect} / ${rankInfo.nextRank.minCorrect})`
        : 'Maximum Arithmetic Rank Reached!';

      const ladderHtml = window.MathQuestions.CAREER_RANKS.map((r) => {
        const reached = rankInfo.totalCorrect >= r.minCorrect;
        return `
          <div class="ladder-step ${reached ? 'reached' : ''}">
            <span class="ladder-step-emoji" aria-hidden="true">${escapeHtml(r.emoji)}</span>
            <span>${escapeHtml(r.title)}</span>
            <span class="ladder-step-req">${r.minCorrect}+ solved</span>
          </div>
        `;
      }).join('');

      rankCardEl.innerHTML = `
        <div class="career-rank-top">
          <div class="career-rank-main">
            <div class="career-rank-emoji" aria-hidden="true">${escapeHtml(rankInfo.emoji)}</div>
            <div>
              <div class="career-rank-kicker">Player Arithmetic Rank · Tier ${rankInfo.rankNumber} / ${rankInfo.totalRanks}</div>
              <h2 class="career-rank-title">${escapeHtml(rankInfo.title)}</h2>
              <div class="career-rank-sub">${rankInfo.totalCorrect} total correct answers solved</div>
            </div>
          </div>
          <div class="career-rank-progress-wrap">
            <div class="career-rank-progress-label">
              <span>${escapeHtml(nextText)}</span>
              <span>${rankInfo.progressPct}%</span>
            </div>
            <div class="op-bar-track">
              <div class="op-bar-fill" style="width: ${rankInfo.progressPct}%"></div>
            </div>
          </div>
        </div>
        <div class="career-ladder" aria-label="Arithmetic Rank Progression">
          ${ladderHtml}
        </div>
      `;
    }

    const gridEl = document.getElementById('achievements-grid');
    if (!gridEl) return;

    gridEl.innerHTML = achievements
      .map((ach) => {
        const progressHtml =
          typeof ach.progress === 'number' && ach.target
            ? `
            <div class="ach-progress-track">
              <div class="ach-progress-fill" style="width: ${Math.min(
                100,
                Math.round((ach.progress / ach.target) * 100)
              )}%"></div>
            </div>
            <div class="ach-status">${ach.progress} / ${ach.target}</div>
          `
            : '';

        return `
          <article class="achievement-card ${ach.unlocked ? 'unlocked' : 'locked'}">
            <div class="ach-icon" aria-hidden="true">${escapeHtml(ach.emoji)}</div>
            <div class="ach-body">
              <h2 class="ach-title">${escapeHtml(ach.title)}</h2>
              <p class="ach-desc">${escapeHtml(ach.description)}</p>
              <div class="ach-status">
                ${
                  ach.unlocked
                    ? `Unlocked ${escapeHtml(formatDate(ach.unlockedAt))}`
                    : 'Locked'
                }
              </div>
              ${!ach.unlocked ? progressHtml : ''}
            </div>
          </article>
        `;
      })
      .join('');
  }

  /**
   * Show animated Achievement Unlocked toast popup.
   */
  function showAchievementToast(achievement) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'achievement-toast';
    toast.innerHTML = `
      <div class="toast-emoji" aria-hidden="true">${escapeHtml(achievement.emoji)}</div>
      <div>
        <div class="toast-kicker">Achievement Unlocked!</div>
        <div class="toast-title">${escapeHtml(achievement.title)}</div>
      </div>
    `;

    container.appendChild(toast);
    window.setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'opacity 200ms ease, transform 200ms ease';
      window.setTimeout(() => toast.remove(), 220);
    }, 3600);
  }

  /**
   * Accessible custom confirmation modal (avoids window.confirm).
   */
  function showConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm }) {
    const modal = document.getElementById('confirm-modal');
    const titleEl = document.getElementById('confirm-title');
    const msgEl = document.getElementById('confirm-message');
    const cancelBtn = document.getElementById('confirm-cancel-btn');
    const acceptBtn = document.getElementById('confirm-accept-btn');

    if (!modal || !titleEl || !msgEl || !cancelBtn || !acceptBtn) return;

    titleEl.textContent = title;
    msgEl.textContent = message;
    acceptBtn.textContent = confirmLabel;
    modal.hidden = false;

    const cleanup = () => {
      modal.hidden = true;
      cancelBtn.removeEventListener('click', handleCancel);
      acceptBtn.removeEventListener('click', handleAccept);
      modal.removeEventListener('click', handleBackdrop);
      document.removeEventListener('keydown', handleKeydown);
    };

    const handleCancel = () => {
      window.MathAudio.playClick();
      cleanup();
    };

    const handleAccept = () => {
      window.MathAudio.playClick();
      cleanup();
      if (typeof onConfirm === 'function') onConfirm();
    };

    const handleBackdrop = (e) => {
      if (e.target === modal) handleCancel();
    };

    const handleKeydown = (e) => {
      if (e.key === 'Escape') handleCancel();
    };

    cancelBtn.addEventListener('click', handleCancel);
    acceptBtn.addEventListener('click', handleAccept);
    modal.addEventListener('click', handleBackdrop);
    document.addEventListener('keydown', handleKeydown);
    cancelBtn.focus();
  }

  /**
   * Show animated Level Up toast popup when progressive difficulty advances.
   */
  function showTierUpToast(tierLabel) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'achievement-toast';
    toast.innerHTML = `
      <div class="toast-emoji" aria-hidden="true">📈</div>
      <div>
        <div class="toast-kicker">Difficulty Increased!</div>
        <div class="toast-title">Now at ${escapeHtml(tierLabel)}</div>
      </div>
    `;

    container.appendChild(toast);
    window.setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'opacity 200ms ease, transform 200ms ease';
      window.setTimeout(() => toast.remove(), 220);
    }, 2600);
  }

  return {
    initFloatingBackground,
    showView,
    applyTheme,
    applySoundState,
    updateTimerDisplay,
    updateLiveStats,
    showFeedback,
    hideFeedback,
    renderResults,
    renderStats,
    renderLeaderboard,
    renderAchievements,
    showAchievementToast,
    showTierUpToast,
    showConfirmModal,
  };
})();
