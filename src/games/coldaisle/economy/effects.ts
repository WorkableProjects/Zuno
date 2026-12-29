/** Folds the effects of tiles, research, keystones and paradigms into one multiplier and one sum per stat. */
import type { Effect, StatId } from "../types";

export interface Fold {
  add: Partial<Record<StatId, number>>;
  mul: Partial<Record<StatId, number>>;
}
export const emptyFold = (): Fold => ({ add: {}, mul: {} });
export function fold(into: Fold, effects: readonly Effect[]): Fold {
  for (const e of effects) {
    if (e.op === "add") into.add[e.stat] = (into.add[e.stat] ?? 0) + e.value;
    else into.mul[e.stat] = (into.mul[e.stat] ?? 1) * e.value;
  }
  return into;
}
export const mulOf = (f: Fold, stat: StatId): number => f.mul[stat] ?? 1;
export const addOf = (f: Fold, stat: StatId): number => f.add[stat] ?? 0;
/** "add" sums into the base first, then every "mul" multiplies it. */
export const applied = (f: Fold, stat: StatId, base: number): number => (base + addOf(f, stat)) * mulOf(f, stat);
