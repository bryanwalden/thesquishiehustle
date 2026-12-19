/**
 * Visual juice & accessibility helpers:
 * Confetti canvas bursts, floating delta popups, haptics, SR announcer,
 * and emoji collection showcase clipboard export.
 */

let confettiCanvas = null;
let confettiCtx = null;
let confettiParticles = [];
let confettiRaf = null;
let hapticsEnabled = true;
let reducedMotionPref = false;

export function configureEffects({ haptics = true, reducedMotion = false } = {}) {
  hapticsEnabled = Boolean(haptics);
  reducedMotionPref = Boolean(reducedMotion);
}

function isReducedMotion() {
  if (reducedMotionPref) return true;
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function haptic(pattern = 18) {
  if (!hapticsEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(pattern); } catch { /* ignore */ }
  }
}

export function announce(message) {
  const el = document.getElementById('sr-announcer');
  if (!el) return;
  el.textContent = '';
  setTimeout(() => { el.textContent = message; }, 20);
}

export function floatDelta(text, tone = 'cash') {
  const layer = document.getElementById('float-layer');
  if (!layer) return;
  const el = document.createElement('div');
  el.className = `float-delta float-delta--${tone}`;
  el.textContent = text;
  const jitterX = Math.round((Math.random() - 0.5) * 90);
  el.style.setProperty('--fx', `${jitterX}px`);
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

function ensureCanvas() {
  if (!confettiCanvas) {
    confettiCanvas = document.getElementById('confetti-canvas');
    if (confettiCanvas) confettiCtx = confettiCanvas.getContext('2d');
  }
  if (!confettiCanvas) return false;
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
  return true;
}

export function burstConfetti({ count = 36, colors = ['#FF6B9E', '#FFD166', '#43CFA4', '#A58BFF', '#63C5F2'] } = {}) {
  if (isReducedMotion() || typeof window === 'undefined') return;
  if (!ensureCanvas() || !confettiCtx) return;

  const cap = Math.min(count, 80 - confettiParticles.length);
  const cx = window.innerWidth * 0.5;
  const cy = window.innerHeight * 0.34;
  for (let i = 0; i < cap; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 4 + Math.random() * 7;
    confettiParticles.push({
      x: cx + (Math.random() - 0.5) * 80,
      y: cy + (Math.random() - 0.5) * 40,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4.5,
      size: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.25,
      color: colors[i % colors.length],
      life: 1,
      decay: 0.012 + Math.random() * 0.012,
    });
  }

  if (confettiRaf === null) {
    confettiRaf = requestAnimationFrame(tickConfetti);
  }
}

function tickConfetti() {
  if (!confettiCtx || !confettiCanvas) {
    confettiRaf = null;
    return;
  }
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  confettiParticles = confettiParticles.filter((p) => p.life > 0);
  for (const p of confettiParticles) {
    p.vy += 0.22;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vrot;
    p.life -= p.decay;
    confettiCtx.save();
    confettiCtx.globalAlpha = Math.max(0, p.life);
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate(p.rot);
    confettiCtx.fillStyle = p.color;
    confettiCtx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
    confettiCtx.restore();
  }
  if (confettiParticles.length > 0) {
    confettiRaf = requestAnimationFrame(tickConfetti);
  } else {
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiRaf = null;
  }
}

export async function copyShowcase(state, score, rankTitle) {
  const top = [...(state.inventory || [])]
    .sort((a, b) => (b.currentValue || 0) - (a.currentValue || 0))
    .slice(0, 5)
    .map((s) => `${s.isShiny ? '💫' : s.rarity === 'Secret' ? '🌟' : s.rarity === 'Ultra' ? '✨' : '🫧'} ${s.name} ($${s.currentValue})`)
    .join('\n');

  const stars = state.prestige > 0 ? ` ${'★'.repeat(Math.min(5, state.prestige))}` : '';
  const text = [
    `🫧 Squishie Hunt & Trade Showcase${stars}`,
    `Rank: ${rankTitle} · Score: ${score.toLocaleString()} · Trip #${state.tripCount}`,
    `Codex: ${Object.keys(state.gallery || {}).length} found · Badges: ${Object.keys(state.badges || {}).length}/18`,
    `Cash: $${state.cash} · Squishes: ${state.stats?.totalSquishes || 0}`,
    top ? `\nTop Shelf:\n${top}` : '',
  ].filter(Boolean).join('\n');

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true, text };
    }
  } catch {
    // Fallback below
  }
  return { ok: false, text };
}
