/**
 * The engines behind Twitch, SportsCenter and Colossus. All three hear the same moments and none of them feels them the same way: a stream
 * boils over at once and forgets as fast, a studio weighs a story and keeps it, a fire takes long to light and will not go out. No drawing
 * and no sound in here, so it can be tested. It only ever hears what has already been on the screen.
 */
import type { BugEvent, BugEventKind } from "../bugEvents";
import type { BugState } from "../bugState";

export type AirPack = "tw" | "sc" | "colossus";
export const AIR_PACKS: readonly AirPack[] = ["tw", "sc", "colossus"];
export const isAir = (x: string | undefined): x is AirPack => !!x && (AIR_PACKS as readonly string[]).includes(x);
export interface Heat { /** 0 to 1. */ heat: number; /** Whose hour it is: -1 the visitors, 1 the home side. */ pull: number }
export const COLD: Heat = { heat: 0.12, pull: 0 };
/** What a moment is worth to anybody, 0 to 1. */
export const WORTH: Record<BugEventKind, number> = {
  touchdown: 1, "defensive-touchdown": 1, "return-touchdown": 1, safety: 0.9, final: 0.8, interception: 0.85, fumble: 0.8, "field-goal": 0.55, "missed-field-goal": 0.5, downs: 0.7, ruling: 0.3,
  "first-down": 0.2, sack: 0.55, flag: 0.15, timeout: 0.05, takeover: 0.6, "red-zone": 0.35, lead: 0.45, point: 0.12, "no-point": 0.25, injury: 0, "big-play": 0.6,
};
/** How each of them takes it: how much of a moment gets in, what it cools down to, how many seconds half of it lasts, and how far it swings to a side. */
const NATURE: Record<AirPack, { gain: number; floor: number; half: number; swing: number }> = {
  tw: { gain: 0.95, floor: 0.1, half: 9, swing: 0.2 }, sc: { gain: 0.6, floor: 0.2, half: 26, swing: 0.3 }, colossus: { gain: 0.5, floor: 0.16, half: 55, swing: 0.36 },
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Something happened that is worth `worth`, for the side `side`. */
export function stir(pack: AirPack, h: Heat, worth: number, side: 0 | 1 | null): Heat {
  const n = NATURE[pack];
  return { heat: clamp(h.heat + (1 - h.heat) * worth * n.gain), pull: side === null ? h.pull : clamp(h.pull + (side === 0 ? 1 : -1) * worth * n.swing, -1, 1) };
}
/** How tense the game is by itself: a close one late never goes cold. */
export function tension(b: Pick<BugState, "teams" | "redZone" | "twoMinute" | "period" | "down" | "final">): number {
  if (b.final) return 0.3;
  const gap = Math.abs(b.teams[0].score - b.teams[1].score), late = /^4|OT/.test(b.period);
  return clamp((late && gap <= 8 ? 0.35 : 0) + (b.twoMinute && gap <= 8 ? 0.25 : 0) + (b.redZone ? 0.14 : 0) + (/^4th/.test(b.down) ? 0.12 : 0));
}
/** `secs` pass. */
export function cool(pack: AirPack, h: Heat, secs: number, tense = 0): Heat {
  const n = NATURE[pack], low = Math.max(n.floor, tense), k = 0.5 ** (secs / n.half);
  return { heat: low + (h.heat - low) * (h.heat < low ? 0.5 ** (secs / 2) : k), pull: h.pull * 0.5 ** (secs / (n.half * 2.5)) };
}
export const tierOf = (heat: number): 0 | 1 | 2 | 3 => (heat > 0.8 ? 3 : heat > 0.55 ? 2 : heat > 0.3 ? 1 : 0);

export type Line = "open" | "half" | "final" | "touchdown" | "kick" | "miss" | "turnover" | "sack" | "big" | "first" | "red" | "fourth" | "two" | "timeout" | "flag" | "lifetime" | "lead";
const SAID: Partial<Record<BugEventKind, Line>> = {
  touchdown: "touchdown", "defensive-touchdown": "lifetime", "return-touchdown": "lifetime", safety: "sack", final: "final", interception: "turnover", fumble: "turnover", downs: "turnover", "field-goal": "kick", "missed-field-goal": "miss",
  "first-down": "first", sack: "sack", flag: "flag", timeout: "timeout", "red-zone": "red", lead: "lead", "big-play": "big", takeover: "big",
};
/** What the booth has to say about an event, and how much it matters that it is said now. */
export const lineFor = (e: Pick<BugEvent, "kind" | "title">): { on: Line; rank: number } | null => { const on = SAID[e.kind]; return on ? { on, rank: Math.round(WORTH[e.kind] * 10) } : null; };
/** What has changed on the board that is worth a word by itself. */
export function turnOf(was: BugState | null, b: BugState): Line | null {
  if (!was) return null;
  if (b.down === "Halftime" && was.down !== "Halftime") return "half";
  if (b.twoMinute && !was.twoMinute) return "two";
  if (b.redZone && !was.redZone) return "red";
  return /^4th/.test(b.down) && !/^4th/.test(was.down) ? "fourth" : null;
}
