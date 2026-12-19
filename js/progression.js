/**
 * Collector progression: 20 XP Ranks, 5 permanent Upgrades, 4 Set Synergies,
 * 18 Sticker Badges, Quests, Onboarding Checklist, 3x3 Hunt Bingo,
 * Daily Seeded Challenge, Collector Score & Prestige.
 */
import { createRng, hashString } from './rng.js';
import { getRarityMeta } from './squishie-data.js';

export const RANK_TITLES = [
  'Window Shopper', 'Shelf Curious', 'Mochi Dabbler', 'Squish Fanatic', 'Bin Diver',
  'Sticker Rookie', 'Capsule Opener', 'Swap Beginner', 'Velvet Seeker', 'Jelly Appraiser',
  'Trend Spotter', 'Rare Hunter', 'Plush Curator', 'Boutique Regular', 'Trade Tactician',
  'Night Market VIP', 'Serial Collector', 'Holo Master', 'Town Icon', 'Squishie Legend',
];

export function xpForLevel(level) {
  const lv = Math.max(1, level);
  return Math.round(70 + (lv - 1) * 45 + Math.pow(lv - 1, 1.35) * 14);
}

export function getRankInfo(totalXp = 0) {
  let xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let level = 1;
  while (level < RANK_TITLES.length) {
    const need = xpForLevel(level);
    if (xp < need) {
      return {
        level,
        title: RANK_TITLES[level - 1],
        xpInLevel: xp,
        xpForNext: need,
        pct: Math.min(100, Math.round((xp / need) * 100)),
        isMax: false,
      };
    }
    xp -= need;
    level += 1;
  }
  return {
    level: RANK_TITLES.length,
    title: RANK_TITLES[RANK_TITLES.length - 1],
    xpInLevel: xp,
    xpForNext: 1,
    pct: 100,
    isMax: true,
  };
}

export const UPGRADES = [
  {
    id: 'lucky_charm',
    name: 'Lucky Charm',
    icon: '🍀',
    maxLevel: 3,
    costs: [35, 75, 140],
    descs: ['+Rare/Ultra/Secret odds', 'Stronger rare luck boost', 'Max golden collector luck'],
  },
  {
    id: 'big_backpack',
    name: 'Big Backpack',
    icon: '🎒',
    maxLevel: 2,
    costs: [30, 80],
    descs: ['+1 Trade slot & +1 Display slot', '+2 Trade slots & +2 Display slots'],
  },
  {
    id: 'vip_card',
    name: 'VIP Card',
    icon: '💳',
    maxLevel: 2,
    costs: [40, 95],
    descs: ['10% shop discount & +1 Squeeze Test', '18% shop discount & +2 Squeeze Tests'],
  },
  {
    id: 'foam_case',
    name: 'Foam Care Case',
    icon: '🧴',
    maxLevel: 2,
    costs: [35, 85],
    descs: ['-25% shelf depreciation rate', '-45% shelf depreciation rate'],
  },
  {
    id: 'chore_kit',
    name: 'Chore Kit',
    icon: '🧤',
    maxLevel: 2,
    costs: [25, 65],
    descs: ['+25% allowance chore payout', '+50% allowance chore payout'],
  },
];

export const SET_SYNERGIES = [
  {
    id: 'bakery',
    name: 'Bakery Trio',
    icon: '🧁',
    shapes: ['donut', 'cupcake', 'toast'],
    bonusLabel: '+15% Chore Pay',
  },
  {
    id: 'aqua',
    name: 'Aqua Squad',
    icon: '🧋',
    shapes: ['frog', 'axolotl', 'boba'],
    bonusLabel: '+10% Trade Value',
  },
  {
    id: 'night_sky',
    name: 'Night Sky',
    icon: '🌙',
    shapes: ['ghost', 'cloud', 'star'],
    bonusLabel: '-15% Shelf Decay',
  },
  {
    id: 'critters',
    name: 'Critter Club',
    icon: '🐻',
    shapes: ['bear', 'cat', 'bunny', 'dino'],
    bonusLabel: '+1 Squeeze Test/Trip',
  },
];

