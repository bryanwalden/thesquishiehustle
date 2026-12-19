/**
 * Enhanced Allowance Chores (4 quick tactile mini-games):
 * 1. Wipe the Counter ($9-$12)
 * 2. Sort the Toy Bin ($10-$15, ArrowLeft/A & ArrowRight/D + swipe!)
 * 3. Bubble Wrap Pop ($7-$11, drag-to-pop!)
 * 4. Restock the Rainbow Shelf ($12-$18, color/shape match!)
 * Plus: Chore Streak Multiplier, Broke Bonus (+$3 if cash < $5),
 * Personal Best speedrun bonus (+$3), and random Fluff Spray drops!
 */
import { store } from './state.js';
import { sound } from './audio.js';
import { haptic, burstConfetti } from './effects.js';

let activeChore = null;
let keyHandler = null;

function clearKeyHandler() {
  if (keyHandler) {
    window.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  }
}

export function renderChoresView(container, ctx) {
  clearKeyHandler();
  if (activeChore === 'wipe') return renderWipeChore(container, ctx);
  if (activeChore === 'sort') return renderSortChore(container, ctx);
  if (activeChore === 'bubbles') return renderBubbleChore(container, ctx);
  if (activeChore === 'restock') return renderRestockChore(container, ctx);

  const streak = store.state.choreStreak || 0;
  const mult = store.getChoreMultiplier();
  const streakMult = 1 + Math.min(5, streak) * 0.1;
  const rec = store.state.choreRecords || {};

  container.innerHTML = `
    <section class="chores-view" aria-label="Allowance Chores">
      <div class="chores-intro card">
        <div>
          <h2 class="section-title">🏠 Allowance Chores</h2>
          <p class="section-sub">
            Finish quick mini-games for cash! Streak: <strong>${streak}</strong> (×${(mult * streakMult).toFixed(2)} pay)
            ${store.state.cash < 5 ? ' · <strong>Broke Bonus +$3 active!</strong>' : ''}
          </p>
        </div>
        <span class="chores-stat">${store.state.stats.choresCompleted} done</span>
      </div>

      <div class="chores-grid">
        <article class="chore-card card">
          <div class="chore-icon" aria-hidden="true">🧽</div>
          <h3>Wipe the Counter</h3>
          <p>Scrub away 8 sticky spots by dragging your finger or mouse over them.</p>
          <span class="chore-pay">Base $9–$12${rec.wipe ? ` · PB ${rec.wipe}s` : ''}</span>
          <button type="button" class="btn btn-mint btn-chunky btn-full" data-start-chore="wipe">Start Chore</button>
        </article>

        <article class="chore-card card">
          <div class="chore-icon" aria-hidden="true">🧺</div>
          <h3>Sort the Toy Bin</h3>
          <p>Sort 8 items (keys ←/A or →/D, or swipe!) into Soft Squishies vs Hard Blocks.</p>
          <span class="chore-pay">Base $10–$15${rec.sort ? ` · PB ${rec.sort}s` : ''}</span>
          <button type="button" class="btn btn-primary btn-chunky btn-full" data-start-chore="sort">Start Chore</button>
        </article>

        <article class="chore-card card">
          <div class="chore-icon" aria-hidden="true">🫧</div>
          <h3>Bubble Wrap Pop</h3>
          <p>Tap or drag across all 16 squishy bubbles for a speed bonus!</p>
          <span class="chore-pay">Base $7–$11${rec.bubbles ? ` · PB ${rec.bubbles}s` : ''}</span>
          <button type="button" class="btn btn-soft btn-chunky btn-full" data-start-chore="bubbles">Start Chore</button>
        </article>

        <article class="chore-card card">
          <div class="chore-icon" aria-hidden="true">🌈</div>
          <h3>Restock the Shelf</h3>
          <p>Tap the matching colored squishie bin 6 times as fast as you can!</p>
          <span class="chore-pay">Base $12–$18${rec.restock ? ` · PB ${rec.restock}s` : ''}</span>
          <button type="button" class="btn btn-butter btn-chunky btn-full" data-start-chore="restock">Start Chore</button>
        </article>
      </div>
    </section>
  `;

  container.onclick = (e) => {
    const btn = e.target.closest('[data-start-chore]');
    if (btn) {
      sound.playPop(1.05);
      activeChore = btn.dataset.startChore;
      renderChoresView(container, ctx);
    }
  };
}

