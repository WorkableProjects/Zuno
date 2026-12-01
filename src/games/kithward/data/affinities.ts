import { BALANCE } from "./balance";
import type { Affinity } from "./types";

/**
 * The wheel (GAME_DESIGN §8.6): Ember → Bloom → Tide → Ember and Gale → Stone → Hum → Gale,
 * plus cross pairs Tide > Stone, Hum > Tide, Bloom > Stone, Gale > Bloom.
 * STRONG[a] lists what a is strong against; the reverse pair is weak.
 */
const STRONG: Record<Affinity, Affinity[]> = {
  ember: ["bloom"],
  bloom: ["tide", "stone"],
  tide: ["ember", "stone"],
  gale: ["stone", "bloom"],
  stone: ["hum"],
  hum: ["gale", "tide"],
};

export const AFFINITY_NAMES: Record<Affinity, string> = { ember: "Ember", tide: "Tide", bloom: "Bloom", gale: "Gale", stone: "Stone", hum: "Hum" };

/** Multiplier of one attacking affinity against one defending affinity. */
export function single(att: Affinity, def: Affinity): number {
  if (STRONG[att].includes(def)) return BALANCE.strong;
  if (STRONG[def].includes(att)) return BALANCE.weak;
  return 1;
}

/** Multiplier against a (possibly dual-affinity) defender, clamped per §8.5. */
export function effectiveness(att: Affinity | "none", defs: readonly Affinity[]): number {
  if (att === "none") return 1;
  const m = defs.reduce((acc, d) => acc * single(att, d), 1);
  return Math.min(BALANCE.affClamp[1], Math.max(BALANCE.affClamp[0], m));
}

export const WHEEL_LINE = "Fire burns leaves, leaves drink rivers, rivers drown fire; wind wears stone, stone grounds the hum, the hum scatters wind.";
