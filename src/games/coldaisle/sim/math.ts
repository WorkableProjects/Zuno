/**
 * The only maths the Cold Aisle sim may use beyond + - * /. Browsers may round Math.log, Math.pow and friends
 * differently, so these are built from operations every engine computes identically.
 */

/** No number in the game goes past this, in either direction. */
export const LIMIT = 1e300;

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Into the game's range: NaN becomes 0, anything past 1e300 stops there. */
export const cap = (x: number): number => (x !== x ? 0 : clamp(x, -LIMIT, LIMIT));
/** Whole part, forgiving the last-digit error that turns 3 into 2.9999999999. */
export const floorSafe = (x: number): number => Math.floor(cap(x) + 1e-9);
/** Square root; 0 for negatives and NaN. */
export const sqrt = (x: number): number => (x > 0 ? Math.sqrt(x) : 0);

/** base to a whole power (negative allowed), by repeated squaring. May return Infinity: cap() where it matters. */
export function powInt(base: number, n: number): number {
  let e = Math.floor(Math.abs(n));
  let b = base;
  let out = 1;
  while (e > 0) {
    if (e % 2 === 1) out *= b;
    e = Math.floor(e / 2);
    if (e > 0) b *= b;
  }
  return n < 0 ? 1 / out : out;
}

const LN2 = 0.6931471805599453;
const LOG10_2 = 0.3010299956639812;
const SQRT2 = 1.4142135623730951;
const TWO32 = 4294967296;

/** Base 10 logarithm, good to better than 1e-9. 0 for x <= 0 and NaN; Infinity counts as 1e300. */
export function log10(x: number): number {
  if (!(x > 0)) return 0;
  let m = x === Infinity ? LIMIT : x;
  // x = m * 2^e with m around 1. Scaling by powers of two is exact.
  let e = 0;
  while (m >= TWO32) {
    m /= TWO32;
    e += 32;
  }
  while (m < 1 / TWO32) {
    m *= TWO32;
    e -= 32;
  }
  while (m >= SQRT2) {
    m /= 2;
    e += 1;
  }
  while (m < SQRT2 / 2) {
    m *= 2;
    e -= 1;
  }
  // ln m = 2 atanh z. Written as 1 - 2/(m + 1) so that rounding can never make it go backwards.
  const z = 1 - 2 / (m + 1);
  const q = z * z;
  const ln = 2 * z * (1 + q * (1 / 3 + q * (1 / 5 + q * (1 / 7 + q * (1 / 9 + q * (1 / 11 + q * (1 / 13 + q / 15)))))));
  // As a share of a doubling, held to half each way: the top of one range then meets the bottom of the next exactly.
  return (e + clamp(ln / LN2, -0.5, 0.5)) * LOG10_2;
}

/** Seeded generator state, kept inside the save. */
export interface RngState {
  a: number;
}
export const rngState = (seed: number): RngState => ({ a: seed >>> 0 });
/** 0 <= n < 1 (mulberry32, integer maths only). Advances the state. */
export function next(r: RngState): number {
  r.a = (r.a + 0x6d2b79f5) >>> 0;
  let t = r.a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / TWO32;
}
export const range = (r: RngState, lo: number, hi: number): number => mix(lo, hi, next(r));
/** Whole number from lo to hi, both included. */
export const int = (r: RngState, lo: number, hi: number): number => lo + Math.floor(next(r) * (hi - lo + 1));
export function pick<T>(r: RngState, list: readonly T[]): T {
  if (list.length === 0) throw new RangeError("pick from an empty list");
  return list[Math.floor(next(r) * list.length)];
}
export const chance = (r: RngState, p: number): boolean => next(r) < p;

/** Counts up to this are summed unit by unit, above it by the series formula. */
const SUMMED = 64;

/** Price of `count` more units when `owned` are held and each costs `growthNum` times the one before. */
export function costOf(base: number, growthNum: number, owned: number, count: number): number {
  if (count <= 0) return 0;
  let unit = base * powInt(growthNum, owned);
  if (growthNum === 1) return cap(unit * count);
  if (count > SUMMED) return cap((unit * (powInt(growthNum, count) - 1)) / (growthNum - 1));
  let total = 0;
  for (let i = 0; i < count; i++) {
    total += unit;
    unit *= growthNum;
  }
  return cap(total);
}

/** The most units `money` buys, never more than `most`. A price at the 1e300 ceiling cannot be paid. */
export function maxAffordable(base: number, growthNum: number, owned: number, money: number, most = 1e9): number {
  const fits = (n: number): boolean => {
    const c = costOf(base, growthNum, owned, n);
    return c < LIMIT && c <= money;
  };
  // Double until too dear, then halve the gap.
  let lo = 0;
  let hi = 1;
  while (hi <= most && fits(hi)) {
    lo = hi;
    hi *= 2;
  }
  hi = Math.min(hi, most + 1);
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