function finishChore(container, ctx, choreId, basePay, label, durationSec) {
  clearKeyHandler();
  const streakBonus = 1 + Math.min(5, store.state.choreStreak || 0) * 0.1;
  const brokeBonus = store.state.cash < 5 ? 3 : 0;
  const payout = Math.round(basePay * store.getChoreMultiplier() * streakBonus) + brokeBonus;
  const { isRecord, gotSpray } = store.recordChoreComplete(choreId, payout, durationSec);
  sound.playCash();
  sound.playSuccess();
  haptic(25);
  burstConfetti({ count: isRecord ? 45 : 22 });

  const extras = [];
  if (brokeBonus) extras.push('Broke Bonus +$3');
  if (isRecord) extras.push(`New PB ${durationSec.toFixed(1)}s (+$3)!`);
  if (gotSpray) extras.push('+1 Fluff Spray!');
  ctx.toast(`${label}! Earned $${payout}${extras.length ? ` · ${extras.join(' ')}` : ''}`, 'success');
  activeChore = null;
  renderChoresView(container, ctx);
}

/* ─── Chore 1: Wipe the Counter ───────────────────────── */
function renderWipeChore(container, ctx) {
  const startedAt = performance.now();
  const spots = Array.from({ length: 8 }, (_, i) => ({
    id: i,
    x: 12 + (i % 4) * 23 + (Math.random() * 8 - 4),
    y: 22 + Math.floor(i / 4) * 44 + (Math.random() * 14 - 7),
    hp: 2,
  }));

  container.innerHTML = `
    <section class="chore-stage card">
      <div class="chore-stage__head">
        <div>
          <h2>🧽 Wipe the Counter</h2>
          <p id="wipe-status">Scrub 8 spots clean! (Drag or tap across them)</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="btn-chore-back">Back</button>
      </div>
      <div class="wipe-surface" id="wipe-surface">
        ${spots.map((sp) => `
          <button type="button" class="grime-spot" data-spot="${sp.id}" style="left:${sp.x}%;top:${sp.y}%;" aria-label="Clean spot ${sp.id + 1}">
            <span aria-hidden="true">${sp.id % 2 === 0 ? '🟤' : '🍯'}</span>
          </button>
        `).join('')}
      </div>
    </section>
  `;

  container.querySelector('#btn-chore-back').addEventListener('click', () => {
    sound.playClick(0.9);
    activeChore = null;
    renderChoresView(container, ctx);
  });

  const surface = container.querySelector('#wipe-surface');
  const status = container.querySelector('#wipe-status');
  let remaining = spots.length;
  let scrubbing = false;
  const lastTouch = new Map();

  function scrubSpot(btn) {
    const id = Number(btn.dataset.spot);
    const sp = spots[id];
    if (!sp || sp.hp <= 0) return;
    const now = performance.now();
    if (now - (lastTouch.get(id) || 0) < 110) return;
    lastTouch.set(id, now);
    sp.hp -= 1;
    sound.playScrub();
    haptic(10);
    if (sp.hp === 1) {
      btn.classList.add('is-fading');
    } else {
      btn.classList.add('is-clean');
      btn.disabled = true;
      remaining -= 1;
      status.textContent = remaining === 0 ? 'Sparkling clean!' : `${remaining} spot${remaining === 1 ? '' : 's'} left!`;
      if (remaining === 0) {
        const secs = (performance.now() - startedAt) / 1000;
        const pay = 9 + Math.floor(Math.random() * 4);
        setTimeout(() => finishChore(container, ctx, 'wipe', pay, 'Counter Wipe', secs), 260);
      }
    }
  }

  surface.addEventListener('pointerdown', (e) => {
    scrubbing = true;
    const spot = e.target.closest('.grime-spot');
    if (spot) scrubSpot(spot);
  });
  surface.addEventListener('pointermove', (e) => {
    if (!scrubbing) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const spot = el?.closest?.('.grime-spot');
    if (spot) scrubSpot(spot);
  });
  surface.addEventListener('pointerup', () => { scrubbing = false; });
  surface.addEventListener('pointercancel', () => { scrubbing = false; });
  surface.addEventListener('click', (e) => {
    const spot = e.target.closest('.grime-spot');
    if (spot) scrubSpot(spot);
  });
}

