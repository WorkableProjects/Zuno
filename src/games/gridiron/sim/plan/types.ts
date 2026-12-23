/**
 * One play, as every part of the game sees it: the card art, the lines on the turf, the editor and the 22 bodies all read
 * this. Positions are yards in the offense's own frame: x across the field from the ball (+ is the offense's right),
 * y downfield from the line of scrimmage (- is the backfield).
 */
import type { QbOrders } from "../brain/pocket";

export interface Pt {
  x: number;
  y: number;
}

export type OffRole = "QB" | "LT" | "LG" | "C" | "RG" | "RT" | "RB" | "FB" | "WR" | "TE";

export type MotionKind = "jet" | "orbit" | "short" | "across" | "return" | "trade" | "shift";
export interface Motion {
  kind: MotionKind;
  /** Where he goes before the snap, after his first alignment. The last point is where he is at the snap. */
  path: Pt[];
  /** Still moving when the ball is snapped (sideways or backward only). */
  live?: boolean;
  /** Slower or faster than the kind usually is. */
  pace?: "easy" | "fast";
  /** Seconds he has been set when the ball is snapped, so one man can go before another. At least one; ignored when `live`. */
  set?: number;
}

export type OffJob =
  /** Take the snap, set up at `depth` yards behind the line, read and throw. `roll` moves the launch point that way. */
  | { do: "pass"; depth: number; roll?: -1 | 1 }
  /** Run through these points, absolute in the play's frame. `sit` stops at the last one instead of running on. `vs` swaps in another path once he sees man or zone (see `readOptions`). */
  | { do: "route"; pts: Pt[]; sit?: boolean; role?: "primary" | "clear" | "checkdown" | "screen"; delay?: number; vs?: { man?: Pt[]; zone?: Pt[] } }
  /** `pass`: protect. `run`: drive the man in the way toward `to`. `pull`/`lead`: go through `to` first, then hit the first man. */
  | { do: "block"; style: "pass" | "run" | "pull" | "lead" | "screen" | "stalk"; to?: Pt; then?: Pt[] }
  /** Carry the ball (after an exchange, or from the snap) through these points, then read the defense. */
  | { do: "carry"; pts: Pt[] }
  /** Act: run these points as if carrying or blocking. */
  | { do: "fake"; pts: Pt[] };

export interface PlanPlayer {
  role: OffRole;
  at: Pt;
  motion?: Motion;
  job: OffJob;
  /** What he does once he has handed off or pitched, or once a trick has developed. */
  next?: OffJob;
}

export type ExchangeKind = "handoff" | "pitch" | "lateral" | "fake";
export interface Exchange {
  kind: ExchangeKind;
  from: number; // player index
  to: number;
  /** Seconds after the snap when it should happen. The players still have to get there. */
  at: number;
  /** Laterals after a catch: how far downfield the carrier goes first. */
  afterCatch?: boolean;
  /**
   * The quarterback decides on the field. On a fake: `end` reads the unblocked end, `box` counts the men near the ball, and the
   * back really gets it when they say so. On a pitch, `pitch`: he keeps it when the end goes with the back.
   */
  read?: "end" | "box" | "pitch";
}

export interface PlayPlan {
  id: string;
  name: string;
  formation: string;
  personnel: string;
  kind: "run" | "pass" | "screen" | "playaction" | "trick";
  /** Index 0 is always the quarterback spot, 1 to 5 the line from left to right, 6 to 10 the skill players. */
  players: PlanPlayer[];
  exchanges: Exchange[];
  /** Who takes the snap. 0 unless it is a direct snap. */
  snapTo: number;
  /** Who throws, if anyone does. */
  passer: number | null;
  /** Receivers in the order the passer looks at them. */
  reads: number[];
  /** Seconds after the snap before the first throw makes sense. */
  timing: number;
  /** Set for plays from the trick section: how much it leans on surprise, 0 to 1. */
  trick?: number;
  side: -1 | 1;
  /** What the quarterback is told to do with his legs and his arm on this play. */
  qb?: QbOrders;
  /** How fast the offense gets to the line for it. */
  tempo?: "hurry" | "normal" | "slow";
}

export type DefRole = "DE" | "DT" | "NT" | "EDGE" | "LB" | "CB" | "NB" | "FS" | "SS";
export type DefJob =
  | { do: "rush"; lane: Pt; contain?: boolean; delay?: number }
  | { do: "man"; on: number; press?: boolean }
  | { do: "zone"; at: Pt; w: number; h: number; deep?: boolean }
  | { do: "spy"; on: number };
export interface DefPlanPlayer {
  role: DefRole;
  at: Pt;
  /** Where he stands before the snap when that is a disguise. He moves to `at` just before it. */
  show?: Pt;
  job: DefJob;
}
export interface DefPlan {
  name: string;
  pkg: string;
  call: string;
  shell: string;
  players: DefPlanPlayer[];
  /** The look a hand-drawn defense was set up against, so it can be moved to fit another one. */
  against?: { formation: string; personnel: string; side: -1 | 1 };
}

export interface PlanIssue {
  /** Player index it is about, when it is about one. */
  who?: number;
  message: string;
  fix?: string;
  /** What kind of problem it is, for tools that offer to repair it. */
  code?: string;
}
