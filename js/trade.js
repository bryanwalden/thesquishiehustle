/**
 * Enhanced Tactile Fidget-Toy Trading view:
 * 6 NPC Trader personas (incl. Lady Mochi VIP), expressive SVG mood portraits,
 * Friendship Stars, Fairness Balance Bar with transparent value breakdown,
 * Player Cash Sweetener, Clear & Auto-Match Fair, Quick-Inspect, Favorite locks,
 * keyboard shortcuts (X / + / Enter), and chunky 3D X / + / ✓ buttons.
 */
import { store } from './state.js';
import {
  rollSquishie,
  calculateCurrentValue,
  getRarityMeta,
  getConditionLabel,
} from './squishie-data.js';
import { matchesTrend } from './world.js';
import { renderSquishieSVG, renderTraderSVG } from './squishie-svg.js';
import { sound } from './audio.js';
import { haptic, burstConfetti } from './effects.js';

const PERSONAS = [
  {
    id: 'momo',
    name: 'Momo the Collector',
    color: '#FF9EC4',
    tagline: 'Loves Rare, Ultra & Secret finds',
    generosity: 1.06,
    maxPatience: 2,
    fakeTolerance: 0.25,
    bonusFn: (sq) => (['Rare', 'Ultra', 'Secret'].includes(sq.rarity) ? 1.24 : 0.95),
    greeting: 'Ooh! Got anything rare or sparkly on your shelf?',
    cashMode: false,
  },
  {
    id: 'kev',
    name: 'Kev the Lowballer',
    color: '#88C9FF',
    tagline: 'Starts low — smash + to negotiate!',
    generosity: 0.78,
    maxPatience: 3,
    fakeTolerance: 0.55,
    bonusFn: () => 0.96,
    greeting: 'Best I can do right now… unless you press + 👀',
    cashMode: false,
  },
  {
    id: 'pip',
    name: 'Pip the Pastel Fan',
    color: '#C7A6FF',
    tagline: 'Pays extra for Pastel, Lavender, Mint & Peach',
    generosity: 1.02,
    maxPatience: 2,
    fakeTolerance: 0.3,
    bonusFn: (sq) => (['pastel', 'lavender', 'mint', 'peach'].includes(sq.palette) ? 1.32 : 0.92),
    greeting: 'Soft cozy palettes make me trade WAY better!',
    cashMode: false,
  },
  {
    id: 'zoe',
    name: 'Zoe the Swapper',
    color: '#FFE066',
    tagline: 'Wild multi-toy bundles & jelly/holo swaps',
    generosity: 1.08,
    maxPatience: 2,
    fakeTolerance: 0.35,
    bonusFn: (sq) => (['jelly', 'holo', 'glitter', 'tiedye'].includes(sq.material) ? 1.22 : 0.98),
    greeting: 'Let’s make a mega fun swap! Tap your toys below.',
    cashMode: false,
  },
  {
    id: 'carl',
    name: 'Cash Carl',
    color: '#7AE5B6',
    tagline: 'Buys your squishies straight for cash!',
    generosity: 0.94,
    maxPatience: 2,
    fakeTolerance: 0.2,
    bonusFn: () => 1.0,
    greeting: 'Put squishies in the tray — I’ll make a cash offer!',
    cashMode: true,
  },
  {
    id: 'lady_mochi',
    name: 'Lady Mochi (VIP)',
    color: '#FFD8EE',
    tagline: 'High-stakes collector with Ultra, Secret & Shiny offers',
    generosity: 1.12,
    maxPatience: 2,
    fakeTolerance: 0.15,
    bonusFn: (sq) => (sq.isShiny || sq.editionSerial ? 1.38 : ['Ultra', 'Secret'].includes(sq.rarity) ? 1.2 : 0.94),
    greeting: 'Show me something unforgettable and I’ll trade my finest.',
    cashMode: false,
  },
];

let tradeState = null;

