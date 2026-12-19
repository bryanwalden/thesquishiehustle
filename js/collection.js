/**
 * Enhanced Collection View:
 * - My Shelf (live search, rarity/favorites filter, Acrylic Display Case, Set Synergies)
 * - Gallery Codex (paginated 24/page, all 5 trait progress bars, rarity breakdown)
 * - Mix & Preview Studio (uses discovered traits + Try-Out on Squish Pad)
 * - Perks & Goals (Upgrades Shop, Active Quests, 3x3 Hunt Bingo, 18 Sticker Badges, Prestige)
 * - Stats & Town Journal + Emoji Showcase Copy button
 */
import { store } from './state.js';
import {
  SHAPES,
  MATERIALS,
  PALETTES,
  FACES,
  ACCESSORIES,
  RARITIES,
  TOTAL_COMBINATIONS,
  getRarityMeta,
  getConditionLabel,
  getMaterialMeta,
  generateSquishie,
} from './squishie-data.js';
import {
  UPGRADES,
  BADGES,
  BINGO_CELLS,
  SET_SYNERGIES,
  getActiveSynergies,
  getRankInfo,
} from './progression.js';
import { renderSquishieSVG } from './squishie-svg.js';
import { sound } from './audio.js';
import { copyShowcase } from './effects.js';

let subTab = 'shelf';
let sortBy = 'value';
let filterRarity = 'All';
let filterFavsOnly = false;
let searchQuery = '';
let galleryLimit = 24;

let studioDraft = {
  shape: 'mochi',
  material: 'jelly',
  palette: 'pastel',
  face: 'happy',
  accessory: 'none',
};

