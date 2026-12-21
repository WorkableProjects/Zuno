/** Mulberry32 (PLAN.md Appendix A). The only source of randomness in UPCYCLE's engine. */
export interface RngStep {
  value: number; // [0, 1)
  nextState: number; // uint32
}

export function mulberry32(state: number): RngStep {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, nextState };
}

/** Deterministic uint32 seed from any string (used to reseed from createdAt). */
export function seedFromString(text: string): number {
  let h = 2166136261 >>> 0;
  for (let k = 0; k < text.length; k++) {
    h ^= text.charCodeAt(k);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** A tiny mutable cursor over a save's rngState, for use inside one pure step. */
export class Rng {
  constructor(public state: number) {}
  next(): number {
    const r = mulberry32(this.state);
    this.state = r.nextState;
    return r.value;
  }
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }
}