function createSession(excludeId = null) {
  const pool = PERSONAS.filter((p) => {
    if (p.id === excludeId) return false;
    if (p.id === 'lady_mochi' && store.state.tripCount < 2 && store.state.level < 2) return false;
    return true;
  });
  const persona = pool[Math.floor(Math.random() * pool.length)] || PERSONAS[0];
  const luck = (store.state.upgrades?.lucky_charm || 0) + (store.state.prestige || 0) * 0.5;

  let traderItems = [];
  let traderCash = 0;

  if (persona.cashMode) {
    traderCash = 0;
  } else if (persona.id === 'lady_mochi') {
    traderItems = [rollSquishie({
      acquiredTrip: store.state.tripCount,
      rarityWeights: [{ id: 'Rare', weight: 46 }, { id: 'Ultra', weight: 38 + luck * 3 }, { id: 'Secret', weight: 16 + luck * 2 }],
      preferredMaterials: ['holo', 'glow', 'glitter'],
      fakeChance: 0,
      shinyChance: 0.05,
    })];
  } else if (persona.id === 'momo') {
    traderItems = [rollSquishie({
      acquiredTrip: store.state.tripCount,
      rarityWeights: [{ id: 'Uncommon', weight: 38 }, { id: 'Rare', weight: 40 }, { id: 'Ultra', weight: 18 }, { id: 'Secret', weight: 4 }],
      fakeChance: 0.02,
      luckBoost: luck,
    })];
  } else if (persona.id === 'pip') {
    const pal = ['pastel', 'lavender', 'mint', 'peach'][Math.floor(Math.random() * 4)];
    traderItems = [rollSquishie({
      acquiredTrip: store.state.tripCount,
      palette: pal,
      rarityWeights: [{ id: 'Common', weight: 30 }, { id: 'Uncommon', weight: 40 }, { id: 'Rare', weight: 24 }, { id: 'Ultra', weight: 6 }],
      fakeChance: 0.03,
    })];
  } else if (persona.id === 'zoe') {
    traderItems = [
      rollSquishie({ acquiredTrip: store.state.tripCount, rarityWeights: [{ id: 'Common', weight: 45 }, { id: 'Uncommon', weight: 38 }, { id: 'Rare', weight: 17 }], fakeChance: 0.05 }),
      rollSquishie({ acquiredTrip: store.state.tripCount, rarityWeights: [{ id: 'Common', weight: 52 }, { id: 'Uncommon', weight: 34 }, { id: 'Rare', weight: 14 }], fakeChance: 0.06 }),
    ];
  } else {
    traderItems = [rollSquishie({
      acquiredTrip: store.state.tripCount,
      rarityWeights: [{ id: 'Common', weight: 42 }, { id: 'Uncommon', weight: 36 }, { id: 'Rare', weight: 17 }, { id: 'Ultra', weight: 5 }],
      fakeChance: persona.id === 'kev' ? 0.16 : 0.04,
    })];
  }

  return {
    persona,
    traderItems,
    traderCash,
    playerIds: [],
    playerCash: 0,
    addCount: 0,
    patience: persona.maxPatience,
    speech: persona.greeting,
    mood: 'neutral',
  };
}

function getAffinityBonus(personaId) {
  const affinity = store.state.traderAffinity?.[personaId] || 0;
  const stars = Math.min(5, Math.floor(affinity / 3));
  return { stars, bonusMult: 1 + stars * 0.04 };
}

