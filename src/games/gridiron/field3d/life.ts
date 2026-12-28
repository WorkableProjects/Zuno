/**
 * What the men do when there is no ball in play: get up, walk back to the huddle, break it, run to their spots, kneel around
 * a man who is hurt, make the signal for a flag. The physics has the plays; this has everything between them. It starts from
 * wherever the film left each body and ends exactly on the first frame of the next film. Plain numbers, no drawing.
 */
import { add, atan2, clamp, mix, qAxis, qInv, qMul, qNorm, qRot, qSlerp, scale, smooth, sub, turn, type Quat, type V3 } from "../sim/math";
import { BASE_COUNT, complete, CENTRE, P, PART_COUNT, PIVOT } from "../sim/physics/body";
import { YARD } from "../sim/physics/units";
import { arm, PARENT, poseTurns, q3 } from "./ceremonyPlan";
import { FIELD, rng } from "./look";

import { GREET } from "./scenePlan";
export type Act =
  | "stand" | "hips" | "knees" | "kneel" | "huddle" | "talk" | "listen" | "lie" | "sit" | "lean" | "tend" | "clap" | "cheer" | "spot"
  | "mic" | "hold" | "roll" | "push" | "chop" | "fold" | "point" | "first" | "wave" | "grab" | "wide" | "crown" | "flex"
  // The officials: arms up, the clock stopped, the ball dead, a flag on its way, a whistle, a foot on the spot, and the replay screen.
  | "score" | "clock" | "dead" | "toss" | "whistle" | "mark" | "monitor" | "safety"
  // A coach: a word into the headset, his eyes on the card, a play signaled in, a nod, a hand on his chin, palms up, a fist, a shrug,
  // a pointed finger, a talk with a hand on a shoulder, the headset thrown down, a signature, a handshake.
  | "ear" | "card" | "sign" | "nod" | "chin" | "palms" | "fist" | "shrug" | "poke" | "shoulder" | "slam" | "write" | "shake"
  // At a table in front of microphones, and across from it.
  | "desk" | "plead" | "glare" | "ask" | "notes"
  // A phone at his ear, somebody listening in, and a jersey held up for the cameras.
  | "call" | "lookon" | "show"
  | "yell" | "grapple" | "restrain" | "argue" | "storm" | "tap"
  // After a touchdown.
  | "row" | "bowl" | "wing" | "salute" | "nap" | "strum"
  | "dance" | "spike" | "sky" | "leap" | "hop" | "bear" | "perch" | "comfort" | "slump" | "pound" | "scuff" | "blame" | "sulk";
/** Men who do these are close enough to touch, and are not kept apart. */
const CLOSE = new Set<Act>(["tend", "lie", "lean", "restrain", "bear", "perch", "comfort", "pound", "sulk", "sky", "leap", "hop", "shoulder", "shake"]);
export type Crew = "ref" | "umpire" | "down" | "line" | "field" | "side" | "back" | "medic" | "coach";
export interface Goal { x: number; z: number; yaw: number; act: Act; /** Metres a second he is in no hurry to pass. */ pace: number; /** He keeps his eyes on what is happening and backs up as long as he can. */ watch?: boolean }

const PI = Math.PI;
const Y: V3 = [0, 1, 0];
/** How far each part keeps off the grass, so a man can stand, kneel or lie and never sink. */
const THICK = PIVOT.map((_, i) => (i === P.footL || i === P.footR ? 0.05 : i === P.head ? 0.14 : i === P.chest || i === P.pelvis || i === P.spine ? 0.13 : 0.06));

/** Running and walking, by how fast he goes: long arms and high knees only at speed. */
export function gait(phase: number, speed: number, style: number): Quat[] {
  const { turns } = poseTurns({ pose: "stand", t: 0 });
  const k = smooth(clamp((speed - 1.2) / 4.5, 0, 1));
  const [a, b] = [Math.sin(phase), Math.cos(phase)];
  const step = mix(0.42, 0.78, k);
  turns[P.pelvis] = q3(mix(0.02, 0.17, k), a * 0.09, b * 0.03);
  turns[P.chest] = q3(mix(0.03, 0.09, k), -a * mix(0.12, 0.24, k), -b * 0.03);
  turns[P.head] = q3(-mix(0.02, 0.16, k), a * 0.08);
  turns[P.thighL] = q3(-mix(0.08, 0.36, k) - a * step);
  turns[P.thighR] = q3(-mix(0.08, 0.36, k) + a * step);
  turns[P.shinL] = q3(mix(0.24, 0.62, k) - b * mix(0.2, 0.46, k));
  turns[P.shinR] = q3(mix(0.24, 0.62, k) + b * mix(0.2, 0.46, k));
  turns[P.footL] = q3(-0.08 + a * 0.24);
  turns[P.footR] = q3(-0.08 - a * 0.24);
  const swing = mix(0.34, 0.85, k) * (0.85 + style * 0.3);
  const bend = mix(0.28 + style * 0.25, 1.5, k);
  [turns[P.armL], turns[P.foreL]] = arm(1, 1.3, a * swing, bend);
  [turns[P.armR], turns[P.foreR]] = arm(-1, 1.3, -a * swing, bend);
  return turns;
}