/* ─── Chore 2: Sort the Toy Bin ───────────────────────── */
function renderSortChore(container, ctx) {
  const startedAt = performance.now();
  const pool = [
    { emoji: '🍡', label: 'Mochi Ball', kind: 'soft' },
    { emoji: '🧸', label: 'Plush Bear', kind: 'soft' },
    { emoji: '🍩', label: 'Foam Donut', kind: 'soft' },
    { emoji: '☁️', label: 'Cloud Puff', kind: 'soft' },
    { emoji: '🍓', label: 'Berry Squish', kind: 'soft' },
    { emoji: '🧱', label: 'Wood Brick', kind: 'hard' },
    { emoji: '🪨', label: 'Smooth Rock', kind: 'hard' },
    { emoji: '🪵', label: 'Toy Log', kind: 'hard' },
    { emoji: '🔩', label: 'Metal Bolt', kind: 'hard' },
    { emoji: '🧊', label: 'Acrylic Cube', kind: 'hard' },
  ];

  const queue = Array.from({ length: 8 }, () => pool[Math.floor(Math.random() * pool.length)]);
  let idx = 0;
  let score = 0;

  function pickKind(kind) {
    const item = queue[idx];
    if (!item) return;
    if (kind === item.kind) {
      score += 1;
      sound.playComboPop(score);
      haptic(12);
    } else {
      sound.playDecline();
      haptic([12, 20, 12]);
    }
    idx += 1;
    if (idx >= queue.length) {
      const secs = (performance.now() - startedAt) / 1000;
      const pay = Math.max(8, Math.min(15, 10 + Math.max(0, score - 3)));
      finishChore(container, ctx, 'sort', pay, `Toy Sort (${score}/${queue.length})`, secs);
    } else {
      draw();
    }
  }

  keyHandler = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); pickKind('soft'); }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); pickKind('hard'); }
  };
  window.addEventListener('keydown', keyHandler);

  function draw() {
    const item = queue[idx];
    container.innerHTML = `
      <section class="chore-stage card">
        <div class="chore-stage__head">
          <div>
            <h2>🧺 Sort the Toy Bin</h2>
            <p>Item ${Math.min(idx + 1, queue.length)}/${queue.length} · Correct: <strong>${score}</strong> (Keys ←/→ or swipe!)</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btn-chore-back">Back</button>
        </div>
        <div class="sort-arena" id="sort-arena">
          <div class="sort-item-card" id="sort-swipe-card">
            <span class="sort-emoji" aria-hidden="true">${item.emoji}</span>
            <strong>${item.label}</strong>
          </div>
          <div class="sort-buttons">
            <button type="button" class="btn btn-primary btn-chunky" data-sort="soft">← Soft Squishie</button>
            <button type="button" class="btn btn-mint btn-chunky" data-sort="hard">Hard Block →</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('#btn-chore-back').addEventListener('click', () => {
      clearKeyHandler();
      sound.playClick(0.9);
      activeChore = null;
      renderChoresView(container, ctx);
    });

    container.querySelectorAll('[data-sort]').forEach((btn) => {
      btn.addEventListener('click', () => pickKind(btn.dataset.sort));
    });

    const card = container.querySelector('#sort-swipe-card');
    let sx = 0;
    card.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    card.addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx;
      if (dx < -45) pickKind('soft');
      else if (dx > 45) pickKind('hard');
    });
  }

  draw();
}

/* ─── Chore 3: Bubble Wrap Pop (with drag-to-pop!) ─────── */
function renderBubbleChore(container, ctx) {
  let left = 16;
  const startedAt = performance.now();
  let dragging = false;

  container.innerHTML = `
    <section class="chore-stage card">
      <div class="chore-stage__head">
        <div>
          <h2>🫧 Bubble Wrap Pop</h2>
          <p id="bubble-status">Tap or slide across all 16 bubbles!</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="btn-chore-back">Back</button>
      </div>
      <div class="bubble-grid" id="bubble-grid">
        ${Array.from({ length: 16 }, (_, i) => `
          <button type="button" class="pop-bubble" data-bubble="${i}" aria-label="Pop bubble ${i + 1}"></button>
        `).join('')}
      </div>
    </section>
  `;

  container.querySelector('#btn-chore-back').addEventListener('click', () => {
    sound.playClick(0.9);
    activeChore = null;
    renderChoresView(container, ctx);
  });

  const grid = container.querySelector('#bubble-grid');
  const status = container.querySelector('#bubble-status');

  function popBtn(btn) {
    if (!btn || btn.classList.contains('is-popped')) return;
    btn.classList.add('is-popped');
    btn.disabled = true;
    left -= 1;
    sound.playComboPop(16 - left);
    haptic(10);
    status.textContent = left === 0 ? 'All popped!' : `${left} bubble${left === 1 ? '' : 's'} left!`;
    if (left === 0) {
      const secs = (performance.now() - startedAt) / 1000;
      const speedBonus = secs < 6 ? 2 : secs < 10 ? 1 : 0;
      const pay = 7 + Math.floor(Math.random() * 3) + speedBonus;
      setTimeout(() => finishChore(container, ctx, 'bubbles', pay, 'Bubble Pop', secs), 250);
    }
  }

  grid.addEventListener('pointerdown', (e) => {
    dragging = true;
    popBtn(e.target.closest('.pop-bubble'));
  });
  grid.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    popBtn(el?.closest?.('.pop-bubble'));
  });
  grid.addEventListener('pointerup', () => { dragging = false; });
  grid.addEventListener('pointercancel', () => { dragging = false; });
  grid.addEventListener('click', (e) => popBtn(e.target.closest('.pop-bubble')));
}

/* ─── Chore 4: Restock the Rainbow Shelf ──────────────── */
function renderRestockChore(container, ctx) {
  const startedAt = performance.now();
  const bins = [
    { id: 'pink', label: 'Berry Pink', emoji: '🍓', color: '#FFB8D2' },
    { id: 'mint', label: 'Matcha Mint', emoji: '🍵', color: '#A8F0D2' },
    { id: 'sky', label: 'Ocean Sky', emoji: '🫐', color: '#B3E5FC' },
    { id: 'gold', label: 'Honey Gold', emoji: '🍯', color: '#FFE599' },
  ];
  let round = 0;
  const total = 6;
  let score = 0;

  function draw() {
    const target = bins[Math.floor(Math.random() * bins.length)];
    container.innerHTML = `
      <section class="chore-stage card">
        <div class="chore-stage__head">
          <div>
            <h2>🌈 Restock the Shelf</h2>
            <p>Round ${round + 1}/${total} · Match the bin! (Correct: <strong>${score}</strong>)</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btn-chore-back">Back</button>
        </div>
        <div class="restock-target" style="background:${target.color};">
          <span class="restock-emoji" aria-hidden="true">${target.emoji}</span>
          <strong>Put in: ${target.label}</strong>
        </div>
        <div class="restock-bins">
          ${bins.map((b) => `
            <button type="button" class="restock-btn" style="background:${b.color};" data-bin="${b.id}">
              <span aria-hidden="true">${b.emoji}</span>
              <span>${b.label}</span>
            </button>
          `).join('')}
        </div>
      </section>
    `;

    container.querySelector('#btn-chore-back').addEventListener('click', () => {
      sound.playClick(0.9);
      activeChore = null;
      renderChoresView(container, ctx);
    });

    container.querySelectorAll('[data-bin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.bin === target.id) {
          score += 1;
          sound.playComboPop(score + 2);
          haptic(14);
        } else {
          sound.playDecline();
        }
        round += 1;
        if (round >= total) {
          const secs = (performance.now() - startedAt) / 1000;
          const pay = Math.max(10, 12 + score);
          finishChore(container, ctx, 'restock', pay, `Restock (${score}/${total})`, secs);
        } else {
          draw();
        }
      });
    });
  }

  draw();
}
