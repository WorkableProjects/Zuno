/** What a player with abilities is known for, for the marks on the field. No drawing here. */
import { abilityOf } from "./sim/abilities/defs";
import type { Ability, EffectKey } from "./sim/abilities/types";

export const BADGES = ["arm", "speed", "hands", "wall", "hit", "eyes", "moves", "boot"] as const;
export type Badge = (typeof BADGES)[number];
export interface Star { badge: Badge; /** 1 has an ability, 2 a superstar, 3 his takeover is on. */ level: 1 | 2 | 3; name: string }

const KIND: Array<[Badge, EffectKey[]]> = [
  ["boot", ["kickPower", "kickAim"]], ["arm", ["aimShort", "aimMedium", "aimDeep", "aimPressure", "aimMoving", "armSpeed", "release"]], ["hands", ["catchGrip", "catchTiming", "catchContact", "hideCatch"]],
  ["moves", ["handSpeed", "cutLoss"]], ["hit", ["hitForce", "grip"]], ["wall", ["push", "anchor", "balance", "balanceRecover", "ballSecurity", "stuntPickup"]], ["speed", ["topSpeed", "accel", "firstStep"]], ["eyes", ["reaction", "vision", "biteOnFakes"]],
];
/** The part of the game an ability helps most: the strongest thing it does. */
export function badgeOf(a: Ability): Badge {
  const top = (Object.entries(a.effects) as Array<[EffectKey, number]>).sort((x, y) => Math.abs(y[1] - 1) - Math.abs(x[1] - 1))[0]?.[0];
  return KIND.find(([, keys]) => top && keys.includes(top))?.[0] ?? "speed";
}
/** What a player shows, or null when he has nothing but a trait. `active` is the takeover he has going, if any. */
export function starOf(abilities: readonly string[] | undefined, active: string | null): Star | null {
  const list = (abilities ?? []).map(abilityOf).filter((a) => a && a.tier !== "trait");
  const on = active ? abilityOf(active) : undefined;
  const best = on ?? list.find((a) => a!.tier === "takeover") ?? list[0];
  if (!best) return null;
  const badge = badgeOf(best);
  return { badge, level: on ? 3 : list.some((a) => a!.tier === "takeover") ? 2 : 1, name: best.name };
}