export function renderCollectionView(container, ctx) {
  const counts = store.getDiscoveredTraitCounts();
  const rank = getRankInfo(store.state.xp);
  const unread = store.getUnreadGoalsCount();

  container.innerHTML = `
    <section class="collection-view" aria-label="Collection, Codex, Studio, and Goals">
      <div class="rank-bar card">
        <div class="rank-bar__top">
          <strong>Lv.${rank.level} ${rank.title}${store.state.prestige > 0 ? ` ${'★'.repeat(Math.min(5, store.state.prestige))}` : ''}</strong>
          <span>Score: <strong>${store.getCollectorScore().toLocaleString()}</strong></span>
        </div>
        <div class="prog-bar"><span style="width:${rank.pct}%;"></span></div>
      </div>

      <div class="subtab-bar" role="tablist" aria-label="Collection views">
        <button type="button" role="tab" class="subtab ${subTab === 'shelf' ? 'is-active' : ''}" aria-selected="${subTab === 'shelf'}" data-subtab="shelf">Shelf (${store.state.inventory.length})</button>
        <button type="button" role="tab" class="subtab ${subTab === 'gallery' ? 'is-active' : ''}" aria-selected="${subTab === 'gallery'}" data-subtab="gallery">Codex (${counts.totalVariants})</button>
        <button type="button" role="tab" class="subtab ${subTab === 'studio' ? 'is-active' : ''}" aria-selected="${subTab === 'studio'}" data-subtab="studio">Studio</button>
        <button type="button" role="tab" class="subtab ${subTab === 'goals' ? 'is-active' : ''}" aria-selected="${subTab === 'goals'}" data-subtab="goals">Goals${unread > 0 ? ` <span class="nav-dot">${unread}</span>` : ''}</button>
        <button type="button" role="tab" class="subtab ${subTab === 'stats' ? 'is-active' : ''}" aria-selected="${subTab === 'stats'}" data-subtab="stats">Stats</button>
      </div>

      <div id="collection-body">
        ${subTab === 'shelf' ? renderShelf()
          : subTab === 'gallery' ? renderGallery(counts)
          : subTab === 'studio' ? renderStudio(counts)
          : subTab === 'goals' ? renderGoals(rank)
          : renderStats(counts, rank)}
      </div>
    </section>
  `;

  // Wire live search & selects
  const searchInput = container.querySelector('#shelf-search');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      const body = container.querySelector('#shelf-grid-wrap');
      if (body) body.innerHTML = renderShelfGrid();
    });
  }
  container.querySelector('#shelf-sort')?.addEventListener('change', (e) => {
    sortBy = e.target.value;
    renderCollectionView(container, ctx);
  });
  container.querySelector('#shelf-filter')?.addEventListener('change', (e) => {
    filterRarity = e.target.value;
    renderCollectionView(container, ctx);
  });
  container.querySelector('#studio-form')?.addEventListener('change', (e) => {
    if (e.target.name && studioDraft[e.target.name] !== undefined) {
      studioDraft[e.target.name] = e.target.value;
      sound.playClick(1.08);
      renderCollectionView(container, ctx);
    }
  });

  // Delegated click handler
  container.onclick = async (e) => {
    const tabBtn = e.target.closest('[data-subtab]');
    if (tabBtn) {
      sound.playClick(1.05);
      subTab = tabBtn.dataset.subtab;
      renderCollectionView(container, ctx);
      return;
    }

    if (e.target.closest('#btn-fav-toggle')) {
      filterFavsOnly = !filterFavsOnly;
      sound.playClick(1.05);
      renderCollectionView(container, ctx);
      return;
    }

    const inspId = e.target.closest('[data-inspect-id]');
    if (inspId) {
      const sq = store.state.inventory.find((x) => x.id === inspId.dataset.inspectId);
      if (sq) {
        sound.playClick(1.08);
        ctx.openInspector(sq);
      }
      return;
    }

    const inspKey = e.target.closest('[data-inspect-key]');
    if (inspKey) {
      const entry = store.state.gallery[inspKey.dataset.inspectKey];
      if (entry?.snapshot) {
        sound.playClick(1.08);
        ctx.openInspector(entry.snapshot, true);
      }
      return;
    }

    if (e.target.closest('#btn-gallery-more')) {
      galleryLimit += 24;
      renderCollectionView(container, ctx);
      return;
    }

    if (e.target.closest('#btn-studio-tryout')) {
      store.tryOutSquishie = generateSquishie(999999, { ...studioDraft, fakeChance: 0, isShiny: false });
      sound.playPop(1.1);
      ctx.switchTab('squish');
      return;
    }

    const upgBtn = e.target.closest('[data-buy-upgrade]');
    if (upgBtn) {
      const res = store.buyUpgrade(upgBtn.dataset.buyUpgrade);
      if (!res.ok) {
        sound.playDecline();
        ctx.toast(res.error, 'warn');
        return;
      }
      sound.playLevelUp();
      ctx.toast(`${res.name} upgraded to Lv.${res.level}!`, 'success');
      renderCollectionView(container, ctx);
      return;
    }

    const qBtn = e.target.closest('[data-claim-quest]');
    if (qBtn) {
      if (store.claimQuest(qBtn.dataset.claimQuest)) {
        sound.playCash();
        ctx.toast('Quest reward claimed!', 'success');
        renderCollectionView(container, ctx);
      }
      return;
    }

    if (e.target.closest('#btn-prestige')) {
      if (store.prestigeReset()) {
        ctx.toast(`Prestiged to ★${store.state.prestige}! Permanent +${store.state.prestige * 15}% pay & luck!`, 'success');
        renderCollectionView(container, ctx);
      }
      return;
    }

    if (e.target.closest('#btn-copy-showcase')) {
      const res = await copyShowcase(store.state, store.getCollectorScore(), rank.title);
      sound.playPop(1.1);
      ctx.toast(res.ok ? 'Showcase copied to clipboard!' : 'Clipboard unavailable — screenshot your shelf!', res.ok ? 'success' : 'info');
    }
  };
}

