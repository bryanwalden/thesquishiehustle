/**
 * Procedural Squishie generator, trait definitions, rarity tables,
 * Shiny / Serial mutations, Bond levels, and trip-based depreciation math.
 * (16 x 8 x 12 x 10 x 8 = 122,880+ combos, plus Shiny & Serial editions!)
 */
import { createRng, randInt, pick, weightedPick, randomSeed, makeInstanceId } from './rng.js';

export const SHAPES = [
  { id: 'mochi', label: 'Mochi', adj: 'Plump' },
  { id: 'bear', label: 'Bear', adj: 'Honey' },
  { id: 'cat', label: 'Cat', adj: 'Purry' },
  { id: 'bunny', label: 'Bunny', adj: 'Hoppy' },
  { id: 'dino', label: 'Dino', adj: 'Tiny' },
  { id: 'donut', label: 'Donut', adj: 'Glazed' },
  { id: 'cupcake', label: 'Cupcake', adj: 'Frosty' },
  { id: 'avocado', label: 'Avocado', adj: 'Creamy' },
  { id: 'ghost', label: 'Ghost', adj: 'Spooky' },
  { id: 'axolotl', label: 'Axolotl', adj: 'Gilly' },
  { id: 'frog', label: 'Frog', adj: 'Froggy' },
  { id: 'strawberry', label: 'Strawberry', adj: 'Juicy' },
  { id: 'toast', label: 'Toast', adj: 'Toasty' },
  { id: 'boba', label: 'Boba', adj: 'Fizzy' },
  { id: 'cloud', label: 'Cloud', adj: 'Fluffy' },
  { id: 'star', label: 'Star', adj: 'Starry' },
];

export const MATERIALS = [
  { id: 'matte', label: 'Matte', adj: 'Cloud', weight: 28, physics: { stiffness: 0.14, damping: 0.72, maxSquish: 0.36, label: 'Slow-Rise Foam' } },
  { id: 'jelly', label: 'Jelly', adj: 'Jelly', weight: 18, physics: { stiffness: 0.28, damping: 0.86, maxSquish: 0.42, label: 'Wiggly Jelly' } },
  { id: 'glitter', label: 'Glitter', adj: 'Sparkle', weight: 14, physics: { stiffness: 0.18, damping: 0.78, maxSquish: 0.34, label: 'Glitter Gel' } },
  { id: 'holo', label: 'Holo', adj: 'Holo', weight: 8, physics: { stiffness: 0.22, damping: 0.82, maxSquish: 0.36, label: 'Holo Gloss' } },
  { id: 'tiedye', label: 'Tie-Dye', adj: 'Swirl', weight: 12, physics: { stiffness: 0.16, damping: 0.76, maxSquish: 0.38, label: 'Swirl Foam' } },
  { id: 'velvet', label: 'Velvet', adj: 'Velvet', weight: 11, physics: { stiffness: 0.11, damping: 0.68, maxSquish: 0.40, label: 'Memory Plush' } },
  { id: 'glow', label: 'Glow', adj: 'Glow', weight: 5, physics: { stiffness: 0.24, damping: 0.84, maxSquish: 0.37, label: 'Neon Bounce' } },
  { id: 'fake', label: 'Fake', adj: 'Bootleg', weight: 4, physics: { stiffness: 0.34, damping: 0.74, maxSquish: 0.24, label: 'Stiff Plastic' } },
];