/** An arm raised by `up` from level, with the forearm folded in over his head. */
const over = (s: 1 | -1, up: number, fold: number, swing = -0.12): [Quat, Quat] => [qMul(qAxis([1, 0, 0], swing), qAxis([0, 0, 1], s * up)), qAxis([0, 0, 1], s * fold)];
/** Everything he does on the spot. `seed` makes each man's version his own. */
export function acting(act: Act, t: number, seed: number): Quat[] {
  if (act === "clap" || act === "cheer") return poseTurns({ pose: act, t }).turns;
  const { turns } = poseTurns({ pose: "stand", t: t + seed * 9 });
  const set = (l: [Quat, Quat] | null, r: [Quat, Quat] | null) => {
    if (l) [turns[P.armL], turns[P.foreL]] = l;
    if (r) [turns[P.armR], turns[P.foreR]] = r;
  };
  const legs = (thigh: number, shin: number, wide = 0.12) => {
    turns[P.thighL] = q3(-thigh, 0, wide);
    turns[P.thighR] = q3(-thigh, 0, -wide);
    turns[P.shinL] = turns[P.shinR] = q3(shin);
    turns[P.footL] = turns[P.footR] = q3(thigh - shin);
  };
  const breath = Math.sin(t * 2.4 + seed * 7) * 0.035;
  const akimbo = (s: 1 | -1) => arm(s, 0.92, 0.38, 1.75);
  switch (act) {
    case "hips":
      set(akimbo(1), akimbo(-1));
      turns[P.chest] = q3(-0.03 + breath);
      break;
    case "knees":
      legs(0.75, 0.62, 0.2);
      turns[P.pelvis] = q3(0.55 + breath);
      turns[P.chest] = q3(0.22);
      turns[P.head] = q3(-0.5, Math.sin(t * 0.7 + seed * 5) * 0.25);
      set(arm(1, 1.25, -0.95, 0.2), arm(-1, 1.25, -0.95, 0.2));
      break;
    case "huddle":
      legs(0.42, 0.42, 0.16);
      turns[P.pelvis] = q3(0.42 + breath * 0.5);
      turns[P.chest] = q3(0.2);
      turns[P.head] = q3(-0.18, Math.sin(t * 0.6 + seed * 6) * 0.12);
      set(arm(1, 0.25, -0.35, 0.35), arm(-1, 0.25, -0.35, 0.35));
      break;
    case "talk": {
      // The play call: he looks from man to man, and his hands do some of the talking.
      const beat = Math.sin(t * 3.1 + seed * 4);
      turns[P.pelvis] = q3(0.16);
      turns[P.chest] = q3(0.12, Math.sin(t * 1.3) * 0.25);
      turns[P.head] = q3(-0.05, Math.sin(t * 1.3 + 0.4) * 0.45);
      set(arm(1, 1.12, -0.5 - beat * 0.2, 1.35), arm(-1, 1.05, -0.65 + beat * 0.3, 1.2 - beat * 0.4));
      break;
    }
    case "listen":
      turns[P.head] = q3(0.12, Math.sin(t * 0.5 + seed * 8) * 0.35);
      if (seed > 0.5) set(akimbo(1), null);
      if (seed > 0.7 || seed < 0.2) set(null, akimbo(-1));
      break;
    case "kneel":
      turns[P.thighL] = q3(-1.5, 0, 0.1);
      turns[P.shinL] = q3(1.5);
      turns[P.footL] = q3(0);
      turns[P.thighR] = q3(0.02, 0, -0.08);
      turns[P.shinR] = q3(1.52);
      turns[P.footR] = q3(0.7);
      turns[P.chest] = q3(0.14 + breath);
      turns[P.head] = q3(0.28, Math.sin(t * 0.4 + seed * 6) * 0.1);
      set(arm(1, 1.2, -0.85, 0.85), arm(-1, 1.3, -0.1, 0.5));
      break;
    case "tend":
      // Down on both knees, hands on the man in front of him.
      turns[P.thighL] = q3(-0.35, 0, 0.16);
      turns[P.thighR] = q3(-0.35, 0, -0.16);
      turns[P.shinL] = turns[P.shinR] = q3(1.85);
      turns[P.footL] = turns[P.footR] = q3(0.7);
      turns[P.pelvis] = q3(0.32);
      turns[P.chest] = q3(0.35 + Math.sin(t * 1.7 + seed * 5) * 0.06);
      turns[P.head] = q3(0.1, Math.sin(t * 0.8 + seed * 3) * 0.2);
      set(arm(1, 1.05, -1 + Math.sin(t * 2.2 + seed) * 0.12, 0.4), arm(-1, 1.05, -1 - Math.sin(t * 2.6 + seed) * 0.12, 0.4));
      break;
    case "lie": {
      turns[P.pelvis] = q3(-PI / 2 + 0.02, 0, 0);
      turns[P.chest] = q3(0.04 + breath);
      turns[P.head] = q3(0.16, Math.sin(t * 0.9 + seed * 4) * 0.3);
      const up = 0.5 + 0.5 * Math.sin(t * 0.8 + seed * 4);
      turns[P.thighL] = q3(-0.95 - up * 0.15, 0, 0.14);
      turns[P.shinL] = q3(1.55 + up * 0.1);
      turns[P.footL] = q3(-0.1);
      turns[P.thighR] = q3(-0.03, 0, -0.14);
      turns[P.shinR] = q3(0.08);
      set(arm(1, 0.75, 0.05, 1.2), arm(-1, 1.02, 0.25, 0.25));
      break;
    }
    case "sit":
      legs(1.5, 1.35, 0.14);
      turns[P.pelvis] = q3(-0.12);
      set(arm(1, 1.2, -0.55, 0.7), arm(-1, 1.2, -0.55, 0.7));
      turns[P.head] = q3(0.3);
      break;
    case "lean":
      // Weight off one leg, arms over the shoulders of the men beside him.
      turns[P.pelvis] = q3(0.1, 0, 0.12);
      turns[P.thighL] = q3(-0.45, 0, 0.05);
      turns[P.shinL] = q3(0.8);
      set(arm(1, -0.02, -0.1, 0.55), arm(-1, -0.02, -0.1, 0.55));
      turns[P.head] = q3(0.35);
      break;
    case "spot":
      legs(1.05, 1.5, 0.2);
      turns[P.pelvis] = q3(0.75);
      set(arm(1, 1.2, -1.1, 0.15), arm(-1, 1.2, -1.1, 0.15));
      break;
    // ----- the referee
    case "mic":
      set(arm(1, 1.3, 0.02, 0.25), arm(-1, 1.12, 0.12, 1.25));
      turns[P.head] = q3(0.02 + Math.sin(t * 7) * 0.02, 0);
      break;
    case "hold":
      // One fist up in front of him, held by the wrist.
      set(arm(1, 1.3, -0.85, 1.92), arm(-1, 1.3, -0.35, 2.16));
      break;
    case "roll": {
      const w = t * 8;
      set(arm(1, 1.3, -0.2 + Math.sin(w) * 0.22, 2.02 + Math.cos(w) * 0.16), arm(-1, 1.3, -0.2 - Math.sin(w) * 0.22, 2.02 - Math.cos(w) * 0.16));
      break;
    }
    case "push": {
      const u = 0.5 + 0.5 * Math.sin(t * 5);
      set(arm(1, 1.3, mix(-0.15, -0.95, u), mix(2.2, 1.1, u)), arm(-1, 1.3, mix(-0.15, -0.95, u), mix(2.2, 1.1, u)));
      break;
    }
    case "chop": {
      const u = Math.max(0, Math.sin(t * 5.5));
      set(arm(1, -1.4, -0.15, 1.12), arm(-1, -1.4, -0.2 + (1 - u) * 0.1, 1.36 - (1 - u) * 0.75));
      break;
    }
    case "grab": {
      // The facemask: a fist in front of his own chin, pulled down.
      const u = 0.5 + 0.5 * Math.sin(t * 5);
      set(arm(1, 1.3, 0.02, 0.25), arm(-1, 1.3, -1.0 + u * 0.3, 2.16));
      break;
    }
    case "score":
      // Both arms straight up, and held.
      set(arm(1, -1.42, -0.06, 0.06), arm(-1, -1.42, -0.06, 0.06));
      turns[P.head] = q3(-0.06);
      break;
    case "clock": {
      // Crossed over his head and apart again: the clock stops.
      const u = 0.5 + 0.5 * Math.sin(t * 7.5);
      set(over(1, mix(0.8, 1.05, u), mix(0.7, 1.75, u), -0.1), over(-1, mix(0.8, 1.05, u), mix(0.7, 1.75, u), -0.24));
      break;
    }
    case "safety":
      // Palms together over his head.
      set(over(1, 0.95, 1.36), over(-1, 0.95, 1.36));
      break;
    case "dead":
      // One arm up: it ends here.
      set(null, arm(-1, -1.4, -0.08, 0.08));
      break;
    case "whistle":
      // The whistle goes to his mouth, and the other arm goes up.
      set(arm(1, 1.0, -0.72, 2.3), arm(-1, -1.35, -0.1, 0.12));
      turns[P.chest] = q3(-0.04 + breath * 2);
      break;
    case "toss": {
      // Out of the back pocket and high into the air.
      const u = smooth(clamp(t / 0.34, 0, 1)), v = smooth(clamp((t - 0.7) / 0.5, 0, 1));
      turns[P.chest] = q3(0.02 - 0.12 * u * (1 - v), mix(-0.3, 0.35, u) * (1 - v));
      set(null, arm(-1, mix(1.35, mix(-0.75, 1.2, v), u), mix(0.7, mix(-0.75, 0, v), u), mix(0.9, mix(0.15, 0.3, v), u)));
      break;
    }
    case "mark":
      // A foot where the ball was, one arm straight up, eyes on the spot.
      legs(0.05, 0.08, 0.1);
      turns[P.thighL] = q3(-0.42); turns[P.shinL] = q3(0.18); turns[P.footL] = q3(0.24);
      turns[P.head] = q3(0.42);
      set(null, arm(-1, -1.35, -0.1, 0.1));
      break;
    case "monitor":
      // Bent to the screen with a hand on each side of the headset.
      turns[P.pelvis] = q3(0.2);
      turns[P.chest] = q3(0.16 + breath, Math.sin(t * 0.6) * 0.05);
      turns[P.head] = q3(-0.08 + Math.sin(t * 1.1) * 0.05, Math.sin(t * 0.8) * 0.12);
      set(arm(1, 0.35, -0.95, 2.25), arm(-1, 1.12, -0.6, 1.0));
      break;
    // ----- a coach
    case "ear": {
      // One hand on the ear, the other over the microphone so nobody can read his lips.
      turns[P.head] = q3(0.12, Math.sin(t * 0.7) * 0.18);
      turns[P.chest] = q3(0.05 + breath, Math.sin(t * 0.45) * 0.12);
      set(arm(1, 0.18, -0.55, 2.5), Math.sin(t * 0.35 + seed * 6) > 0 ? arm(-1, 0.86, -1.02, 2.12) : arm(-1, 1.16, -0.35, 1.15));
      break;
    }
    case "card": {
      // The card comes up, his eyes go down it, and now and then he turns it over.
      const over = smooth(clamp(Math.sin(t * 0.8 + seed * 5) * 3 - 1.6, 0, 1));
      turns[P.head] = q3(0.44, Math.sin(t * 1.9) * 0.1);
      turns[P.chest] = q3(0.06);
      set(arm(1, 1.12, -0.6, 1.5), arm(-1, 1.08, -0.72 - over * 0.12, 1.42 + over * 0.35));
      break;
    }
    case "sign": {
      // A play sent in by hand: cap, chest, arm, and a windmill to finish.
      const beat = Math.floor(t * 1.9) % 5, u = smooth(clamp(((t * 1.9) % 1) * 3, 0, 1));
      const l: Array<[number, number, number]> = [[0.2, -0.75, 2.45], [1.05, -0.45, 1.95], [0.1, -0.2, 0.2], [-0.9, -0.35, 1.2], [1.2, -0.6, 1.3]], r: Array<[number, number, number]> = [[1.2, -0.4, 1.2], [0.15, -0.7, 2.4], [0.1, -0.2, 0.2], [0.9, -0.7, 1.7], [-1.1, -0.4, 0.6]];
      const [a, b] = [l[beat], l[(beat + 4) % 5]], [c, d] = [r[beat], r[(beat + 4) % 5]];
      set(arm(1, mix(b[0], a[0], u), mix(b[1], a[1], u), mix(b[2], a[2], u)), arm(-1, mix(d[0], c[0], u), mix(d[1], c[1], u), mix(d[2], c[2], u)));
      turns[P.head] = q3(-0.04, 0);
      break;
    }
    case "nod":
      turns[P.head] = q3(0.1 + 0.16 * Math.max(0, Math.sin(t * 5)), 0);
      set(akimbo(1), arm(-1, 1.2, -0.3, 0.9));
      break;
    case "chin":
      // Arms crossed, one hand up at his chin.
      turns[P.head] = q3(0.14, Math.sin(t * 0.5 + seed * 4) * 0.2);
      set(arm(1, 1.3, 0.05, 2.1), arm(-1, 0.98, -0.62, 2.42));
      break;
    case "palms": {
      const u = smooth(clamp(Math.sin(t * 2.2) * 1.4, 0, 1));
      turns[P.head] = q3(-0.1 * u, Math.sin(t * 1.2) * 0.3);
      set(arm(1, mix(1.0, 0.6, u), -0.35, mix(0.9, 0.7, u)), arm(-1, mix(1.0, 0.6, u), -0.35, mix(0.9, 0.7, u)));
      break;
    }
    case "fist": {
      const u = Math.max(0, Math.sin(t * 6.5)) * smooth(clamp(2.2 - t * 0.6, 0.35, 1));
      legs(0.2 + 0.12 * u, 0.28 + 0.2 * u, 0.12);
      turns[P.pelvis] = q3(0.1 + 0.12 * u);
      turns[P.chest] = q3(0.05 + 0.12 * u, 0.22 * u);
      set(arm(1, 1.05, -0.2, 1.6), arm(-1, mix(0.35, 1.05, u), mix(-0.9, -0.2, u), mix(1.75, 1.9, u)));
      break;
    }
    case "shrug": {
      const u = smooth(clamp(Math.sin(t * 1.8) * 2, 0, 1));
      turns[P.head] = q3(0, 0, 0.16 * u);
      set(arm(1, 1.15, 0.02, 1.35 + 0.15 * u, 0.12 * u), arm(-1, 1.15, 0.02, 1.35 + 0.15 * u, 0.12 * u));
      break;
    }
    case "poke": {
      const u = Math.max(0, Math.sin(t * 7));
      turns[P.pelvis] = q3(0.1);
      turns[P.head] = q3(0.05 + 0.05 * u);
      set(akimbo(1), arm(-1, 0.55, -1.0 - 0.12 * u, 0.55 - 0.35 * u));
      break;
    }
    case "shoulder":
      // A hand on the shoulder of the man in front of him, and something to say.
      turns[P.head] = q3(0.08 + Math.sin(t * 3.2) * 0.04, Math.sin(t * 0.9) * 0.1);
      set(arm(1, 0.2, -1.22, 0.35), arm(-1, 1.1, -0.5 - Math.sin(t * 2.6) * 0.16, 1.35));
      break;
    case "slam": {
      // Off comes the headset, and down it goes.
      const off = smooth(clamp(t / 0.4, 0, 1)), down = smooth(clamp((t - 0.6) / 0.16, 0, 1)), rest = smooth(clamp((t - 1.3) / 0.6, 0, 1)), b = down * (1 - rest);
      legs(0.1 + 0.4 * b, 0.14 + 0.55 * b, 0.14);
      turns[P.pelvis] = q3(0.05 + 0.42 * b);
      turns[P.chest] = q3(-0.12 * off * (1 - down) + 0.4 * b);
      turns[P.head] = q3(0.1 + 0.2 * rest);
      set(rest > 0.5 ? akimbo(1) : arm(1, 1.1, 0.1, 0.8), rest > 0.5 ? akimbo(-1) : arm(-1, mix(mix(1.2, -0.7, off), 1.25, down), mix(mix(0, -0.5, off), -0.35, down), mix(mix(0.6, 1.5, off), 0.15, down)));
      break;
    }
    case "write": {
      // At a table with a pen.
      legs(1.5, 1.42, 0.12);
      turns[P.pelvis] = q3(0.3);
      turns[P.chest] = q3(0.24);
      turns[P.head] = q3(0.4 + Math.sin(t * 2) * 0.02);
      set(arm(1, 1.1, -0.75, 0.9), arm(-1, 1.12, -0.72 + Math.sin(t * 9) * 0.02, 0.98 + Math.sin(t * 6.3) * 0.05));
      break;
    }
    case "desk": case "plead": case "glare": {
      // Sitting behind a table, forearms on it. He talks with his hands, or he does not talk at all.
      legs(1.5, 1.42, 0.12);
      const u = act === "plead" ? 0.5 + 0.5 * Math.sin(t * 2.7 + Math.sin(t * 1.1)) : 0, w = act === "plead" ? Math.sin(t * 1.9) : 0;
      turns[P.pelvis] = q3(act === "glare" ? 0.22 : 0.13 + 0.05 * u);
      turns[P.chest] = q3(0.05 + breath, Math.sin(t * 0.5 + seed * 4) * 0.07 + w * 0.06);
      turns[P.head] = q3(act === "glare" ? 0.1 : 0.02 + 0.05 * Math.sin(t * 3.1) * u, act === "glare" ? 0 : Math.sin(t * 0.6 + seed * 3) * 0.22);
      set(arm(1, 1.12, -0.62 - 0.16 * u, 1.35 - 0.45 * u), arm(-1, 1.12, -0.62 - 0.2 * Math.max(0, w), 1.35 - 0.5 * Math.max(0, w)));
      break;
    }
    case "ask": case "notes": {
      legs(1.5, 1.42, 0.1);
      turns[P.pelvis] = q3(act === "ask" ? 0.16 : 0.05);
      const u = act === "ask" ? smooth(clamp(t / 0.5, 0, 1)) : 0;
      turns[P.head] = q3(act === "ask" ? -0.02 + 0.03 * Math.sin(t * 4) : 0.34 - 0.3 * smooth(clamp(Math.sin(t * 0.7 + seed * 9) * 3, 0, 1)), Math.sin(t * 0.4 + seed * 7) * 0.1);
      set(arm(1, 1.12, -0.62, 1.2), arm(-1, mix(1.14, 1.0, u), mix(-0.64 + Math.sin(t * 7 + seed * 9) * 0.015, -0.85, u), mix(1.25, 2.05, u)));
      break;
    }
    case "call":
      legs(1.5, 1.4, 0.12);
      turns[P.pelvis] = q3(0.2);
      turns[P.head] = q3(0.16 + Math.sin(t * 2.6) * 0.05, -0.12);
      set(arm(1, 1.12, -0.62, 1.1), arm(-1, 0.18, -0.55, 2.5));
      break;
    case "lookon":
      legs(1.5, 1.4, 0.12);
      turns[P.pelvis] = q3(0.26, 0, 0);
      turns[P.head] = q3(0.02, (seed > 0.5 ? 1 : -1) * 0.5);
      set(arm(1, 1.2, -0.75, 2.0), arm(-1, 1.2, -0.75, 2.0));
      break;
    case "show":
      // Both hands up at chest height, the shirt between them.
      turns[P.head] = q3(-0.03, Math.sin(t * 0.8) * 0.16);
      turns[P.chest] = q3(-0.04 + breath);
      set(arm(1, 1.2, -1.12, 0.12), arm(-1, 1.2, -1.12, 0.12));
      break;
    case "shake": {
      const u = Math.sin(t * 7) * smooth(clamp(1.6 - t * 0.5, 0, 1));
      turns[P.pelvis] = q3(0.07);
      set(null, arm(-1, 1.42, -0.98 + u * 0.08, 0.3));
      break;
    }
    case "fold":
      set(arm(1, 1.3, 0.12, 2.2), arm(-1, 1.3, -0.02, 2.2));
      break;
    case "flex": {
      // Both arms up and bent, chest out, letting everybody have a look at him.
      const u = Math.sin(t * 5.2 + seed * 4), lean = smooth(clamp(t * 1.6, 0, 1));
      turns[P.pelvis] = q3(-0.06 * lean, 0, 0);
      turns[P.chest] = q3(-0.16 * lean + u * 0.05, Math.sin(t * 1.7) * 0.22);
      turns[P.head] = q3(-0.12 + u * 0.1, Math.sin(t * 1.7 + 0.6) * 0.3);
      set(arm(1, 0.12 + u * 0.12, -1.25, 1.95 + u * 0.16), arm(-1, 0.12 + u * 0.12, -1.25, 1.95 + u * 0.16));
      legs(0.22, 0.24, 0.22);
      break;
    }
    case "wide":
      // Both arms straight out from the shoulders.
      set(arm(1, 0.04, -0.12, 0.04), arm(-1, 0.04, -0.12, 0.04));
      break;
    case "crown":
      // Both hands on top of his head.
      set(arm(1, -0.4, -1.45, 2.35), arm(-1, -0.4, -1.45, 2.35));
      break;
    case "point":
      set(arm(1, 1.3, 0.02, 0.25), arm(-1, 0.04, -0.12, 0.04));
      turns[P.head] = q3(0, -0.5);
      break;
    case "first":
      set(arm(1, 0.04, -0.12, 0.04), arm(-1, 1.12, 0.12, 1.25));
      turns[P.head] = q3(0, 0.5);
      break;
    case "tap": {
      // A hand on every helmet that comes past, and a word for each of them.
      const beat = GREET.beat, u = ((t + beat * 0.5) % beat) / beat - 0.5, hit = Math.exp(-((u / 0.13) ** 2)), n = Math.floor((t + beat * 0.5) / beat);
      turns[P.pelvis] = q3(0.05 + hit * 0.05);
      turns[P.chest] = q3(0.05 + hit * 0.08, 0.16 - hit * 0.3);
      turns[P.head] = q3(-0.03 + 0.1 * Math.sin(t * 7), Math.sin(n * 2.1) * 0.12);
      // Now and then with both hands, one on each side of the helmet.
      set(n % 3 === 1 ? arm(1, 1.22, -2.1 + hit * 0.34, 0.42 - hit * 0.2) : arm(1, 1.2, -0.45, 1.5), arm(-1, 1.22, -2.2 + hit * 0.4, 0.5 - hit * 0.3));
      break;
    }
    // ----- tempers
    case "yell": {
      // Chin out, leaning in, one finger going at the other man and the other arm thrown wide every few words.
      const beat = Math.sin(t * 7.5 + seed * 5), wide = smooth(clamp(Math.sin(t * 1.9 + seed * 4) * 2, 0, 1));
      turns[P.pelvis] = q3(0.14 + beat * 0.03);
      turns[P.chest] = q3(0.16 + beat * 0.05, Math.sin(t * 1.9 + seed * 4) * 0.2);
      turns[P.head] = q3(-0.12 + beat * 0.08, Math.sin(t * 2.6) * 0.08);
      set(arm(1, mix(0.95, -0.15, wide), mix(-0.6, -0.3, wide), mix(1.5, 0.45, wide)), arm(-1, 1.22, -1.72 + beat * 0.26, 0.3 + beat * 0.25));
      turns[P.thighL] = q3(-0.32, 0, 0.1); turns[P.shinL] = q3(0.3); turns[P.thighR] = q3(0.16, 0, -0.1); turns[P.shinR] = q3(0.18);
      break;
    }
    case "grapple": {
      // Two fists full of jersey, pads down, driving and being driven.
      const heave = Math.sin(t * 4.6 + seed * 3);
      legs(0.5, 0.55, 0.2);
      turns[P.thighR] = q3(0.05 + heave * 0.12, 0, -0.16);
      turns[P.pelvis] = q3(0.36 + heave * 0.06, heave * 0.1);
      turns[P.chest] = q3(0.14, heave * 0.22);
      turns[P.head] = q3(-0.28, -heave * 0.16);
      set(arm(1, 1.15, -1.32 + heave * 0.12, 0.62 + heave * 0.25), arm(-1, 1.15, -1.22 - heave * 0.12, 0.62 - heave * 0.25));
      break;
    }
    case "restrain":
      // Arms round a man from behind or a hand flat on his chest, sitting back against him.
      legs(0.4, 0.5, 0.2);
      turns[P.pelvis] = q3(0.05 + breath);
      set(arm(1, 0.95, -1.15, 0.75), arm(-1, 0.95, -1.15, 0.75));
      break;
    case "argue": {
      const u = 0.5 + 0.5 * Math.sin(t * 3.4 + seed * 5);
      turns[P.chest] = q3(0.05, Math.sin(t * 1.6 + seed) * 0.18);
      turns[P.head] = q3(-0.08, Math.sin(t * 3) * 0.2);
      set(arm(1, 0.75, -0.35 - u * 0.3, 1.0 - u * 0.3), arm(-1, 0.75, -0.35 - u * 0.3, 1.0 - u * 0.3));
      break;
    }
    case "storm": {
      // Both arms up and slammed down again. He cannot believe it.
      const c = (t * 0.75 + 0.05) % 1, u = smooth(clamp(c < 0.12 ? c / 0.12 : (0.58 - c) / 0.1, 0, 1));
      turns[P.pelvis] = q3(mix(0.2, -0.1, u));
      turns[P.chest] = q3(mix(0.16, -0.16, u));
      turns[P.head] = q3(mix(0.1, -0.35, u));
      set(arm(1, mix(1.15, -0.95, u), mix(-0.25, -0.35, u), mix(0.55, 0.45, u)), arm(-1, mix(1.15, -0.95, u), mix(-0.25, -0.35, u), mix(0.55, 0.45, u)));
      break;
    }
    case "wave": {
      const u = Math.sin(t * 4.5);
      set(arm(1, 0.7 + u * 0.35, -0.95, 0.35), arm(-1, 0.7 + u * 0.35, -0.95, 0.35));
      break;
    }
    // ----- after a touchdown: the ones who scored
    case "dance": {
      // Side to side on the beat, hips one way and shoulders the other, and an arm for each count.
      const w = t * 2 * PI * 0.95, s = Math.sin(w), dip = Math.abs(Math.cos(w)), roll = Math.sin(w * 2);
      legs(0.3 + 0.24 * dip, 0.55 + 0.42 * dip, 0.2);
      turns[P.thighL] = q3(-0.3 - 0.24 * dip - Math.max(0, s) * 0.4, 0, 0.2); turns[P.shinL] = q3(0.55 + 0.42 * dip + Math.max(0, s) * 0.5);
      turns[P.thighR] = q3(-0.3 - 0.24 * dip - Math.max(0, -s) * 0.4, 0, -0.2); turns[P.shinR] = q3(0.55 + 0.42 * dip + Math.max(0, -s) * 0.5);
      turns[P.pelvis] = q3(0.1, s * 0.28, s * 0.14);
      turns[P.chest] = q3(0.06 + 0.05 * roll, -s * 0.42, -s * 0.16);
      turns[P.head] = q3(-0.06 + 0.1 * roll, -s * 0.12);
      set(arm(1, mix(1.05, -0.35, Math.max(0, s)), -0.5 - 0.35 * Math.max(0, s), 1.55 - 0.7 * Math.max(0, s)), arm(-1, mix(1.05, -0.35, Math.max(0, -s)), -0.5 - 0.35 * Math.max(0, -s), 1.55 - 0.7 * Math.max(0, -s)));
      break;
    }
    case "row": {
      // Sat in the grass, everybody on the same oar.
      legs(1.5, 1.35, 0.14);
      const w = t * 2.6, u = 0.5 + 0.5 * Math.sin(w), pull = 0.5 + 0.5 * Math.sin(w - 0.5);
      turns[P.pelvis] = q3(mix(0.3, -0.42, pull)); turns[P.chest] = q3(mix(0.34, -0.12, pull) + breath); turns[P.head] = q3(mix(-0.3, 0.1, pull));
      turns[P.thighL] = q3(mix(-1.95, -1.4, u), 0, 0.2); turns[P.thighR] = q3(mix(-1.95, -1.4, u), 0, -0.2); turns[P.shinL] = turns[P.shinR] = q3(mix(1.35, 0.5, u));
      set(arm(1, mix(0.2, 0.75, pull), mix(-0.02, 0.3, pull), mix(0.1, 1.9, pull)), arm(-1, mix(0.2, 0.75, pull), mix(-0.02, 0.3, pull), mix(0.1, 1.9, pull)));
      break;
    }
    case "bowl": {
      // Three steps' worth of backswing, down on one knee, and he holds the finish to watch it go.
      const back = smooth(clamp((t - 0.25) / 0.5, 0, 1)), go = smooth(clamp((t - 0.85) / 0.28, 0, 1)), low = smooth(clamp((t - 0.5) / 0.45, 0, 1)) * (1 - smooth(clamp((t - 2.5) / 0.5, 0, 1)));
      legs(0.1 + 0.4 * low, 0.15 + 0.6 * low, 0.1);
      turns[P.thighL] = q3(-0.2 - 1.05 * low, 0, 0.08); turns[P.shinL] = q3(0.25 + 1.0 * low); turns[P.thighR] = q3(0.1 + 0.42 * low, 0, 0.18 * low); turns[P.shinR] = q3(0.2 + 0.75 * low);
      turns[P.pelvis] = q3(0.62 * low); turns[P.chest] = q3(0.3 * low, mix(0.35 * back, -0.2, go)); turns[P.head] = q3(-0.75 * low);
      set(arm(1, 0.7, 0.75, 0.35), arm(-1, mix(mix(1.1, 2.2, back), -0.5, go), -0.1, mix(0.35, 0.18, go)));
      break;
    }
    case "wing": {
      // Arms out, leaning into the turns.
      const u = Math.sin(t * 1.9 + seed), run = Math.sin(t * 7);
      turns[P.thighL] = q3(-0.35 - 0.45 * run); turns[P.thighR] = q3(-0.35 + 0.45 * run); turns[P.shinL] = q3(0.6 + 0.4 * Math.max(0, -run)); turns[P.shinR] = q3(0.6 + 0.4 * Math.max(0, run));
      turns[P.pelvis] = q3(0.26, 0, 0.2 * u); turns[P.chest] = q3(0.1, 0, 0.3 * u); turns[P.head] = q3(-0.3, 0, -0.3 * u);
      set(arm(1, 0.02 + 0.1 * u, 0.98, 0.05), arm(-1, 0.02 - 0.1 * u, 0.98, 0.05));
      break;
    }
    case "salute": {
      // Heels together, hand to the brow, and it comes down sharp.
      const u = smooth(clamp((t - 0.5) / 0.22, 0, 1)) * (1 - smooth(clamp((t - 3.3) / 0.16, 0, 1)));
      legs(0.0, 0.02, 0.03);
      turns[P.chest] = q3(-0.08 + breath); turns[P.head] = q3(-0.06);
      set(arm(1, 1.52, 0.04, 0.06), arm(-1, mix(1.52, -0.42, u), mix(0.04, 0.5, u), mix(0.06, 2.2, u)));
      break;
    }
    case "nap": {
      // Good night: both hands under one ear, and the head goes down on them.
      const u = smooth(clamp((t - 0.35) / 0.5, 0, 1)), s = Math.sin(t * 1.6);
      legs(0.12, 0.2, 0.12);
      turns[P.pelvis] = q3(0.02, 0, 0.05 * u + 0.02 * s); turns[P.chest] = q3(0.05 + breath * 2, 0, 0.12 * u + 0.03 * s); turns[P.head] = q3(0.14 * u, 0, 0.55 * u);
      set(arm(1, mix(1.3, 0.35, u), mix(0, 0.1, u), mix(0.3, 2.3, u)), arm(-1, mix(1.3, 0.4, u), mix(0, -0.75, u), mix(0.3, 2.25, u)));
      break;
    }
    case "strum": {
      // A guitar nobody else can see.
      const w = t * 11 + seed * 2, u = Math.sin(w), nod = Math.sin(t * 5.5);
      legs(0.3, 0.45, 0.3);
      turns[P.pelvis] = q3(-0.12, 0.2, 0.06 * nod); turns[P.chest] = q3(-0.12 + 0.08 * nod, 0.12); turns[P.head] = q3(0.18 + 0.28 * nod, 0.1);
      set(arm(1, 0.62, 0.32, 1.35 + 0.18 * Math.sin(t * 2.3)), arm(-1, 1.12 + 0.12 * u, -0.28 + 0.1 * u, 1.35 + 0.2 * u));
      break;
    }
    case "spike": {
      // Up on his toes with the ball behind his head, then everything he has goes into the grass.
      const load = smooth(clamp(t / 0.45, 0, 1)), slam = smooth(clamp((t - 0.52) / 0.13, 0, 1)), up = smooth(clamp((t - 1) / 0.5, 0, 1));
      const bend = slam * (1 - up);
      legs(0.12 + 0.62 * bend, 0.16 + 0.8 * bend, 0.16);
      turns[P.pelvis] = q3(-0.12 * load + 0.5 * bend, -0.25 * load + 0.4 * bend);
      turns[P.chest] = q3(-0.28 * load + 0.62 * bend, -0.3 * load + 0.65 * bend);
      turns[P.head] = q3(0.1 * load - 0.3 * bend);
      set(arm(1, 0.5, mix(-1.2, 0.4, slam), 0.6), arm(-1, mix(1.1, -1.25, load) + 2.1 * slam, mix(-0.4, -0.35, load) - 0.6 * slam, mix(1.2, 1.25, load) * (1 - 0.85 * slam)));
      break;
    }
    case "sky": {
      // One knee on the grass, one finger to the sky, and a look after it.
      turns[P.thighL] = q3(-1.5, 0, 0.1); turns[P.shinL] = q3(1.5); turns[P.footL] = q3(0);
      turns[P.thighR] = q3(0.02, 0, -0.08); turns[P.shinR] = q3(1.52); turns[P.footR] = q3(0.7);
      const u = smooth(clamp((t - 0.4) / 0.8, 0, 1));
      turns[P.chest] = q3(mix(0.35, -0.12, u) + breath);
      turns[P.head] = q3(mix(0.5, -0.5, u));
      set(arm(1, 1.2, -0.85, 0.85), arm(-1, mix(1.2, -1.3, u), mix(-0.8, -0.3, u), mix(1.2, 0.08, u)));
      break;
    }
    case "leap":
      turns[P.pelvis] = q3(-0.12);
      turns[P.chest] = q3(-0.3);
      turns[P.head] = q3(-0.1);
      turns[P.thighL] = q3(0.15, 0, 0.12); turns[P.shinL] = q3(1.05); turns[P.thighR] = q3(-0.1, 0, -0.12); turns[P.shinR] = q3(0.85);
      turns[P.footL] = turns[P.footR] = q3(0.6);
      set(arm(1, 0.2, 0.55, 0.9), arm(-1, 0.2, 0.55, 0.9));
      break;
    case "hop": {
      const u = 0.5 + 0.5 * Math.sin(t * 9);
      legs(0.35 + 0.25 * u, 0.5 + 0.4 * u, 0.14);
      turns[P.pelvis] = q3(0.2);
      set(arm(1, 0.9, 0.5 - u * 0.3, 1.1), arm(-1, 0.9, 0.5 - u * 0.3, 1.1));
      break;
    }
    case "bear": {
      // A man on his shoulder: one arm round the leg, one fist up.
      const u = Math.sin(t * 5 + seed * 3);
      legs(0.16 + 0.05 * u, 0.24 + 0.08 * u, 0.2);
      turns[P.head] = q3(-0.1, u * 0.12);
      set(arm(1, -0.1, -0.55, 1.7), arm(-1, -0.1, -0.55, 1.7));
      break;
    }
    case "perch": {
      const u = Math.sin(t * 5.4);
      turns[P.pelvis] = q3(-0.06, 0, u * 0.03);
      turns[P.chest] = q3(-0.12, u * 0.14);
      turns[P.head] = q3(-0.2, Math.sin(t * 1.9) * 0.35);
      turns[P.thighL] = q3(-1.45, 0, 0.36); turns[P.thighR] = q3(-1.45, 0, -0.36); turns[P.shinL] = q3(1.35 + u * 0.1); turns[P.shinR] = q3(1.35 - u * 0.1);
      set(arm(1, -1.05 + u * 0.14, -0.12, 0.3), arm(-1, -1.05 - u * 0.14, -0.12, 0.3));
      break;
    }
    // ----- and the ones who did not
    case "comfort":
      // A hand on his back, and a word.
      turns[P.pelvis] = q3(0.24); turns[P.chest] = q3(0.16); turns[P.head] = q3(0.12 + Math.sin(t * 3) * 0.05, Math.sin(t * 1.2) * 0.1);
      legs(0.35, 0.4, 0.14);
      set(arm(1, 1.2, -0.3, 0.5), arm(-1, 1.02, -0.92 + Math.max(0, Math.sin(t * 5)) * 0.14, 0.3));
      break;
    case "slump":
      // Head down, slowly shaking it.
      turns[P.pelvis] = q3(0.12 + breath); turns[P.chest] = q3(0.28 + breath);
      turns[P.head] = q3(0.5, Math.sin(t * 1.9 + seed * 6) * 0.24);
      if (seed > 0.45) set(akimbo(1), akimbo(-1));
      else set(arm(1, 1.38, 0.06, 0.22), arm(-1, 1.38, 0.06, 0.22));
      break;
    case "pound": {
      // On his knees, and the grass gets it.
      const c = (t * 1.35) % 1, u = c < 0.55 ? smooth(c / 0.55) : 1 - smooth((c - 0.55) / 0.12);
      turns[P.thighL] = q3(-0.45, 0, 0.18); turns[P.thighR] = q3(-0.45, 0, -0.18); turns[P.shinL] = turns[P.shinR] = q3(1.95); turns[P.footL] = turns[P.footR] = q3(0.7);
      turns[P.pelvis] = q3(0.72 - 0.16 * u); turns[P.chest] = q3(0.5 - 0.3 * u, 0.2 * u);
      turns[P.head] = q3(0.35 - 0.25 * u, Math.sin(t * 2.2) * 0.1);
      set(arm(1, 1.2, -1.25, 0.1), arm(-1, mix(1.15, 0.35, u), mix(-1.35, -1.2, u), mix(0.15, 1.75, u)));
      break;
    }
    case "scuff": {
      // He kicks at the turf, turns away, and kicks it again.
      const c = (t * 0.62 + 0.15) % 1, back = smooth(clamp(c / 0.2, 0, 1)) * (1 - smooth(clamp((c - 0.26) / 0.1, 0, 1))), go = smooth(clamp((c - 0.26) / 0.12, 0, 1)) * (1 - smooth(clamp((c - 0.46) / 0.25, 0, 1)));
      turns[P.pelvis] = q3(0.08 - 0.1 * go, 0.2 * go);
      turns[P.chest] = q3(0.2 - 0.14 * go, -0.35 * go); turns[P.head] = q3(0.42, 0.1);
      turns[P.thighR] = q3(0.55 * back - 0.85 * go, 0, -0.06); turns[P.shinR] = q3(1.1 * back + 0.15 * go); turns[P.footR] = q3(0.2);
      turns[P.thighL] = q3(-0.14, 0, 0.1); turns[P.shinL] = q3(0.24);
      set(arm(1, 0.9 - 0.3 * go, 0.2 - 0.7 * go, 0.6), arm(-1, 0.9 - 0.3 * go, 0.2 + 0.5 * go, 0.6));
      break;
    }
    case "blame": {
      // "I had the flat!" Both palms up, then an arm out at where it went wrong.
      const u = smooth(clamp(Math.sin(t * 2.3 + seed) * 2.5, 0, 1)), jab = Math.sin(t * 8) * 0.12;
      turns[P.pelvis] = q3(0.05); turns[P.chest] = q3(-0.05, mix(0.1, -0.4, u)); turns[P.head] = q3(-0.06 + Math.sin(t * 6) * 0.07, mix(0, -0.2, u));
      set(arm(1, 0.8, -0.55, 1.05), arm(-1, mix(0.8, 0.08, u), mix(-0.55, -0.25, u), mix(1.05, 0.12, u) + jab));
      break;
    }
    case "sulk":
      // Down on the grass with his elbows on his knees, staring at nothing.
      turns[P.pelvis] = q3(-0.18); turns[P.chest] = q3(0.62 + breath); turns[P.head] = q3(0.5, Math.sin(t * 0.8) * 0.12);
      turns[P.thighL] = q3(-1.75, 0, 0.26); turns[P.thighR] = q3(-1.75, 0, -0.26); turns[P.shinL] = turns[P.shinR] = q3(1.75); turns[P.footL] = turns[P.footR] = q3(0.05);
      set(arm(1, 1.15, -1.05, 0.7), arm(-1, 1.15, -1.05, 0.7));
      break;
    default:
  }
  return turns;
}

