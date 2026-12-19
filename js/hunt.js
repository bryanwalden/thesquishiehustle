/**
 * Enhanced Retail Hunt view: Gazette + Weather + Event ribbon, Market Hype ticker,
 * Onboarding checklist, Bounty card, Daily Challenge banner, 5 Shops (incl. Night Market),
 * Flash Sales (-35%), Haggle, Squeeze Test fake checker, Shopkeeper quips & Quick-Inspect.
 */
import { store } from './state.js';
import { getRarityMeta, getMaterialMeta } from './squishie-data.js';
import { getShopkeeperQuip, matchesTrend, matchesBounty } from './world.js';
import { ONBOARDING_STEPS, getDailyChallenge } from './progression.js';
import { renderSquishieSVG } from './squishie-svg.js';
import { sound } from './audio.js';
import { haptic, announce, burstConfetti } from './effects.js';

const SHOPS = [
  { key: 'kawaiiCorner', label: 'Kawaii Corner', icon: '🛍️', desc: 'Balanced everyday shelf finds' },
  { key: 'bargainBin', label: 'Bargain Bin', icon: '🧺', desc: 'Cheap thrills, sneaky bootlegs & gems' },
  { key: 'blindBags', label: 'Blind Bags', icon: '🎁', desc: 'Mystery capsules with boosted odds' },
  { key: 'boutiquePopup', label: 'Boutique Pop-Up', icon: '✨', desc: 'Curated Uncommon+ premium stock' },
  { key: 'nightMarket', label: 'Night Market', icon: '🌙', desc: 'After-dark Ultra, Secret & Shiny finds' },
];

let activeShopKey = 'kawaiiCorner';