export const PALETTES = [
  { id: 'pastel', label: 'Pastel', primary: '#FFB8D2', secondary: '#FFE5B4', shade: '#E68FB2', highlight: '#FFF4F8', accent: '#A8E6CF', cheek: '#FF7FA8', rim: '#8C5269' },
  { id: 'neon', label: 'Neon', primary: '#FF4FD8', secondary: '#52F2FF', shade: '#C41DA1', highlight: '#FFC2F3', accent: '#B8FF47', cheek: '#FFF04A', rim: '#5A1154' },
  { id: 'retro', label: 'Retro', primary: '#F4A261', secondary: '#E9C46A', shade: '#CE783B', highlight: '#FFE4BA', accent: '#2A9D8F', cheek: '#E76F51', rim: '#6B3B24' },
  { id: 'matcha', label: 'Matcha', primary: '#9FD18B', secondary: '#F6E8C8', shade: '#6FA15F', highlight: '#E5F7DC', accent: '#D88C7E', cheek: '#F59CA9', rim: '#3D5A36' },
  { id: 'berry', label: 'Berry', primary: '#F26B9E', secondary: '#C97BFF', shade: '#BD3D6E', highlight: '#FFD1E2', accent: '#FFBE0B', cheek: '#FF477E', rim: '#5C1B39' },
  { id: 'ocean', label: 'Ocean', primary: '#63C5F2', secondary: '#7DF0D8', shade: '#3091BF', highlight: '#D6F3FF', accent: '#FFE082', cheek: '#FF9EAA', rim: '#1F4B66' },
  { id: 'sunset', label: 'Sunset', primary: '#FF8E6E', secondary: '#FFD166', shade: '#D65B3F', highlight: '#FFE3D6', accent: '#FF5D8F', cheek: '#FF5C8A', rim: '#6B2A2B' },
  { id: 'lavender', label: 'Lavender', primary: '#C3A6FF', secondary: '#F4C2FF', shade: '#8E6FD4', highlight: '#F1E8FF', accent: '#98F5E1', cheek: '#FF9CEE', rim: '#483473' },
  { id: 'mint', label: 'Mint', primary: '#7EE8C7', secondary: '#D4FBE8', shade: '#46B695', highlight: '#EAFFF8', accent: '#FF9BB8', cheek: '#FF8FAE', rim: '#245E4C' },
  { id: 'peach', label: 'Peach', primary: '#FFB49A', secondary: '#FFE1B5', shade: '#DE8164', highlight: '#FFF0E8', accent: '#B8F2E6', cheek: '#FF758F', rim: '#703A2D' },
  { id: 'galaxy', label: 'Galaxy', primary: '#7A68F5', secondary: '#F27CE3', shade: '#4736AD', highlight: '#DDD6FF', accent: '#56F0FF', cheek: '#FF85C8', rim: '#271E5C' },
  { id: 'candy', label: 'Candy', primary: '#FF7BAC', secondary: '#80EDFF', shade: '#D14B7B', highlight: '#FFE3EE', accent: '#FFF07C', cheek: '#FF4F87', rim: '#63213D' },
];

export const FACES = [
  { id: 'happy', label: 'Happy' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'derpy', label: 'Derpy' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'wink', label: 'Wink' },
  { id: 'blush', label: 'Blush' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'cat_mouth', label: 'Cat-mouth' },
  { id: 'chill', label: 'Chill' },
  { id: 'grumpy', label: 'Grumpy' },
];

export const ACCESSORIES = [
  { id: 'none', label: 'None', weight: 32 },
  { id: 'tiny_bow', label: 'Tiny Bow', weight: 14 },
  { id: 'mini_hat', label: 'Mini Hat', weight: 10 },
  { id: 'sunglasses', label: 'Sunglasses', weight: 10 },
  { id: 'heart_tag', label: 'Heart Tag', weight: 11 },
  { id: 'sprinkle_topping', label: 'Sprinkle Topping', weight: 10 },
  { id: 'flower_clip', label: 'Flower Clip', weight: 9 },
  { id: 'crown', label: 'Crown', weight: 4 },
];

export const RARITIES = [
  { id: 'Common', weight: 50, minVal: 4, maxVal: 7, decayPerTrip: 0.09, floorPct: 0.40, color: '#7D6E83', bg: '#EFEAF0', rank: 1 },
  { id: 'Uncommon', weight: 28, minVal: 8, maxVal: 13, decayPerTrip: 0.09, floorPct: 0.40, color: '#1B8A6B', bg: '#DCF7EE', rank: 2 },
  { id: 'Rare', weight: 15, minVal: 14, maxVal: 24, decayPerTrip: 0.07, floorPct: 0.50, color: '#2B6CB0', bg: '#DCEBFF', rank: 3 },
  { id: 'Ultra', weight: 5.5, minVal: 25, maxVal: 40, decayPerTrip: 0.045, floorPct: 0.65, color: '#8B3CC9', bg: '#F2E1FF', rank: 4 },
  { id: 'Secret', weight: 1.5, minVal: 45, maxVal: 70, decayPerTrip: 0.025, floorPct: 0.80, color: '#C46200', bg: '#FFF0C2', rank: 5 },
];

