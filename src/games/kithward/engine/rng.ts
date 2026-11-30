/** Seeded PRNG (mulberry32). State is a single uint32 so it can live in saves and battle state. */
export type Rng = () => number;

export function mulberry32(seed: number): Rng & { state: () => number } {
  let a = seed >>> 0;
  const next = (() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng & { state: () => number };
  next.state = () => a;
  return next;
}

export const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length) % list.length];
export const randInt = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1));

/** Weighted pick; weights must be > 0 in total. */
export function weighted<T>(rng: Rng, entries: ReadonlyArray<{ weight: number } & T>): T {
  const total = entries.reduce((s, e) => s + e.weight, 0);
  let r = rng() * total;
  for (const e of entries) {
    r -= e.weight;
    if (r < 0) return e;
  }
  return entries[entries.length - 1];
}
