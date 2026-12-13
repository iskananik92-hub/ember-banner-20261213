// random.js — small seeded RNG (mulberry32) so battles and sims are reproducible.
export function makeRng(seed = 1234567) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (n) => Math.floor(next() * n);
  next.range = (lo, hi) => lo + next.int(hi - lo + 1);
  next.chance = (pct) => next() * 100 < pct;
  next.pick = (arr) => arr[next.int(arr.length)];
  return next;
}
// Deterministic per-tile hash for painterly texture variation (no state).
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