const RARITY_MAP = Object.fromEntries(RARITIES.map((r) => [r.id, r]));
const SHAPE_MAP = Object.fromEntries(SHAPES.map((s) => [s.id, s]));
const MATERIAL_MAP = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));
const PALETTE_MAP = Object.fromEntries(PALETTES.map((p) => [p.id, p]));
const FACE_MAP = Object.fromEntries(FACES.map((f) => [f.id, f]));
const ACCESSORY_MAP = Object.fromEntries(ACCESSORIES.map((a) => [a.id, a]));

export const getRarityMeta = (id) => RARITY_MAP[id] || RARITIES[0];
export const getShapeMeta = (id) => SHAPE_MAP[id] || SHAPES[0];
export const getMaterialMeta = (id) => MATERIAL_MAP[id] || MATERIALS[0];
export const getPaletteMeta = (id) => PALETTE_MAP[id] || PALETTES[0];
export const getFaceMeta = (id) => FACE_MAP[id] || FACES[0];
export const getAccessoryMeta = (id) => ACCESSORY_MAP[id] || ACCESSORIES[0];

/**
 * Total theoretical base combination count: 16 * 8 * 12 * 10 * 8 = 122,880.
 */
export const TOTAL_COMBINATIONS =
  SHAPES.length * MATERIALS.length * PALETTES.length * FACES.length * ACCESSORIES.length;

export function getVariantKey(sq) {
  return `${sq.shape}|${sq.material}|${sq.palette}|${sq.face}|${sq.accessory}`;
}

export function getConditionLabel(sq) {
  const trips = Number(sq.tripsOwned) || 0;
  if (trips <= 0) return { label: 'Mint', tone: 'mint' };
  if (trips === 1) return { label: 'Fresh', tone: 'fresh' };
  if (trips <= 3) return { label: 'Loved', tone: 'loved' };
  if (trips <= 6) return { label: 'Squished', tone: 'squished' };
  return { label: 'Well-Loved', tone: 'worn' };
}

export function getBondLevel(squishCount = 0) {
  const n = Math.max(0, Number(squishCount) || 0);
  if (n >= 60) return { level: 5, nextAt: 60, pct: 100, hearts: '♥♥♥♥♥' };
  if (n >= 35) return { level: 4, nextAt: 60, pct: Math.round(((n - 35) / 25) * 100), hearts: '♥♥♥♥♡' };
  if (n >= 18) return { level: 3, nextAt: 35, pct: Math.round(((n - 18) / 17) * 100), hearts: '♥♥♥♡♡' };
  if (n >= 6) return { level: 2, nextAt: 18, pct: Math.round(((n - 6) / 12) * 100), hearts: '♥♥♡♡♡' };
  return { level: 1, nextAt: 6, pct: Math.round((n / 6) * 100), hearts: '♥♡♡♡♡' };
}

/**
 * Calculates trip-depreciated current value (never NaN, min $1).
 * Optional modifiers:
 *   - isDisplayed: Display Case preserves Mint condition (0 decay)
 *   - decayMultiplier: from Foam Care Case upgrade / Night Sky synergy (e.g. 0.55)
 */
export function calculateCurrentValue(sq, opts = {}) {
  const base = Math.max(1, Number(sq.baseValue) || 4);
  const trips = opts.isDisplayed ? 0 : Math.max(0, Number(sq.tripsOwned) || 0);
  const decayMult = typeof opts.decayMultiplier === 'number' ? Math.max(0, opts.decayMultiplier) : 1;
  const meta = getRarityMeta(sq.rarity);
  const decayFactor = Math.max(meta.floorPct, 1 - trips * meta.decayPerTrip * decayMult);
  let val = base * decayFactor;
  if (sq.isFake) {
    val *= 0.45;
  }
  return Math.max(1, Math.round(val));
}

