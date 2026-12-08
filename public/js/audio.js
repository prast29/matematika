/**
 * MathAudio — Synthesized Web Audio API Sound Effects
 * Generates crisp, child-friendly audio cues with zero external audio files.
 */
window.MathAudio = (() => {
  let ctx = null;
  let muted = false;

  /**
   * Lazily create or resume the browser AudioContext on user gesture.
   * @returns {AudioContext|null}
   */
  function getContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  /**
   * Play a single synthesized tone envelope.
   * @param {number} freq
   * @param {number} durationSec
   * @param {OscillatorType} type
   * @param {number} volume
   * @param {number} startDelaySec
   * @param {number|null} endFreq
   */
  function playTone(
    freq,
    durationSec,
    type = 'sine',
    volume = 0.14,
    startDelaySec = 0,
    endFreq = null
  ) {
    const audioCtx = getContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime + startDelaySec;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + durationSec
      );
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
  }

  function isMuted() {
    return muted;
  }

  function playClick() {
    playTone(540, 0.055, 'triangle', 0.08, 0, 680);
  }

  function playCorrect() {
    playTone(523.25, 0.11, 'triangle', 0.14, 0); // C5
    playTone(659.25, 0.12, 'triangle', 0.14, 0.07); // E5
    playTone(783.99, 0.18, 'triangle', 0.16, 0.14); // G5
  }

  function playWrong() {
    playTone(230, 0.16, 'sawtooth', 0.09, 0, 175);
    playTone(175, 0.2, 'sawtooth', 0.09, 0.14, 130);
  }

  function playCountdownBeep(secondsLeft) {
    const pitch = secondsLeft <= 1 ? 880 : 620;
    playTone(pitch, 0.06, 'sine', 0.07, 0);
  }

  function playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      playTone(freq, 0.16, 'triangle', 0.14, idx * 0.09);
    });
  }

  function playAchievement() {
    const notes = [659.25, 880, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      playTone(freq, 0.18, 'sine', 0.13, idx * 0.08);
    });
  }

  function playGameComplete() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      playTone(freq, 0.22, 'triangle', 0.13, idx * 0.1);
    });
  }

  return {
    setMuted,
    isMuted,
    playClick,
    playCorrect,
    playWrong,
    playCountdownBeep,
    playLevelUp,
    playAchievement,
    playGameComplete,
  };
})();
