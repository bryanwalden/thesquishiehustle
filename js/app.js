/**
 * App bootstrap, navigation, HUD updates, themes/accessibility sync,
 * enhanced Blind Bag Reveal (Shake & Listen + Pop Another),
 * Collectible Hang-Tag Inspector, Settings/Export/Import, keyboard shortcuts,
 * and safe render error boundary.
 */
import { store } from './state.js';
import { sound } from './audio.js';
import {
  getShapeMeta,
  getMaterialMeta,
  getPaletteMeta,
  getFaceMeta,
  getAccessoryMeta,
  getRarityMeta,
  getConditionLabel,
} from './squishie-data.js';
import { getSquishieLore } from './world.js';
import { getRankInfo } from './progression.js';
import { renderSquishieSVG } from './squishie-svg.js';
import { renderHuntView } from './hunt.js';
import { renderTradeView, handleTradeKey } from './trade.js';
import { renderSquishPadView, cleanupSquishPad } from './squish-pad.js';
import { renderChoresView } from './chores.js';
import { renderCollectionView } from './collection.js';
import { configureEffects, burstConfetti, haptic, announce } from './effects.js';

const viewRoot = document.getElementById('view-root');
const hudCash = document.getElementById('hud-cash');
const hudTrip = document.getElementById('hud-trip');
const hudRank = document.getElementById('hud-rank');
const navDotDesk = document.getElementById('nav-dot-desk');
const navDotMob = document.getElementById('nav-dot-mob');
const btnMute = document.getElementById('btn-mute');
const muteIcon = document.getElementById('mute-icon');
const btnSettings = document.getElementById('btn-settings');
const toastRegion = document.getElementById('toast-region');

const dialogBag = document.getElementById('dialog-blindbag');
const dialogInspector = document.getElementById('dialog-inspector');
const dialogSettings = document.getElementById('dialog-settings');
const dialogReset = document.getElementById('dialog-reset-confirm');

let currentTab = 'hunt';

/* Fallback for browsers without <dialog closedby="any"> */
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) dialog.close();
    });
  }
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', () => {
    if (dialog === dialogReset) {
      const choice = dialog.returnValue;
      dialog.returnValue = '';
      if (choice === 'confirm') {
        store.resetSave();
        dialogSettings.close();
        sound.playPop(0.95);
        toast('Save reset! Fresh starter shelf ready.', 'info');
        renderCurrentView();
      }
      return;
    }
    dialog.returnValue = '';
  });
}

function applyAppearanceSettings() {
  const s = store.state.settings;
  document.documentElement.dataset.theme = s.theme || 'cream';
  document.documentElement.classList.toggle('high-contrast', Boolean(s.highContrast));
  document.documentElement.classList.toggle('reduced-motion', Boolean(s.reducedMotion));
  configureEffects({ haptics: s.haptics !== false, reducedMotion: Boolean(s.reducedMotion) });

  // Sync settings modal controls
  document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.themePick === (s.theme || 'cream'));
  });
  const optMusic = document.getElementById('opt-music');
  const optHaptics = document.getElementById('opt-haptics');
  const optContrast = document.getElementById('opt-contrast');
  const optMotion = document.getElementById('opt-motion');
  const optVol = document.getElementById('opt-volume');
  if (optMusic) optMusic.checked = Boolean(s.musicEnabled);
  if (optHaptics) optHaptics.checked = s.haptics !== false;
  if (optContrast) optContrast.checked = Boolean(s.highContrast);
  if (optMotion) optMotion.checked = Boolean(s.reducedMotion);
  if (optVol) optVol.value = String(s.sfxVolume ?? 0.85);
}

function updateHud() {
  const rank = getRankInfo(store.state.xp);
  hudCash.textContent = `$${store.state.cash}`;
  hudTrip.textContent = `Trip ${store.state.tripCount}`;
  if (hudRank) {
    const stars = store.state.prestige > 0 ? ` ${'★'.repeat(Math.min(5, store.state.prestige))}` : '';
    hudRank.textContent = `Lv.${rank.level} ${rank.title}${stars}`;
  }
  const muted = store.state.settings.muted;
  btnMute.setAttribute('aria-pressed', String(muted));
  muteIcon.textContent = muted ? '🔇' : '🔊';

  const unread = store.getUnreadGoalsCount();
  for (const dot of [navDotDesk, navDotMob]) {
    if (!dot) continue;
    dot.hidden = unread <= 0;
    dot.textContent = unread > 0 ? String(unread) : '';
  }
  applyAppearanceSettings();
}