function getPlayerTrayValue(session) {
  let fair = 0;
  let personaAdj = 0;
  let trendBonus = 0;
  let fakePenalty = 0;
  let fakeCount = 0;

  const aff = getAffinityBonus(session.persona.id);
  const tradeMult = store.getTradeValueMultiplier() * aff.bonusMult;

  for (const id of session.playerIds) {
    const sq = store.state.inventory.find((x) => x.id === id);
    if (!sq) continue;
    const base = sq.currentValue || calculateCurrentValue(sq);
    fair += base;
    if (sq.isFake) {
      fakeCount += 1;
      const keep = base * (0.65 + session.persona.fakeTolerance * 0.6);
      fakePenalty += base - keep;
    } else {
      const mVal = store.getItemMarketValue(sq);
      trendBonus += mVal - base;
      const pMult = session.persona.bonusFn(sq) * tradeMult;
      personaAdj += mVal * (pMult - 1);
    }
  }

  const perceived = Math.max(0, Math.round(fair + trendBonus + personaAdj - fakePenalty + (session.playerCash || 0)));
  return {
    perceived,
    fair: Math.round(fair),
    trendBonus: Math.round(trendBonus),
    personaAdj: Math.round(personaAdj),
    fakePenalty: Math.round(fakePenalty),
    fakeCount,
    stars: aff.stars,
  };
}

function getTraderOfferValue(session) {
  const itemVal = session.traderItems.reduce((sum, sq) => sum + calculateCurrentValue(sq), 0);
  return itemVal + session.traderCash;
}

function refreshCashOffer(session) {
  if (!session.persona.cashMode) return;
  const { perceived } = getPlayerTrayValue(session);
  const withoutPlayerCash = Math.max(0, perceived - (session.playerCash || 0));
  if (withoutPlayerCash <= 0) {
    session.traderCash = 0;
    return;
  }
  const bonusBump = session.addCount * 0.09;
  const multiplier = Math.min(1.22, session.persona.generosity + bonusBump);
  session.traderCash = Math.max(2, Math.round(withoutPlayerCash * multiplier));
}

export function handleTradeKey(key, container, ctx) {
  if (!tradeState) return false;
  if (key === 'x' || key === 'X') {
    container.querySelector('#btn-trade-x')?.click();
    return true;
  }
  if (key === '+' || key === '=') {
    container.querySelector('#btn-trade-plus')?.click();
    return true;
  }
  if (key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
    container.querySelector('#btn-trade-check')?.click();
    return true;
  }
  return false;
}