/**
 * What people do while nothing is asked of them. Each one lies over the way he stands: how long it takes, and what it moves, with `u` from 0 to 1
 * and `w` how much of it there is. Nobody does two at once, or the same one twice running, and no two men do them at the same time.
 */
type Fidget = [long: number, does: (m: Quat[], u: number, w: number, s: 1 | -1, t: number) => void];
const lay = (m: Quat[], part: number, to: Quat, w: number) => { m[part] = qNorm(qSlerp(m[part], to, w)); };
const tilt = (m: Quat[], part: number, x: number, y: number, z: number, w: number) => { m[part] = qNorm(qMul(m[part], q3(x * w, y * w, z * w))); };
const hand = (m: Quat[], s: 1 | -1, down: number, ahead: number, bend: number, w: number) => { const [a, b] = arm(s, down, ahead, bend); lay(m, s > 0 ? P.armL : P.armR, a, w); lay(m, s > 0 ? P.foreL : P.foreR, b, w); };
const both = (m: Quat[], down: number, ahead: number, bend: number, w: number) => { hand(m, 1, down, ahead, bend, w); hand(m, -1, down, ahead, bend, w); };
export const FIDGETS: Record<string, Fidget> = {
  chinstrap: [2.2, (m, u, w) => { both(m, 0.55, -1.02, 2.3 + 0.06 * Math.sin(u * 40), w); tilt(m, P.head, -0.1, 0, 0, w); }],
  helmet: [1.8, (m, u, w, s) => { hand(m, s, -0.15, -0.6, 2.35 + 0.08 * Math.sin(u * 30), w); tilt(m, P.head, 0.08, 0, 0.06 * s, w); }],
  gloves: [2.6, (m, u, w) => { hand(m, 1, 1.05, -0.8, 1.5, w); hand(m, -1, 1.05, -0.85 + 0.14 * Math.sin(u * 22), 1.55, w); tilt(m, P.head, 0.35, 0, 0, w); }],
  towel: [1.9, (m, u, w) => { both(m, 1.3, -0.42 + 0.1 * Math.sin(u * 26), 0.95, w); tilt(m, P.head, 0.24, 0, 0, w); }],
  wipe: [1.6, (m, u, w) => { both(m, 1.36, 0.02 + 0.13 * Math.sin(u * 24), 0.35, w); }],
  neck: [3, (m, u, w) => { tilt(m, P.head, 0.28 * Math.sin(u * 6.28), 0, 0.32 * Math.cos(u * 6.28), w); }],
  shoulders: [2.2, (m, u, w) => { const a = Math.sin(u * 12.6) * 0.22; tilt(m, P.armL, 0, 0, a, w); tilt(m, P.armR, 0, 0, -a, w); tilt(m, P.chest, -0.05, 0, 0, w); }],
  shakeout: [1.8, (m, u, w) => { const a = Math.sin(u * 46) * 0.16; both(m, 1.18, 0.05, 0.3 + a, w); tilt(m, P.chest, 0, a * 0.3, 0, w); }],
  windmill: [2, (m, u, w, s) => { hand(m, s, 1.3 * Math.cos(u * 12.6), -1.2 * Math.sin(u * 12.6), 0.15, w); }],
  crossarm: [2.8, (m, _u, w, s) => { hand(m, s, 0.35, -1.45, 0.25, w); hand(m, s > 0 ? -1 : 1, 0.7, -0.95, 1.9, w); tilt(m, P.chest, 0, 0.18 * s, 0, w); }],
  quad: [3, (m, _u, w, s) => { const [th, sh, ft] = s > 0 ? [P.thighL, P.shinL, P.footL] : [P.thighR, P.shinR, P.footR]; lay(m, th, q3(0.12), w); lay(m, sh, q3(2.15), w); lay(m, ft, q3(0.5), w); hand(m, s, 1.3, 0.75, 0.5, w); hand(m, s > 0 ? -1 : 1, 0.25, -0.2, 0.2, w); }],
  toes: [2.6, (m, u, w) => { tilt(m, P.pelvis, 0.9, 0, 0, w); tilt(m, P.chest, 0.45, 0, 0, w); both(m, 1.25, -1.35, 0.1 + 0.05 * Math.sin(u * 9), w); tilt(m, P.thighL, -0.85, 0, 0, w); tilt(m, P.thighR, -0.85, 0, 0, w); }],
  calves: [2, (m, u, w) => { const a = Math.max(0, Math.sin(u * 18.8)) * 0.4; tilt(m, P.footL, a, 0, 0, w); tilt(m, P.footR, a, 0, 0, w); }],
  highknee: [1.6, (m, u, w) => { const a = Math.sin(u * 25); lay(m, a > 0 ? P.thighL : P.thighR, q3(-1.25 * Math.abs(a)), w); lay(m, a > 0 ? P.shinL : P.shinR, q3(1.3 * Math.abs(a)), w); both(m, 1.2, -0.4 * a, 1.5, w); }],
  scoreboard: [3.2, (m, u, w, s) => { tilt(m, P.head, -0.42, 0.55 * s + 0.08 * Math.sin(u * 5), 0, w); tilt(m, P.chest, -0.06, 0.15 * s, 0, w); }],
  lookround: [2.6, (m, u, w) => { tilt(m, P.head, 0, 0.8 * Math.sin(u * 6.28), 0, w); tilt(m, P.chest, 0, 0.18 * Math.sin(u * 6.28 - 0.4), 0, w); }],
  sideline: [2.4, (m, _u, w, s) => { tilt(m, P.head, 0.02, 0.9 * s, 0, w); hand(m, s, 0.3, -0.35, 2.3, w); }],
  whatplay: [1.8, (m, _u, w) => { both(m, 0.95, -0.35, 1.35, w); tilt(m, P.head, -0.06, 0, 0.12, w); tilt(m, P.chest, -0.05, 0, 0, w); }],
  wristcoach: [2.4, (m, u, w) => { hand(m, 1, 0.95, -0.95, 1.6, w); hand(m, -1, 0.95, -1, 1.75, w); tilt(m, P.head, 0.42 + 0.03 * Math.sin(u * 14), 0.12, 0, w); }],
  points: [1.5, (m, u, w, s) => { hand(m, s, 0.1, -1.25, 0.12 + 0.12 * Math.max(0, Math.sin(u * 19)), w); tilt(m, P.head, 0, 0.25 * s, 0, w); }],
  fingers: [1.7, (m, u, w, s) => { hand(m, s, -0.75, -0.3, 0.9 + 0.06 * Math.sin(u * 20), w); }],
  clapself: [1.4, (m, u, w) => { const a = Math.abs(Math.sin(u * 14)); both(m, 0.95, -0.85, 1.35 + 0.35 * a, w); }],
  chestpat: [1.3, (m, u, w, s) => { hand(m, s, 0.75, -0.72, 2.05 + 0.18 * Math.abs(Math.sin(u * 12)), w); tilt(m, P.head, 0.12, 0, 0, w); }],
  headdown: [2.8, (m, u, w) => { tilt(m, P.head, 0.5, 0.1 * Math.sin(u * 7), 0, w); tilt(m, P.chest, 0.14, 0, 0, w); }],
  handshead: [2.6, (m, _u, w) => { both(m, -0.55, -0.12, 2.35, w); tilt(m, P.chest, -0.1, 0, 0, w); tilt(m, P.head, -0.16, 0, 0, w); }],
  deepbreath: [3, (m, u, w) => { const a = Math.sin(u * 9.4); tilt(m, P.chest, -0.1 * a, 0, 0, w); tilt(m, P.head, -0.12 * a - 0.05, 0, 0, w); tilt(m, P.armL, 0, 0, 0.07 * a, w); tilt(m, P.armR, 0, 0, -0.07 * a, w); }],
  crowdup: [2.2, (m, u, w) => { const a = 0.5 + 0.5 * Math.sin(u * 19); both(m, mix(0.7, -0.9, a), -0.35, 0.5, w); tilt(m, P.head, -0.14, 0, 0, w); }],
  noddeal: [1.4, (m, u, w) => { tilt(m, P.head, 0.18 * Math.sin(u * 22), 0, 0, w); }],
  shakehead: [1.6, (m, u, w) => { tilt(m, P.head, 0.1, 0.3 * Math.sin(u * 19), 0, w); }],
  shift: [2.4, (m, u, w, s) => { const a = Math.sin(u * 3.14); tilt(m, P.pelvis, 0, 0, 0.09 * s * a, w); tilt(m, P.chest, 0, 0, -0.08 * s * a, w); tilt(m, s > 0 ? P.thighL : P.thighR, -0.14 * a, 0, 0, w); tilt(m, s > 0 ? P.shinL : P.shinR, 0.26 * a, 0, 0, w); }],
  jersey: [1.5, (m, u, w) => { both(m, 1.2, -0.62, 1.5 + 0.08 * Math.sin(u * 16), w); tilt(m, P.chest, -0.06, 0, 0, w); }],
  kneepad: [1.8, (m, _u, w, s) => { tilt(m, P.pelvis, 0.7, 0, 0, w); tilt(m, P.chest, 0.35, 0.12 * s, 0, w); hand(m, s, 1.25, -1.05, 0.25, w); tilt(m, P.head, 0.15, 0, 0, w); tilt(m, P.thighL, -0.7, 0, 0, w); tilt(m, P.thighR, -0.7, 0, 0, w); }],
  bounce: [1.6, (m, u, w) => { const a = Math.abs(Math.sin(u * 19)); tilt(m, P.thighL, -0.16 * a, 0, 0, w); tilt(m, P.thighR, -0.16 * a, 0, 0, w); tilt(m, P.shinL, 0.3 * a, 0, 0, w); tilt(m, P.shinR, 0.3 * a, 0, 0, w); both(m, 1.15, -0.25, 1.1, w * 0.7); }],
};
const NAMES = Object.keys(FIDGETS);
/** What a man may do on top of. Somebody who is kneeling, carrying or giving a signal has his hands full. */
const RESTS = new Set<Act>(["stand", "hips", "listen", "huddle"]);
/** In a huddle nobody windmills his arms. */
const QUIET = ["chinstrap", "helmet", "gloves", "towel", "wipe", "neck", "deepbreath", "noddeal", "shift", "lookround", "headdown"];
/** Lays whatever he is doing at `t` over the way he stands. */
export function fidget(m: Quat[], act: Act, t: number, seed: number): string | null {
  if (!RESTS.has(act)) return null;
  // Time is cut into pieces of his own length. In most of them he does something, somewhere in the middle.
  const piece = 4.2 + seed * 2.6, n = Math.floor(t / piece + seed * 31), into = t - (n - seed * 31) * piece, r = rng(Math.floor(seed * 99991) + n * 7919), list = act === "huddle" ? QUIET : NAMES;
  if (r() > (act === "huddle" ? 0.45 : 0.78)) return null;
  const name = list[Math.floor(r() * list.length)], [long, does] = FIDGETS[name], start = 0.3 + r() * Math.max(0.1, piece - long - 0.6), u = (into - start) / long;
  if (u <= 0 || u >= 1) return null;
  does(m, u, smooth(clamp(Math.min(u, 1 - u) * long / 0.38, 0, 1)), r() < 0.5 ? 1 : -1, t);
  return name;
}