function toast(message, tone = 'info') {
  const el = document.createElement('div');
  el.className = `toast toast--${tone}`;
  el.textContent = message;
  toastRegion.appendChild(el);
  while (toastRegion.children.length > 3) {
    toastRegion.firstElementChild.remove();
  }
  announce(message);
  setTimeout(() => el.remove(), 3300);
}

function switchTab(tab) {
  if (tab === currentTab) return;
  cleanupSquishPad();
  currentTab = tab;
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  sound.playClick(1.05);
  renderCurrentView();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function openBlindBagReveal(squishie, tier, isNew) {
  const stage = document.getElementById('reveal-stage');
  const actions = document.getElementById('bag-modal-actions');
  const title = document.getElementById('bag-modal-title');
  title.textContent = tier.name;

  let shakes = 0;
  const clueText = ['Ultra', 'Secret'].includes(squishie.rarity) || squishie.isShiny
    ? 'Heavy & super sparkly shake!! ✨'
    : squishie.rarity === 'Rare'
      ? 'Ooh, feels chunky & plump!'
      : 'Light and squishy rattle~';

  stage.innerHTML = `
    <div class="bag-shake" id="bag-pop-trigger" role="button" tabindex="0" aria-label="Tap to rip open blind bag">
      <svg width="160" height="160" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <path d="M24,32 L96,32 L102,102 C102,108 96,112 88,112 L32,112 C24,112 18,108 18,102 Z" fill="${tier.color}" stroke="#3A2636" stroke-width="4" stroke-linejoin="round"/>
        <path d="M22,32 L29,16 L40,26 L50,15 L60,26 L70,15 L80,26 L91,16 L98,32 Z" fill="${tier.accent}" stroke="#3A2636" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="60" cy="72" r="24" fill="#FFFFFF" stroke="#3A2636" stroke-width="3.5"/>
        <text x="60" y="81" text-anchor="middle" font-size="30" font-weight="900" fill="#3A2636" font-family="ui-rounded, system-ui">?</text>
      </svg>
      <p id="bag-clue-text" style="margin:6px 0 0;font-weight:800;">Tap to shake &amp; rip open!</p>
    </div>
  `;
  actions.innerHTML = `<button type="button" class="btn btn-soft btn-chunky" id="btn-bag-shake">Shake &amp; Listen</button>`;

  const bagSlot = store.state.stores.blindBags.find((b) => b.tierId === tier.id);
  const canChain = bagSlot && bagSlot.purchasedCount < bagSlot.maxPerTrip && store.state.cash >= store.getEffectivePrice(tier.price);

  const reveal = () => {
    const rarity = getRarityMeta(squishie.rarity);
    sound.playBagTear();
    sound.playFanfare(squishie.rarity);
    haptic(['Ultra', 'Secret'].includes(squishie.rarity) || squishie.isShiny ? [30, 40, 60] : 22);
    if (['Rare', 'Ultra', 'Secret'].includes(squishie.rarity) || squishie.isShiny) {
      burstConfetti({ count: squishie.rarity === 'Secret' || squishie.isShiny ? 75 : 42 });
    }
    title.textContent = squishie.isShiny
      ? '💫 SHINY PULL! 💫'
      : squishie.rarity === 'Secret'
        ? '🌟 SECRET PULL! 🌟'
        : squishie.rarity === 'Ultra'
          ? '✨ ULTRA PULL! ✨'
          : 'You Pulled…';
    stage.innerHTML = `
      <div class="reveal-pop ${['Ultra', 'Secret'].includes(squishie.rarity) || squishie.isShiny ? 'has-starburst' : ''}">
        ${renderSquishieSVG(squishie, { size: 190 })}
        <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:6px 0;">
          <span class="rarity-pill" style="background:${rarity.bg};color:${rarity.color};">${squishie.rarity}</span>
          ${squishie.isShiny ? '<span class="new-pill">💫 SHINY</span>' : ''}
          ${squishie.editionSerial ? `<span class="new-pill">${squishie.editionSerial}</span>` : ''}
          ${isNew ? '<span class="new-pill">NEW DISCOVERY!</span>' : ''}
        </div>
        <h2 style="margin:4px 0;font-size:1.25rem;">${escapeHtml(squishie.name)}</h2>
        <p style="margin:0;color:var(--ink-muted);font-size:0.88rem;">
          Base Value: <strong>$${squishie.baseValue}</strong>${squishie.isFake ? ' · Wait, feels like stiff bootleg plastic!' : ''}
        </p>
      </div>
    `;
    actions.innerHTML = `
      ${canChain ? `<button type="button" class="btn btn-butter btn-chunky" id="bag-again-btn">Pop Another ($${store.getEffectivePrice(tier.price)})</button>` : ''}
      <button type="button" class="btn btn-soft btn-chunky" id="bag-play-btn">Squish It</button>
      <form method="dialog"><button type="submit" class="btn btn-primary btn-chunky" autofocus>Awesome!</button></form>
    `;
    actions.querySelector('#bag-play-btn').addEventListener('click', () => {
      store.tryOutSquishie = null;
      store.state.activeSquishId = squishie.id;
      store.save();
      dialogBag.close();
      switchTab('squish');
    });
    actions.querySelector('#bag-again-btn')?.addEventListener('click', () => {
      const next = store.openBlindBag(tier.id);
      if (!next.ok) {
        toast(next.error, 'warn');
        return;
      }
      sound.playBagCrinkle();
      openBlindBagReveal(next.squishie, next.tier, next.isNew);
      if (currentTab === 'hunt') renderHuntView(viewRoot, ctx);
    });
  };

  stage.querySelector('#bag-pop-trigger').addEventListener('click', reveal, { once: true });
  stage.querySelector('#bag-pop-trigger').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(); }
  }, { once: true });
  actions.querySelector('#btn-bag-shake').addEventListener('click', () => {
    shakes += 1;
    sound.playBagCrinkle();
    haptic(18);
    const clue = document.getElementById('bag-clue-text');
    if (clue) clue.textContent = clueText;
    if (shakes >= 2) reveal();
  });

  if (!dialogBag.open) dialogBag.showModal();
}