/**
 * Applies active Market Hype trend bonus to a squishie's trade/sale value.
 */
export function getMarketValue(sq, trend, opts = {}) {
  const base = calculateCurrentValue(sq, opts);
  if (!trend || sq.isFake) return base;
  const hit =
    (trend.kind === 'shape' && sq.shape === trend.id) ||
    (trend.kind === 'material' && sq.material === trend.id) ||
    (trend.kind === 'palette' && sq.palette === trend.id);
  if (!hit) return base;
  return Math.max(base + 1, Math.round(base * (1 + (trend.bonusPct || 30) / 100)));
}

function buildName(shapeObj, materialObj, paletteObj, faceObj, accessoryObj, isFake, isShiny) {
  if (isFake) {
    const fakePrefixes = ['Sus', 'Bootleg', 'Knockoff', 'Squeaky', 'Goofy'];
    const p = fakePrefixes[Math.abs(shapeObj.label.length + faceObj.label.length) % fakePrefixes.length];
    return `${p} ${shapeObj.label}`;
  }
  const shinyTag = isShiny ? 'Shiny ' : '';
  if (accessoryObj.id === 'crown') return `${shinyTag}Royal ${materialObj.adj} ${shapeObj.label}`;
  if (faceObj.id === 'sparkle') return `${shinyTag}Sparkle ${materialObj.adj} ${shapeObj.label}`;
  if (faceObj.id === 'sleepy') return `${shinyTag}Sleepy ${paletteObj.label} ${shapeObj.label}`;
  if (faceObj.id === 'derpy') return `${shinyTag}Derpy ${materialObj.adj} ${shapeObj.label}`;
  if (materialObj.id === 'matte') return `${shinyTag}${paletteObj.label} ${shapeObj.adj} ${shapeObj.label}`;
  return `${shinyTag}${paletteObj.label} ${materialObj.adj} ${shapeObj.label}`;
}

/**
 * Generates a deterministic Squishie from a seed and optional overrides.
 */
