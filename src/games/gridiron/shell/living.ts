/**
 * The one place the menus read living-league systems from: weekly decisions, moods, goals, growth and abilities.
 * Everything answers "nothing yet" until those systems are plugged in; the screens hide what is empty.
 */
import type { AttrKey, Career, Coach, Player } from "../gmTypes";

export interface DecisionChoice { id: string; label: string; /** What it changes, with real numbers. */ stakes: string }
export interface Decision {
  id: string;
  title: string;
  body: string;
  playerId?: number;
  choices: DecisionChoice[];
  /** What the staff will do if you hand it over. Shown before you do. */
  staffPlan: string;
}
export interface Mood {
  /** 0 (furious) to 100 (delighted). */
  value: number;
  label: string;
  reason: string;
  wants?: string;
}
export interface AbilityView { id: string; name: string; tier: "trait" | "ability" | "takeover"; text: string; locked?: string }
export interface GrowthOption { key: AttrKey; label: string; from: number; to: number; cost: number; blocked?: string }
export interface Growth { points: number; progress: number; options: GrowthOption[] }
export interface PlayerAction { id: string; label: string; detail: string; blocked?: string }
export interface GoalView { id: string; title: string; progress: number; detail: string }

/** Decisions waiting this week. */
export function decisionsForWeek(_c: Career): Decision[] { return []; }
/** Applies a choice and returns the line to show. */
export function resolveDecision(_c: Career, _id: string, _choice: string): string { return ""; }
/** Lets the staff do what `staffPlan` said and returns the line to show. */
export function handDecisionToStaff(_c: Career, _id: string): string { return ""; }

/** How a player feels, and why. Undefined falls back to his morale number. */
export function moodOf(_c: Career, _p: Player): Mood | undefined { return undefined; }
export function abilitiesOf(_c: Career, _p: Player): AbilityView[] { return []; }
/** Points a player can spend, and on what. */
export function growthOf(_c: Career, _p: Player): Growth | undefined { return undefined; }
export function spendGrowth(_c: Career, _p: Player, _key: AttrKey): string { return ""; }
/** Rating change since last season, when it is known. */
export function ratingChange(_c: Career, _p: Player, _key: AttrKey): number | undefined { return undefined; }

/** Extra things you can do with a player: talk, set a goal, name him captain. */
export function playerActions(_c: Career, _p: Player): PlayerAction[] { return []; }
export function doPlayerAction(_c: Career, _p: Player, _id: string): string { return ""; }

/** Season goals beyond the owner's one. */
export function goalsOf(_c: Career): GoalView[] { return []; }
/** A line about how a coach works. */
export function coachIdentity(_c: Career, _coach: Coach): string | undefined { return undefined; }
