/**
 * Enhanced Sensory Squish Pad:
 * - Idle-sleeping RAF harmonic spring physics (stops when settled!)
 * - 4 Physics Presets (Natural, Slow-Rise, Hyper Jelly, Stretch Mochi)
 * - 4 Play Mats (Pastel Desk, Cloud Cushion, Starlight Velvet, Boba Cafe)
 * - Squish Combo counter with escalating pentatonic chimes
 * - Pointer ripple ring, Bond Level (♥1-5) progress bar
 * - Prev/Next & Arrow-key switching, plus Gallery Try-Out Mode!
 */
import { store } from './state.js';
import { getMaterialMeta, getRarityMeta, getConditionLabel, getBondLevel } from './squishie-data.js';
import { renderSquishieSVG } from './squishie-svg.js';
import { sound } from './audio.js';
import { haptic } from './effects.js';

const PLAY_MATS = [
  { id: 'pastel', label: 'Pastel Desk' },
  { id: 'cloud', label: 'Cloud Cushion' },
  { id: 'starlight', label: 'Starlight' },
  { id: 'boba', label: 'Boba Cafe' },
];

const PHYSICS_MODES = {
  natural: { label: 'Natural', multK: 1.0, multD: 1.0, maxMult: 1.0 },
  slowrise: { label: 'Slow-Rise', multK: 0.45, multD: 0.88, maxMult: 1.15 },
  jelly: { label: 'Hyper Jelly', multK: 1.45, multD: 1.08, maxMult: 1.2 },
  stretch: { label: 'Stretch Mochi', multK: 0.85, multD: 0.98, maxMult: 1.28 },
};

let rafId = null;
let sessionSquishes = 0;
let comboCount = 0;
let lastComboTime = 0;

export function cleanupSquishPad() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

