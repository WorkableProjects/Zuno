/**
 * Abilities change physical inputs, never results. Each one names the numbers it moves and when. The simulation reads the
 * combined multipliers through `effectsFor` in ./effects.ts; nothing else may look at ability ids.
 */
import type { Pos } from "../../gmTypes";

export type EffectKey =
  | "topSpeed" | "accel" | "cutLoss" // cutLoss: speed given up on sharp cuts
  | "push" | "anchor" | "handSpeed" // handSpeed: how fast hands place, break or re-place contact
  | "balance" | "balanceRecover" | "hitForce"
  | "grip" | "ballSecurity" | "catchGrip" | "catchTiming" | "catchContact"
  | "aimShort" | "aimMedium" | "aimDeep" | "aimPressure" | "aimMoving" | "armSpeed" | "release" // aim: size of the error, lower is better
  | "reaction" | "vision" | "biteOnFakes" | "stuntPickup" | "firstStep" | "hideCatch"
  | "kickPower" | "kickAim" | "fatigue" | "weatherLoss";

export type AbilityWhen = "always" | "pressured" | "clean" | "onTheRun" | "contact" | "deep" | "shortYardage" | "redZone" | "thirdDown" | "fourthQuarter" | "trailing" | "badWeather" | "tired" | "playAction" | "openField" | "leading" | "backedUp" | "opening" | "twoMinute" | "fourthDown"
  | "firstDown" | "thirdLong" | "goalLine" | "close" | "home" | "away" | "night" | "playoffs" | "answer" | "momentum" | "level" | "midfield" | "blowout";

export interface Ability {
  id: string;
  name: string;
  tier: "trait" | "ability" | "takeover";
  pos: Pos[];
  /** One plain sentence with the real number in it. */
  text: string;
  when: AbilityWhen;
  /** Multipliers on the physical number. 1.1 is ten percent more. */
  effects: Partial<Record<EffectKey, number>>;
  /** Archetypes that start with it (traits). */
  archetypes?: string[];
  /** Takeovers only: what earns it in a game and what ends it. */
  earn?: { stat: TakeoverStat; count: number; text: string };
  lose?: Array<{ stat: TakeoverStat; count: number; text: string }>;
}
export type TakeoverStat = "deepCompletion" | "completionStreak" | "sacked" | "interceptionThrown" | "run10" | "stuffed" | "catch15" | "drop" | "brokenTackle" | "sack" | "pressure" | "passBreakup" | "catchAllowed" | "tackleForLoss" | "missedTackle" | "pancake" | "sackAllowed" | "fumble" | "leadRun" | "cleanPocket" | "runStop" | "coverStop" | "goodKick" | "badKick";