export function renderHuntView(container, ctx) {
  const state = store.state;
  const invCount = state.inventory.length;
  const portfolioVal = store.getPortfolioValue();
  const nightUnlocked = store.isNightMarketUnlocked();
  if (activeShopKey === 'nightMarket' && !nightUnlocked) activeShopKey = 'kawaiiCorner';

  const activeShop = SHOPS.find((s) => s.key === activeShopKey) || SHOPS[0];
  const keeper = getShopkeeperQuip(activeShopKey, state.tripCount);
  const discountPct = Math.round((1 - store.getShopDiscountFactor()) * 100);

  // Check onboarding
  const showOnboarding = !state.onboardingClaimed;
  const allOnboardingDone = ONBOARDING_STEPS.every((s) => s.done(state));

  // Check bounty match
  const bounty = state.bounty;
  const bountyMatch = bounty && !bounty.claimed
    ? state.inventory.find((sq) => matchesBounty(sq, bounty) && !(state.favoriteIds || []).includes(sq.id))
    : null;

  // Check daily challenge
  const daily = getDailyChallenge();
  const dailyProg = state.dailyProgress?.dateKey === daily.dateKey ? (state.dailyProgress[daily.metric] || 0) : 0;
  const dailyClaimed = state.dailyClaimedDate === daily.dateKey;
  const dailyReady = !dailyClaimed && dailyProg >= daily.goal;

  container.innerHTML = `
    <section class="hunt-view" aria-label="Retail Squishie Hunt">
      <div class="gazette-strip" style="background:${state.weather?.tint || '#FFF9ED'};">
        <span class="gazette-badge">📰 GAZETTE</span>
        <span class="gazette-text">${escapeHtml(state.gazette || '')}</span>
        ${state.marketTrend ? `<span class="trend-chip">🔥 ${escapeHtml(state.marketTrend.tag)} +${state.marketTrend.bonusPct}%</span>` : ''}
      </div>

      ${state.tripEvent ? `
        <div class="event-banner card">
          <span>${state.tripEvent.icon}</span>
          <div>
            <strong>${escapeHtml(state.tripEvent.name)}</strong>
            <p>${escapeHtml(state.tripEvent.desc)}</p>
          </div>
        </div>
      ` : ''}

      <div class="trip-banner card">
        <div class="trip-banner__info">
          <div class="trip-banner__badges">
            <span class="trip-badge">TRIP #${state.tripCount}</span>
            <span class="trip-mini-stat">🔍 ${state.squeezeTestsLeft} test${state.squeezeTestsLeft === 1 ? '' : 's'}</span>
            <span class="trip-mini-stat">🧴 ${state.fluffSprays} spray${state.fluffSprays === 1 ? '' : 's'}</span>
            ${discountPct > 0 ? `<span class="trip-mini-stat is-vip">VIP -${discountPct}%</span>` : ''}
          </div>
          <p class="trip-banner__copy">
            <strong>${invCount}</strong> toy${invCount === 1 ? '' : 's'} · Shelf <strong>$${portfolioVal}</strong>
          </p>
        </div>
        <button type="button" class="btn btn-primary btn-chunky" id="btn-new-trip">
          <span aria-hidden="true">🚗</span> New Store Trip
        </button>
      </div>

      ${showOnboarding ? `
        <div class="checklist-card card">
          <div class="checklist-head">
            <strong>🌟 Starter Checklist</strong>
            ${allOnboardingDone
              ? `<button type="button" class="btn btn-mint btn-sm btn-chunky" id="btn-claim-onboarding">Claim $15 + Spray!</button>`
              : `<span class="drawer-hint">${ONBOARDING_STEPS.filter((s) => s.done(state)).length}/${ONBOARDING_STEPS.length} done</span>`
            }
          </div>
          <div class="checklist-items">
            ${ONBOARDING_STEPS.map((step) => {
              const done = step.done(state);
              return `<span class="check-chip ${done ? 'is-done' : ''}">${done ? '✓' : '○'} ${escapeHtml(step.label)}</span>`;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="hunt-side-row">
        ${bounty && !bounty.claimed ? `
          <div class="mini-goal-card card ${bountyMatch ? 'is-ready' : ''}">
            <div>
              <span class="mini-goal-tag">🎯 BOUNTY</span>
              <p class="mini-goal-title">${escapeHtml(bounty.label)}</p>
              <span class="mini-goal-sub">Reward: $${bounty.rewardCash} + ${bounty.rewardXp} XP</span>
            </div>
            ${bountyMatch
              ? `<button type="button" class="btn btn-mint btn-sm btn-chunky" data-turn-bounty="${bountyMatch.id}">Turn In</button>`
              : `<span class="drawer-hint">Find & keep</span>`
            }
          </div>
        ` : ''}

        ${!dailyClaimed ? `
          <div class="mini-goal-card card ${dailyReady ? 'is-ready' : ''}">
            <div>
              <span class="mini-goal-tag">📅 DAILY</span>
              <p class="mini-goal-title">${escapeHtml(daily.label)}</p>
              <span class="mini-goal-sub">${Math.min(dailyProg, daily.goal)}/${daily.goal} · $${daily.rewardCash} + Spray</span>
            </div>
            ${dailyReady
              ? `<button type="button" class="btn btn-butter btn-sm btn-chunky" id="btn-claim-daily">Claim!</button>`
              : `<span class="drawer-hint">Today</span>`
            }
          </div>
        ` : ''}
      </div>

      <div class="shop-tabs" role="tablist" aria-label="Shops">
        ${SHOPS.map((shop) => {
          const locked = shop.key === 'nightMarket' && !nightUnlocked;
          return `
            <button
              type="button"
              role="tab"
              class="shop-tab ${activeShopKey === shop.key ? 'is-active' : ''} ${locked ? 'is-locked' : ''}"
              aria-selected="${activeShopKey === shop.key}"
              data-shop="${shop.key}"
              ${locked ? 'aria-disabled="true"' : ''}
            >
              <span aria-hidden="true">${locked ? '🔒' : shop.icon}</span>
              <span>${shop.label}${locked ? ' (Trip 3)' : ''}</span>
            </button>
          `;
        }).join('')}
      </div>

      <div class="shopkeeper-bar card">
        <span class="keeper-avatar" style="background:${keeper.color};" aria-hidden="true">${keeper.avatar}</span>
        <div class="keeper-copy">
          <strong>${escapeHtml(keeper.name)}</strong> · <span>${escapeHtml(activeShop.desc)}</span>
          <p>“${escapeHtml(keeper.quip)}”</p>
        </div>
      </div>

      <div class="shop-grid ${activeShopKey === 'blindBags' ? 'is-bags' : ''}" id="shop-grid">
        ${activeShopKey === 'blindBags' ? renderBlindBags(state) : renderShelfItems(state, activeShopKey)}
      </div>
    </section>
  `;

  // Wire single delegated click listener
  container.onclick = (e) => {
    const newTripBtn = e.target.closest('#btn-new-trip');
    if (newTripBtn) {
      sound.playShopBell();
      haptic(20);
      const res = store.advanceTrip();
      const deltaText = res.valueDelta < 0
        ? ` Shelf -$${Math.abs(res.valueDelta)}.`
        : res.event?.id === 'sunny_preserve' ? ' Cool weather preserved shelf value!' : '';
      const eventTag = res.event ? ` ${res.event.icon} ${res.event.name}!` : '';
      const msg = `Trip #${res.tripCount}! ${res.weather.icon} ${res.trend.tag}.${eventTag}${deltaText}`;
      ctx.toast(msg, res.event ? 'success' : 'info');
      announce(msg);
      renderHuntView(container, ctx);
      return;
    }

    const claimOnboard = e.target.closest('#btn-claim-onboarding');
    if (claimOnboard) {
      if (store.claimOnboardingBonus()) {
        sound.playLevelUp();
        ctx.toast('Starter Checklist complete! +$15 & 1 Fluff Spray!', 'success');
        renderHuntView(container, ctx);
      }
      return;
    }

    const claimDailyBtn = e.target.closest('#btn-claim-daily');
    if (claimDailyBtn) {
      if (store.claimDaily()) {
        sound.playLevelUp();
        ctx.toast('Daily Challenge claimed! +Cash & Fluff Spray!', 'success');
        renderHuntView(container, ctx);
      }
      return;
    }

    const bountyBtn = e.target.closest('[data-turn-bounty]');
    if (bountyBtn) {
      const res = store.turnInBounty(bountyBtn.dataset.turnBounty);
      if (!res.ok) {
        sound.playDecline();
        ctx.toast(res.error, 'warn');
        return;
      }
      sound.playCash();
      sound.playSuccess();
      ctx.toast(`Bounty complete! Earned $${res.rewardCash} + ${res.rewardXp} XP!`, 'success');
      renderHuntView(container, ctx);
      return;
    }

    const shopBtn = e.target.closest('[data-shop]');
    if (shopBtn) {
      const key = shopBtn.dataset.shop;
      if (key === 'nightMarket' && !store.isNightMarketUnlocked()) {
        sound.playDecline();
        ctx.toast('Night Market unlocks at Trip #3 or Collector Level 3!', 'info');
        return;
      }
      sound.playClick(1.06);
      activeShopKey = key;
      renderHuntView(container, ctx);
      return;
    }

    const inspectBtn = e.target.closest('[data-inspect-slot]');
    if (inspectBtn) {
      const slot = (store.state.stores[activeShopKey] || []).find((s) => s.slotId === inspectBtn.dataset.inspectSlot);
      if (slot?.squishie) {
        sound.playClick(1.08);
        ctx.openInspector(slot.squishie, true);
      }
      return;
    }

    const testBtn = e.target.closest('[data-test-slot]');
    if (testBtn) {
      const res = store.squeezeTestShelfItem(activeShopKey, testBtn.dataset.testSlot);
      if (!res.ok) {
        sound.playDecline();
        ctx.toast(res.error, 'warn');
        return;
      }
      sound.playSquishDown(0.7, res.isFake ? 'fake' : 'jelly');
      haptic(res.isFake ? [15, 20, 15] : 22);
      ctx.toast(
        res.isFake ? '⚠️ SQUEAK! Feels like stiff bootleg plastic!' : res.isShiny ? '💫 WOW! Authentic & SHINY glow!' : '✓ Soft & genuine foam!',
        res.isFake ? 'warn' : 'success'
      );
      renderHuntView(container, ctx);
      return;
    }

    const haggleBtn = e.target.closest('[data-haggle-slot]');
    if (haggleBtn) {
      const res = store.haggleShelfItem(activeShopKey, haggleBtn.dataset.haggleSlot);
      if (!res.ok) {
        sound.playDecline();
        ctx.toast(res.error, 'warn');
        return;
      }
      if (res.won) {
        sound.playPop(1.22);
        ctx.toast(`Nice haggle! -$${res.cut} off (now $${store.getEffectivePrice(res.newPrice)})!`, 'success');
      } else {
        sound.playDecline();
        ctx.toast('Shopkeeper wouldn’t budge on the price!', 'info');
      }
      renderHuntView(container, ctx);
      return;
    }

    const buySlotBtn = e.target.closest('[data-buy-slot]');
    if (buySlotBtn) {
      const res = store.buyShelfItem(activeShopKey, buySlotBtn.dataset.buySlot);
      if (!res.ok) {
        sound.playDecline();
        ctx.toast(res.error, 'warn');
        return;
      }
      sound.playCash();
      sound.playFanfare(res.squishie.rarity);
      haptic(25);
      if (res.squishie.rarity === 'Secret' || res.squishie.rarity === 'Ultra' || res.squishie.isShiny) {
        burstConfetti({ count: 55 });
      }
      const tags = [];
      if (res.isNew) tags.push('NEW!');
      if (res.squishie.isShiny) tags.push('SHINY!');
      if (res.squishie.isFake) tags.push('feels plasticky…');
      ctx.toast(`Bought ${res.squishie.name}${tags.length ? ` (${tags.join(' ')})` : ''} for $${res.price}!`, res.squishie.isFake ? 'warn' : 'success');
      renderHuntView(container, ctx);
      return;
    }

    const buyBagBtn = e.target.closest('[data-buy-bag]');
    if (buyBagBtn) {
      const res = store.openBlindBag(buyBagBtn.dataset.buyBag);
      if (!res.ok) {
        sound.playDecline();
        ctx.toast(res.error, 'warn');
        return;
      }
      sound.playBagCrinkle();
      ctx.openBlindBagReveal(res.squishie, res.tier, res.isNew);
      renderHuntView(container, ctx);
    }
  };
}

function renderShelfItems(state, shopKey) {
  const items = state.stores[shopKey] || [];
  return items.map((slot) => {
    const sq = slot.squishie;
    const rarity = getRarityMeta(sq.rarity);
    const mat = getMaterialMeta(sq.material);
    const isNew = !store.isDiscovered(sq);
    const price = store.getEffectivePrice(slot.price);
    const canAfford = state.cash >= price;
    const trending = matchesTrend(sq, state.marketTrend);
    const testedTag = slot.tested
      ? sq.isFake
        ? `<span class="tested-pill is-fake">⚠️ FAKE</span>`
        : `<span class="tested-pill is-real">✓ REAL</span>`
      : '';

    return `
      <article class="shelf-card card ${slot.sold ? 'is-sold' : ''} ${sq.isShiny ? 'is-shiny-card' : ''} rarity-frame-${sq.rarity.toLowerCase()}">
        <div class="shelf-card__badges">
          <span class="rarity-pill" style="background:${rarity.bg};color:${rarity.color};">${sq.rarity}</span>
          <div class="badge-cluster">
            ${slot.isFlashSale && !slot.sold ? '<span class="sale-pill">-35%</span>' : ''}
            ${trending && !slot.sold ? '<span class="trend-dot" title="Trending item!">🔥</span>' : ''}
            ${isNew && !slot.sold ? '<span class="new-pill">NEW!</span>' : ''}
          </div>
        </div>
        <div class="shelf-card__art">
          ${renderSquishieSVG(sq, { size: 118 })}
          ${slot.sold ? '<span class="sold-stamp">SOLD</span>' : ''}
          ${testedTag}
        </div>
        <div class="shelf-card__meta">
          <h3 class="shelf-card__name">${escapeHtml(sq.name)}</h3>
          <p class="shelf-card__traits">${mat.label} · ${capitalize(sq.palette)}${sq.editionSerial ? ` · ${sq.editionSerial}` : ''}</p>
        </div>
        ${!slot.sold ? `
          <div class="shelf-util-row">
            <button type="button" class="util-btn" data-test-slot="${slot.slotId}" title="Squeeze Test (${state.squeezeTestsLeft} left)" ${slot.tested || state.squeezeTestsLeft <= 0 ? 'disabled' : ''}>
              🔍 ${slot.tested ? 'Done' : 'Test'}
            </button>
            <button type="button" class="util-btn" data-haggle-slot="${slot.slotId}" title="Try to haggle price once" ${slot.haggled ? 'disabled' : ''}>
              💬 ${slot.haggled ? 'Asked' : 'Haggle'}
            </button>
            <button type="button" class="util-btn" data-inspect-slot="${slot.slotId}" aria-label="Inspect ${escapeHtml(sq.name)}">
              ℹ️
            </button>
          </div>
        ` : ''}
        <button
          type="button"
          class="btn ${slot.sold ? 'btn-muted' : canAfford ? 'btn-mint' : 'btn-soft'} btn-chunky btn-full"
          data-buy-slot="${slot.slotId}"
          ${slot.sold ? 'disabled' : ''}
        >
          ${slot.sold ? 'In Your Bag' : `Buy · $${price}${slot.origPrice ? ` <s class="orig-price">$${slot.origPrice}</s>` : ''}`}
        </button>
      </article>
    `;
  }).join('');
}

function renderBlindBags(state) {
  return state.stores.blindBags.map((bag) => {
    const left = bag.maxPerTrip - bag.purchasedCount;
    const soldOut = left <= 0;
    const price = store.getEffectivePrice(bag.price);
    const canAfford = state.cash >= price;

    return `
      <article class="bag-card card ${soldOut ? 'is-sold' : ''}" style="--bag-color:${bag.color};--bag-accent:${bag.accent};">
        <div class="bag-card__top">
          <span class="bag-tag">${escapeHtml(bag.tag)}</span>
          <span class="bag-stock">${left} left</span>
        </div>
        <div class="bag-art" aria-hidden="true">
          <svg width="124" height="124" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
            <ellipse cx="60" cy="108" rx="34" ry="7" fill="#4B3046" opacity="0.14"/>
            <path d="M26,32 L94,32 L100,98 C100,104 94,108 86,108 L34,108 C26,108 20,104 20,98 Z" fill="var(--bag-color)" stroke="#3A2636" stroke-width="4" stroke-linejoin="round"/>
            <path d="M24,32 L30,18 L40,26 L50,17 L60,26 L70,17 L80,26 L90,18 L96,32 Z" fill="var(--bag-accent)" stroke="#3A2636" stroke-width="4" stroke-linejoin="round"/>
            <circle cx="60" cy="68" r="21" fill="#FFFFFF" stroke="#3A2636" stroke-width="3.5"/>
            <text x="60" y="77" text-anchor="middle" font-size="28" font-weight="900" fill="#3A2636" font-family="ui-rounded, system-ui">?</text>
          </svg>
        </div>
        <h3 class="bag-card__name">${escapeHtml(bag.name)}</h3>
        <p class="bag-card__desc">${escapeHtml(bag.desc)}</p>
        <button
          type="button"
          class="btn ${soldOut ? 'btn-muted' : canAfford ? 'btn-primary' : 'btn-soft'} btn-chunky btn-full"
          data-buy-bag="${bag.tierId}"
          ${soldOut ? 'disabled' : ''}
        >
          ${soldOut ? 'Restocks Next Trip' : `Pop Open · $${price}`}
        </button>
      </article>
    `;
  }).join('');
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
