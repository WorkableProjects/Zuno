/**
 * Cold Aisle 0.2 deterministic PRNG wrapper (Mulberry32).
 * All simulation randomness MUST go through this module or sim/math.ts.
 * Math.random() and Date are strictly forbidden inside sim/.
 */
export {
  chance,
  int,
  next,
  pick,
  range,
  rngState,
  type RngState,
} from "./math";

import { next, rngState, type RngState } from "./math";

/** Derives an independent deterministic sub-stream without mutating the parent state. */
export function forkRng(parent: RngState, salt: number): RngState {
  // Avalanche mix using 32-bit integer arithmetic only (identical across all JS engines).
  let h = (parent.a ^ (salt >>> 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return rngState((h ^ (h >>> 16)) >>> 0);
}

/** Serializes RNG state for save JSON. */
export function saveRng(r: RngState): RngState {
  return { a: r.a >>> 0 };
}

/** Restores RNG state from untrusted save JSON with a safe fallback seed. */
export function loadRng(raw: unknown, fallbackSeed = 104729): RngState {
  if (typeof raw === "object" && raw !== null && "a" in raw) {
    const a = (raw as { a?: unknown }).a;
    if (typeof a === "number" && Number.isFinite(a)) return { a: a >>> 0 };
  }
  return rngState(fallbackSeed);
}

/** Returns a deterministic shuffled copy (Fisher-Yates) using the supplied RNG. */
export function shuffle<T>(r: RngState, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next(r) * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
