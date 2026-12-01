import { KITH, speciesById } from "../data/kith";
import type { Phase } from "../data/types";
import { statsOf, type KithInstance } from "./instance";

/**
 * Ripening (GAME_DESIGN §9): level threshold plus an optional condition. Conditions: "phase:day|dusk" (time of day),
 * "area:<id>" (where it levels), "knows:<move>". The first matching branch wins. Can't be undone in Phase 2.
 */
export interface RipenCtx {
  phase: Phase;
  area: string;
}

export function conditionMet(cond: string | undefined, k: KithInstance, ctx: RipenCtx): boolean {
  if (!cond) return true;
  const [kind, val = ""] = cond.split(":");
  if (kind === "phase") return val.split("|").includes(ctx.phase);
  if (kind === "area") return ctx.area === val;
  if (kind === "knows") return k.moves.includes(val);
  return false;
}

export function ripenTarget(k: KithInstance, ctx: RipenCtx): string | null {
  const sp = speciesById(k.species);
  for (const r of sp?.ripens ?? []) if (k.level >= r.level && speciesById(r.to) && conditionMet(r.condition, k, ctx)) return r.to;
  return null;
}

/** Ripens in place, keeping the HP fraction, moves, trait (if the new form allows it), bloom and nickname. */
export function ripen(k: KithInstance, to: string): { from: string; to: string } | null {
  const sp = speciesById(to);
  if (!sp) return null;
  const frac = k.hp / Math.max(1, statsOf(k).hp);
  const from = k.species;
  k.species = to;
  if (!sp.traits.includes(k.trait)) k.trait = sp.traits[0];
  const st = statsOf(k);
  k.hp = Math.max(1, Math.round(st.hp * frac));
  k.verve = Math.min(k.verve, st.verve);
  return { from, to };
}

/** The form a ripened kith came from (for Unripen at Skyrest after the finale). */
export function unripenTarget(k: KithInstance): string | null {
  return KITH.find((sp) => sp.ripens?.some((r) => r.to === k.species))?.id ?? null;
}
/** Unripen (Phase 3 extra): returns a kith to its earlier form, keeping level, moves and bloom. */
export function unripen(k: KithInstance): { from: string; to: string } | null {
  const to = unripenTarget(k);
  return to ? ripen(k, to) : null;
}
