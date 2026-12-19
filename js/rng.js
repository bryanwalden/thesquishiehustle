/**
 * Deterministic PRNG and seeding helpers for Squishie Hunt & Trade.
 */

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return (arr[0] % 899999999) + 100000;
  }
  return Math.floor(Math.random() * 899999999) + 100000;
}

export function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function weightedPick(rng, items) {
  let total = 0;
  for (const item of items) total += item.weight;
  let roll = rng() * total;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

let idCounter = 0;
export function makeInstanceId(seed) {
  idCounter = (idCounter + 1) % 100000;
  const s = (Number(seed) >>> 0).toString(36);
  const t = Date.now().toString(36).slice(-4);
  const c = idCounter.toString(36);
  return `sq_${s}_${t}${c}`;
}
