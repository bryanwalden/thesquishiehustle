/**
 * Central state manager with localStorage v2 persistence, v1->v2 migration,
 * debounced saves, upgrades, badges, quests, bingo, daily challenges,
 * prestige, bounties, display case, fluff sprays, squeeze tests, and JSON export/import.
 */
import {
  rollSquishie,
  calculateCurrentValue,
  getMarketValue,
  getVariantKey,
  getRarityMeta,
  getBondLevel,
} from './squishie-data.js';
import {
  rollWeather,
  rollMarketTrend,
  rollTripEvent,
  rollGazette,
  rollBounty,
  matchesBounty,
} from './world.js';
import {
  getRankInfo,
  UPGRADES,
  BADGES,
  ONBOARDING_STEPS,
  getActiveSynergies,
  createQuestSet,
  createBingoBoard,
  getNewBingoLines,
  getTodayKey,
  getDailyChallenge,
  computeCollectorScore,
} from './progression.js';
import { sound } from './audio.js';
import { burstConfetti, floatDelta, haptic, announce } from './effects.js';

const STORAGE_KEY = 'squishie_hunt_trade_v1';
const JOURNAL_CAP = 60;

export const BLIND_BAG_TIERS = [
  {
    id: 'standard',
    name: 'Standard Capsule',
    price: 7,
    tag: 'Classic Odds',
    desc: 'Common to Rare, tiny Ultra chance!',
    color: '#FF9EC4',
    accent: '#FFE5F0',
    odds: [
      { id: 'Common', weight: 46 },
      { id: 'Uncommon', weight: 32 },
      { id: 'Rare', weight: 16 },
      { id: 'Ultra', weight: 5 },
      { id: 'Secret', weight: 1 },
    ],
    fakeChance: 0.04,
  },
  {
    id: 'deluxe',
    name: 'Deluxe Mystery Bag',
    price: 14,
    tag: 'Boosted Rare',
    desc: 'Higher Rare & Ultra pulls!',
    color: '#9C8CFF',
    accent: '#EFEBFF',
    odds: [
      { id: 'Common', weight: 12 },
      { id: 'Uncommon', weight: 36 },
      { id: 'Rare', weight: 34 },
      { id: 'Ultra', weight: 14 },
      { id: 'Secret', weight: 4 },
    ],
    fakeChance: 0.02,
    preferredMaterials: ['jelly', 'glitter', 'holo'],
  },
  {
    id: 'collector',
    name: 'Collector Blind Box',
    price: 24,
    tag: 'Guaranteed Rare+',
    desc: 'Best shot at Ultra & Secret!',
    color: '#FFB830',
    accent: '#FFF4D6',
    odds: [
      { id: 'Rare', weight: 52 },
      { id: 'Ultra', weight: 34 },
      { id: 'Secret', weight: 14 },
    ],
    fakeChance: 0,
    preferredMaterials: ['holo', 'glow', 'glitter'],
  },
];

function createShopStock(tripCount, opts = {}) {
  const luck = (opts.luckLevel || 0) + (opts.prestige || 0) * 0.6 + (opts.tripEvent?.id === 'golden_festival' ? 1.5 : 0);
  const shinyChance = 0.015 + (opts.prestige || 0) * 0.008 + (opts.tripEvent?.id === 'golden_festival' ? 0.025 : 0);
  const extraFlash = opts.tripEvent?.id === 'clearance_frenzy' ? 1 : 0;

  const markFlash = (arr, count) => {
    for (let i = 0; i < Math.min(count, arr.length); i++) {
      const idx = (i * 2 + tripCount) % arr.length;
      if (!arr[idx].isFlashSale) {
        arr[idx].isFlashSale = true;
        arr[idx].origPrice = arr[idx].price;
        arr[idx].price = Math.max(2, Math.round(arr[idx].price * 0.65));
      }
    }
    return arr;
  };

  const kawaiiCorner = Array.from({ length: 6 }, () => {
    const sq = rollSquishie({ acquiredTrip: tripCount, fakeChance: 0.03, luckBoost: luck, shinyChance });
    const retailPrice = Math.max(3, Math.round(sq.baseValue * (0.95 + Math.random() * 0.2)));
    return {
      slotId: `kc_${Math.random().toString(36).slice(2, 8)}`,
      squishie: sq,
      price: retailPrice,
      sold: false,
      haggled: false,
      tested: false,
      isFlashSale: false,
    };
  });
  markFlash(kawaiiCorner, 1 + extraFlash);

  const bargainBin = Array.from({ length: 4 }, () => {
    const isLuckyGem = Math.random() < 0.14 + luck * 0.02;
    const sq = rollSquishie({
      acquiredTrip: tripCount,
      rarityWeights: isLuckyGem
        ? [{ id: 'Rare', weight: 68 }, { id: 'Ultra', weight: 28 }, { id: 'Secret', weight: 4 }]
        : [{ id: 'Common', weight: 64 }, { id: 'Uncommon', weight: 28 }, { id: 'Rare', weight: 8 }],
      fakeChance: isLuckyGem ? 0.05 : 0.28,
      shinyChance,
    });
    const price = sq.isFake
      ? Math.max(2, Math.round(sq.baseValue * 0.55))
      : Math.max(2, Math.round(sq.baseValue * (isLuckyGem ? 0.72 : 0.78)));
    return {
      slotId: `bb_${Math.random().toString(36).slice(2, 8)}`,
      squishie: sq,
      price,
      sold: false,
      haggled: false,
      tested: false,
      isFlashSale: false,
    };
  });
  if (extraFlash) markFlash(bargainBin, 1);

  const blindBags = BLIND_BAG_TIERS.map((tier) => ({
    slotId: `bag_${tier.id}_${tripCount}`,
    tierId: tier.id,
    name: tier.name,
    price: tier.price,
    tag: tier.tag,
    desc: tier.desc,
    color: tier.color,
    accent: tier.accent,
    purchasedCount: 0,
    maxPerTrip: 3,
  }));

  const boutiquePopup = Array.from({ length: 3 }, () => {
    const sq = rollSquishie({
      acquiredTrip: tripCount,
      rarityWeights: [
        { id: 'Uncommon', weight: 30 },
        { id: 'Rare', weight: 40 },
        { id: 'Ultra', weight: 22 + luck * 2 },
        { id: 'Secret', weight: 8 + luck * 1.5 },
      ],
      preferredMaterials: ['holo', 'glow', 'glitter', 'jelly'],
      fakeChance: 0,
      shinyChance,
    });
    const retailPrice = Math.max(8, Math.round(sq.baseValue * (1.02 + Math.random() * 0.16)));
    return {
      slotId: `bp_${Math.random().toString(36).slice(2, 8)}`,
      squishie: sq,
      price: retailPrice,
      sold: false,
      haggled: false,
      tested: false,
      isFlashSale: false,
    };
  });
  if (extraFlash) markFlash(boutiquePopup, 1);

  const nightMarket = Array.from({ length: 4 }, () => {
    const sq = rollSquishie({
      acquiredTrip: tripCount,
      rarityWeights: [
        { id: 'Uncommon', weight: 20 },
        { id: 'Rare', weight: 44 },
        { id: 'Ultra', weight: 26 + luck * 2 },
        { id: 'Secret', weight: 10 + luck * 2 },
      ],
      preferredMaterials: ['glow', 'holo', 'velvet', 'glitter'],
      fakeChance: 0.12,
      shinyChance: shinyChance * 2,
    });
    const retailPrice = Math.max(7, Math.round(sq.baseValue * (0.9 + Math.random() * 0.25)));
    return {
      slotId: `nm_${Math.random().toString(36).slice(2, 8)}`,
      squishie: sq,
      price: retailPrice,
      sold: false,
      haggled: false,
      tested: false,
      isFlashSale: false,
    };
  });
  markFlash(nightMarket, 1);

  return { kawaiiCorner, bargainBin, blindBags, boutiquePopup, nightMarket };
}

