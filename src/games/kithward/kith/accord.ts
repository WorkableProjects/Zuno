import { BALANCE } from "../data/balance";
import type { Affinity, KithSpecies, StatusId, Want } from "../data/types";
import type { Difficulty } from "../state/save";
import { pick, type Rng } from "../engine/rng";

/** Accord state for one wild foe (GAME_DESIGN §7). */
export interface AccordState {
  want: Want;
  curiousOf?: Affinity;
  trust: number;
  read: boolean;
  /** Per-want counters (hits counted, once-only flags). */
  count: number;
  done: boolean;
  /** Turns it has been on the field (Restless). */
  turns: number;
  /** Accord ended because it was knocked out. */
  broken: boolean;
}

export const WANT_TEXT: Record<Want, string> = {
  weary: "Weary: bring its HP to 40% or less without knocking it out.",
  hungry: "Hungry: feed it a Snack. Its favourite taste counts most.",
  curious: "Curious: hit it with a move of the affinity it's curious about.",
  proud: "Proud: land a strong or critical hit on it.",
  restless: "Restless: keep it on the field for 3 turns.",
  kindred: "Kindred: have a kith of its family on your field.",
};

export function rollAccord(sp: KithSpecies, rng: Rng): AccordState {
  return { want: pick(rng, sp.wants), curiousOf: sp.curiousOf, trust: 0, read: false, count: 0, done: false, turns: 0, broken: false };
}

export const addTrust = (a: AccordState, n: number): void => {
  a.trust = Math.max(0, Math.min(100, a.trust + n));
};

export type KnotWord = "Unlikely" | "Maybe" | "Likely" | "Sure";
export const chanceWord = (p: number): KnotWord => (p < 0.25 ? "Unlikely" : p < 0.5 ? "Maybe" : p < 0.75 ? "Likely" : "Sure");

/** p = clamp(0.03, 0.97, R * (0.35 + 0.65·Trust/100) * K * S * (1.25 − 0.5·hpRatio)) × difficulty. */
export function knotChance(o: { rarity: KithSpecies["rarity"]; trust: number; knotMult: number; heart?: boolean; status?: StatusId | null; hpRatio: number; difficulty?: Difficulty }): number {
  const A = BALANCE.accord;
  const trust = o.heart ? 100 : o.trust;
  const S = o.status === "drowsy" ? A.statusDrowsy : o.status ? A.statusOther : 1;
  const D = BALANCE.difficulty[o.difficulty ?? "standard"].accord;
  const p = A.rarity[o.rarity] * (0.35 + (0.65 * trust) / 100) * o.knotMult * S * (1.25 - 0.5 * Math.max(0, Math.min(1, o.hpRatio))) * D;
  return Math.max(A.min, Math.min(A.max, p));
}