export class Body {
  x = 0;
  z = 0;
  yaw = 0;
  speed = 0;
  /** Seconds until he starts on what he was told, and until he is off the ground. */
  wait = 0;
  rise = 0;
  goal: Goal;
  /** The first frame of the next film, and when he has to be in it. */
  film: { data: Float32Array; at: number } | null = null;
  /** Carried or driven: no walking. */
  held = false;
  readonly seed: number;
  /** What `PlayerView.pose` reads: his fourteen parts and then the ball. */
  readonly out = new Float32Array(PART_COUNT * 7 + 7);
  private turns: Quat[] = acting("stand", 0, 0);
  private high = 1;
  private phase: number;
  clock = 0;
  lift = 0;
  /** 1 when he goes the way he is facing, -1 when he is backing up. */
  private way = 1;

  constructor(readonly key: string, readonly side: 0 | 1, readonly k: number, readonly crew?: Crew) {
    let h = 7;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    this.seed = rng(h)();
    this.phase = this.seed * 6.28;
    this.goal = { x: 0, z: 0, yaw: 0, act: "stand", pace: 4 };
  }
  put(x: number, z: number, yaw: number, act: Act = "stand") {
    Object.assign(this, { x, z, yaw, speed: 0, wait: 0, rise: 0, film: null, held: false, lift: 0 });
    this.turns = acting(act, this.seed * 5, this.seed);
    this.goal = { x, z, yaw, act, pace: 4 };
    this.high = -1;
    this.write();
  }
  /** Takes him over from the film, in whatever heap it left him. */
  from(data: Float32Array, offset: number) {
    const face = (i: number): Quat => [data[offset + i * 7 + 3], data[offset + i * 7 + 4], data[offset + i * 7 + 5], data[offset + i * 7 + 6]];
    this.x = data[offset];
    this.z = data[offset + 2];
    this.high = data[offset + 1];
    const up = qRot(face(P.chest), Y);
    const ahead = qRot(face(P.pelvis), [0, 0, 1]);
    // On his back or his face the hips point at the sky; the way his head lies says which way to get up.
    const flat = up[1] < 0.55;
    this.yaw = flat && Math.abs(ahead[1]) > 0.7 ? atan2(up[2], up[0]) : atan2(ahead[2], ahead[0]);
    const root = qAxis(Y, PI / 2 - this.yaw);
    this.turns = PARENT.map((p, i) => qNorm(qMul(qInv(p < 0 ? root : face(p)), face(i))));
    this.speed = 0;
    this.film = null;
    this.held = false;
    this.lift = 0;
    const down = up[1] < 0.75 || this.high < 0.72 * this.k;
    this.rise = down ? 0.9 + this.seed * 0.7 : 0;
    this.wait = down ? 0.15 + this.seed * 0.9 : this.seed * 0.5;
    this.goal = { x: this.x, z: this.z, yaw: this.yaw, act: down ? "knees" : "stand", pace: 3 };
    this.out.set(data.subarray(offset, offset + PART_COUNT * 7));
  }
  go(goal: Partial<Goal>, wait = this.wait) {
    Object.assign(this.goal, goal);
    this.wait = wait;
  }
  get there() {
    return Math.abs(this.x - this.goal.x) + Math.abs(this.z - this.goal.z) < 0.25;
  }

