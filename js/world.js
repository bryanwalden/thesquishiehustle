/**
 * Worldbuilding, weather, Squishie Gazette, market hype trends, trip events,
 * shopkeepers, deterministic hang-tag lore, bounties, and VIP trader flavor.
 */
import { createRng, pick, hashString } from './rng.js';
import {
  SHAPES,
  MATERIALS,
  PALETTES,
  getShapeMeta,
  getMaterialMeta,
  getPaletteMeta,
} from './squishie-data.js';

export const WEATHER_MODES = [
  { id: 'sunny', label: 'Sunny Morning', icon: '☀️', tint: '#FFF9ED', note: 'Bright display lighting!' },
  { id: 'cherry', label: 'Cherry Breeze', icon: '🌸', tint: '#FFF2F6', note: 'Petals drift past Kawaii Corner.' },
  { id: 'drizzle', label: 'Pastel Drizzle', icon: '🌧️', tint: '#F2F6FF', note: 'Cozy indoor squishing weather.' },
  { id: 'golden', label: 'Golden Hour', icon: '🌅', tint: '#FFF3E8', note: 'Warm collector market glow.' },
  { id: 'starry', label: 'Starry Night', icon: '🌙', tint: '#F3F0FF', note: 'Night owls love rare finds.' },
];

export const SHOPKEEPERS = {
  kawaiiCorner: {
    name: 'Auntie Yuzu',
    avatar: '🍊',
    color: '#FFE3B8',
    quips: [
      'Fresh foam shipments just hit the top shelf!',
      'Don’t forget to squeeze-check bargain toys, dearie.',
      'Shiny ones sparkle extra bright by the window!',
      'I saved a cozy spot for your next favorite find.',
    ],
  },
  bargainBin: {
    name: 'Rusty Ricky',
    avatar: '🧰',
    color: '#D6E4F0',
    quips: [
      'No refunds, all vibes! Might be a gem buried in here.',
      'Some of these definitely fell off a mystery truck…',
      'Spot the seam before you buy, champ!',
      'Cheapest squishies in Mochi Town, guaranteed.',
    ],
  },
  blindBags: {
    name: 'Gacha Bot 3000',
    avatar: '🤖',
    color: '#DCD4FF',
    quips: [
      'BEEP BOOP! Shake carefully to detect rarity weight!',
      'Foil crinkle audio calibrated to 100% excitement.',
      'Probability matrices favor bold collectors!',
      'Mystery box dispenser primed and humming.',
    ],
  },
  boutiquePopup: {
    name: 'Madame Prism',
    avatar: '💎',
    color: '#FFD8EE',
    quips: [
      'Only the finest Uncommon-and-up specimens, darling.',
      'Holo and Glow finishes age like museum treasures.',
      'Trendy buyers pay handsomely for this trip’s hype trait!',
      'Every serial-numbered piece tells a story.',
    ],
  },
  nightMarket: {
    name: 'Luna',
    avatar: '🦊',
    color: '#C7C2FF',
    quips: [
      'Welcome after dark… rare stock only appears here.',
      'The lantern glow brings out Shiny mutations!',
      'Careful — rumors say odd bootlegs sneak in too.',
      'Collectors whisper about tonight’s velvet & holo stash.',
    ],
  },
};

export const TRIP_EVENTS = [
  { id: 'double_chores', name: 'Allowance Day', icon: '💸', desc: 'All chores pay +50% cash this trip!' },
  { id: 'convention', name: 'Swap Meet Buzz', icon: '🎪', desc: 'NPC traders pay +15% more value this trip!' },
  { id: 'clearance_frenzy', name: 'Clearance Frenzy', icon: '🏷️', desc: 'Every shop gets an extra Flash Sale (-35%)!' },
  { id: 'sunny_preserve', name: 'Cool Foam Weather', icon: '🧊', desc: 'No shelf depreciation occurs this trip!' },
  { id: 'golden_festival', name: 'Golden Squish Fest', icon: '🌟', desc: 'Every 5th trip: boosted Ultra, Secret & Shiny odds!' },
];

const SCENTS = [
  'Vanilla Cloud', 'Peach Fizz', 'Matcha Latte', 'Cotton Candy', 'Strawberry Milk',
  'Yuzu Sorbet', 'Blueberry Muffin', 'Sweet Mint', 'Warm Toast', 'Honey Blossom',
  'Bubblegum Pop', 'Lavender Cream', 'Melon Soda', 'Caramel Drizzle', 'Fresh Rain',
];

const BOOTLEG_FACTORIES = [
  'Definitely Real Toyz Co.',
  'Squeaky Funz #404',
  'Mochi-Ish Factory Ltd.',
  'Sus Plastic Workshop',
  'Oops-All-Vinyl Corp.',
  'Totally Legit Plush Inc.',
];

const BIOS = [
  'Loves napping on warm desks and bouncing back slow.',
  'Rumored to giggle softly when poked twice in a row.',
  'Always first to claim the sunniest spot on the shelf.',
  'Collects tiny crumbs of joy wherever it rolls.',
  'Smells faintly sweet even after a hundred squishes.',
  'A pocket-sized stress buster beloved across Mochi Town.',
  'Has a squishy core engineered for maximum desk calm.',
  'Prefers gentle pats, big squeezes, and cozy playlists.',
];

export function rollWeather(tripCount) {
  const rng = createRng(hashString(`weather_${tripCount}`));
  return pick(rng, WEATHER_MODES);
}

