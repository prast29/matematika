/**
 * MathConfetti — Lightweight Canvas Particle Confetti Engine
 * Triggers small bursts on correct answers and larger celebrations on victory.
 */
window.MathConfetti = (() => {
  const COLORS = [
    '#2563eb',
    '#10b981',
    '#f59e0b',
    '#e11d48',
    '#7c3aed',
    '#06b6d4',
  ];

  let canvas = null;
  let ctx = null;
  let particles = [];
  let rafId = null;

  function prefersReducedMotion() {
    return (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function ensureCanvas() {
    if (!canvas) {
      canvas = document.getElementById('confetti-canvas');
      if (canvas) {
        ctx = canvas.getContext('2d');
      }
    }
    if (canvas) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
  }

  function spawnParticles(count, originX, originY, spreadSpeed = 9) {
    if (prefersReducedMotion()) return;
    ensureCanvas();
    if (!ctx) return;

    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * spreadSpeed;
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5,
        size: 6 + Math.random() * 6,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 12,
        alpha: 1,
        decay: 0.014 + Math.random() * 0.012,
      });
    }

    if (!rafId) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function tick() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    particles = particles.filter((p) => p.alpha > 0.02);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24; // gentle gravity
      p.vx *= 0.985;
      p.rotation += p.vRot;
      p.alpha -= p.decay;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }

    if (particles.length > 0) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function burstSmall() {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.42;
    spawnParticles(28, cx, cy, 8);
  }

  function burstCelebration() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    spawnParticles(50, w * 0.28, h * 0.35, 11);
    spawnParticles(50, w * 0.72, h * 0.35, 11);
  }

  window.addEventListener('resize', () => {
    if (canvas) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
  });

  return {
    burstSmall,
    burstCelebration,
  };
})();