function openInspector(sq, isSnapshot = false) {
  const rarity = getRarityMeta(sq.rarity);
  const cond = getConditionLabel(sq);
  const lore = getSquishieLore(sq);
  const content = document.getElementById('inspector-content');
  const title = document.getElementById('inspector-title');
  title.textContent = sq.name;

  const isOwned = !isSnapshot && store.state.inventory.some((x) => x.id === sq.id);
  const isFav = (store.state.favoriteIds || []).includes(sq.id);
  const isDisplayed = (store.state.displayCaseIds || []).includes(sq.id);
  const decayPct = sq.baseValue > 0 ? Math.round(((sq.currentValue || sq.baseValue) / sq.baseValue) * 100) : 100;
  const sellPrice = isOwned ? Math.max(1, Math.round(store.getItemMarketValue(sq) * 0.72)) : 0;

  content.innerHTML = `
    <div class="inspector-hero">
      ${renderSquishieSVG(sq, { size: 170 })}
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
        <span class="rarity-pill" style="background:${rarity.bg};color:${rarity.color};">${sq.rarity}</span>
        ${sq.isShiny ? '<span class="new-pill">💫 SHINY</span>' : ''}
        ${sq.editionSerial ? `<span class="new-pill">${sq.editionSerial}</span>` : ''}
        ${isOwned ? `<span class="cond-pill cond-${cond.tone}">${cond.label}</span>` : '<span class="cond-pill">Preview Tag</span>'}
      </div>
      <p class="lore-bio">“${escapeHtml(lore.bio)}”</p>
    </div>

    ${sq.isFake ? `<div class="fake-warning">⚠️ Bootleg Detected! Factory: <strong>${escapeHtml(lore.factory)}</strong>. Fair resale value cut to ~45%.</div>` : ''}

    <div class="inspector-grid">
      <div class="insp-cell"><span>Shape</span><strong>${getShapeMeta(sq.shape).label}</strong></div>
      <div class="insp-cell"><span>Material</span><strong>${getMaterialMeta(sq.material).label}</strong></div>
      <div class="insp-cell"><span>Palette</span><strong>${getPaletteMeta(sq.palette).label}</strong></div>
      <div class="insp-cell"><span>Face</span><strong>${getFaceMeta(sq.face).label}</strong></div>
      <div class="insp-cell"><span>Accessory</span><strong>${getAccessoryMeta(sq.accessory).label}</strong></div>
      <div class="insp-cell"><span>Scent</span><strong>${escapeHtml(lore.scent)}</strong></div>
      <div class="insp-cell"><span>Squish Score</span><strong>${lore.squishRating}/10</strong></div>
      <div class="insp-cell"><span>Base Value</span><strong>$${sq.baseValue}</strong></div>
      ${isOwned ? `
        <div class="insp-cell"><span>Current Value</span><strong>$${sq.currentValue} (${decayPct}%)</strong></div>
        <div class="insp-cell"><span>Trips Owned</span><strong>${sq.tripsOwned || 0}${isDisplayed ? ' (Protected)' : ''}</strong></div>
      ` : ''}
    </div>

    ${isOwned ? `
      <div class="insp-utility">
        <button type="button" class="btn btn-soft btn-sm btn-chunky" id="insp-fav">${isFav ? '★ Unstar' : '☆ Favorite'}</button>
        <button type="button" class="btn btn-soft btn-sm btn-chunky" id="insp-disp">${isDisplayed ? '🏛️ Remove Case' : '🏛️ Display Case'}</button>
        ${(sq.tripsOwned || 0) > 0 ? `<button type="button" class="btn btn-butter btn-sm btn-chunky" id="insp-fluff">🧴 Fluff (${store.state.fluffSprays > 0 ? '1 Spray' : '$4'})</button>` : ''}
        <button type="button" class="btn btn-danger-outline btn-sm btn-chunky" id="insp-sell" ${isFav ? 'disabled' : ''}>Sell $${sellPrice}</button>
      </div>
    ` : ''}

    <div class="modal__actions">
      ${isOwned ? `<button type="button" class="btn btn-soft btn-chunky" id="insp-trade-btn">Offer in Trade</button>` : ''}
      ${isOwned ? `<button type="button" class="btn btn-mint btn-chunky" id="insp-play-btn">Squish It!</button>` : ''}
      <form method="dialog"><button type="submit" class="btn btn-primary btn-chunky" autofocus>Close</button></form>
    </div>
  `;

  if (isOwned) {
    content.querySelector('#insp-fav').addEventListener('click', () => {
      const nowFav = store.toggleFavorite(sq.id);
      sound.playPop(nowFav ? 1.2 : 0.9);
      openInspector(sq, false);
      renderCurrentView();
    });
    content.querySelector('#insp-disp').addEventListener('click', () => {
      const res = store.toggleDisplayCase(sq.id);
      if (!res.ok) { toast(res.error, 'warn'); sound.playDecline(); return; }
      sound.playPop(res.displayed ? 1.15 : 0.9);
      toast(res.displayed ? 'Placed in Display Case (0% decay!)' : 'Removed from Display Case.', 'info');
      openInspector(sq, false);
      renderCurrentView();
    });
    content.querySelector('#insp-fluff')?.addEventListener('click', () => {
      const res = store.fluffClean(sq.id);
      if (!res.ok) { toast(res.error, 'warn'); sound.playDecline(); return; }
      sound.playSpray();
      toast('Restored to Mint condition! ✨', 'success');
      openInspector(sq, false);
      renderCurrentView();
    });
    content.querySelector('#insp-sell').addEventListener('click', () => {
      const res = store.quickSell(sq.id);
      if (!res.ok) { toast(res.error, 'warn'); sound.playDecline(); return; }
      sound.playCash();
      toast(`Quick-sold for $${res.payout}!`, 'success');
      dialogInspector.close();
      renderCurrentView();
    });
    content.querySelector('#insp-trade-btn').addEventListener('click', () => {
      store.pendingTradeItemId = sq.id;
      dialogInspector.close();
      switchTab('trade');
    });
    content.querySelector('#insp-play-btn').addEventListener('click', () => {
      store.tryOutSquishie = null;
      store.state.activeSquishId = sq.id;
      store.save();
      dialogInspector.close();
      switchTab('squish');
    });
  }

  if (!dialogInspector.open) dialogInspector.showModal();
}