export function rollMarketTrend(tripCount) {
  const rng = createRng(hashString(`trend_${tripCount}`));
  const kindRoll = rng();
  if (kindRoll < 0.42) {
    const s = pick(rng, SHAPES);
    return { kind: 'shape', id: s.id, label: s.label, bonusPct: 35, tag: `${s.label} Hype` };
  }
  if (kindRoll < 0.74) {
    const m = pick(rng, MATERIALS.filter((x) => x.id !== 'fake'));
    return { kind: 'material', id: m.id, label: m.label, bonusPct: 32, tag: `${m.label} Craze` };
  }
  const p = pick(rng, PALETTES);
  return { kind: 'palette', id: p.id, label: p.label, bonusPct: 30, tag: `${p.label} Trend` };
}

export function rollTripEvent(tripCount) {
  if (tripCount <= 1) return null;
  if (tripCount % 5 === 0) return TRIP_EVENTS.find((e) => e.id === 'golden_festival');
  const rng = createRng(hashString(`event_${tripCount}`));
  if (rng() > 0.28) return null;
  const regular = TRIP_EVENTS.filter((e) => e.id !== 'golden_festival');
  return pick(rng, regular);
}

export function rollGazette(tripCount, trend, event, weather) {
  const templates = [
    `${weather.icon} ${weather.label} in Mochi Town — ${trend.tag} surges (+${trend.bonusPct}%)!`,
    `Gazette #${tripCount}: Collectors line up for ${trend.label} finds today.`,
    `Breaking: Local swap meet reports rising bids on ${trend.label} squishies!`,
    `${weather.note} Market watch highlights ${trend.label} (+${trend.bonusPct}%).`,
  ];
  if (event) {
    return `${event.icon} ${event.name}! ${event.desc} · ${trend.label} +${trend.bonusPct}%`;
  }
  const rng = createRng(hashString(`gaz_${tripCount}`));
  return pick(rng, templates);
}

export function getShopkeeperQuip(shopKey, tripCount) {
  const sk = SHOPKEEPERS[shopKey] || SHOPKEEPERS.kawaiiCorner;
  const idx = Math.abs(Number(tripCount) || 1) % sk.quips.length;
  return { name: sk.name, avatar: sk.avatar, color: sk.color, quip: sk.quips[idx] };
}

export function matchesTrend(sq, trend) {
  if (!sq || !trend || sq.isFake) return false;
  if (trend.kind === 'shape') return sq.shape === trend.id;
  if (trend.kind === 'material') return sq.material === trend.id;
  if (trend.kind === 'palette') return sq.palette === trend.id;
  return false;
}

export function getSquishieLore(sq) {
  const rng = createRng((Number(sq.seed) || 1) ^ 0x51a7b3);
  const scent = sq.isFake ? 'Vinyl & Mystery Rubber' : pick(rng, SCENTS);
  const squishRating = sq.isFake
    ? 2 + Math.floor(rng() * 3)
    : sq.material === 'jelly' || sq.material === 'mochi'
      ? 8 + Math.floor(rng() * 3)
      : sq.material === 'velvet'
        ? 9 + Math.floor(rng() * 2)
        : 6 + Math.floor(rng() * 4);
  const bio = sq.isFake
    ? 'Hmm… this tag looks photocopied and the seam squeaks loudly!'
    : pick(rng, BIOS);
  const factory = sq.isFake ? pick(rng, BOOTLEG_FACTORIES) : null;
  return {
    scent,
    squishRating: Math.min(10, Math.max(1, squishRating)),
    bio,
    factory,
    origin: sq.isFake ? 'Mystery Alley Crate' : `${getPaletteMeta(sq.palette).label} ${getMaterialMeta(sq.material).label} Studio`,
  };
}

export function rollBounty(tripCount) {
  const rng = createRng(hashString(`bounty_${tripCount}`));
  const style = rng();
  const shape = pick(rng, SHAPES);
  const mat = pick(rng, MATERIALS.filter((m) => m.id !== 'fake'));
  const pal = pick(rng, PALETTES);

  if (style < 0.38) {
    return {
      id: `bounty_${tripCount}`,
      kind: 'material_shape',
      req: { material: mat.id, shape: shape.id },
      label: `Any ${mat.label} ${shape.label}`,
      rewardCash: 26 + (tripCount % 4) * 3,
      rewardXp: 65,
      claimed: false,
    };
  }
  if (style < 0.72) {
    return {
      id: `bounty_${tripCount}`,
      kind: 'palette_shape',
      req: { palette: pal.id, shape: shape.id },
      label: `Any ${pal.label} ${shape.label}`,
      rewardCash: 24 + (tripCount % 4) * 3,
      rewardXp: 60,
      claimed: false,
    };
  }
  return {
    id: `bounty_${tripCount}`,
    kind: 'shape',
    req: { shape: shape.id },
    label: `Any Real ${shape.label}`,
    rewardCash: 16 + (tripCount % 3) * 2,
    rewardXp: 40,
    claimed: false,
  };
}

export function matchesBounty(sq, bounty) {
  if (!sq || !bounty || bounty.claimed || sq.isFake) return false;
  const r = bounty.req;
  if (r.shape && sq.shape !== r.shape) return false;
  if (r.material && sq.material !== r.material) return false;
  if (r.palette && sq.palette !== r.palette) return false;
  return true;
}

export function getBountyDescription(bounty) {
  if (!bounty) return '';
  if (bounty.label) return bounty.label;
  const parts = [];
  if (bounty.req?.palette) parts.push(getPaletteMeta(bounty.req.palette).label);
  if (bounty.req?.material) parts.push(getMaterialMeta(bounty.req.material).label);
  if (bounty.req?.shape) parts.push(getShapeMeta(bounty.req.shape).label);
  return parts.join(' ');
}
