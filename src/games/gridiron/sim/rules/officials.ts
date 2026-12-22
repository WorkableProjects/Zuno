/**
 * What the officials call, and what a review finds. Mistakes come from a bad view of a close play. A clear play that is
 * clearly seen is always called right, and a catch that truly met the rule can never be taken away.
 */
import { clamp, len, scale, sub, type V3 } from "../math";
import { P } from "../physics/body";
import { PART_FLOATS, type PlayLog, frameSize } from "../log/playlog";
import { YARD } from "../physics/units";

/** The one fact a call hangs on. `margin` is how far it was from being the other way: metres, or seconds times three. */
export interface CloseCall {
  kind: "catch" | "sideline" | "goalline" | "fumble" | "spot";
  /** What truly happened. */
  truth: boolean;
  margin: number;
  t: number;
  at: V3;
  /** Plain words for the announcement, for each way it can go. */
  yes: string;
  no: string;
  /** Which player it is about, 0 to 21. */
  who: number;
}

export interface Look {
  /** 0 hidden to 1 perfect. */
  view: number;
  by: string;
}
export interface Ruling {
  call: CloseCall;
  /** What was called on the field. */
  called: boolean;
  look: Look;
}
export type Verdict = "confirmed" | "stands" | "overturned";
export interface Review {
  verdict: Verdict;
  /** Best broadcast angle and how clear it was. */
  angle: Look;
  final: boolean;
  words: string;
}

const W = (160 / 3) * YARD;
/** Seven officials at their real spots, relative to the line of scrimmage (metres downfield, metres from the near sideline). */
const CREW: Array<[string, number, number]> = [
  ["Referee", -11, W * 0.6], ["Umpire", -9, W * 0.38], ["Down judge", 0, -0.5], ["Line judge", 0, W + 0.5],
  ["Field judge", 18, W + 0.5], ["Side judge", 18, -0.5], ["Back judge", 23, W / 2],
];
/** Where the cameras are: high sideline, end zones, goal lines and the sky camera. */
const CAMS: Array<[string, V3]> = [
  ["High sideline", [60 * YARD, 28, -42]], ["Reverse sideline", [60 * YARD, 24, W + 40]], ["End zone, low", [-9, 5, W / 2]], ["Far end zone, low", [129 * YARD, 5, W / 2]],
  ["Near goal line", [10 * YARD, 2.2, -5]], ["Far goal line", [110 * YARD, 2.2, -5]], ["Near sideline, field level", [0, 1.5, -4]], ["Far sideline, field level", [0, 1.5, W + 4]], ["Sky camera", [0, 14, W / 2]],
];

/** How clearly one point can be seen from another at an instant: distance, and bodies in the way. */
export function sight(log: PlayLog, frame: number, from: V3, to: V3, who: number, near: number, far: number): number {
  const n = log.players.length;
  const o = frame * frameSize(n);
  const d = sub(to, from);
  const l = len(d);
  if (l < 0.5) return 1;
  const u = scale(d, 1 / l);
  let clear = 1;
  for (let p = 0; p < n; p++) {
    if (p === who) continue;
    for (const part of [P.chest, P.pelvis, P.head]) {
      const q = o + (p * 14 + part) * PART_FLOATS;
      const r: V3 = sub([log.data[q], log.data[q + 1], log.data[q + 2]], from);
      const along = r[0] * u[0] + r[1] * u[1] + r[2] * u[2];
      if (along < 0.4 || along > l - 0.15) continue;
      const off = len(sub(r, scale(u, along)));
      if (off < 0.42) clear *= clamp(off / 0.42, 0, 1) * 0.6 + 0.12;
    }
  }
  return clear * clamp(1 - (l - near) / (far - near), 0.12, 1);
}

export const frameAt = (log: PlayLog, t: number) => clamp(Math.round(t * log.hz), 0, log.frames - 1);

/** The call on the field. The official with the best look makes it. */
export function makeCall(log: PlayLog, call: CloseCall, losX: number): Ruling {
  const f = frameAt(log, call.t);
  let look: Look = { view: 0, by: "Referee" };
  for (const [by, down, across] of CREW) {
    // They move with the play and keep a sensible cushion.
    const x = by === "Referee" || by === "Umpire" ? losX + down : losX + down + clamp((call.at[0] - losX - down) * 0.75, -6, 30);
    const eye: V3 = [x, 1.7, across];
    const view = sight(log, f, eye, call.at, call.who, 6, 42);
    if (view > look.view) look = { view, by };
  }
  // He can tell things apart down to a few centimetres with a good look, much less with a poor one.
  const needs = 0.03 + 0.34 * (1 - look.view) * (1 - look.view);
  const sure = call.margin >= needs;
  // Not sure: he goes with what it looks like from where he stands, which is a guess that never depends on the truth.
  const lean = call.kind === "catch" ? look.view > 0.45 : call.kind === "fumble" ? false : call.kind === "goalline" ? look.view > 0.5 : look.view > 0.35;
  return { call, called: sure ? call.truth : lean, look };
}

/** What the replay shows, from the best of the broadcast angles. The same play always gets the same answer. */
export function review(log: PlayLog, r: Ruling): Review {
  const f = frameAt(log, r.call.t);
  let angle: Look = { view: 0, by: CAMS[0][0] };
  for (const [by, at] of CAMS) {
    const eye: V3 = [at[0] === 0 ? r.call.at[0] : at[0], at[1], at[2]];
    // Long lenses: distance costs little, bodies in the way cost a lot.
    const view = sight(log, f, eye, r.call.at, r.call.who, 45, 220);
    if (view > angle.view) angle = { view, by };
  }
  const needs = 0.015 + 0.12 * (1 - angle.view) * (1 - angle.view);
  const clear = angle.view > 0.3 && r.call.margin >= needs;
  const right = r.called === r.call.truth;
  const verdict: Verdict = !clear ? "stands" : right ? "confirmed" : "overturned";
  const final = verdict === "overturned" ? r.call.truth : r.called;
  const reason = final ? r.call.yes : r.call.no;
  const words = verdict === "confirmed" ? `The ruling on the field is confirmed. ${reason}` : verdict === "stands" ? "The replay does not show enough to change it. The ruling on the field stands." : `The ruling on the field is overturned. ${reason}`;
  return { verdict, angle, final, words };
}

/** How likely a challenge is to win, as an assistant upstairs would judge it from the same replay. `skill` 0 to 1. */
export function opinion(log: PlayLog, r: Ruling, skill: number): { chance: number; say: string } {
  const v = review(log, r);
  const truth = v.verdict === "overturned" ? 0.94 : v.verdict === "stands" ? 0.3 : 0.05;
  const chance = truth * (0.45 + 0.55 * skill) + 0.35 * (0.55 - 0.55 * skill);
  return { chance, say: chance > 0.65 ? "I like our chances. Throw the flag." : chance > 0.35 ? "It's close. I could see it going either way." : "I wouldn't. It looks like they got it right." };
}