function renderShelf() {
  const dispIds = store.state.displayCaseIds || [];
  const dispItems = dispIds.map((id) => store.state.inventory.find((x) => x.id === id)).filter(Boolean);
  const maxDisp = store.getMaxDisplaySlots();
  const activeSyns = getActiveSynergies(store.state.inventory);

  return `
    <div class="display-case card">
      <div class="drawer-head-row">
        <strong>🏛️ Acrylic Display Case (${dispItems.length}/${maxDisp})</strong>
        <span class="drawer-hint">0% trip decay while displayed!</span>
      </div>
      <div class="display-slots">
        ${dispItems.length > 0
          ? dispItems.map((sq) => `
              <button type="button" class="disp-mini" data-inspect-id="${sq.id}">
                ${renderSquishieSVG(sq, { size: 68, hideShadow: true })}
                <span>${escapeHtml(sq.name)}</span>
              </button>
            `).join('')
          : `<p class="drawer-hint" style="margin:6px 0;">Tap any squishie below → “Display Case” to protect it from aging!</p>`
        }
      </div>
      ${activeSyns.length > 0 ? `
        <div class="synergy-row">
          ${activeSyns.map((s) => `<span class="syn-chip">${s.icon} ${s.name}: ${s.bonusLabel}</span>`).join('')}
        </div>
      ` : `<div class="synergy-row"><span class="drawer-hint">Collect sets: ${SET_SYNERGIES.map((s) => `${s.icon} ${s.name}`).join(' · ')}</span></div>`}
    </div>

    <div class="filter-bar card">
      <input type="search" id="shelf-search" class="search-input" placeholder="Search name or trait…" value="${escapeAttr(searchQuery)}" aria-label="Search shelf" />
      <label class="field-inline">
        <select id="shelf-filter" aria-label="Filter by rarity">
          <option value="All" ${filterRarity === 'All' ? 'selected' : ''}>All Rarities</option>
          ${RARITIES.map((r) => `<option value="${r.id}" ${filterRarity === r.id ? 'selected' : ''}>${r.id}</option>`).join('')}
        </select>
      </label>
      <label class="field-inline">
        <select id="shelf-sort" aria-label="Sort squishies">
          <option value="value" ${sortBy === 'value' ? 'selected' : ''}>Value</option>
          <option value="rarity" ${sortBy === 'rarity' ? 'selected' : ''}>Rarity</option>
          <option value="newest" ${sortBy === 'newest' ? 'selected' : ''}>Newest</option>
        </select>
      </label>
      <button type="button" id="btn-fav-toggle" class="pill-toggle ${filterFavsOnly ? 'is-active' : ''}">★ Favs</button>
    </div>

    <div id="shelf-grid-wrap">${renderShelfGrid()}</div>
  `;
}