  update(dt: number, others: Body[]) {
    this.clock += dt;
    this.wait = Math.max(0, this.wait - dt);
    if (!this.wait) this.rise = Math.max(0, this.rise - dt);
    const g = this.goal;
    const free = !this.held && !this.wait && !this.rise;
    let [dx, dz] = [g.x - this.x, g.z - this.z];
    const far = Math.sqrt(dx * dx + dz * dz);
    if (free && far > 0.04) {
      [dx, dz] = [dx / far, dz / far];
      // Around anybody in the way, on his own side.
      for (const o of others) if (o !== this && far > 0.9 && o.crew !== "coach") {
        const [ox, oz] = [o.x - this.x, o.z - this.z];
        const d = Math.sqrt(ox * ox + oz * oz);
        if (d > 1.5 || d < 0.01 || (ox * dx + oz * dz) / d < 0.35) continue;
        const s = dx * oz - dz * ox > 0 ? -1 : 1;
        dx += -dz * s * 0.55 * (1.5 - d);
        dz += dx * s * 0.55 * (1.5 - d);
      }
      const l = Math.sqrt(dx * dx + dz * dz) || 1;
      const want = Math.min(g.pace, Math.sqrt(2 * 4.2 * Math.max(0, far - 0.02)));
      const heading = atan2(dz, dx);
      const off = Math.abs(turn(this.yaw, heading));
      // A step or two sideways or back is taken facing the same way.
      // An official keeps the play in front of him: he backs up or slides along with it until it is too quick for that.
      const watch = !!g.watch && want < 5.2, near = watch || (far < 1.3 && this.speed < 1.6);
      this.way = near ? Math.cos(turn(this.yaw, heading)) : 1;
      this.speed += clamp((watch ? Math.min(want, 4.6) : near ? Math.min(want, 1.5) : off > 1.2 ? Math.min(want, 1.4) : want) - this.speed, -9 * dt, 5.5 * dt);
      this.yaw += clamp(turn(this.yaw, near ? g.yaw : heading), -6.5 * dt, 6.5 * dt);
      const step = Math.min(far, this.speed * dt);
      this.x += (dx / l) * step;
      this.z += (dz / l) * step;
    } else {
      this.speed = Math.max(0, this.speed - 8 * dt);
      if (!this.wait && !this.rise) this.yaw += clamp(turn(this.yaw, g.yaw), -4.5 * dt, 4.5 * dt);
    }
    // Two men never stand in one place.
    if (free) for (const o of others) if (o !== this) {
      const [ox, oz] = [this.x - o.x, this.z - o.z];
      const d = Math.sqrt(ox * ox + oz * oz);
      if (d < 0.62 && d > 0.001 && !(CLOSE.has(o.goal.act) || (CLOSE.has(g.act) && g.act !== "lie"))) {
        this.x += (ox / d) * (0.62 - d) * Math.min(1, dt * 5);
        this.z += (oz / d) * (0.62 - d) * Math.min(1, dt * 5);
      }
    }
    this.phase += (this.way < -0.3 ? -1 : 1) * this.speed * dt * mix(2.5, 1.62, smooth(clamp(this.speed / 6, 0, 1)));
    if (!this.wait || this.goal.act === "lie") {
      const to = this.rise ? acting("knees", this.clock, this.seed) : this.speed > 0.22 ? gait(this.phase, this.speed, this.seed) : acting(g.act, this.clock, this.seed);
      if (!this.rise && this.speed <= 0.22 && !this.crew) fidget(to, g.act, this.clock, this.seed);
      const u = 1 - 1 / (1 + dt * (this.rise ? 3.2 : this.speed > 0.22 ? 13 : 6));
      this.turns = this.turns.map((q, i) => qNorm(qSlerp(q, to[i], u)));
      this.write(1 - 1 / (1 + dt * 9));
    }
  }
  /** Joins the parts up again from the hips and puts the lowest of them on the grass. */
  private write(follow = 1) {
    const { k, out } = this;
    const at: V3[] = [];
    const face: Quat[] = [];
    const root = qAxis(Y, PI / 2 - this.yaw);
    let low = 9;
    for (let i = 0; i < BASE_COUNT; i++) {
      const p = PARENT[i];
      face[i] = qMul(p < 0 ? root : face[p], this.turns[i]);
      const joint: V3 = p < 0 ? [0, 0, 0] : add(at[p], qRot(face[p], scale(sub(PIVOT[i], CENTRE[p]), k)));
      at[i] = p < 0 ? joint : add(joint, qRot(face[i], scale(sub(CENTRE[i], PIVOT[i]), k)));
      low = Math.min(low, at[i][1] - THICK[i] * k);
      // The end of a shin and a forearm reach lower than their middles do.
      if (i === P.shinL || i === P.shinR) low = Math.min(low, joint[1] - 0.05 * k);
    }
    const stand = -low + this.lift;
    // Coming down is eased. Coming up is not, or he would be in the grass for a moment.
    this.high = this.high < 0 ? stand : Math.max(stand, mix(this.high, stand, follow));
    for (let i = 0; i < BASE_COUNT; i++) {
      const o = i * 7;
      out[o] = at[i][0] + this.x;
      out[o + 1] = at[i][1] + this.high;
      out[o + 2] = at[i][2] + this.z;
      out[o + 3] = face[i][0];
      out[o + 4] = face[i][1];
      out[o + 5] = face[i][2];
      out[o + 6] = face[i][3];
    }
    complete(out, k);
  }
  /** Eases the last part of the way into the film's own first frame. */
  settle(u: number, offset: number) {
    const f = this.film;
    if (!f || u <= 0) return;
    for (let i = 0; i < PART_COUNT; i++) {
      const [o, q] = [i * 7, offset + i * 7];
      for (let c = 0; c < 3; c++) this.out[o + c] = mix(this.out[o + c], f.data[q + c], u);
      const r = qSlerp([this.out[o + 3], this.out[o + 4], this.out[o + 5], this.out[o + 6]], [f.data[q + 3], f.data[q + 4], f.data[q + 5], f.data[q + 6]], u);
      this.out.set(r, o + 3);
    }
  }
}