const ctx = { toast, switchTab, openBlindBagReveal, openInspector };

function renderCurrentView() {
  try {
    viewRoot.onclick = null;
    if (currentTab === 'hunt') renderHuntView(viewRoot, ctx);
    else if (currentTab === 'trade') renderTradeView(viewRoot, ctx);
    else if (currentTab === 'squish') renderSquishPadView(viewRoot, ctx);
    else if (currentTab === 'chores') renderChoresView(viewRoot, ctx);
    else if (currentTab === 'collection') renderCollectionView(viewRoot, ctx);
  } catch (err) {
    console.error('View render error:', err);
    viewRoot.innerHTML = `<div class="card empty-state"><h2>Oops! A squishie bounced sideways.</h2><p>Your save is safe. Tap below to reload the view.</p><button type="button" class="btn btn-primary btn-chunky" id="btn-recover">Reload View</button></div>`;
    viewRoot.querySelector('#btn-recover')?.addEventListener('click', () => renderCurrentView());
  }
}

// Navigation
document.querySelectorAll('.nav-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Top bar controls
btnMute.addEventListener('click', () => {
  sound.unlock();
  const muted = store.toggleMute();
  if (!muted) sound.playPop(1.1);
});

btnSettings.addEventListener('click', () => {
  sound.playClick(1.05);
  applyAppearanceSettings();
  dialogSettings.showModal();
});

// Settings modal wiring
document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playClick(1.1);
    store.updateSetting('theme', btn.dataset.themePick);
  });
});
document.getElementById('opt-music').addEventListener('change', (e) => {
  sound.unlock();
  store.updateSetting('musicEnabled', e.target.checked);
});
document.getElementById('opt-haptics').addEventListener('change', (e) => {
  store.updateSetting('haptics', e.target.checked);
});
document.getElementById('opt-contrast').addEventListener('change', (e) => {
  store.updateSetting('highContrast', e.target.checked);
});
document.getElementById('opt-motion').addEventListener('change', (e) => {
  store.updateSetting('reducedMotion', e.target.checked);
});
document.getElementById('opt-volume').addEventListener('input', (e) => {
  store.updateSetting('sfxVolume', Number(e.target.value));
});
document.getElementById('btn-open-reset').addEventListener('click', () => {
  sound.playClick(0.95);
  dialogReset.showModal();
});