export function renderTradeView(container, ctx) {
  if (!tradeState) tradeState = createSession();
  const maxSlots = store.getMaxTradeSlots();

  // Check if Inspector pre-loaded an item to trade
  if (store.pendingTradeItemId) {
    const pid = store.pendingTradeItemId;
    store.pendingTradeItemId = null;
    if (store.state.inventory.some((x) => x.id === pid) && !tradeState.playerIds.includes(pid) && tradeState.playerIds.length < maxSlots) {
      tradeState.playerIds.push(pid);
    }
  }

  tradeState.playerIds = tradeState.playerIds.filter((id) =>
    store.state.inventory.some((x) => x.id === id)
  );
  tradeState.playerCash = Math.min(tradeState.playerCash || 0, store.state.cash);
  if (tradeState.persona.cashMode) refreshCashOffer(tradeState);

  const s = tradeState;
  const pVal = getPlayerTrayValue(s);
  const tVal = getTraderOfferValue(s);
  const targetVal = s.persona.cashMode ? 1 : Math.max(1, Math.round(tVal * 0.88));
  const hasPlayerItems = s.playerIds.length > 0;
  const isDealFair = hasPlayerItems && (s.persona.cashMode ? s.traderCash > 0 : pVal.perceived >= targetVal);
  const balancePct = s.persona.cashMode
    ? (hasPlayerItems ? 100 : 10)
    : Math.min(100, Math.round((pVal.perceived / Math.max(1, tVal * 1.1)) * 100));

  const statusText = !hasPlayerItems
    ? 'Tap your squishies below to add them to the mat'
    : s.persona.cashMode
      ? `Cash Carl will pay $${s.traderCash}`
      : isDealFair
        ? 'Fair deal! Tap ✓ to lock it in'
        : `Add ~$${Math.max(1, targetVal - pVal.perceived)} more value (or tap ✕)`;

  const statusTone = !hasPlayerItems ? 'idle' : isDealFair ? 'ready' : 'short';
  const favSet = new Set(store.state.favoriteIds || []);

  container.innerHTML = `
    <section class="trade-view" aria-label="Fidget Toy Trading Mat">
      <div class="trader-header card">
        <div class="trader-avatar-svg">${renderTraderSVG(s.persona.id, s.mood, 58)}</div>
        <div class="trader-meta">
          <div class="trader-meta__top">
            <h2 class="trader-name">${escapeHtml(s.persona.name)}</h2>
            <span class="patience-dots" title="Negotiation patience">
              ${Array.from({ length: s.persona.maxPatience }, (_, i) =>
                `<span class="dot ${i < s.patience ? 'is-on' : ''}"></span>`
              ).join('')}
            </span>
          </div>
          <p class="trader-tagline">
            ${escapeHtml(s.persona.tagline)}
            ${pVal.stars > 0 ? `<span class="aff-stars" title="Friendship bonus +${pVal.stars * 4}%"> · ${'★'.repeat(pVal.stars)}</span>` : ''}
          </p>
          <div class="speech-bubble mood-${s.mood}">${escapeHtml(s.speech)}</div>
        </div>
      </div>

      <div class="trade-mat card">
        <div class="tray tray--trader">
          <div class="tray__head">
            <span class="tray__label">THEIR OFFER</span>
            <span class="tray__value">Est. $${tVal}</span>
          </div>
          <div class="tray__slots">
            ${s.persona.cashMode
              ? `<div class="cash-offer-box">
                   <span class="cash-offer-icon" aria-hidden="true">💵</span>
                   <strong>$${s.traderCash}</strong>
                   <span>${hasPlayerItems ? 'Instant Cash Payout' : 'Waiting for squishies…'}</span>
                 </div>`
              : `${s.traderItems.map((sq, idx) => renderMiniCard(sq, false, idx)).join('')}
                 ${s.traderCash > 0 ? `<div class="cash-chip">+$${s.traderCash}</div>` : ''}`
            }
          </div>
        </div>

        <div class="fairness-wrap">
          <div class="fairness-bar" role="meter" aria-label="Trade fairness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${balancePct}">
            <span class="fairness-fill ${statusTone}" style="width:${balancePct}%;"></span>
          </div>
          <div class="trade-divider ${statusTone}">
            <span>${statusText}</span>
          </div>
          ${hasPlayerItems ? `
            <div class="breakdown-row">
              <span>Base $${pVal.fair}</span>
              ${pVal.trendBonus > 0 ? `<span class="bd-pos">Trend +$${pVal.trendBonus}</span>` : ''}
              ${pVal.personaAdj !== 0 ? `<span class="${pVal.personaAdj > 0 ? 'bd-pos' : 'bd-neg'}">Persona ${pVal.personaAdj > 0 ? '+' : ''}$${pVal.personaAdj}</span>` : ''}
              ${pVal.fakePenalty > 0 ? `<span class="bd-neg">Fake -$${pVal.fakePenalty}</span>` : ''}
              ${s.playerCash > 0 ? `<span class="bd-pos">Cash +$${s.playerCash}</span>` : ''}
            </div>
          ` : ''}
        </div>

        <div class="tray tray--player">
          <div class="tray__head">
            <span class="tray__label">YOUR TRAY (${s.playerIds.length}/${maxSlots})</span>
            <div class="tray-tools">
              ${!s.persona.cashMode ? `<button type="button" class="mini-tool-btn" id="btn-auto-match">Auto-Match</button>` : ''}
              <button type="button" class="mini-tool-btn" id="btn-clear-tray">Clear</button>
              <span class="tray__value">Val $${pVal.perceived}</span>
            </div>
          </div>
          <div class="tray__slots">
            ${hasPlayerItems
              ? s.playerIds.map((id) => {
                  const sq = store.state.inventory.find((x) => x.id === id);
                  return sq ? renderMiniCard(sq, true) : '';
                }).join('')
              : `<p class="tray__empty">Tap squishies below (or hit Auto-Match)!</p>`
            }
          </div>
          ${!s.persona.cashMode ? `
            <div class="sweetener-row">
              <span>Sweeten with cash:</span>
              <button type="button" class="sweet-btn" data-cash-delta="-1" ${s.playerCash <= 0 ? 'disabled' : ''}>-$1</button>
              <strong class="sweet-amt">$${s.playerCash}</strong>
              <button type="button" class="sweet-btn" data-cash-delta="1" ${store.state.cash <= s.playerCash ? 'disabled' : ''}>+$1</button>
              <button type="button" class="sweet-btn" data-cash-delta="5" ${store.state.cash - s.playerCash < 5 ? 'disabled' : ''}>+$5</button>
            </div>
          ` : ''}
        </div>

        <div class="fidget-bar" role="group" aria-label="Trade response buttons">
          <button type="button" class="fidget-btn fidget-x" id="btn-trade-x" aria-label="Decline and meet next trader">
            <span class="fidget-symbol" aria-hidden="true">✕</span>
            <span class="fidget-label">Decline</span>
          </button>
          <button type="button" class="fidget-btn fidget-plus" id="btn-trade-plus" aria-label="Ask trader to add more">
            <span class="fidget-symbol" aria-hidden="true">+</span>
            <span class="fidget-label">Add More</span>
          </button>
          <button type="button" class="fidget-btn fidget-check ${isDealFair ? 'is-ready' : ''}" id="btn-trade-check" aria-label="Accept trade">
            <span class="fidget-symbol" aria-hidden="true">✓</span>
            <span class="fidget-label">Accept</span>
          </button>
        </div>
      </div>

      <div class="trade-drawer card">
        <div class="trade-drawer__head">
          <h3 class="drawer-title">Your Squishies (${store.state.inventory.length})</h3>
          <span class="drawer-hint">★ Favorites are locked from accidental swaps</span>
        </div>
        ${store.state.inventory.length === 0
          ? `<p class="empty-note">Your shelf is empty! Go to <strong>Hunt</strong> to buy more squishies.</p>`
          : `<div class="trade-inv-grid">
               ${store.state.inventory.map((sq) => {
                 const selected = s.playerIds.includes(sq.id);
                 const isFav = favSet.has(sq.id);
                 const cond = getConditionLabel(sq);
                 const rarity = getRarityMeta(sq.rarity);
                 const trending = matchesTrend(sq, store.state.marketTrend);
                 return `
                   <button
                     type="button"
                     class="inv-pick ${selected ? 'is-selected' : ''} ${isFav ? 'is-fav-locked' : ''}"
                     data-toggle-id="${sq.id}"
                     aria-pressed="${selected}"
                   >
                     <span class="inv-pick__check" aria-hidden="true">${isFav ? '★' : selected ? '✓' : '+'}</span>
                     ${renderSquishieSVG(sq, { size: 68, hideShadow: true })}
                     <span class="inv-pick__name">${trending ? '🔥 ' : ''}${escapeHtml(sq.name)}</span>
                     <span class="inv-pick__sub">
                       <span style="color:${rarity.color};font-weight:800;">$${sq.currentValue}</span> · ${cond.label}
                     </span>
                   </button>
                 `;
               }).join('')}
             </div>`
        }
      </div>
    </section>
  `;

  container.onclick = (e) => {
    const inspectTrader = e.target.closest('[data-inspect-trader]');
    if (inspectTrader) {
      const sq = s.traderItems[Number(inspectTrader.dataset.inspectTrader)];
      if (sq) {
        sound.playClick(1.08);
        ctx.openInspector(sq, true);
      }
      return;
    }

    const toggleBtn = e.target.closest('[data-toggle-id]');
    if (toggleBtn) {
      const id = toggleBtn.dataset.toggleId;
      if (favSet.has(id)) {
        sound.playDecline();
        ctx.toast('Unstar this Favorite in Collection before trading it!', 'info');
        return;
      }
      const idx = s.playerIds.indexOf(id);
      if (idx >= 0) {
        s.playerIds.splice(idx, 1);
        sound.playClick(0.9);
      } else {
        if (s.playerIds.length >= maxSlots) {
          sound.playDecline();
          ctx.toast(`Trade tray holds up to ${maxSlots} squishies!`, 'warn');
          return;
        }
        s.playerIds.push(id);
        sound.playPop(1.08);
      }
      if (s.persona.cashMode) refreshCashOffer(s);
      renderTradeView(container, ctx);
      return;
    }

    const removeBtn = e.target.closest('[data-remove-id]');
    if (removeBtn) {
      s.playerIds = s.playerIds.filter((x) => x !== removeBtn.dataset.removeId);
      sound.playClick(0.85);
      if (s.persona.cashMode) refreshCashOffer(s);
      renderTradeView(container, ctx);
      return;
    }

    const cashBtn = e.target.closest('[data-cash-delta]');
    if (cashBtn) {
      const delta = Number(cashBtn.dataset.cashDelta);
      s.playerCash = Math.max(0, Math.min(store.state.cash, (s.playerCash || 0) + delta));
      sound.playClick(delta > 0 ? 1.15 : 0.9);
      renderTradeView(container, ctx);
      return;
    }

    if (e.target.closest('#btn-clear-tray')) {
      s.playerIds = [];
      s.playerCash = 0;
      sound.playClick(0.85);
      if (s.persona.cashMode) refreshCashOffer(s);
      renderTradeView(container, ctx);
      return;
    }

    if (e.target.closest('#btn-auto-match')) {
      const eligible = store.state.inventory
        .filter((sq) => !favSet.has(sq.id))
        .sort((a, b) => a.currentValue - b.currentValue);
      const chosen = [];
      let sum = 0;
      const goal = Math.round(tVal * 0.9);
      for (const sq of eligible) {
        if (chosen.length >= maxSlots || sum >= goal) break;
        chosen.push(sq.id);
        sum += store.getItemMarketValue(sq) * (sq.isFake ? 0.65 : s.persona.bonusFn(sq));
      }
      s.playerIds = chosen;
      sound.playPop(1.1);
      renderTradeView(container, ctx);
      return;
    }

    if (e.target.closest('#btn-trade-x')) {
      sound.playFidget('x');
      haptic(15);
      tradeState = createSession(s.persona.id);
      ctx.toast(`Next trader: ${tradeState.persona.name}!`, 'info');
      renderTradeView(container, ctx);
      return;
    }

    if (e.target.closest('#btn-trade-plus')) {
      if (!hasPlayerItems) {
        sound.playClick(0.8);
        s.speech = 'Put something in your tray first so I know what we’re trading!';
        s.mood = 'neutral';
        renderTradeView(container, ctx);
        return;
      }
      if (s.patience <= 0) {
        sound.playFidget('x');
        s.speech = 'No more extras, friend! Take it or hit ✕!';
        s.mood = 'impatient';
        renderTradeView(container, ctx);
        return;
      }
      sound.playFidget('plus');
      haptic(20);
      s.patience -= 1;
      s.addCount += 1;

      if (s.persona.cashMode) {
        refreshCashOffer(s);
        s.speech = s.patience === 0 ? `Final offer: $${s.traderCash} cash!` : `Alright, I bumped it up to $${s.traderCash}!`;
        s.mood = 'happy';
      } else if (s.traderItems.length < 3 && Math.random() < 0.6) {
        const bonusSq = rollSquishie({
          acquiredTrip: store.state.tripCount,
          rarityWeights: [{ id: 'Common', weight: 58 }, { id: 'Uncommon', weight: 32 }, { id: 'Rare', weight: 10 }],
          fakeChance: s.persona.id === 'kev' ? 0.14 : 0.03,
        });
        s.traderItems.push(bonusSq);
        s.speech = `Okay, okay! I’ll throw in ${bonusSq.name}!`;
        s.mood = 'happy';
      } else {
        const bump = Math.max(2, Math.round(2 + Math.random() * 4));
        s.traderCash += bump;
        s.speech = `Fine! Adding $${bump} cash to sweeten the deal!`;
        s.mood = 'happy';
      }
      renderTradeView(container, ctx);
      return;
    }

    if (e.target.closest('#btn-trade-check')) {
      if (!hasPlayerItems) {
        sound.playFidget('x');
        s.speech = 'Tap at least one squishie below to offer it!';
        s.mood = 'impatient';
        renderTradeView(container, ctx);
        return;
      }
      const latestP = getPlayerTrayValue(s);
      const latestT = getTraderOfferValue(s);
      if (!s.persona.cashMode && latestP.perceived < latestT * 0.88) {
        sound.playFidget('x');
        const shortBy = Math.max(1, Math.round(latestT * 0.88 - latestP.perceived));
        s.speech = latestP.fakeCount > 0
          ? `Hey, one of yours feels kinda fake… add ~$${shortBy} more!`
          : `Hmm, I need about ~$${shortBy} more value to say yes!`;
        s.mood = 'impatient';
        renderTradeView(container, ctx);
        return;
      }

      if (s.playerCash > 0) store.spendCash(s.playerCash);
      store.removeFromInventory(s.playerIds);

      const gainedNames = [];
      let bestRarity = 'Common';
      const order = { Common: 1, Uncommon: 2, Rare: 3, Ultra: 4, Secret: 5 };

      if (!s.persona.cashMode) {
        for (const sq of s.traderItems) {
          const { item } = store.addToInventory(sq);
          gainedNames.push(item.name);
          if ((order[item.rarity] || 0) > (order[bestRarity] || 0)) bestRarity = item.rarity;
        }
      }

      store.recordTradeComplete(s.persona.id, s.traderCash);
      store.logJournal(
        s.persona.cashMode
          ? `Sold squishies to Cash Carl for $${s.traderCash}!`
          : `Traded with ${s.persona.name} for ${gainedNames.join(', ')}!`
      );
      store.notify('trade');

      sound.playFidget('check');
      haptic([20, 30, 30]);
      if (s.traderCash > 0) sound.playCash();
      if (!s.persona.cashMode) {
        sound.playFanfare(bestRarity);
        if (['Rare', 'Ultra', 'Secret'].includes(bestRarity)) burstConfetti({ count: 45 });
      }

      const summary = s.persona.cashMode
        ? `Sold for $${s.traderCash} cash!`
        : `Trade complete! Got ${gainedNames.join(', ')}${s.traderCash > 0 ? ` + $${s.traderCash}` : ''}!`;
      ctx.toast(summary, 'success');
      tradeState = createSession(s.persona.id);
      renderTradeView(container, ctx);
    }
  };
}

function renderMiniCard(sq, removable, traderIdx = null) {
  const rarity = getRarityMeta(sq.rarity);
  const tag = removable
    ? `button type="button" data-remove-id="${sq.id}" aria-label="Remove ${escapeHtml(sq.name)}"`
    : `button type="button" data-inspect-trader="${traderIdx}" aria-label="Inspect ${escapeHtml(sq.name)}"`;
  return `
    <${tag} class="mini-sq ${removable ? 'is-removable' : 'is-inspectable'}">
      ${renderSquishieSVG(sq, { size: 76, hideShadow: true })}
      <span class="mini-sq__badge" style="background:${rarity.bg};color:${rarity.color};">${sq.rarity[0]}</span>
      <span class="mini-sq__name">${escapeHtml(sq.name)}</span>
      <span class="mini-sq__val">$${sq.currentValue}</span>
    </button>
  `;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