export function generateSquishie(seedInput, options = {}) {
  const seed = Number.isFinite(Number(seedInput)) ? Math.abs(Math.floor(Number(seedInput))) || 1 : randomSeed();
  const rng = createRng(seed);

  let rarityObj;
  if (options.rarity && RARITY_MAP[options.rarity]) {
    rarityObj = RARITY_MAP[options.rarity];
    rng();
  } else if (Array.isArray(options.rarityWeights)) {
    const picked = weightedPick(rng, options.rarityWeights);
    rarityObj = RARITY_MAP[picked.id] || RARITIES[0];
  } else {
    const luckBoost = Math.max(0, Number(options.luckBoost) || 0);
    const boosted = luckBoost > 0
      ? RARITIES.map((r) => {
          if (r.id === 'Common') return { ...r, weight: Math.max(20, r.weight - luckBoost * 6) };
          if (r.id === 'Rare') return { ...r, weight: r.weight + luckBoost * 2.5 };
          if (r.id === 'Ultra') return { ...r, weight: r.weight + luckBoost * 2 };
          if (r.id === 'Secret') return { ...r, weight: r.weight + luckBoost * 1.1 };
          return r;
        })
      : RARITIES;
    rarityObj = weightedPick(rng, boosted);
  }

  const shapeObj = options.shape && SHAPE_MAP[options.shape]
    ? (rng(), SHAPE_MAP[options.shape])
    : pick(rng, SHAPES);

  const paletteObj = options.palette && PALETTE_MAP[options.palette]
    ? (rng(), PALETTE_MAP[options.palette])
    : pick(rng, PALETTES);

  const faceObj = options.face && FACE_MAP[options.face]
    ? (rng(), FACE_MAP[options.face])
    : pick(rng, FACES);

  let materialObj;
  const fakeChance = typeof options.fakeChance === 'number' ? options.fakeChance : 0.04;
  if (options.material && MATERIAL_MAP[options.material]) {
    rng();
    materialObj = MATERIAL_MAP[options.material];
  } else {
    const matWeights = MATERIALS.map((m) => {
      if (m.id === 'fake') {
        return { ...m, weight: rarityObj.rank >= 4 ? 0 : Math.max(0, Math.round(fakeChance * 100)) };
      }
      if (Array.isArray(options.preferredMaterials) && options.preferredMaterials.includes(m.id)) {
        return { ...m, weight: m.weight * 2.4 };
      }
      if (rarityObj.id === 'Secret' && (m.id === 'holo' || m.id === 'glow' || m.id === 'glitter')) {
        return { ...m, weight: m.weight * 3 };
      }
      if (rarityObj.id === 'Ultra' && (m.id === 'holo' || m.id === 'glow' || m.id === 'jelly')) {
        return { ...m, weight: m.weight * 2 };
      }
      return m;
    });
    materialObj = weightedPick(rng, matWeights);
  }

  const isFake = options.isFake !== undefined
    ? Boolean(options.isFake)
    : materialObj.id === 'fake';

  let accessoryObj;
  if (options.accessory && ACCESSORY_MAP[options.accessory]) {
    rng();
    accessoryObj = ACCESSORY_MAP[options.accessory];
  } else {
    const accWeights = ACCESSORIES.map((a) => {
      if (rarityObj.id === 'Secret' && a.id === 'none') return { ...a, weight: 2 };
      if (rarityObj.id === 'Secret' && a.id === 'crown') return { ...a, weight: 22 };
      if (rarityObj.id === 'Ultra' && a.id === 'none') return { ...a, weight: 8 };
      return a;
    });
    accessoryObj = weightedPick(rng, accWeights);
  }

  // Deterministic mutation rolls (never on fakes)
  const shinyChance = typeof options.shinyChance === 'number' ? options.shinyChance : 0.015;
  const shinyRoll = rng();
  const isShiny = !isFake && (options.isShiny !== undefined ? Boolean(options.isShiny) : shinyRoll < shinyChance);

  const serialRoll = rng();
  const serialNum = Math.floor(rng() * 50) + 1;
  const editionSerial = !isFake && (
    options.editionSerial !== undefined
      ? options.editionSerial
      : rarityObj.id === 'Secret'
        ? `#${String(serialNum).padStart(2, '0')}/50`
        : rarityObj.rank >= 3 && serialRoll < 0.04
          ? `#${String(serialNum).padStart(2, '0')}/50`
          : null
  );

  let baseValue = options.baseValue != null
    ? Math.max(1, Math.round(options.baseValue))
    : randInt(rng, rarityObj.minVal, rarityObj.maxVal);

  if (options.baseValue == null) {
    if (isShiny) baseValue = Math.round(baseValue * 1.6);
    if (editionSerial) baseValue = Math.round(baseValue * 1.25);
  }

  const acquiredTrip = Number(options.acquiredTrip) || 0;
  const tripsOwned = Math.max(0, Number(options.tripsOwned) || 0);

  const squishie = {
    id: options.id || makeInstanceId(seed),
    seed,
    name: buildName(shapeObj, materialObj, paletteObj, faceObj, accessoryObj, isFake, isShiny),
    shape: shapeObj.id,
    material: isFake ? 'fake' : materialObj.id,
    palette: paletteObj.id,
    face: faceObj.id,
    accessory: accessoryObj.id,
    rarity: rarityObj.id,
    isFake,
    isShiny,
    editionSerial,
    squishCount: Math.max(0, Number(options.squishCount) || 0),
    bondLevel: Math.max(1, Number(options.bondLevel) || 1),
    baseValue,
    currentValue: baseValue,
    tripsOwned,
    acquiredTrip,
  };

  squishie.currentValue = calculateCurrentValue(squishie);
  return squishie;
}

export function rollSquishie(options = {}) {
  return generateSquishie(randomSeed(), options);
}