export function getActiveSynergies(inventory = []) {
  const ownedShapes = new Set(inventory.filter((s) => !s.isFake).map((s) => s.shape));
  return SET_SYNERGIES.filter((syn) => syn.shapes.every((sh) => ownedShapes.has(sh)));
}

export const BADGES = [
  { id: 'first_squish', name: 'First Poke', icon: '👆', desc: 'Squish a toy 1 time', rewardCash: 5, rewardXp: 20, check: (st) => st.stats.totalSquishes >= 1 },
  { id: 'squish_50', name: 'Desk Fidgeter', icon: '🫧', desc: '50 lifetime squishes', rewardCash: 10, rewardXp: 40, check: (st) => st.stats.totalSquishes >= 50 },
  { id: 'squish_200', name: 'Zen Master', icon: '🧘', desc: '200 lifetime squishes', rewardCash: 22, rewardXp: 80, check: (st) => st.stats.totalSquishes >= 200 },
  { id: 'trade_1', name: 'First Swap', icon: '🤝', desc: 'Complete 1 trade', rewardCash: 8, rewardXp: 25, check: (st) => st.stats.tradesCompleted >= 1 },
  { id: 'trade_10', name: 'Market Regular', icon: '🛍️', desc: 'Complete 10 trades', rewardCash: 24, rewardXp: 75, check: (st) => st.stats.tradesCompleted >= 10 },
  { id: 'bag_1', name: 'Foil Popper', icon: '🎁', desc: 'Open 1 blind bag', rewardCash: 6, rewardXp: 20, check: (st) => st.stats.blindBagsOpened >= 1 },
  { id: 'bag_10', name: 'Gacha Ace', icon: '🎰', desc: 'Open 10 blind bags', rewardCash: 25, rewardXp: 80, check: (st) => st.stats.blindBagsOpened >= 10 },
  { id: 'chore_1', name: 'Hard Worker', icon: '🧽', desc: 'Finish 1 chore', rewardCash: 6, rewardXp: 20, check: (st) => st.stats.choresCompleted >= 1 },
  { id: 'chore_10', name: 'Allowance Pro', icon: '✨', desc: 'Finish 10 chores', rewardCash: 20, rewardXp: 70, check: (st) => st.stats.choresCompleted >= 10 },
  { id: 'trip_5', name: 'Town Explorer', icon: '🚗', desc: 'Reach Trip #5', rewardCash: 15, rewardXp: 45, check: (st) => st.tripCount >= 5 },
  { id: 'trip_15', name: 'Road Warrior', icon: '🗺️', desc: 'Reach Trip #15', rewardCash: 35, rewardXp: 100, check: (st) => st.tripCount >= 15 },
  { id: 'shapes_8', name: 'Shape Sampler', icon: '🧸', desc: 'Discover 8 shapes', rewardCash: 16, rewardXp: 50, check: (st, counts) => counts.shapes >= 8 },
  { id: 'shapes_16', name: 'Full Silhouette', icon: '🏆', desc: 'Discover all 16 shapes', rewardCash: 55, rewardXp: 150, check: (st, counts) => counts.shapes >= 16 },
  { id: 'mats_8', name: 'Texture Nerd', icon: '🎨', desc: 'Discover all 8 materials', rewardCash: 40, rewardXp: 120, check: (st, counts) => counts.materials >= 8 },
  { id: 'secret_pull', name: 'Secret Seeker', icon: '🌟', desc: 'Own/discover a Secret rarity', rewardCash: 30, rewardXp: 95, check: (st, counts) => (counts.rarities?.Secret || 0) >= 1 },
  { id: 'shiny_find', name: 'Golden Luck', icon: '💫', desc: 'Find a Shiny mutation', rewardCash: 35, rewardXp: 110, check: (st) => (st.stats.shiniesFound || 0) >= 1 },
  { id: 'fake_spot', name: 'Sharp Eye', icon: '🔍', desc: 'Spot a Bootleg Fake', rewardCash: 12, rewardXp: 35, check: (st) => (st.stats.fakesFound || 0) >= 1 },
  { id: 'cash_100', name: 'Piggy Bank', icon: '🐷', desc: 'Earn $100 lifetime cash', rewardCash: 20, rewardXp: 65, check: (st) => st.stats.totalEarned >= 100 },
];

