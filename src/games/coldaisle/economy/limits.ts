/** The ten limits as used / cap, and which one is the tightest. */
import type { LimitId } from "../types";

export const LIMIT_IDS: readonly LimitId[] = ["power", "cooling", "space", "storage", "memory", "bandwidth", "data", "trust", "intelligence", "compute"];
export type Limits = Record<LimitId, { used: number; cap: number }>;

/** used / cap; nothing used is 0, and something used of nothing is full. */
export const shareOf = (l: { used: number; cap: number }): number => (l.used <= 0 ? 0 : l.cap <= 0 ? 10 : Math.min(10, l.used / l.cap));

/** From here on a stock counts as full. */
export const FULL_FROM = 0.95;
/** Machines that are all busy are what a good company looks like. They are only named when nothing is really short. */
export const BUSY_COUNTS = 0.9;
const STOCKS: ReadonlySet<LimitId> = new Set<LimitId>(["power", "cooling", "space", "storage"]);
/**
 * How hard a limit presses, to compare the ten. A stock (power, cooling, space, storage) presses from 95% on. A want (memory for the planned
 * model, data for it, links, trust, II for the customers the machines could serve) presses when it is not met. Below that both stay under busy compute.
 */
export function pressure(id: LimitId, share: number): number {
  if (id === "compute") return Math.min(1, share) * BUSY_COUNTS;
  if (STOCKS.has(id) ? share >= FULL_FROM : share > 1) return Math.max(share, BUSY_COUNTS + 0.05);
  return share * 0.8;
}

/** The one the top line names. On a tie the one that has to be fixed first, in the order of LIMIT_IDS. */
export function tightest(limits: Readonly<Limits>): LimitId {
  let best: LimitId = "compute";
  let most = -1;
  for (const id of LIMIT_IDS) {
    const p = pressure(id, shareOf(limits[id]));
    if (p > most) {
      most = p;
      best = id;
    }
  }
  return best;
}
