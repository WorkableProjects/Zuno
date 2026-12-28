/**
 * What a player does when somebody is in his way: which move, to which side, and how likely it is to work. Plain sums over
 * what he can see and what he is good at, so the choice can be tested without running the physics. How a move then looks
 * and what it costs is up to football.ts.
 */
import { clamp } from "../math";
import type { MoveName } from "../log/playlog";

/** Ratings as 0 to 1, weight in pounds. */
export interface Skills {
  agi: number;
  spd: number;
  str: number;
  bcv: number;
  awr: number;
  tak: number;
  weight: number;
  tired: number;
  /** A quarterback's taste for contact, 0 to 1. */
  grit?: number;
}
export interface Threat {
  /** Metres in front of the runner along his heading, and to his right of it. */
  ahead: number;
  side: number;
  /** How fast the gap is closing, m/s. */
  closing: number;
  /** Bent low or already leaving his feet. */
  low: boolean;
  skills: Skills;
}
export interface RunScene {
  /** The side his free hand is on: 1 left (the ball is in his right arm), -1 right. Left when nobody says. */
  free?: 1 | -1;
  threat: Threat;
  /** Others who could arrive within a second or so. */
  crowd: number;
  /** Clear grass to his left and right, metres. */
  roomL: number;
  roomR: number;
  speed: number;
  /** Metres to the goal line and to the first-down marker (negative once past it). */
  toGoal: number;
  toMarker: number;
  down: number;
  /** Protecting a lead late: the ball matters more than the yards. */
  protect: boolean;
}
export interface Choice {
  move: MoveName;
  side: 1 | -1;
  /** Chance that it beats the man. */
  chance: number;
  value: number;
}

const odds = (x: number) => clamp(x, 0.05, 0.92);

/** Every move the runner could try on this man, best first. Values are metres he expects to gain by trying it. */
export function runMoves(me: Skills, s: RunScene): Choice[] {
  const d = s.threat;
  const him = d.skills;
  const out: Choice[] = [];
  const off = Math.abs(d.side);
  const square = clamp(1 - off / 1.4, 0, 1);
  const open = s.roomR === s.roomL ? (d.side > 0 ? -1 : 1) : s.roomR > s.roomL ? 1 : -1;
  const room = Math.max(s.roomL, s.roomR);
  const heavy = clamp(me.weight / him.weight - 1, -0.4, 0.4);
  // Beating one man is worth a lot in the open and little in a pile.
  const prize = clamp(5.5 - 1.5 * s.crowd, 0.8, 5.5) + (s.toMarker > 0 && s.toMarker < 4 ? 1 : 0) + (s.toGoal < 5 ? 1 : 0);
  const legs = 1 - 0.25 * me.tired;
  const force = 2.4 * Math.max(0, (me.grit ?? 0.5) - 0.5);
  const put = (move: MoveName, side: 1 | -1, chance: number, cost: number) => {
    const c = odds(chance);
    // Late with a lead, anything that exposes the ball has to be worth it.
    const risk = s.protect && (move === "spin" || move === "hurdle") ? 1.5 : 0;
    out.push({ move, side, chance: c, value: c * prize - (1 - c) * cost - risk + (move === "truck" || move === "stiffarm" ? force : 0) });
  };
  if (d.ahead > 0.7 && room > 1.2) put("juke", open as 1 | -1, (0.13 + 0.46 * me.agi + 0.14 * me.bcv - 0.3 * him.tak - 0.1 * him.agi) * (0.6 + 0.4 * square) * legs, 1.5);
  // Both feet off the ground and a yard to the side: it needs speed, room and good legs, and it is ugly when it fails.
  if (d.ahead > 1.3 && d.ahead < 3.4 && room > 2 && s.speed > 3.6) put("jumpcut", open as 1 | -1, (-0.06 + 0.62 * me.agi + 0.12 * me.spd + 0.08 * me.bcv - 0.26 * him.tak - 0.12 * him.agi - Math.max(0, me.weight - 218) / 260) * (0.55 + 0.45 * square) * legs, 2.3);
  if (off > 0.25 && off < 1.5 && d.ahead > -0.3) put("spin", d.side > 0 ? -1 : 1, (0.02 + 0.5 * me.agi + 0.16 * me.bcv - 0.26 * him.tak - 0.08 * him.awr) * legs, 2);
  // The arm with the ball stays out of it: the free hand only reaches men in front and on its own side.
  if (d.side * (s.free ?? 1) < 0.35 && off > 0.3) put("stiffarm", 1, 0.22 + 0.5 * me.str + 0.5 * heavy + 0.1 * me.bcv - 0.32 * him.str, 1);
  if (d.low && s.speed > 4.6 && d.ahead > 0.8) put("hurdle", 1, (0.24 + 0.4 * me.agi + 0.2 * me.spd + 0.1 * me.bcv - Math.max(0, me.weight - 230) / 200) * legs, 3.2);
  if (square > 0.4) put("truck", 1, 0.14 + 0.48 * me.str + 0.9 * heavy - 0.34 * him.str - 0.12 * him.tak, 0.8);
  if (d.ahead > 2 && d.closing > 5 && s.crowd < 2) put("hesitate", open as 1 | -1, (0.2 + 0.32 * me.agi + 0.2 * me.bcv - 0.34 * him.awr) * legs, 1.7);
  return out.sort((a, b) => b.value - a.value);
}