function defaultSettings() {
  return {
    muted: false,
    sfxVolume: 0.85,
    musicEnabled: false,
    haptics: true,
    theme: 'cream', // cream | strawberry | matcha | midnight
    highContrast: false,
    reducedMotion: false,
    squishMat: 'pastel', // pastel | cloud | starlight | boba
    squishMode: 'natural', // natural | slowrise | jelly | stretch
  };
}

function createInitialState() {
  const starter1 = rollSquishie({ acquiredTrip: 1, rarity: 'Common', shape: 'mochi', material: 'matte', fakeChance: 0, isShiny: false });
  const starter2 = rollSquishie({ acquiredTrip: 1, rarity: 'Uncommon', shape: 'cat', material: 'jelly', fakeChance: 0, isShiny: false });
  const weather = rollWeather(1);
  const marketTrend = rollMarketTrend(1);
  const tripEvent = null;

  const initial = {
    version: 2,
    cash: 25,
    tripCount: 1,
    xp: 0,
    level: 1,
    prestige: 0,
    inventory: [starter1, starter2],
    gallery: {},
    stores: createShopStock(1),
    activeSquishId: starter1.id,
    favoriteIds: [],
    displayCaseIds: [],
    upgrades: { lucky_charm: 0, big_backpack: 0, vip_card: 0, foam_case: 0, chore_kit: 0 },
    badges: {},
    quests: createQuestSet(1),
    bingo: createBingoBoard(),
    onboardingClaimed: false,
    marketTrend,
    tripEvent,
    weather,
    gazette: rollGazette(1, marketTrend, tripEvent, weather),
    bounty: rollBounty(1),
    traderAffinity: { momo: 0, kev: 0, pip: 0, zoe: 0, carl: 0, lady_mochi: 0 },
    fluffSprays: 1,
    squeezeTestsLeft: 2,
    choreStreak: 0,
    choreRecords: {},
    dailyClaimedDate: null,
    dailyProgress: { dateKey: getTodayKey(), dailySquishes: 0, dailyChores: 0, dailyTrades: 0, dailyBags: 0 },
    journal: [
      { trip: 1, text: 'Started your squishie shelf in Mochi Town with 2 starter friends!' },
    ],
    stats: {
      totalSquishes: 0,
      tradesCompleted: 0,
      choresCompleted: 0,
      blindBagsOpened: 0,
      purchasesMade: 0,
      totalSpent: 0,
      totalEarned: 0,
      fakesFound: 0,
      shiniesFound: 0,
      bountiesCompleted: 0,
      bestFindValue: starter2.baseValue,
    },
    settings: defaultSettings(),
  };

  for (const sq of initial.inventory) {
    const key = getVariantKey(sq);
    initial.gallery[key] = { key, firstTrip: 1, timesFound: 1, snapshot: { ...sq } };
  }

  return initial;
}