// Export / Import Save JSON
document.getElementById('btn-export-save').addEventListener('click', () => {
  const json = store.exportSaveJSON();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `squishie-save-trip${store.state.tripCount}.json`;
  a.click();
  URL.revokeObjectURL(url);
  sound.playPop(1.1);
  toast('Save exported as JSON!', 'success');
});

const importFile = document.getElementById('input-import-file');
document.getElementById('btn-import-save').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', () => {
  const file = importFile.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const res = store.importSaveJSON(String(reader.result || ''));
    if (!res.ok) {
      sound.playDecline();
      toast(res.error, 'warn');
      return;
    }
    sound.playSuccess();
    toast('Save imported successfully!', 'success');
    renderCurrentView();
  };
  reader.readAsText(file);
  importFile.value = '';
});

// Global keyboard shortcuts (1-5 tabs, M mute, ? settings, Trade keys)
window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
  if (dialogBag.open || dialogInspector.open || dialogSettings.open || dialogReset.open) return;
  if (e.key === '1') switchTab('hunt');
  else if (e.key === '2') switchTab('trade');
  else if (e.key === '3') switchTab('squish');
  else if (e.key === '4') switchTab('chores');
  else if (e.key === '5') switchTab('collection');
  else if (e.key === 'm' || e.key === 'M') { sound.unlock(); store.toggleMute(); }
  else if (e.key === '?') { dialogSettings.showModal(); }
  else if (currentTab === 'trade') handleTradeKey(e.key, viewRoot, ctx);
});

// Unlock Web Audio on first gesture
const unlockOnce = () => {
  sound.unlock();
  window.removeEventListener('pointerdown', unlockOnce);
  window.removeEventListener('keydown', unlockOnce);
};
window.addEventListener('pointerdown', unlockOnce, { passive: true });
window.addEventListener('keydown', unlockOnce, { passive: true });

store.subscribe(() => updateHud());
updateHud();
renderCurrentView();

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
