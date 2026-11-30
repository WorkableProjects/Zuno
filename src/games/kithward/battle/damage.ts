import { BALANCE } from "../data/balance";
import { effectiveness } from "../data/affinities";
import type { Affinity, Move, TileId } from "../data/types";

/** Stage multiplier: ×(2+s)/2 for s ≥ 0, ×2/(2−s) below; s clamped to ±4 (GAME_DESIGN §8.5). */
export function stageMult(s: number): number {
  const c = Math.max(-4, Math.min(4, s));
  return c >= 0 ? (2 + c) / 2 : 2 / (2 - c);
}

export const critChance = (stage: number): number => BALANCE.critChance[Math.max(0, Math.min(2, stage))];

/** Terrain multiplier for a move landing on a side that holds `tile` (§8.7). */
export function terrainMult(tile: TileId | null, move: Pick<Move, "affinity" | "kind">): number {
  switch (tile) {
    case "embers":
      return move.affinity === "ember" ? BALANCE.tileBoost : 1;
    case "puddle":
      return move.affinity === "tide" ? BALANCE.tileBoost : move.affinity === "hum" ? BALANCE.tileWeakness : 1;
    case "thicket":
      return move.affinity === "ember" ? BALANCE.tileWeakness : 1;
    case "rubble":
      return move.kind === "force" ? 0.8 : 1;
    default:
      return 1;
  }
}

export interface DamageInput {
  power: number;
  level: number;
  /** Attack (Atk or Wit) and defence (Grd or Spi) after stages. */
  a: number;
  d: number;
  moveAff: Affinity | "none";
  userAffs: readonly Affinity[];
  targetAffs: readonly Affinity[];
  terr?: number;
  crit?: boolean;
  spread?: boolean;
  /** 0–1 uniform; mapped to 0.90–1.00. */
  roll: number;
  /** Extra multipliers (traits, status). */
  extra?: number;
}

export function damage(i: DamageInput): { amount: number; eff: number } {
  const base = i.power * Math.pow(i.a / Math.max(1, i.d), BALANCE.ratioExp) * ((i.level + 10) / BALANCE.levelDiv);
  const eff = effectiveness(i.moveAff, i.targetAffs);
  const stab = i.moveAff !== "none" && i.userAffs.includes(i.moveAff) ? BALANCE.stab : 1;
  const roll = BALANCE.rollMin + (1 - BALANCE.rollMin) * i.roll;
  const amount = Math.floor(base * eff * stab * (i.terr ?? 1) * (i.crit ? BALANCE.crit : 1) * (i.spread ? BALANCE.spread : 1) * roll * (i.extra ?? 1));
  return { amount: Math.max(1, amount), eff };
}