function migrateToV2(raw) {
  const s = raw && typeof raw === 'object' ? raw : createInitialState();
  const base = createInitialState();

  s.version = 2;
  s.cash = Number.isFinite(Number(s.cash)) ? Math.max(0, Math.round(s.cash)) : 25;
  s.tripCount = Number.isFinite(Number(s.tripCount)) ? Math.max(1, Math.floor(s.tripCount)) : 1;
  s.xp = Number.isFinite(Number(s.xp)) ? Math.max(0, Math.floor(s.xp)) : 0;
  s.level = getRankInfo(s.xp).level;
  s.prestige = Number.isFinite(Number(s.prestige)) ? Math.max(0, Math.floor(s.prestige)) : 0;
  s.upgrades = { ...base.upgrades, ...(s.upgrades || {}) };
  s.badges = s.badges && typeof s.badges === 'object' ? s.badges : {};
  s.quests = Array.isArray(s.quests) && s.quests.length > 0 ? s.quests : createQuestSet(s.tripCount);
  s.bingo = s.bingo && Array.isArray(s.bingo.marks) ? s.bingo : createBingoBoard();
  s.onboardingClaimed = Boolean(s.onboardingClaimed);
  s.favoriteIds = Array.isArray(s.favoriteIds) ? s.favoriteIds : [];
  s.displayCaseIds = Array.isArray(s.displayCaseIds) ? s.displayCaseIds : [];
  s.traderAffinity = { ...base.traderAffinity, ...(s.traderAffinity || {}) };
  s.fluffSprays = Number.isFinite(Number(s.fluffSprays)) ? Math.max(0, Math.floor(s.fluffSprays)) : 1;
  s.squeezeTestsLeft = Number.isFinite(Number(s.squeezeTestsLeft)) ? Math.max(0, Math.floor(s.squeezeTestsLeft)) : 2;
  s.choreStreak = Number.isFinite(Number(s.choreStreak)) ? Math.max(0, Math.floor(s.choreStreak)) : 0;
  s.choreRecords = s.choreRecords && typeof s.choreRecords === 'object' ? s.choreRecords : {};
  s.journal = Array.isArray(s.journal) ? s.journal.slice(0, JOURNAL_CAP) : base.journal;
  s.weather = s.weather || rollWeather(s.tripCount);
  s.marketTrend = s.marketTrend || rollMarketTrend(s.tripCount);
  s.tripEvent = s.tripEvent !== undefined ? s.tripEvent : null;
  s.gazette = s.gazette || rollGazette(s.tripCount, s.marketTrend, s.tripEvent, s.weather);
  s.bounty = s.bounty || rollBounty(s.tripCount);
  s.dailyClaimedDate = s.dailyClaimedDate || null;
  const today = getTodayKey();
  s.dailyProgress = s.dailyProgress?.dateKey === today
    ? s.dailyProgress
    : { dateKey: today, dailySquishes: 0, dailyChores: 0, dailyTrades: 0, dailyBags: 0 };
  s.gallery = s.gallery && typeof s.gallery === 'object' ? s.gallery : {};
  s.stats = { ...base.stats, ...(s.stats || {}) };
  s.settings = { ...defaultSettings(), ...(s.settings || {}) };

  s.inventory = Array.isArray(s.inventory)
    ? s.inventory.map((sq) => ({
        isShiny: false,
        editionSerial: null,
        squishCount: 0,
        bondLevel: 1,
        ...sq,
      }))
    : base.inventory;

  if (!s.stores || !s.stores.kawaiiCorner) {
    s.stores = createShopStock(s.tripCount, { luckLevel: s.upgrades.lucky_charm, prestige: s.prestige, tripEvent: s.tripEvent });
  } else if (!Array.isArray(s.stores.nightMarket)) {
    s.stores.nightMarket = createShopStock(s.tripCount, { luckLevel: s.upgrades.lucky_charm, prestige: s.prestige }).nightMarket;
  }

  if (!s.activeSquishId && s.inventory[0]) {
    s.activeSquishId = s.inventory[0].id;
  }
  return s;
}