/**
 * Picks one, or none. A back with good vision knows what he is best at; a poor one often tries the wrong thing, and tries
 * it when running straight would have been better.
 */
export function pickRun(me: Skills, s: RunScene, rand: () => number): Choice | null {
  const blur = 1.6 * (1 - 0.6 * me.bcv - 0.4 * me.awr);
  let best: Choice | null = null;
  let top = 0.55;
  for (const c of runMoves(me, s)) {
    const v = c.value + (rand() - 0.5) * 2 * blur;
    if (v > top) {
      top = v;
      best = c;
    }
  }
  return best;
}

/** Dive or reach for the goal line or the marker. `gap` is metres from the ball to the line. */
export function lunge(s: { gap: number; goal: boolean; held: boolean; near: number; crowd: number; down: number; protect: boolean }): "dive" | "reach" | null {
  if (s.gap <= 0.05) return null;
  if (s.held) return s.gap < 0.75 && !(s.protect && !s.goal) ? "reach" : s.gap < 1.5 && s.goal ? "dive" : null;
  if (s.gap < 0.5 || s.gap > 2.1 || s.near > 1.9) return null;
  // Short of the goal line a dive ends the run, so only when it would have ended there anyway.
  if (s.goal) return "dive";
  return s.near < 1.3 && (s.crowd >= 2 || s.down >= 3) ? "dive" : null;
}

export interface Rusher { prs: number; str: number; agi: number; awr: number; weight: number }
export interface Blocker { pbk: number; str: number; agi: number; weight: number }
/** A pass rusher's answer to the man in front of him: over, under or around, whichever this blocker handles worst. */
export function pickRush(me: Rusher, him: Blocker, edge: boolean, rand: () => number, first?: "speed" | "power" | "spin"): { move: "swim" | "rip" | "rushspin" | "bull"; chance: number } {
  const quick = me.agi - him.agi;
  const strong = me.str - him.str;
  const base = 0.3 + 0.42 * (me.prs - him.pbk);
  const list: Array<{ move: "swim" | "rip" | "rushspin" | "bull"; chance: number }> = [
    { move: "swim" as const, chance: base + 0.28 * quick },
    { move: "rip" as const, chance: base + 0.28 * strong + (edge ? 0.05 : 0) },
    { move: "rushspin" as const, chance: base - 0.06 + 0.4 * quick + 0.1 * me.agi },
    // Straight through him: all legs and weight.
    { move: "bull" as const, chance: base - 0.05 + 0.42 * strong + (me.weight - him.weight) / 260 },
  ];
  // Told what to go to first, he does. A blocker who has seen it all day is a little readier for it.
  if (first) {
    const x = list[first === "speed" ? 0 : first === "power" ? 1 : 2];
    return { move: x.move, chance: clamp(x.chance - 0.03, 0.06, 0.75) };
  }
  const blur = 0.3 * (1 - 0.7 * me.awr);
  let best = list[0];
  let top = -9;
  for (const x of list) {
    const v = x.chance + (rand() - 0.5) * 2 * blur;
    if (v > top) {
      top = v;
      best = x;
    }
  }
  return { move: best.move, chance: clamp(best.chance, 0.06, 0.75) };
}

/** A defender at the ball with a receiver: knock it down, or try to keep it? */
export function shouldSwat(s: { cat: number; awr: number; late: number; fourth: boolean }): boolean {
  // On fourth down the ball is better on the ground.
  if (s.fourth && s.awr > 0.35) return true;
  return s.late > 0.28 * s.cat;
}