export function renderSquishPadView(container, ctx) {
  cleanupSquishPad();
  const inv = store.state.inventory;
  const tryOut = store.tryOutSquishie;

  if (!tryOut && inv.length === 0) {
    container.innerHTML = `
      <section class="squish-view card">
        <div class="empty-state">
          <p class="empty-emoji" aria-hidden="true">🫧</p>
          <h2>No Squishies Yet!</h2>
          <p>Hunt for a squishie in the shops to squeeze it on the Squish Pad.</p>
          <button type="button" class="btn btn-primary btn-chunky" id="btn-go-hunt">Go Hunt</button>
        </div>
      </section>
    `;
    container.querySelector('#btn-go-hunt').addEventListener('click', () => ctx.switchTab('hunt'));
    return;
  }

  const activeSq = tryOut || inv.find((x) => x.id === store.state.activeSquishId) || inv[0];
  if (!tryOut) store.state.activeSquishId = activeSq.id;
  const activeIdx = tryOut ? -1 : inv.findIndex((x) => x.id === activeSq.id);

  const mat = getMaterialMeta(activeSq.material);
  const rarity = getRarityMeta(activeSq.rarity);
  const cond = getConditionLabel(activeSq);
  const bond = getBondLevel(activeSq.squishCount || 0);
  const playMat = store.state.settings.squishMat || 'pastel';
  const modeKey = store.state.settings.squishMode || 'natural';
  const mode = PHYSICS_MODES[modeKey] || PHYSICS_MODES.natural;

  container.innerHTML = `
    <section class="squish-view" aria-label="Sensory Squish Pad">
      <div class="squish-stage card mat-${playMat}">
        ${tryOut ? `
          <div class="tryout-banner">
            <span>🧪 Studio Try-Out Preview</span>
            <button type="button" class="btn btn-soft btn-sm" id="btn-exit-tryout">Back to My Shelf</button>
          </div>
        ` : ''}

        <div class="squish-stage__head">
          <div>
            <div class="badge-cluster" style="margin-bottom:4px;">
              <span class="rarity-pill" style="background:${rarity.bg};color:${rarity.color};">${activeSq.rarity}</span>
              ${activeSq.isShiny ? '<span class="new-pill">💫 SHINY</span>' : ''}
            </div>
            <h2 class="squish-title">${escapeHtml(activeSq.name)}</h2>
            <p class="squish-sub">${mat.physics.label} · ${cond.label}${activeSq.isFake ? ' · Bootleg Squeak!' : ''}</p>
            ${!tryOut ? `
              <div class="bond-row">
                <span class="bond-hearts">${bond.hearts}</span>
                <span class="bond-text">Bond Lv.${bond.level}</span>
                <div class="bond-bar"><span id="bond-fill" style="width:${bond.pct}%;"></span></div>
              </div>
            ` : ''}
          </div>
          <div class="squish-counters">
            <div class="counter-pill">
              <span class="counter-pill__num" id="squish-combo">×${comboCount || 0}</span>
              <span class="counter-pill__lbl">Combo</span>
            </div>
            <div class="counter-pill">
              <span class="counter-pill__num" id="squish-session-count">${sessionSquishes}</span>
              <span class="counter-pill__lbl">Session</span>
            </div>
            <div class="counter-pill">
              <span class="counter-pill__num" id="squish-total-count">${store.state.stats.totalSquishes}</span>
              <span class="counter-pill__lbl">Total</span>
            </div>
          </div>
        </div>

        <div class="squish-arena" id="squish-arena" role="button" tabindex="0" aria-label="Press, hold, or drag to squish ${escapeHtml(activeSq.name)}">
          <div class="squish-ripples" id="squish-ripples" aria-hidden="true"></div>
          <div class="squish-particles" id="squish-particles" aria-hidden="true"></div>
          <div class="squish-mat-ring" aria-hidden="true"></div>
          <div class="squish-actor" id="squish-actor">
            <div class="sq-face-normal">${renderSquishieSVG(activeSq, { size: 240, hideShadow: true })}</div>
            <div class="sq-face-squished">${renderSquishieSVG(activeSq, { size: 240, hideShadow: true, overrideFace: 'squished' })}</div>
          </div>
          <p class="squish-hint" aria-hidden="true">Press, hold &amp; drag · ←/→ arrows switch toys</p>
        </div>

        <div class="squish-controls-row">
          <div class="preset-pills" role="group" aria-label="Physics feel">
            ${Object.entries(PHYSICS_MODES).map(([k, v]) => `
              <button type="button" class="pill-toggle ${modeKey === k ? 'is-active' : ''}" data-mode="${k}">${v.label}</button>
            `).join('')}
          </div>
          <div class="preset-pills" role="group" aria-label="Play mat theme">
            ${PLAY_MATS.map((m) => `
              <button type="button" class="pill-toggle ${playMat === m.id ? 'is-active' : ''}" data-mat="${m.id}">${m.label}</button>
            `).join('')}
          </div>
        </div>

        <div class="squish-actions">
          ${!tryOut && inv.length > 1 ? `<button type="button" class="btn btn-soft btn-chunky" id="btn-prev-sq" aria-label="Previous squishie">‹ Prev</button>` : ''}
          <button type="button" class="btn btn-soft btn-chunky" id="btn-poke-squish">Poke!</button>
          <button type="button" class="btn btn-mint btn-chunky" id="btn-mega-squish">Big Squish</button>
          <button type="button" class="btn btn-soft btn-chunky" id="btn-inspect-active">Inspect</button>
          ${!tryOut && inv.length > 1 ? `<button type="button" class="btn btn-soft btn-chunky" id="btn-next-sq" aria-label="Next squishie">Next ›</button>` : ''}
        </div>
      </div>

      ${!tryOut ? `
        <div class="squish-tray-wrap">
          <div class="squish-tray-head">
            <h3 class="drawer-title">Pick a Squishie</h3>
            <span class="drawer-hint">Swipe horizontally</span>
          </div>
          <div class="squish-scroller" role="region" aria-label="Your squishies" tabindex="0">
            ${inv.map((sq) => `
              <button
                type="button"
                class="squish-thumb ${sq.id === activeSq.id ? 'is-active' : ''}"
                data-pick-squish="${sq.id}"
                aria-pressed="${sq.id === activeSq.id}"
              >
                ${renderSquishieSVG(sq, { size: 74, hideShadow: true })}
                <span>${escapeHtml(sq.name)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </section>
  `;

  const arena = container.querySelector('#squish-arena');
  const actor = container.querySelector('#squish-actor');
  const particles = container.querySelector('#squish-particles');
  const ripples = container.querySelector('#squish-ripples');
  const sessionEl = container.querySelector('#squish-session-count');
  const totalEl = container.querySelector('#squish-total-count');
  const comboEl = container.querySelector('#squish-combo');
  const bondFill = container.querySelector('#bond-fill');

  const phys = mat.physics;
  const effectiveK = phys.stiffness * mode.multK;
  const effectiveD = Math.min(0.92, phys.damping * mode.multD);
  const maxSquish = Math.min(0.5, phys.maxSquish * mode.maxMult);
  const reducedMotion = store.state.settings.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let sx = 1, sy = 1, vx = 0, vy = 0;
  let tx = 0, ty = 0, vtx = 0, vty = 0;
  let skew = 0, vskew = 0;
  let targetSx = 1, targetSy = 1, targetTx = 0, targetTy = 0, targetSkew = 0;
  let isDown = false;
  let startX = 0, startY = 0;

  function wakePhysics() {
    if (rafId === null) rafId = requestAnimationFrame(step);
  }

  function step() {
    if (!arena.isConnected) {
      rafId = null;
      return;
    }

    vx = (vx + (targetSx - sx) * effectiveK) * effectiveD;
    vy = (vy + (targetSy - sy) * effectiveK) * effectiveD;
    sx += vx;
    sy += vy;

    vtx = (vtx + (targetTx - tx) * effectiveK) * effectiveD;
    vty = (vty + (targetTy - ty) * effectiveK) * effectiveD;
    tx += vtx;
    ty += vty;

    vskew = (vskew + (targetSkew - skew) * effectiveK) * effectiveD;
    skew += vskew;

    actor.style.transform = reducedMotion
      ? `scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`
      : `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) skewX(${skew.toFixed(1)}deg)`;

    const settled = !isDown &&
      Math.abs(sx - targetSx) < 0.002 && Math.abs(sy - targetSy) < 0.002 &&
      Math.abs(vx) < 0.002 && Math.abs(vy) < 0.002 &&
      Math.abs(tx - targetTx) < 0.15 && Math.abs(ty - targetTy) < 0.15;

    if (settled) {
      rafId = null;
    } else {
      rafId = requestAnimationFrame(step);
    }
  }

  function spawnRipple(clientX, clientY) {
    if (reducedMotion || !ripples) return;
    const rect = arena.getBoundingClientRect();
    const x = clientX ? clientX - rect.left : rect.width * 0.5;
    const y = clientY ? clientY - rect.top : rect.height * 0.5;
    const ring = document.createElement('span');
    ring.className = 'sq-ripple';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    ripples.appendChild(ring);
    setTimeout(() => ring.remove(), 550);
  }

  function spawnParticles(count = 6) {
    if (reducedMotion) return;
    const glyphs = activeSq.isShiny ? ['💫', '✨', '⭐']
      : activeSq.material === 'jelly' ? ['🫧', '💧', '○']
        : activeSq.material === 'glitter' || activeSq.material === 'holo' ? ['✨', '⭐', '✦']
          : activeSq.material === 'glow' ? ['✦', '💫', '⋆']
            : activeSq.material === 'fake' ? ['!', '⚡', '·']
              : ['♡', '✨', '•'];

    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'sq-particle';
      p.textContent = glyphs[i % glyphs.length];
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const dist = 56 + Math.random() * 68;
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist - 26}px`);
      p.style.setProperty('--dur', `${0.55 + Math.random() * 0.35}s`);
      particles.appendChild(p);
      setTimeout(() => p.remove(), 950);
    }
  }

  function bumpCounter() {
    const now = performance.now();
    if (now - lastComboTime < 1400) comboCount += 1;
    else comboCount = 1;
    lastComboTime = now;

    sessionSquishes += 1;
    if (!tryOut) {
      store.incrementSquish(activeSq.id);
      const updated = store.state.inventory.find((x) => x.id === activeSq.id);
      if (updated && bondFill) {
        bondFill.style.width = `${getBondLevel(updated.squishCount).pct}%`;
      }
    }
    sessionEl.textContent = String(sessionSquishes);
    totalEl.textContent = String(store.state.stats.totalSquishes);
    comboEl.textContent = `×${comboCount}`;
    if (comboCount >= 3) sound.playComboPop(comboCount - 1);
  }

  function triggerSquish(intensity = 0.75, cx = null, cy = null) {
    actor.classList.add('is-squished');
    const depth = Math.min(maxSquish, maxSquish * intensity);
    targetSy = 1 - depth;
    targetSx = 1 + depth * 0.95;
    targetTy = depth * 32;
    sound.playSquishDown(intensity, activeSq.material);
    haptic(intensity > 0.9 ? 26 : 14);
    bumpCounter();
    spawnRipple(cx, cy);
    spawnParticles(intensity > 0.85 ? 9 : 5);
    wakePhysics();
  }

  function releaseSquish() {
    if (!isDown && !actor.classList.contains('is-squished')) return;
    isDown = false;
    actor.classList.remove('is-squished');
    targetSx = 1;
    targetSy = 1;
    targetTx = 0;
    targetTy = 0;
    targetSkew = 0;
    vy += activeSq.material === 'jelly' || modeKey === 'jelly' ? 0.14 : activeSq.material === 'velvet' ? 0.04 : 0.08;
    vx -= activeSq.material === 'jelly' || modeKey === 'jelly' ? 0.12 : 0.06;
    sound.playSquishRelease(activeSq.material);
    wakePhysics();
  }

  function switchNeighbor(delta) {
    if (tryOut || inv.length < 2) return;
    const nextIdx = (activeIdx + delta + inv.length) % inv.length;
    store.state.activeSquishId = inv[nextIdx].id;
    store.save();
    sound.playPop(1.05);
    renderSquishPadView(container, ctx);
  }

  arena.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    arena.setPointerCapture?.(e.pointerId);
    isDown = true;
    startX = e.clientX;
    startY = e.clientY;
    triggerSquish(0.8, e.clientX, e.clientY);
  });

  arena.addEventListener('pointermove', (e) => {
    if (!isDown) return;
    const dx = Math.max(-78, Math.min(78, e.clientX - startX));
    const dy = Math.max(-56, Math.min(68, e.clientY - startY));
    targetTx = dx * 0.65;
    targetTy = dy * 0.55 + 10;
    targetSkew = dx * -0.18;
    const stretch = Math.min(0.32, Math.hypot(dx, dy) / 240);
    if (Math.abs(dy) > Math.abs(dx)) {
      targetSy = dy > 0 ? 1 - maxSquish * 0.9 : 1 + stretch;
      targetSx = dy > 0 ? 1 + maxSquish * 0.85 : 1 - stretch * 0.5;
    } else {
      targetSx = 1 + maxSquish * 0.65 + stretch;
      targetSy = 1 - maxSquish * 0.55 - stretch * 0.3;
    }
    wakePhysics();
  });

  arena.addEventListener('pointerup', releaseSquish);
  arena.addEventListener('pointercancel', releaseSquish);
  arena.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      triggerSquish(0.9);
      setTimeout(releaseSquish, 180);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      switchNeighbor(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      switchNeighbor(1);
    }
  });

  container.onclick = (e) => {
    if (e.target.closest('#btn-exit-tryout')) {
      store.tryOutSquishie = null;
      sound.playClick(0.95);
      renderSquishPadView(container, ctx);
      return;
    }
    if (e.target.closest('#btn-poke-squish')) {
      triggerSquish(0.6);
      setTimeout(releaseSquish, 140);
      return;
    }
    if (e.target.closest('#btn-mega-squish')) {
      triggerSquish(1.1);
      setTimeout(releaseSquish, 280);
      return;
    }
    if (e.target.closest('#btn-inspect-active')) {
      sound.playClick(1.05);
      ctx.openInspector(activeSq, Boolean(tryOut));
      return;
    }
    if (e.target.closest('#btn-prev-sq')) { switchNeighbor(-1); return; }
    if (e.target.closest('#btn-next-sq')) { switchNeighbor(1); return; }

    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) {
      store.updateSetting('squishMode', modeBtn.dataset.mode);
      sound.playClick(1.1);
      renderSquishPadView(container, ctx);
      return;
    }
    const matBtn = e.target.closest('[data-mat]');
    if (matBtn) {
      store.updateSetting('squishMat', matBtn.dataset.mat);
      sound.playClick(1.08);
      renderSquishPadView(container, ctx);
      return;
    }
    const pickBtn = e.target.closest('[data-pick-squish]');
    if (pickBtn) {
      sound.playPop(1.05);
      store.state.activeSquishId = pickBtn.dataset.pickSquish;
      store.save();
      renderSquishPadView(container, ctx);
    }
  };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
