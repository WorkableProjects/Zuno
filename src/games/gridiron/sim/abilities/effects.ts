/** Turns a player's ability ids into the multipliers the simulation reads. Plain arithmetic only, so plays replay exactly. */
import { abilityOf } from "./defs";
import type { AbilityWhen, EffectKey } from "./types";

/** Which situations are true right now. "always" never needs to be set; "tired" is also set by high fatigue. */
export type Situation = Partial<Record<Exclude<AbilityWhen, "always">, boolean>>;

export const EFFECT_KEYS: EffectKey[] = [
  "topSpeed", "accel", "cutLoss", "push", "anchor", "handSpeed", "balance", "balanceRecover", "hitForce",
  "grip", "ballSecurity", "catchGrip", "catchTiming", "catchContact",
  "aimShort", "aimMedium", "aimDeep", "aimPressure", "aimMoving", "armSpeed", "release",
  "reaction", "vision", "biteOnFakes", "stuntPickup", "firstStep", "hideCatch",
  "kickPower", "kickAim", "fatigue", "weatherLoss",
];

/** Keys that are an error, a delay or a loss: a multiplier below 1 helps the player. All other keys help above 1. */
export const LOWER_IS_BETTER: ReadonlySet<EffectKey> = new Set<EffectKey>([
  "cutLoss", "catchTiming", "aimShort", "aimMedium", "aimDeep", "aimPressure", "aimMoving", "release", "reaction", "biteOnFakes", "kickAim", "fatigue", "weatherLoss",
]);

/** Limits on the combined effect of everything on one number. */
export const EFFECT_MIN = 0.7;
export const EFFECT_MAX = 1.4;
export const TIRED_AT = 60;

/** Ability strength left at a fatigue of 0..100: full when fresh, half when spent. */
export const strengthAt = (fatigue: number): number => 1 - (fatigue < 0 ? 0 : fatigue > 100 ? 100 : fatigue) / 200;

export function effectsFor(ids: readonly string[] | undefined, situation: Situation = {}, fatigue = 0, activeTakeover: string | null = null): Record<EffectKey, number> {
  const out = {} as Record<EffectKey, number>;
  for (const k of EFFECT_KEYS) out[k] = 1;
  const strength = strengthAt(fatigue);
  let top = false;
  for (const id of ids ?? []) {
    const a = abilityOf(id);
    if (!a) continue;
    const most = a.tier === "takeover" && activeTakeover === `${id}!`;
    if (a.tier === "takeover" && activeTakeover !== id && !most) continue;
    if (most) top = true;
    if (a.when !== "always" && !situation[a.when] && !(a.when === "tired" && fatigue >= TIRED_AT)) continue;
    for (const k in a.effects) {
      const key = k as EffectKey;
      out[key] *= 1 + (a.effects[key]! - 1) * strength * (most ? 2 : 1);
    }
  }
  // A takeover at its maximum may go past what anything else can.
  const least = top ? 0.42 : EFFECT_MIN, most = top ? 1.75 : EFFECT_MAX;
  for (const k of EFFECT_KEYS) out[k] = out[k] < least ? least : out[k] > most ? most : out[k];
  return out;
}