class Store {
  constructor() {
    this.state = this._load();
    this.listeners = new Set();
    this._saveTimer = null;
    this.pendingTradeItemId = null;
    this.tryOutSquishie = null;
    this._recalcAllValues();
    sound.setMuted(this.state.settings.muted);
    sound.setVolume(this.state.settings.sfxVolume);
    sound.setMusicEnabled(this.state.settings.musicEnabled);

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => this.flushSave());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flushSave();
      });
    }
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      return migrateToV2(JSON.parse(raw));
    } catch {
      return createInitialState();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Storage unavailable or full
    }
  }

  saveDeferred() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.save();
    }, 350);
  }

  flushSave() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    this.save();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(reason = 'update') {
    this._recalcAllValues();
    this.save();
    for (const fn of this.listeners) {
      try {
        fn(this.state, reason);
      } catch (err) {
        console.error('State listener error:', err);
      }
    }
  }

  logJournal(text) {
    if (!Array.isArray(this.state.journal)) this.state.journal = [];
    this.state.journal.unshift({ trip: this.state.tripCount, text });
    if (this.state.journal.length > JOURNAL_CAP) {
      this.state.journal.length = JOURNAL_CAP;
    }
  }

  getMaxTradeSlots() {
    return 4 + (this.state.upgrades?.big_backpack || 0);
  }

  getMaxDisplaySlots() {
    return 2 + (this.state.upgrades?.big_backpack || 0);
  }

  getMaxSqueezeTestsPerTrip() {
    const synBonus = getActiveSynergies(this.state.inventory).some((s) => s.id === 'critters') ? 1 : 0;
    return 2 + (this.state.upgrades?.vip_card || 0) + synBonus;
  }

  getShopDiscountFactor() {
    const lvl = this.state.upgrades?.vip_card || 0;
    return lvl >= 2 ? 0.82 : lvl === 1 ? 0.9 : 1.0;
  }

  getChoreMultiplier() {
    const kitLvl = this.state.upgrades?.chore_kit || 0;
    const kitMult = kitLvl >= 2 ? 1.5 : kitLvl === 1 ? 1.25 : 1.0;
    const synMult = getActiveSynergies(this.state.inventory).some((s) => s.id === 'bakery') ? 1.15 : 1.0;
    const eventMult = this.state.tripEvent?.id === 'double_chores' ? 1.5 : 1.0;
    const prestigeMult = 1 + (this.state.prestige || 0) * 0.15;
    return kitMult * synMult * eventMult * prestigeMult;
  }

  getDecayMultiplier() {
    const caseLvl = this.state.upgrades?.foam_case || 0;
    const caseMult = caseLvl >= 2 ? 0.55 : caseLvl === 1 ? 0.75 : 1.0;
    const synMult = getActiveSynergies(this.state.inventory).some((s) => s.id === 'night_sky') ? 0.85 : 1.0;
    return caseMult * synMult;
  }

  getTradeValueMultiplier() {
    const synMult = getActiveSynergies(this.state.inventory).some((s) => s.id === 'aqua') ? 1.1 : 1.0;
    const eventMult = this.state.tripEvent?.id === 'convention' ? 1.15 : 1.0;
    const prestigeMult = 1 + (this.state.prestige || 0) * 0.15;
    return synMult * eventMult * prestigeMult;
  }

  isNightMarketUnlocked() {
    return this.state.tripCount >= 3 || this.state.level >= 3 || (this.state.prestige || 0) > 0;
  }

  getEffectivePrice(rawPrice) {
    return Math.max(1, Math.round(rawPrice * this.getShopDiscountFactor()));
  }

  _recalcAllValues() {
    const dispSet = new Set(this.state.displayCaseIds || []);
    const decayMult = this.getDecayMultiplier();
    for (const sq of this.state.inventory) {
      sq.currentValue = calculateCurrentValue(sq, {
        isDisplayed: dispSet.has(sq.id),
        decayMultiplier: decayMult,
      });
    }
  }

  getItemMarketValue(sq) {
    const isDisplayed = (this.state.displayCaseIds || []).includes(sq.id);
    return getMarketValue(sq, this.state.marketTrend, {
      isDisplayed,
      decayMultiplier: this.getDecayMultiplier(),
    });
  }

  getPortfolioValue() {
    return this.state.inventory.reduce((sum, sq) => sum + (sq.currentValue || calculateCurrentValue(sq)), 0);
  }

  getCollectorScore() {
    return computeCollectorScore(this.state, this.getPortfolioValue());
  }

  isDiscovered(sq) {
    return Boolean(this.state.gallery[getVariantKey(sq)]);
  }

  _ensureDaily() {
    const today = getTodayKey();
    if (this.state.dailyProgress?.dateKey !== today) {
      this.state.dailyProgress = { dateKey: today, dailySquishes: 0, dailyChores: 0, dailyTrades: 0, dailyBags: 0 };
    }
  }

  addXp(amount, label = '') {
    const amt = Math.max(0, Math.round(amount));
    if (amt <= 0) return false;
    const prevLevel = getRankInfo(this.state.xp).level;
    this.state.xp += amt;
    const info = getRankInfo(this.state.xp);
    this.state.level = info.level;
    if (label) floatDelta(`+${amt} XP`, 'xp');
    if (info.level > prevLevel) {
      sound.playLevelUp();
      burstConfetti({ count: 55 });
      haptic([30, 40, 60]);
      announce(`Level up! You are now Level ${info.level}, ${info.title}!`);
      this.logJournal(`Reached Level ${info.level}: ${info.title}!`);
      return { leveledUp: true, level: info.level, title: info.title };
    }
    return { leveledUp: false, level: info.level, title: info.title };
  }

  _progressQuest(id, amt = 1) {
    for (const q of this.state.quests || []) {
      if (q.id === id && !q.claimed) {
        q.progress = Math.min(q.target, q.progress + amt);
      }
    }
  }

  _markBingoByEvent(ev, sq = null) {
    const marks = this.state.bingo?.marks;
    if (!Array.isArray(marks)) return;
    if (ev === 'buy') marks[2] = true;
    if (ev === 'trade') marks[5] = true;
    if (ev === 'chore') marks[6] = true;
    if (ev === 'squish10') marks[7] = true;
    if (ev === 'bag') marks[8] = true;
    if (sq) {
      if (sq.rarity === 'Common') marks[0] = true;
      if (sq.material === 'jelly') marks[1] = true;
      if (['Rare', 'Ultra', 'Secret'].includes(sq.rarity)) marks[3] = true;
    }
    const freshLines = getNewBingoLines(this.state.bingo);
    if (freshLines.length > 0) {
      for (const lineIdx of freshLines) {
        this.state.bingo.claimedLines.push(lineIdx);
        this.state.cash += 30;
        this.state.stats.totalEarned += 30;
        this.addXp(80, 'Bingo');
        this.logJournal('Completed a Hunt Bingo line! (+$30, +80 XP)');
        floatDelta('BINGO! +$30', 'cash');
        burstConfetti({ count: 60 });
        sound.playLevelUp();
      }
    }
  }

  checkAndAwardBadges() {
    const counts = this.getDiscoveredTraitCounts();
    const earnedNow = [];
    for (const badge of BADGES) {
      if (this.state.badges[badge.id]) continue;
      if (badge.check(this.state, counts)) {
        this.state.badges[badge.id] = { trip: this.state.tripCount };
        this.state.cash += badge.rewardCash;
        this.state.stats.totalEarned += badge.rewardCash;
        this.addXp(badge.rewardXp);
        this.logJournal(`Badge unlocked: ${badge.icon} ${badge.name}! (+$${badge.rewardCash})`);
        earnedNow.push(badge);
      }
    }
    if (earnedNow.length > 0) {
      burstConfetti({ count: 40 });
      sound.playSuccess();
    }
    return earnedNow;
  }

  recordDiscovery(sq) {
    const key = getVariantKey(sq);
    const existing = this.state.gallery[key];
    if (existing) {
      existing.timesFound += 1;
      return false;
    }
    this.state.gallery[key] = {
      key,
      firstTrip: this.state.tripCount,
      timesFound: 1,
      snapshot: { ...sq, currentValue: sq.baseValue, tripsOwned: 0 },
    };
    return true;
  }

  addToInventory(sq) {
    const item = {
      ...sq,
      acquiredTrip: this.state.tripCount,
      tripsOwned: 0,
      squishCount: sq.squishCount || 0,
      bondLevel: sq.bondLevel || 1,
      currentValue: calculateCurrentValue({ ...sq, tripsOwned: 0 }, { decayMultiplier: this.getDecayMultiplier() }),
    };
    this.state.inventory.unshift(item);
    const isNew = this.recordDiscovery(item);
    if (item.isFake) this.state.stats.fakesFound += 1;
    if (item.isShiny) this.state.stats.shiniesFound = (this.state.stats.shiniesFound || 0) + 1;
    if (item.baseValue > (this.state.stats.bestFindValue || 0)) {
      this.state.stats.bestFindValue = item.baseValue;
    }
    if (!this.state.activeSquishId) this.state.activeSquishId = item.id;
    this._markBingoByEvent('got', item);
    if (isNew) this.addXp(18);
    if (item.isShiny) {
      this.logJournal(`Discovered a rare SHINY ${item.name}!`);
      burstConfetti({ count: 60, colors: ['#FFD43B', '#FFF3A3', '#FFFFFF', '#FF6B9E'] });
    }
    return { item, isNew };
  }

  removeFromInventory(ids) {
    const idSet = new Set(ids);
    this.state.inventory = this.state.inventory.filter((sq) => !idSet.has(sq.id));
    this.state.favoriteIds = (this.state.favoriteIds || []).filter((id) => !idSet.has(id));
    this.state.displayCaseIds = (this.state.displayCaseIds || []).filter((id) => !idSet.has(id));
    if (idSet.has(this.state.activeSquishId)) {
      this.state.activeSquishId = this.state.inventory[0]?.id || null;
    }
  }

  addCash(amount) {
    const clean = Math.max(0, Math.round(amount));
    this.state.cash += clean;
    this.state.stats.totalEarned += clean;
    floatDelta(`+$${clean}`, 'cash');
    this.checkAndAwardBadges();
    this.notify('cash');
  }

  spendCash(amount) {
    const clean = Math.max(0, Math.round(amount));
    if (this.state.cash < clean) return false;
    this.state.cash -= clean;
    this.state.stats.totalSpent += clean;
    return true;
  }

  advanceTrip() {
    this._recalcAllValues();
    const prevValue = this.getPortfolioValue();
    this.state.tripCount += 1;
    const event = rollTripEvent(this.state.tripCount);
    const weather = rollWeather(this.state.tripCount);
    const trend = rollMarketTrend(this.state.tripCount);
    const dispSet = new Set(this.state.displayCaseIds || []);

    this.state.tripEvent = event;
    this.state.weather = weather;
    this.state.marketTrend = trend;
    this.state.gazette = rollGazette(this.state.tripCount, trend, event, weather);
    this.state.bounty = rollBounty(this.state.tripCount);
    this.state.squeezeTestsLeft = this.getMaxSqueezeTestsPerTrip();

    // Freeze depreciation during Cool Foam Weather event
    if (event?.id !== 'sunny_preserve') {
      for (const sq of this.state.inventory) {
        if (!dispSet.has(sq.id)) {
          sq.tripsOwned = (Number(sq.tripsOwned) || 0) + 1;
        }
      }
    }

    this._recalcAllValues();
    const newValue = this.getPortfolioValue();
    this.state.stores = createShopStock(this.state.tripCount, {
      luckLevel: this.state.upgrades?.lucky_charm || 0,
      prestige: this.state.prestige || 0,
      tripEvent: event,
    });

    this.logJournal(`Trip #${this.state.tripCount}: ${weather.label}${event ? ` · ${event.name}!` : ''} (${trend.tag})`);
    this.addXp(10);
    const badges = this.checkAndAwardBadges();
    this.notify('trip');

    return {
      tripCount: this.state.tripCount,
      valueDelta: newValue - prevValue,
      weather,
      trend,
      event,
      badges,
    };
  }

  openBlindBag(tierId) {
    const bagSlot = this.state.stores.blindBags.find((b) => b.tierId === tierId);
    const tier = BLIND_BAG_TIERS.find((t) => t.id === tierId);
    if (!bagSlot || !tier) return { ok: false, error: 'Bag unavailable.' };
    if (bagSlot.purchasedCount >= bagSlot.maxPerTrip) {
      return { ok: false, error: 'Sold out this trip! Start a New Trip.' };
    }
    const price = this.getEffectivePrice(tier.price);
    if (this.state.cash < price) {
      return { ok: false, error: `Need $${price}! Try a quick chore.` };
    }

    this.spendCash(price);
    bagSlot.purchasedCount += 1;
    this.state.stats.blindBagsOpened += 1;
    this._ensureDaily();
    this.state.dailyProgress.dailyBags += 1;

    const luck = (this.state.upgrades?.lucky_charm || 0) + (this.state.prestige || 0) * 0.6;
    const shinyChance = 0.018 + (this.state.prestige || 0) * 0.01 + (this.state.tripEvent?.id === 'golden_festival' ? 0.03 : 0);
    const sq = rollSquishie({
      acquiredTrip: this.state.tripCount,
      rarityWeights: tier.odds.map((o) => ({
        ...o,
        weight: o.id === 'Ultra' || o.id === 'Secret' ? o.weight + luck * 1.4 : o.weight,
      })),
      fakeChance: tier.fakeChance,
      preferredMaterials: tier.preferredMaterials,
      shinyChance,
    });
    const { item, isNew } = this.addToInventory(sq);
    this._markBingoByEvent('bag', item);
    this.addXp(20, 'Bag');
    if (item.rarity === 'Secret' || item.rarity === 'Ultra') {
      this.logJournal(`Pulled ${item.rarity} ${item.name} from a ${tier.name}!`);
    }
    this.checkAndAwardBadges();
    this.notify('purchase');
    return { ok: true, squishie: item, isNew, tier, price };
  }

  buyShelfItem(shopKey, slotId) {
    const shop = this.state.stores[shopKey];
    if (!Array.isArray(shop)) return { ok: false, error: 'Shop unavailable.' };
    const slot = shop.find((s) => s.slotId === slotId);
    if (!slot || slot.sold) return { ok: false, error: 'Already sold!' };
    const price = this.getEffectivePrice(slot.price);
    if (this.state.cash < price) {
      return { ok: false, error: `Need $${price}! Earn allowance in Chores.` };
    }
    this.spendCash(price);
    slot.sold = true;
    this.state.stats.purchasesMade = (this.state.stats.purchasesMade || 0) + 1;
    const { item, isNew } = this.addToInventory(slot.squishie);
    this._markBingoByEvent('buy', item);
    this.addXp(14, 'Hunt');
    this.checkAndAwardBadges();
    this.notify('purchase');
    return { ok: true, squishie: item, isNew, price };
  }

  haggleShelfItem(shopKey, slotId) {
    const slot = (this.state.stores[shopKey] || []).find((s) => s.slotId === slotId);
    if (!slot || slot.sold) return { ok: false, error: 'Item unavailable.' };
    if (slot.haggled) return { ok: false, error: 'Already haggled this item!' };
    slot.haggled = true;
    const win = Math.random() < 0.58;
    if (win) {
      const cut = Math.max(1, Math.round(slot.price * 0.2));
      slot.price = Math.max(2, slot.price - cut);
      this.notify('haggle');
      return { ok: true, won: true, cut, newPrice: slot.price };
    }
    this.notify('haggle');
    return { ok: true, won: false };
  }

  squeezeTestShelfItem(shopKey, slotId) {
    const slot = (this.state.stores[shopKey] || []).find((s) => s.slotId === slotId);
    if (!slot || slot.sold) return { ok: false, error: 'Item unavailable.' };
    if (slot.tested) return { ok: false, error: 'Already tested!' };
    if (this.state.squeezeTestsLeft <= 0) return { ok: false, error: 'No Squeeze Tests left this trip!' };
    this.state.squeezeTestsLeft -= 1;
    slot.tested = true;
    this.notify('test');
    return { ok: true, isFake: slot.squishie.isFake, isShiny: slot.squishie.isShiny };
  }

  turnInBounty(squishieId) {
    const bounty = this.state.bounty;
    if (!bounty || bounty.claimed) return { ok: false, error: 'No active bounty!' };
    const sq = this.state.inventory.find((x) => x.id === squishieId);
    if (!sq) return { ok: false, error: 'Squishie not found.' };
    if (!matchesBounty(sq, bounty)) return { ok: false, error: 'That squishie doesn’t match the bounty.' };
    if ((this.state.favoriteIds || []).includes(sq.id)) {
      return { ok: false, error: 'Unstar this favorite before turning it in!' };
    }
    this.removeFromInventory([sq.id]);
    bounty.claimed = true;
    this.state.cash += bounty.rewardCash;
    this.state.stats.totalEarned += bounty.rewardCash;
    this.state.stats.bountiesCompleted = (this.state.stats.bountiesCompleted || 0) + 1;
    this.addXp(bounty.rewardXp, 'Bounty');
    this.logJournal(`Fulfilled bounty "${bounty.label}" with ${sq.name} (+$${bounty.rewardCash})!`);
    floatDelta(`+$${bounty.rewardCash}`, 'cash');
    burstConfetti({ count: 50 });
    this.checkAndAwardBadges();
    this.notify('bounty');
    return { ok: true, rewardCash: bounty.rewardCash, rewardXp: bounty.rewardXp };
  }

  claimQuest(questId) {
    const q = (this.state.quests || []).find((x) => x.id === questId);
    if (!q || q.claimed || q.progress < q.target) return false;
    q.claimed = true;
    this.state.cash += q.rewardCash;
    this.state.stats.totalEarned += q.rewardCash;
    this.addXp(q.rewardXp, 'Quest');
    floatDelta(`+$${q.rewardCash}`, 'cash');
    burstConfetti({ count: 35 });
    // Roll fresh quest replacement if all 3 claimed
    if (this.state.quests.every((x) => x.claimed)) {
      this.state.quests = createQuestSet(this.state.tripCount + 1);
      this.logJournal('Finished all quests! New quest board arrived.');
    }
    this.checkAndAwardBadges();
    this.notify('quest');
    return true;
  }

  claimOnboardingBonus() {
    if (this.state.onboardingClaimed) return false;
    if (!ONBOARDING_STEPS.every((s) => s.done(this.state))) return false;
    this.state.onboardingClaimed = true;
    this.state.cash += 15;
    this.state.stats.totalEarned += 15;
    this.state.fluffSprays += 1;
    this.addXp(50, 'Starter Bonus');
    this.logJournal('Finished Starter Checklist! (+$15 & 1 Fluff Spray)');
    burstConfetti({ count: 55 });
    this.notify('onboarding');
    return true;
  }

  claimDaily() {
    const daily = getDailyChallenge();
    this._ensureDaily();
    if (this.state.dailyClaimedDate === daily.dateKey) return false;
    if ((this.state.dailyProgress[daily.metric] || 0) < daily.goal) return false;
    this.state.dailyClaimedDate = daily.dateKey;
    this.state.cash += daily.rewardCash;
    this.state.stats.totalEarned += daily.rewardCash;
    this.state.fluffSprays += 1;
    this.addXp(daily.rewardXp, 'Daily');
    this.logJournal(`Cleared Daily Challenge: ${daily.label}! (+$${daily.rewardCash})`);
    floatDelta(`+$${daily.rewardCash}`, 'cash');
    burstConfetti({ count: 55 });
    this.notify('daily');
    return true;
  }

  buyUpgrade(upgradeId) {
    const meta = UPGRADES.find((u) => u.id === upgradeId);
    if (!meta) return { ok: false, error: 'Upgrade not found.' };
    const cur = this.state.upgrades[upgradeId] || 0;
    if (cur >= meta.maxLevel) return { ok: false, error: 'Already maxed!' };
    const cost = meta.costs[cur];
    if (!this.spendCash(cost)) return { ok: false, error: `Need $${cost}!` };
    this.state.upgrades[upgradeId] = cur + 1;
    if (upgradeId === 'vip_card') this.state.squeezeTestsLeft += 1;
    this.addXp(35, 'Upgrade');
    this.logJournal(`Upgraded ${meta.name} to Lv.${cur + 1}!`);
    burstConfetti({ count: 35 });
    this.notify('upgrade');
    return { ok: true, level: cur + 1, name: meta.name };
  }

  toggleFavorite(id) {
    const arr = this.state.favoriteIds || [];
    const idx = arr.indexOf(id);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(id);
    this.state.favoriteIds = arr;
    this.notify('favorite');
    return idx < 0;
  }

  toggleDisplayCase(id) {
    const arr = this.state.displayCaseIds || [];
    const idx = arr.indexOf(id);
    if (idx >= 0) {
      arr.splice(idx, 1);
      this.state.displayCaseIds = arr;
      this.notify('display');
      return { ok: true, displayed: false };
    }
    if (arr.length >= this.getMaxDisplaySlots()) {
      return { ok: false, error: `Display Case full (${this.getMaxDisplaySlots()} slots)! Upgrade Big Backpack.` };
    }
    arr.push(id);
    this.state.displayCaseIds = arr;
    this.notify('display');
    return { ok: true, displayed: true };
  }

  fluffClean(id) {
    const sq = this.state.inventory.find((x) => x.id === id);
    if (!sq) return { ok: false, error: 'Squishie not found.' };
    if ((sq.tripsOwned || 0) <= 0) return { ok: false, error: 'Already Mint condition!' };
    if (this.state.fluffSprays <= 0) {
      if (!this.spendCash(4)) return { ok: false, error: 'Need 1 Fluff Spray or $4!' };
    } else {
      this.state.fluffSprays -= 1;
    }
    sq.tripsOwned = 0;
    this.addXp(12);
    this.notify('fluff');
    return { ok: true };
  }

  quickSell(id) {
    const sq = this.state.inventory.find((x) => x.id === id);
    if (!sq) return { ok: false, error: 'Squishie not found.' };
    if ((this.state.favoriteIds || []).includes(id)) {
      return { ok: false, error: 'Unstar this favorite before selling!' };
    }
    const payout = Math.max(1, Math.round(this.getItemMarketValue(sq) * 0.72));
    this.removeFromInventory([id]);
    this.state.cash += payout;
    this.state.stats.totalEarned += payout;
    floatDelta(`+$${payout}`, 'cash');
    this.checkAndAwardBadges();
    this.notify('sell');
    return { ok: true, payout };
  }

  recordTradeComplete(personaId, cashGained = 0) {
    this.state.stats.tradesCompleted += 1;
    this._ensureDaily();
    this.state.dailyProgress.dailyTrades += 1;
    this.state.traderAffinity[personaId] = Math.min(25, (this.state.traderAffinity[personaId] || 0) + 1);
    if (cashGained > 0) {
      this.state.cash += cashGained;
      this.state.stats.totalEarned += cashGained;
      floatDelta(`+$${cashGained}`, 'cash');
    }
    this._progressQuest('q_trade', 1);
    this._markBingoByEvent('trade');
    this.addXp(28, 'Trade');
    this.checkAndAwardBadges();
  }

  recordChoreComplete(choreId, payout, durationSec = null) {
    this.state.cash += payout;
    this.state.stats.totalEarned += payout;
    this.state.stats.choresCompleted += 1;
    this.state.choreStreak = Math.min(5, (this.state.choreStreak || 0) + 1);
    this._ensureDaily();
    this.state.dailyProgress.dailyChores += 1;
    this._progressQuest('q_chore', 1);
    this._markBingoByEvent('chore');

    let isRecord = false;
    if (durationSec !== null && durationSec > 0.2) {
      const prev = this.state.choreRecords[choreId];
      if (!prev || durationSec < prev) {
        this.state.choreRecords[choreId] = Number(durationSec.toFixed(1));
        isRecord = true;
        this.state.cash += 3;
        this.state.stats.totalEarned += 3;
      }
    }

    let gotSpray = false;
    if (Math.random() < 0.24) {
      this.state.fluffSprays += 1;
      gotSpray = true;
    }

    floatDelta(`+$${payout}${isRecord ? ' +$3 PB!' : ''}`, 'cash');
    this.addXp(22, 'Chore');
    this.checkAndAwardBadges();
    this.notify('chore');
    return { isRecord, gotSpray };
  }

  incrementSquish(squishieId = null) {
    this.state.stats.totalSquishes += 1;
    this._ensureDaily();
    this.state.dailyProgress.dailySquishes += 1;
    this._progressQuest('q_squish', 1);
    if (this.state.stats.totalSquishes % 10 === 0) {
      this._markBingoByEvent('squish10');
    }
    let bondUp = false;
    if (squishieId) {
      const sq = this.state.inventory.find((x) => x.id === squishieId);
      if (sq) {
        const prevBond = getBondLevel(sq.squishCount).level;
        sq.squishCount = (sq.squishCount || 0) + 1;
        const newBond = getBondLevel(sq.squishCount).level;
        sq.bondLevel = newBond;
        if (newBond > prevBond) {
          bondUp = true;
          this.addXp(20, 'Bond Up');
          floatDelta(`♥ Bond Lv.${newBond}!`, 'xp');
        }
      }
    }
    this.saveDeferred();
    return { bondUp };
  }

  canPrestige() {
    return this.state.level >= 10;
  }

  prestigeReset() {
    if (!this.canPrestige()) return false;
    const kept = {
      gallery: this.state.gallery,
      badges: this.state.badges,
      prestige: (this.state.prestige || 0) + 1,
      settings: this.state.settings,
      choreRecords: this.state.choreRecords,
      stats: {
        ...this.state.stats,
      },
    };
    const fresh = createInitialState();
    fresh.gallery = kept.gallery;
    fresh.badges = kept.badges;
    fresh.prestige = kept.prestige;
    fresh.settings = kept.settings;
    fresh.choreRecords = kept.choreRecords;
    fresh.stats = kept.stats;
    fresh.cash = 40 + kept.prestige * 15;
    fresh.journal = [{ trip: 1, text: `Prestiged to ★${kept.prestige}! Kept your Codex & Badges with +${kept.prestige * 15}% permanent luck & pay!` }];
    this.state = fresh;
    burstConfetti({ count: 75 });
    sound.playLevelUp();
    this.notify('prestige');
    return true;
  }

  updateSetting(key, value) {
    this.state.settings[key] = value;
    if (key === 'muted') sound.setMuted(value);
    if (key === 'sfxVolume') sound.setVolume(value);
    if (key === 'musicEnabled') sound.setMusicEnabled(value);
    this.notify('settings');
  }

  toggleMute() {
    const next = !this.state.settings.muted;
    this.updateSetting('muted', next);
    return next;
  }

  resetSave() {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    this.state = createInitialState();
    sound.setMuted(this.state.settings.muted);
    sound.setVolume(this.state.settings.sfxVolume);
    sound.setMusicEnabled(this.state.settings.musicEnabled);
    this.notify('reset');
  }

  exportSaveJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importSaveJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.inventory)) {
        return { ok: false, error: 'Invalid save format.' };
      }
      this.state = migrateToV2(parsed);
      this._recalcAllValues();
      sound.setMuted(this.state.settings.muted);
      sound.setVolume(this.state.settings.sfxVolume);
      sound.setMusicEnabled(this.state.settings.musicEnabled);
      this.notify('import');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON save file.' };
    }
  }

  getUnreadGoalsCount() {
    let n = 0;
    for (const q of this.state.quests || []) {
      if (!q.claimed && q.progress >= q.target) n += 1;
    }
    const daily = getDailyChallenge();
    this._ensureDaily();
    if (this.state.dailyClaimedDate !== daily.dateKey && (this.state.dailyProgress[daily.metric] || 0) >= daily.goal) {
      n += 1;
    }
    return n;
  }

  getDiscoveredTraitCounts() {
    const shapes = new Set();
    const materials = new Set();
    const palettes = new Set();
    const faces = new Set();
    const accessories = new Set();
    const rarities = { Common: 0, Uncommon: 0, Rare: 0, Ultra: 0, Secret: 0 };

    for (const entry of Object.values(this.state.gallery)) {
      const s = entry.snapshot;
      if (!s) continue;
      shapes.add(s.shape);
      materials.add(s.material);
      palettes.add(s.palette);
      faces.add(s.face);
      accessories.add(s.accessory);
      if (rarities[s.rarity] !== undefined) rarities[s.rarity] += 1;
    }

    return {
      totalVariants: Object.keys(this.state.gallery).length,
      shapes: shapes.size,
      materials: materials.size,
      palettes: palettes.size,
      faces: faces.size,
      accessories: accessories.size,
      rarities,
      discoveredShapes: shapes,
      discoveredMaterials: materials,
      discoveredPalettes: palettes,
      discoveredFaces: faces,
      discoveredAccessories: accessories,
    };
  }

  sortByRarity(list) {
    return [...list].sort((a, b) => getRarityMeta(b.rarity).rank - getRarityMeta(a.rarity).rank);
  }
}

export const store = new Store();