// ---------------------------------------------------------------------------
// Where everybody goes

export interface Spot { /** The next line of scrimmage and ball, metres. */ x: number; z: number; dir: 1 | -1 }
/** The huddle: a ring around the call, the passer in front of it with his back to the line. */
export function huddleAt(s: Spot, index: number, seed = 0): Goal {
  void seed;
  const [cx, cz] = [s.x - s.dir * 7.2 * YARD, s.z];
  if (index === 0) return { x: cx + s.dir * 0.75, z: cz, yaw: s.dir > 0 ? PI : 0, act: "talk", pace: 4.6 };
  // Ten men, open on the passer's side.
  const a = ((index - 1) / 9 - 0.5) * 1.5 * PI + (s.dir > 0 ? PI : 0);
  const r = index % 2 ? 1.72 : 1.95;
  const [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  return { x, z, yaw: atan2(cz - z, cx - x), act: index % 3 ? "huddle" : "listen", pace: 4.6 };
}
/** The defense waits for the call in its own loose group, the front near the ball and the corners already out wide. */
export function waitAt(s: Spot, index: number, seed: number): Goal {
  const toward = s.dir > 0 ? PI : 0;
  if (index < 4) return { x: s.x + s.dir * (2.4 + seed), z: s.z + (index - 1.5) * 1.7, yaw: toward + (seed - 0.5) * 0.8, act: seed > 0.6 ? "knees" : "hips", pace: 3.4 };
  if (index < 8) { const a = ((index - 4) / 4) * 2 * PI + 0.5; const [cx, cz] = [s.x + s.dir * 6.2, s.z]; return { x: cx + Math.cos(a) * 1.35, z: cz + Math.sin(a) * 1.35, yaw: a + PI, act: index % 2 ? "listen" : "huddle", pace: 4 }; }
  const wide = index === 8 ? -1 : index === 9 ? 1 : 0;
  return { x: s.x + s.dir * (wide ? 6 : 12), z: clamp(s.z + wide * 12.5, 4, FIELD.wide - 4), yaw: toward, act: seed > 0.5 ? "hips" : "listen", pace: 4.2 };
}
/** Off the field, to his own bench. */
export function benchAt(side: 0 | 1, x: number, seed: number): Goal {
  return { x: clamp(mix(x, FIELD.midX, 0.35) + (seed - 0.5) * 12, 34 * YARD, 86 * YARD), z: side === 0 ? -2.6 - seed * 1.5 : FIELD.wide + 2.6 + seed * 1.5, yaw: side === 0 ? PI / 2 : -PI / 2, act: "stand", pace: 5.4 };
}