export const ONBOARDING_STEPS = [
  { id: 'buy', label: 'Buy or pop a squishie on Hunt', done: (st) => (st.stats.purchasesMade || 0) + (st.stats.blindBagsOpened || 0) >= 1 },
  { id: 'squish', label: 'Squish a toy 5 times', done: (st) => st.stats.totalSquishes >= 5 },
  { id: 'chore', label: 'Finish 1 allowance chore', done: (st) => st.stats.choresCompleted >= 1 },
  { id: 'trade', label: 'Complete 1 trade on Trade', done: (st) => st.stats.tradesCompleted >= 1 },
];

export function createQuestSet(tripCount = 1) {
  return [
    { id: 'q_squish', label: 'Give 15 happy squishes', target: 15, progress: 0, rewardCash: 10, rewardXp: 30, claimed: false },
    { id: 'q_chore', label: 'Complete 2 allowance chores', target: 2, progress: 0, rewardCash: 14, rewardXp: 40, claimed: false },
    { id: 'q_trade', label: 'Finish 1 trade deal', target: 1, progress: 0, rewardCash: 16 + (tripCount % 3) * 2, rewardXp: 45, claimed: false },
  ];
}

export const BINGO_CELLS = [
  { id: 'b_common', label: 'Common' },
  { id: 'b_jelly', label: 'Jelly' },
  { id: 'b_buy', label: 'Buy 1' },
  { id: 'b_rare', label: 'Rare+' },
  { id: 'b_free', label: 'FREE ★' },
  { id: 'b_trade', label: 'Trade' },
  { id: 'b_chore', label: 'Chore' },
  { id: 'b_squish', label: '10 Squish' },
  { id: 'b_bag', label: 'Blind Bag' },
];

export const BINGO_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function createBingoBoard() {
  return {
    marks: [false, false, false, false, true, false, false, false, false],
    claimedLines: [],
  };
}

export function getNewBingoLines(bingo) {
  if (!bingo || !Array.isArray(bingo.marks)) return [];
  const claimed = new Set(bingo.claimedLines || []);
  const fresh = [];
  BINGO_LINES.forEach((line, idx) => {
    if (!claimed.has(idx) && line.every((i) => bingo.marks[i])) {
      fresh.push(idx);
    }
  });
  return fresh;
}

export function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyChallenge(dateKey = getTodayKey()) {
  const seed = hashString(`daily_${dateKey}`);
  const rng = createRng(seed);
  const targets = [
    { id: 'squish10', label: 'Squish any toy 10 times today', rewardCash: 18, rewardXp: 55, goal: 10, metric: 'dailySquishes' },
    { id: 'chore2', label: 'Finish 2 chores today', rewardCash: 22, rewardXp: 65, goal: 2, metric: 'dailyChores' },
    { id: 'trade1', label: 'Complete 1 trade today', rewardCash: 24, rewardXp: 70, goal: 1, metric: 'dailyTrades' },
    { id: 'bag1', label: 'Pop 1 blind bag today', rewardCash: 20, rewardXp: 60, goal: 1, metric: 'dailyBags' },
  ];
  const pick = targets[Math.floor(rng() * targets.length)];
  return { dateKey, seed, ...pick };
}

export function computeCollectorScore(state, portfolioValue = 0) {
  const variants = Object.keys(state.gallery || {}).length;
  const badges = Object.keys(state.badges || {}).length;
  const rarityPts = (state.inventory || []).reduce((sum, sq) => {
    return sum + getRarityMeta(sq.rarity).rank * 12 + (sq.isShiny ? 60 : 0) + (sq.editionSerial ? 25 : 0);
  }, 0);
  const prestigePts = (state.prestige || 0) * 500;
  return Math.round(
    variants * 25 +
    badges * 80 +
    portfolioValue * 2 +
    rarityPts +
    (state.stats?.tradesCompleted || 0) * 20 +
    (state.stats?.choresCompleted || 0) * 10 +
    prestigePts
  );
}