function renderShelfGrid() {
  const favSet = new Set(store.state.favoriteIds || []);
  const dispSet = new Set(store.state.displayCaseIds || []);
  const q = searchQuery.trim().toLowerCase();

  let items = [...store.state.inventory];
  if (filterRarity !== 'All') items = items.filter((sq) => sq.rarity === filterRarity);
  if (filterFavsOnly) items = items.filter((sq) => favSet.has(sq.id));
  if (q) {
    items = items.filter((sq) =>
      `${sq.name} ${sq.shape} ${sq.material} ${sq.palette} ${sq.face} ${sq.rarity}`.toLowerCase().includes(q)
    );
  }
  if (sortBy === 'value') items.sort((a, b) => b.currentValue - a.currentValue);
  else if (sortBy === 'rarity') items.sort((a, b) => getRarityMeta(b.rarity).rank - getRarityMeta(a.rarity).rank || b.currentValue - a.currentValue);
  else if (sortBy === 'newest') items.sort((a, b) => (b.acquiredTrip || 0) - (a.acquiredTrip || 0));

  if (items.length === 0) {
    return `<div class="card empty-state"><p>No squishies match your search/filter.</p></div>`;
  }

  return `
    <div class="collection-grid">
      ${items.map((sq) => {
        const rarity = getRarityMeta(sq.rarity);
        const cond = getConditionLabel(sq);
        const mat = getMaterialMeta(sq.material);
        const depreciated = sq.currentValue < sq.baseValue;
        return `
          <button type="button" class="coll-card card ${sq.isShiny ? 'is-shiny-card' : ''} rarity-frame-${sq.rarity.toLowerCase()}" data-inspect-id="${sq.id}">
            <div class="coll-card__top">
              <span class="rarity-pill" style="background:${rarity.bg};color:${rarity.color};">${sq.rarity}</span>
              <span class="cond-pill cond-${cond.tone}">${dispSet.has(sq.id) ? '🏛️' : ''}${favSet.has(sq.id) ? '★' : ''} ${cond.label}</span>
            </div>
            ${renderSquishieSVG(sq, { size: 106 })}
            <strong class="coll-card__name">${escapeHtml(sq.name)}</strong>
            <span class="coll-card__sub">${mat.label}${sq.editionSerial ? ` · ${sq.editionSerial}` : ''}${sq.isFake ? ' · Fake?' : ''}</span>
            <span class="coll-card__val">$${sq.currentValue}${depreciated ? `<s class="base-val">$${sq.baseValue}</s>` : ''}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function renderGallery(counts) {
  const entries = Object.values(store.state.gallery).sort((a, b) =>
    getRarityMeta(b.snapshot.rarity).rank - getRarityMeta(a.snapshot.rarity).rank
  );
  const shown = entries.slice(0, galleryLimit);
  const pct = (n, d) => Math.round((n / d) * 100);

  return `
    <div class="progress-panel card">
      <h2 class="section-title">Lifetime Discovery Codex</h2>
      <p class="section-sub"><strong>${counts.totalVariants.toLocaleString()}</strong> unique variant${counts.totalVariants === 1 ? '' : 's'} discovered out of <strong>${TOTAL_COMBINATIONS.toLocaleString()}+</strong>!</p>
      <div class="progress-rows">
        <div class="prog-row"><span>Shapes (${counts.shapes}/${SHAPES.length})</span><div class="prog-bar"><span style="width:${pct(counts.shapes, SHAPES.length)}%;"></span></div></div>
        <div class="prog-row"><span>Materials (${counts.materials}/${MATERIALS.length})</span><div class="prog-bar"><span style="width:${pct(counts.materials, MATERIALS.length)}%;"></span></div></div>
        <div class="prog-row"><span>Palettes (${counts.palettes}/${PALETTES.length})</span><div class="prog-bar"><span style="width:${pct(counts.palettes, PALETTES.length)}%;"></span></div></div>
        <div class="prog-row"><span>Faces (${counts.faces}/${FACES.length})</span><div class="prog-bar"><span style="width:${pct(counts.faces, FACES.length)}%;"></span></div></div>
        <div class="prog-row"><span>Accessories (${counts.accessories}/${ACCESSORIES.length})</span><div class="prog-bar"><span style="width:${pct(counts.accessories, ACCESSORIES.length)}%;"></span></div></div>
      </div>
      <div class="shape-chips">
        ${RARITIES.map((r) => `<span class="trait-chip is-found" style="background:${r.bg};color:${r.color};border-color:${r.color};">${r.id}: ${counts.rarities[r.id] || 0}</span>`).join('')}
      </div>
    </div>

    <div class="collection-grid">
      ${shown.map((entry) => {
        const sq = entry.snapshot;
        const rarity = getRarityMeta(sq.rarity);
        return `
          <button type="button" class="coll-card card" data-inspect-key="${escapeHtml(entry.key)}">
            <div class="coll-card__top">
              <span class="rarity-pill" style="background:${rarity.bg};color:${rarity.color};">${sq.rarity}</span>
              <span class="found-count">×${entry.timesFound}</span>
            </div>
            ${renderSquishieSVG(sq, { size: 94 })}
            <strong class="coll-card__name">${escapeHtml(sq.name)}</strong>
            <span class="coll-card__sub">Trip #${entry.firstTrip}</span>
          </button>
        `;
      }).join('')}
    </div>
    ${entries.length > shown.length ? `<div style="text-align:center;margin-top:14px;"><button type="button" class="btn btn-soft btn-chunky" id="btn-gallery-more">Show More (${entries.length - shown.length} left)</button></div>` : ''}
  `;
}

function renderStudio(counts) {
  const previewSq = generateSquishie(999999, { ...studioDraft, fakeChance: 0, isShiny: false });
  const optList = (items, discSet, sel) =>
    items.map((it) => {
      const unlocked = discSet.has(it.id) || it.id === 'mochi' || it.id === 'matte' || it.id === 'pastel' || it.id === 'happy' || it.id === 'none';
      return `<option value="${it.id}" ${sel === it.id ? 'selected' : ''} ${!unlocked ? 'disabled' : ''}>${it.label}${unlocked ? '' : ' (undiscovered)'}</option>`;
    }).join('');

  return `
    <div class="studio-card card">
      <div class="studio-preview">
        ${renderSquishieSVG(previewSq, { size: 190 })}
        <button type="button" class="btn btn-mint btn-chunky" id="btn-studio-tryout">Try on Squish Pad</button>
      </div>
      <form id="studio-form" class="studio-controls">
        <h2 class="section-title">Mix &amp; Preview Studio</h2>
        <p class="section-sub">Combine any trait you’ve discovered in your Codex!</p>
        <label class="studio-field"><span>Shape</span><select name="shape">${optList(SHAPES, counts.discoveredShapes, studioDraft.shape)}</select></label>
        <label class="studio-field"><span>Material</span><select name="material">${optList(MATERIALS.filter((m) => m.id !== 'fake'), counts.discoveredMaterials, studioDraft.material)}</select></label>
        <label class="studio-field"><span>Palette</span><select name="palette">${optList(PALETTES, counts.discoveredPalettes, studioDraft.palette)}</select></label>
        <label class="studio-field"><span>Face</span><select name="face">${optList(FACES, counts.discoveredFaces, studioDraft.face)}</select></label>
        <label class="studio-field"><span>Accessory</span><select name="accessory">${optList(ACCESSORIES, counts.discoveredAccessories, studioDraft.accessory)}</select></label>
      </form>
    </div>
  `;
}

function renderGoals(rank) {
  const quests = store.state.quests || [];
  const bingo = store.state.bingo || { marks: [], claimedLines: [] };
  const canPrestige = store.canPrestige();

  return `
    <div class="goals-stack">
      <div class="card panel-pad">
        <h2 class="section-title">🧰 Collector Upgrades</h2>
        <div class="upgrade-grid">
          ${UPGRADES.map((u) => {
            const lvl = store.state.upgrades[u.id] || 0;
            const maxed = lvl >= u.maxLevel;
            const cost = maxed ? 0 : u.costs[lvl];
            return `
              <div class="upgrade-tile">
                <div>
                  <strong>${u.icon} ${u.name} <span class="lvl-pill">Lv.${lvl}/${u.maxLevel}</span></strong>
                  <p>${maxed ? 'Maxed out!' : u.descs[lvl]}</p>
                </div>
                <button type="button" class="btn ${maxed ? 'btn-muted' : store.state.cash >= cost ? 'btn-mint' : 'btn-soft'} btn-sm btn-chunky" data-buy-upgrade="${u.id}" ${maxed ? 'disabled' : ''}>
                  ${maxed ? 'MAX' : `$${cost}`}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card panel-pad">
        <h2 class="section-title">📋 Active Quests</h2>
        <div class="quest-list">
          ${quests.map((q) => {
            const ready = !q.claimed && q.progress >= q.target;
            return `
              <div class="quest-row ${ready ? 'is-ready' : ''}">
                <div>
                  <strong>${escapeHtml(q.label)}</strong>
                  <span>${q.progress}/${q.target} · $${q.rewardCash} + ${q.rewardXp} XP</span>
                </div>
                ${q.claimed
                  ? `<span class="cond-pill cond-mint">Done</span>`
                  : ready
                    ? `<button type="button" class="btn btn-butter btn-sm btn-chunky" data-claim-quest="${q.id}">Claim</button>`
                    : `<span class="drawer-hint">${Math.round((q.progress / q.target) * 100)}%</span>`
                }
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card panel-pad">
        <h2 class="section-title">🎲 3×3 Hunt Bingo</h2>
        <p class="section-sub">Any completed row, column, or diagonal awards <strong>$30 + 80 XP</strong>!</p>
        <div class="bingo-grid">
          ${BINGO_CELLS.map((cell, i) => `
            <div class="bingo-cell ${bingo.marks[i] ? 'is-marked' : ''}">${bingo.marks[i] ? '✓ ' : ''}${cell.label}</div>
          `).join('')}
        </div>
      </div>

      <div class="card panel-pad">
        <h2 class="section-title">🏅 Sticker Badges (${Object.keys(store.state.badges || {}).length}/${BADGES.length})</h2>
        <div class="badge-grid">
          ${BADGES.map((b) => {
            const owned = Boolean(store.state.badges[b.id]);
            return `
              <div class="badge-tile ${owned ? 'is-owned' : ''}">
                <span class="badge-ico" aria-hidden="true">${owned ? b.icon : '🔒'}</span>
                <strong>${b.name}</strong>
                <span>${b.desc}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card panel-pad prestige-card">
        <div>
          <h2 class="section-title">★ Collector Prestige</h2>
          <p class="section-sub">Unlock at Lv.10 (currently Lv.${rank.level}). Restart shelf &amp; cash while keeping your Codex, Badges &amp; gaining <strong>+15% permanent luck &amp; pay</strong> per star!</p>
        </div>
        <button type="button" class="btn ${canPrestige ? 'btn-primary' : 'btn-muted'} btn-chunky" id="btn-prestige" ${canPrestige ? '' : 'disabled'}>
          ${canPrestige ? `Prestige to ★${(store.state.prestige || 0) + 1}` : 'Reach Lv.10'}
        </button>
      </div>
    </div>
  `;
}

function renderStats(counts, rank) {
  const s = store.state.stats;
  const rows = [
    { label: 'Collector Score', value: store.getCollectorScore().toLocaleString() },
    { label: 'Rank', value: `Lv.${rank.level}` },
    { label: 'Wallet Cash', value: `$${store.state.cash}` },
    { label: 'Shelf Value', value: `$${store.getPortfolioValue()}` },
    { label: 'Store Trips', value: store.state.tripCount },
    { label: 'Total Squishes', value: s.totalSquishes },
    { label: 'Trades Done', value: s.tradesCompleted },
    { label: 'Blind Bags', value: s.blindBagsOpened },
    { label: 'Chores Done', value: s.choresCompleted },
    { label: 'Bounties Done', value: s.bountiesCompleted || 0 },
    { label: 'Shinies Found', value: s.shiniesFound || 0 },
    { label: 'Fakes Spotted', value: s.fakesFound || 0 },
  ];

  const journal = (store.state.journal || []).slice(0, 12);

  return `
    <div style="display:flex;justify-content:flex-end;margin-bottom:10px;">
      <button type="button" class="btn btn-butter btn-chunky" id="btn-copy-showcase">📋 Copy Showcase</button>
    </div>
    <div class="stats-grid">
      ${rows.map((r) => `<div class="stat-card card"><span class="stat-card__value">${r.value}</span><span class="stat-card__label">${r.label}</span></div>`).join('')}
    </div>
    <div class="card panel-pad" style="margin-top:14px;">
      <h2 class="section-title">📓 Town Journal</h2>
      <ul class="journal-list">
        ${journal.map((j) => `<li><strong>Trip #${j.trip}:</strong> ${escapeHtml(j.text)}</li>`).join('')}
      </ul>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escapeAttr(str) {
  return escapeHtml(str);
}
