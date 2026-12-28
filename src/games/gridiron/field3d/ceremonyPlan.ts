/**
 * What happens on the field when there is no football: the run out of the tunnel, the coin toss, the halftime show and
 * the trophy. Plain functions of time, so every ceremony plays the same way twice and can be tested without a screen.
 */
import { add, clamp, mix, qAxis, qMul, qRot, QI, smooth, sub, scale, type Quat, type V3 } from "../sim/math";
import { BASE_COUNT, BASE_PARENT, CENTRE, complete, P, PART_COUNT, PIVOT } from "../sim/physics/body";
import { FIELD } from "./look";
import type { Shot } from "./cameras";

import type { Entrance } from "./traditions";

/** REG is any game before the playoffs. */
export type ShowRound = "REG" | "WC" | "DIV" | "CONF" | "BOWL";
export interface Man { num: number; heightIn: number; weightLb: number; wear?: import("../gmGear").Wear }
export interface ShowCue {
  key: number;
  kind: "walkout" | "coin" | "halfshow" | "podium" | "mvp" | "tradition";
  round: ShowRound;
  side: 0 | 1;
  /** Players of `side`, most important first. The first `stars` are introduced one at a time. */
  men: Man[];
  stars: number;
  /** The other club, for the coin toss. */
  others?: Man[];
  /** How the club comes out. */
  entrance?: Entrance;
  /** How much faster than written it runs. */
  rate: number;
}

/** Later rounds get more of everything. */
export const LEVEL: Record<ShowRound, number> = { REG: 1, WC: 1, DIV: 2, CONF: 3, BOWL: 4 };

// ---------------------------------------------------------------------------
// The clock of a walkout

/** They wait in the tunnel, jumping, packed behind their captain; then they burst out, each star gets his run, and everybody meets at midfield. */
export const HOLD = 2.6;
export const BURST = HOLD + 3.6;
export const STAR = 2.7;
export const POUR = 4.4;
export const walkoutLength = (stars: number) => BURST + stars * STAR + POUR;
export const LENGTH: Record<Exclude<ShowCue["kind"], "walkout">, number> = { coin: 5.8, halfshow: 9, podium: 10, mvp: 6.6, tradition: 6.4 };
export const lengthOf = (c: Pick<ShowCue, "kind" | "stars">) => (c.kind === "walkout" ? walkoutLength(c.stars) : LENGTH[c.kind]);
/** The part of a walkout on screen at `t`: -1 the burst, 0 and up a star, `stars` the last run. */
export const walkoutBeat = (t: number, stars: number) => (t < BURST ? -1 : Math.min(stars, Math.floor((t - BURST) / STAR)));

// ---------------------------------------------------------------------------
// Bodies

export type Pose = "run" | "stand" | "clap" | "cheer" | "lift" | "flip" | "point" | "wings" | "fold" | "flex" | "stomp" | "call" | "toss" | "reach";
export interface Stand { x: number; y?: number; z: number; /** Heading: 0 faces down the field, a quarter turn faces the far sideline. */ yaw: number; pose: Pose; /** Seconds, offset per man. */ t: number; speed?: number; /** How he carries himself on the run: 0 all business, 1 arms out like wings, 2 a fist to the stands, 3 knees to his chest, 4 pointing at somebody up there. */ way?: number }

const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
export const PARENT = BASE_PARENT;
export const q3 = (x: number, y = 0, z = 0): Quat => qMul(qAxis(Y, y), qMul(qAxis(X, x), qAxis(Z, z)));
/** Arm hanging at the side by `drop`, swung back and forth by `swing`, bent at the elbow by `bend`. */
export const arm = (side: 1 | -1, drop: number, swing: number, bend: number, out = 0): [Quat, Quat] => [qMul(qAxis(X, swing), qAxis(Z, -side * (drop - out))), qAxis(Y, -side * bend)];

/** The shortest turn that takes one direction to another. */
const fromTo = (a: V3, b: V3): Quat => { const l = Math.sqrt(b[0] * b[0] + b[1] * b[1] + b[2] * b[2]), c: V3 = [b[0] / l, b[1] / l, b[2] / l], w = 1 + a[0] * c[0] + a[1] * c[1] + a[2] * c[2], q: Quat = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0], w], n = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + w * w) || 1; return [q[0] / n, q[1] / n, q[2] / n, w / n]; };
/** An arm by where its two halves point, as seen from his chest: across, up and forward. */
const reach = (side: 1 | -1, upper: V3, fore: V3): [Quat, Quat] => { const u = fromTo([side, 0, 0], upper); return [u, fromTo([side, 0, 0], qRot([-u[0], -u[1], -u[2], u[3]], fore))]; };
/** Hip forward, knee bent, toes up: one sprinting stride in eight steps, in radians. */
const HIP = [0.52, 0.2, -0.22, -0.4, -0.12, 0.6, 1.05, 0.88], KNEE = [0.3, 0.62, 0.35, 0.26, 1.35, 1.95, 1.45, 0.55], ANKLE = [-0.05, -0.3, -0.1, 0.5, 0.45, 0.2, -0.05, -0.12];
/** A smooth curve through points that go round. */
function cyclic(p: readonly number[], c: number): number {
  const n = p.length, x = (((c % 1) + 1) % 1) * n, i = Math.floor(x), u = x - i, at = (k: number) => p[(i + k + n) % n], [a, b, d, e] = [at(-1), at(0), at(1), at(2)];
  return b + 0.5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a)));
}
/** Each part turned against the one it hangs from, and how far off the ground he is. */
export function poseTurns(s: Pick<Stand, "pose" | "t" | "speed" | "way">): { turns: Quat[]; air: number } {
  const turns: Quat[] = Array.from({ length: PART_COUNT }, () => QI);
  let air = 0;
  const { t } = s;
  const set = (a: number, b: number, [q, r]: [Quat, Quat]) => { turns[a] = q; turns[b] = r; };
  if (s.pose === "run") {
    // A real stride: how far hip, knee and ankle are bent at eight moments of it, from the foot coming down to coming down again.
    const v = s.speed ?? 6, big = clamp(v / 7, 0.45, 1.08), turn = (v * 1.55 * t) / (2 * Math.PI), high = s.way === 3 ? 1.35 : 1;
    const leg = (c: number): [number, number, number] => { const h = cyclic(HIP, c) * big, n = cyclic(KNEE, c); return [-h * (h > 0 ? high : 1), n * mix(0.7, 1, big), cyclic(ANKLE, c)]; };
    const [lh, lk, la] = leg(turn), [rh, rk, ra] = leg(turn + 0.5), w = Math.cos(turn * 2 * Math.PI);
    turns[P.pelvis] = q3(0.1 + 0.1 * big, w * 0.13, w * 0.035);
    turns[P.chest] = q3(0.1 * big, -w * 0.3, -w * 0.03);
    turns[P.head] = q3(-0.2 * big, w * 0.17);
    turns[P.thighL] = q3(lh, 0, 0.03); turns[P.shinL] = q3(lk); turns[P.footL] = q3(la);
    turns[P.thighR] = q3(rh, 0, -0.03); turns[P.shinR] = q3(rk); turns[P.footR] = q3(ra);
    // Each arm goes with the other leg: hand to the chin in front, elbow high behind, and it opens as it goes back.
    const swing = w * 0.95 * big;
    set(P.armL, P.foreL, arm(1, 1.34, 0.12 + swing, 1.65 - swing * 0.3));
    set(P.armR, P.foreR, arm(-1, 1.34, 0.12 - swing, 1.65 + swing * 0.3));
    const pump = Math.sin(t * 7);
    if (s.way === 1) { set(P.armL, P.foreL, arm(1, 0.12 + w * 0.12, 0.1, 0.15)); set(P.armR, P.foreR, arm(-1, 0.12 - w * 0.12, 0.1, 0.15)); }
    if (s.way === 2) set(P.armR, P.foreR, arm(-1, -1.15 + pump * 0.22, -0.1, 0.5 + pump * 0.3));
    if (s.way === 4) { set(P.armL, P.foreL, arm(1, -0.75, -0.5, 0.08)); turns[P.head] = q3(-0.45, 0.5); }
    // Both feet are off the grass twice in every stride.
    air = 0.075 * big * Math.max(0, Math.sin(turn * 4 * Math.PI - 0.9));
  } else {
    // Weight shifting from foot to foot, so nobody stands like a statue.
    const sway = Math.sin(t * 1.9) * 0.03;
    const wild = s.pose === "cheer" || s.pose === "clap";
    const hop = wild ? Math.max(0, Math.sin(t * 6.4)) : 0;
    const bend = wild ? 0.34 * (1 - hop) : 0.1;
    turns[P.pelvis] = q3(0.03 + bend * 0.2, 0, sway);
    turns[P.chest] = q3(bend * 0.2, Math.sin(t * 1.1) * 0.06, -sway);
    turns[P.head] = q3(-bend * 0.3, Math.sin(t * 0.8) * 0.22);
    turns[P.thighL] = q3(-bend, 0, 0.09 - sway);
    turns[P.thighR] = q3(-bend, 0, -0.09 - sway);
    turns[P.shinL] = turns[P.shinR] = q3(bend * 2);
    turns[P.footL] = turns[P.footR] = q3(-bend);
    air = hop * (s.pose === "cheer" ? 0.2 : 0.09);
    if (s.pose === "stand") {
      set(P.armL, P.foreL, arm(1, 1.32, 0.05, 0.35));
      set(P.armR, P.foreR, arm(-1, 1.32, 0.05, 0.35));
    } else if (s.pose === "clap") {
      const c = 0.5 + 0.5 * Math.sin(t * 9);
      set(P.armL, P.foreL, arm(1, 1.05, -0.95, 1.05 + c * 0.55));
      set(P.armR, P.foreR, arm(-1, 1.05, -0.95, 1.05 + c * 0.55));
    } else if (s.pose === "cheer") {
      // One fist up, or both.
      const both = Math.sin(t * 0.7) > -0.2;
      set(P.armL, P.foreL, arm(1, -1.05 + Math.sin(t * 6.4) * 0.16, -0.12, 0.35));
      set(P.armR, P.foreR, both ? arm(-1, -1.05 + Math.sin(t * 6.4 + 1) * 0.16, -0.12, 0.35) : arm(-1, 1.1, -0.2, 1.5));
    } else if (s.pose === "lift") {
      // Both hands over his head, holding something.
      const up = smooth(clamp(t / 1.2, 0, 1));
      set(P.armL, P.foreL, arm(1, mix(1.0, -1.4, up), mix(-0.9, -0.42, up), mix(0.9, 0.12, up)));
      set(P.armR, P.foreR, arm(-1, mix(1.0, -1.4, up), mix(-0.9, -0.42, up), mix(0.9, 0.12, up)));
      turns[P.head] = q3(-0.35 * up);
    } else if (s.pose === "point") {
      // At the camera, twice, and he means it.
      const jab = smooth(clamp(t / 0.35, 0, 1)) * (1 - 0.22 * Math.max(0, Math.sin(t * 7.2)) * (t < 1.7 ? 1 : 0.2));
      set(P.armR, P.foreR, arm(-1, mix(1.3, 0.2, jab), mix(0, -1.38, jab), mix(0.6, 0.12, jab)));
      set(P.armL, P.foreL, arm(1, 1.05, 0.25, 1.5));
      turns[P.chest] = q3(0.1, 0.2 * jab); turns[P.head] = q3(0.02, -0.14 * jab, 0.05);
    } else if (s.pose === "wings") {
      // Arms wide, chest out, one knee and then the other.
      const w = t * 3.1, k = Math.sin(w), open = smooth(clamp(t / 0.4, 0, 1));
      turns[P.pelvis] = q3(-0.1, k * 0.12, k * 0.07); turns[P.chest] = q3(-0.2, -k * 0.16, -k * 0.1); turns[P.head] = q3(-0.12, k * 0.2);
      turns[P.thighL] = q3(-0.12 - Math.max(0, k) * 0.95, 0, 0.16); turns[P.shinL] = q3(0.2 + Math.max(0, k) * 1.25); turns[P.footL] = q3(-0.08);
      turns[P.thighR] = q3(-0.12 - Math.max(0, -k) * 0.95, 0, -0.16); turns[P.shinR] = q3(0.2 + Math.max(0, -k) * 1.25); turns[P.footR] = q3(-0.08);
      set(P.armL, P.foreL, arm(1, mix(1.3, 0.42, open) - k * 0.14, 0.18, 0.3)); set(P.armR, P.foreR, arm(-1, mix(1.3, 0.42, open) + k * 0.14, 0.18, 0.3));
    } else if (s.pose === "fold") {
      // Arms folded, chin up, going nowhere.
      set(P.armL, P.foreL, reach(1, [0.34, -0.8, 0.5], [-0.9, 0.06, 0.42])); set(P.armR, P.foreR, reach(-1, [-0.34, -0.72, 0.62], [0.9, 0.2, 0.36]));
      turns[P.chest] = q3(-0.07, Math.sin(t * 0.9) * 0.05); turns[P.head] = q3(-0.1 + 0.07 * Math.sin(t * 1.4), 0.12);
    } else if (s.pose === "flex") {
      // Both arms up at the shoulder, fists by his ears.
      const up = smooth(clamp(t / 0.45, 0, 1)), pump = 0.14 * Math.sin(t * 6.2);
      turns[P.armL] = q3(0.12, 0, mix(-1.3, 0.12, up)); turns[P.foreL] = q3(0, 0, (1.75 + pump) * up); turns[P.armR] = q3(0.12, 0, -mix(-1.3, 0.12, up)); turns[P.foreR] = q3(0, 0, -(1.75 + pump) * up);
      turns[P.chest] = q3(-0.12 + pump * 0.4); turns[P.head] = q3(0.06, Math.sin(t * 2.1) * 0.35);
    } else if (s.pose === "stomp") {
      // Down low and swaying, talking to somebody.
      const w = Math.sin(t * 5.2);
      turns[P.pelvis] = q3(0.32, w * 0.12, w * 0.08); turns[P.chest] = q3(0.18, -w * 0.18); turns[P.head] = q3(-0.46, w * 0.12);
      turns[P.thighL] = q3(-0.72, 0, 0.26); turns[P.thighR] = q3(-0.72, 0, -0.26); turns[P.shinL] = turns[P.shinR] = q3(0.8); turns[P.footL] = turns[P.footR] = q3(-0.4);
      set(P.armL, P.foreL, arm(1, 0.95, -0.35 + w * 0.22, 1.25)); set(P.armR, P.foreR, arm(-1, 0.95, -0.35 - w * 0.22, 1.25));
      air = 0;
    } else if (s.pose === "toss") {
      // The ball goes from one hand to the other and back, and he never looks at it.
      const w = Math.sin(t * 3.4);
      set(P.armL, P.foreL, reach(1, [0.3, -0.86, 0.3], [-0.12 - 0.1 * w, 0.05 + 0.22 * Math.max(0, w), 0.9])); set(P.armR, P.foreR, reach(-1, [-0.3, -0.86, 0.3], [0.12 - 0.1 * w, 0.05 + 0.22 * Math.max(0, -w), 0.9]));
      turns[P.chest] = q3(-0.04, w * 0.08); turns[P.head] = q3(-0.08, 0.06 * Math.sin(t));
    } else if (s.pose === "reach") {
      // Off the ground for one he has no business catching, with one hand.
      const up = smooth(clamp(t / 0.5, 0, 1)), hang = Math.sin(clamp(t / 1.7, 0, 1) * Math.PI);
      set(P.armR, P.foreR, reach(-1, [mix(-0.5, -0.42, up), mix(-0.8, 0.9, up), 0.12], [-0.1, mix(-0.6, 1, up), 0.1])); set(P.armL, P.foreL, reach(1, [0.85, mix(-0.7, 0.05, up), -0.1], [0.75, 0.35, 0.3]));
      turns[P.pelvis] = q3(-0.12, 0.2, 0.14 * hang); turns[P.chest] = q3(-0.16, 0.12, 0.16 * hang); turns[P.head] = q3(-0.5 * up, 0, 0.1);
      turns[P.thighL] = q3(-0.95 * hang, 0, 0.12); turns[P.shinL] = q3(1.35 * hang); turns[P.thighR] = q3(0.28 * hang, 0, -0.08); turns[P.shinR] = q3(0.5 * hang); air = 0.62 * hang;
    } else if (s.pose === "call") {
      // Hands round his mouth to change the play, then one finger along the line.
      const send = smooth(clamp((t - 0.9) / 0.3, 0, 1));
      set(P.armL, P.foreL, reach(1, [0.62, mix(-0.25, -0.8, send), 0.6], [mix(-0.5, -0.1, send), mix(0.72, 0.1, send), mix(0.35, 0.9, send)])); set(P.armR, P.foreR, reach(-1, [mix(-0.62, -0.9, send), mix(-0.25, 0.1, send), mix(0.6, 0.42, send)], [mix(0.5, -0.9, send), mix(0.72, 0.16, send), mix(0.35, 0.4, send)]));
      turns[P.chest] = q3(0.12, -0.3 * send); turns[P.head] = q3(-0.05, -0.55 * send);
    } else {
      // The coin leaves his thumb.
      const flick = smooth(clamp((t - 0.9) / 0.25, 0, 1)) * (1 - smooth(clamp((t - 1.7) / 0.7, 0, 1)));
      set(P.armL, P.foreL, arm(1, 1.32, 0.05, 0.35));
      set(P.armR, P.foreR, arm(-1, 1.2, mix(-0.35, -1.1, flick), mix(1.35, 0.7, flick)));
      turns[P.head] = q3(mix(0.12, -0.7, flick));
    }
  }
  return { turns, air };
}

/** Writes one man's parts: place and turn of each, ready for `PlayerView.pose`. */
export function writePose(out: Float32Array, s: Stand, k: number, offset = 0) {
  const { turns, air } = poseTurns(s);
  const at: V3[] = [], face: Quat[] = [];
  // The rig faces the far sideline at rest; a heading of 0 faces down the field.
  const root = qAxis(Y, Math.PI / 2 - s.yaw);
  let low = 9;
  for (let i = 0; i < BASE_COUNT; i++) {
    const p = PARENT[i];
    face[i] = p < 0 ? qMul(root, turns[i]) : qMul(face[p], turns[i]);
    const joint = p < 0 ? ([0, 0, 0] as V3) : add(at[p], qRot(face[p], scale(sub(PIVOT[i], CENTRE[p]), k)));
    at[i] = p < 0 ? joint : add(joint, qRot(face[i], scale(sub(CENTRE[i], PIVOT[i]), k)));
    if (i === P.footL || i === P.footR) low = Math.min(low, at[i][1]);
  }
  const lift = (s.y ?? 0) + air + 0.05 * k - low;
  for (let i = 0; i < BASE_COUNT; i++) out.set([at[i][0] + s.x, at[i][1] + lift, at[i][2] + s.z, ...face[i]], offset + i * 7);
  complete(out, k, offset);
}
/** The point between a man's palms, from what `writePose` wrote. */
export function hands(out: Float32Array, k: number, offset = 0): V3 {
  const palm = (part: number, side: 1 | -1): V3 => {
    const o = offset + part * 7;
    return add([out[o], out[o + 1], out[o + 2]], qRot([out[o + 3], out[o + 4], out[o + 5], out[o + 6]], [side * 0.17 * k, 0, 0]));
  };
  return scale(add(palm(P.foreL, 1), palm(P.foreR, -1)), 0.5);
}

// ---------------------------------------------------------------------------
// Places

/** Out of the tunnel, then on a slant that keeps clear of the goalpost. `s` metres along, `w` to the side. */
const SLANT = 0.5;
export function lane(mouth: V3, s: number, w: number): { x: number; z: number; yaw: number } {
  if (s < 1) return { x: mouth[0] + s, z: mouth[2] + w * 0.42, yaw: 0 };
  const u = smooth(clamp((s - 1) / 3, 0, 1));
  const yaw = SLANT * u;
  const along = s - 1;
  return { x: mouth[0] + 1 + Math.cos(SLANT * Math.min(1, 0.4 + 0.6 * u)) * along - Math.sin(yaw) * w, z: mouth[2] + Math.sin(yaw) * along + Math.cos(yaw) * w * (0.42 + 0.58 * u), yaw };
}
const RUN = 6.6;
const SLOT = 1.2;
/** Half the width of the path between the two lines of men. */
const WIDE = 2.5;

/** The charge out of the tunnel starts slowly, as a camera would show it, and then the world catches up. */
const slowly = (t: number) => (t < 0 ? t : t < 1.5 ? t * 0.42 : t < 2.1 ? 0.63 + (t - 1.5) * (0.42 + ((t - 1.5) / 0.6) * 0.29) : 0.63 + 0.426 + (t - 2.1));
/** Where they all meet at the end, how far down the way. */
const MEET = 25;
/** Where each man is during a walkout. The first `stars` wait in the tunnel for their names; the rest line the way. */
export const meeting = (mouth: V3) => { const p = lane(mouth, MEET, 0); return { x: p.x, z: p.z }; };
export function walkoutAt(mouth: V3, i: number, stars: number, t: number, entrance: Entrance = "lines"): Stand {
  const last = BURST + stars * STAR, way = [0, 0, 2, 0, 1, 0, 3, 4][(i * 5 + 3) % 8];
  // At the end everybody who is out there runs to one spot, and they jump on each other.
  const meet = (from: number, w: number, u: number, k: number): Stand => {
    const o = k * 2.39996, r = 0.75 + 0.62 * Math.sqrt(k), hub = lane(mouth, MEET, 0), a = lane(mouth, from, w), to = { x: hub.x + Math.cos(o) * r, z: hub.z + Math.sin(o) * r };
    const dx = to.x - a.x, dz = to.z - a.z, d = Math.hypot(dx, dz), go = Math.max(0, u) * RUN, on = Math.min(1, go / Math.max(0.1, d)), look = Math.atan2(hub.z - to.z, hub.x - to.x);
    if (on < 1) return { x: a.x + dx * on, z: a.z + dz * on, yaw: u <= 0 ? a.yaw : Math.atan2(dz, dx), pose: u <= 0 ? "cheer" : "run", way, t: Math.max(0, u) + k * 0.13, speed: RUN };
    return { x: to.x, z: to.z, yaw: look, pose: "cheer", t: t + (k % 4) * 0.06 };
  };
  if (i < stars) {
    const from = BURST + i * STAR + 0.1, go = t - from;
    if (t > last) return meet(-3.5 + (last - from) * RUN * 0.82, (i % 2 ? 1 : -1) * 1.4 * smooth(clamp((-3.5 + (last - from) * RUN * 0.82 - 12) / 14, 0, 1)), t - last, i);
    const s = go < 0 ? -9 : -3.5 + go * RUN * 0.82;
    // Past the line he keeps running and spreads out with the others.
    const w = (i % 2 ? 1 : -1) * 1.4 * smooth(clamp((s - 12) / 14, 0, 1));
    return { ...lane(mouth, s, w), pose: "run", t: Math.max(0, go), speed: RUN * 0.82, way: go > 0.9 ? [2, 1, 4, 3][i % 4] : 0 };
  }
  const j = i - stars, side = j % 2 ? 1 : -1, row = Math.floor(j / 2);
  // Before anything happens they stand packed in the dark behind the first of them, jumping.
  const pack = -0.4 - row * 0.8 - (side > 0 ? 0.3 : 0);
  if (t < HOLD) {
    const p = lane(mouth, pack, side * (row ? 0.75 : 0.5));
    return { ...p, pose: j < 2 ? "stomp" : "cheer", t: t + (j % 3) * 0.09 };
  }
  const out = slowly(t - HOLD);
  // Where each entrance puts him, how fast he gets there, and when he sets off. The middle is always left open for the names.
  const round = (row / 10) * Math.PI;
  const [slot, far, pace, wait] =
    entrance === "wedge" ? [12.4 - row * 0.95, 1.5 + row * 0.42, RUN, row * 0.05]
    : entrance === "circle" ? [8.6 - Math.cos(round) * 4.4, 1.6 + Math.sin(round) * 2.4, RUN, row * 0.05]
    : entrance === "march" ? [4.2 + (9 - Math.min(9, row)) * SLOT, WIDE, 4.6, 0]
    : entrance === "storm" ? [13.2 - row * 1.05, 1.5 + ((j * 7) % 5) * 0.55, RUN * 1.12, ((j * 5) % 7) * 0.03]
    : [4.2 + (9 - Math.min(9, row)) * SLOT, WIDE, RUN, row * 0.04];
  const go = out - wait, s = Math.min(slot, pack + Math.max(0, go) * pace);
  if (t > last) return meet(slot, side * far, t - last - 0.08 * (row % 5), i);
  const p = lane(mouth, s, side * mix(row ? 0.75 : 0.5, far, smooth(clamp((s - 1) / 5, 0, 1))));
  return s < slot ? { ...p, pose: "run", t: Math.max(0, go) + j * 0.21, speed: pace, way: s > 1.5 ? way : 0 } : { ...p, yaw: p.yaw - side * 1.35, pose: row % 3 === 1 || entrance === "storm" || (entrance === "circle" && row % 2) ? "cheer" : "clap", t: t + j * 1.7 };
}

/** Three captains a side, face to face. The home captain nearest the middle has the coin. */
export function coinAt(side: 0 | 1, i: number, winner: 0 | 1, t: number): Stand {
  const home = side === 0;
  const x = FIELD.midX + (home ? -1 : 1) * 1.55, z = FIELD.midZ + [0, -1.05, 1.05][i % 3];
  const won = t > LANDS + 0.9 && side === winner;
  return { x: x + (home ? -1 : 1) * (i % 3 ? 0.35 : 0), z, yaw: home ? 0 : Math.PI, pose: home && i === 0 && t < LANDS ? "flip" : won ? "clap" : "stand", t: home && i === 0 && !won ? t : t + i * 2.3 + side };
}
const TOSS = 1.05;
/** When the coin is lying on the grass. */
export const LANDS = 3;
export function coinPlace(t: number): { at: V3; spin: number } {
  const u = clamp((t - TOSS) / (LANDS - TOSS), 0, 1);
  const x = mix(FIELD.midX - 1.1, FIELD.midX + 0.1, u), z = FIELD.midZ + mix(-0.2, 0.1, u);
  // Up to about five metres, then a short hop on the turf.
  const y = u < 0.88 ? mix(1.25, 0.03, u / 0.88) + 4 * 3.7 * (u / 0.88) * (1 - u / 0.88) : 0.03 + Math.sin(((u - 0.88) / 0.12) * Math.PI) * 0.16;
  return { at: [x, y, z], spin: u >= 1 ? Math.PI * 12 : u * Math.PI * 12 };
}

export const STAGE = { x: FIELD.midX, z: FIELD.midZ, high: 0.55, wide: 7.6, deep: 4.2 } as const;
/** The trophy party: one man with the cup on the stage, some beside him, the rest on the grass around it. */
export function podiumAt(i: number, t: number): Stand {
  const { x, z, high } = STAGE;
  if (i === 0) return { x, y: high, z: z + 0.5, yaw: Math.PI / 2, pose: "lift", t: t - LIFT };
  if (i < 5) {
    const w = [-1.45, 1.45, -2.65, 2.65][i - 1];
    return { x: x + w, y: high, z: z - 0.15 - Math.abs(w) * 0.1, yaw: Math.PI / 2 - w * 0.12, pose: t > LIFT + 0.5 ? "cheer" : "clap", t: t + i * 1.9 };
  }
  // A horseshoe that leaves the front open for the camera.
  const n = i - 5, side = n % 2 ? 1 : -1, row = Math.floor(n / 2);
  const a = 0.62 + row * 0.27;
  return { x: x + side * Math.cos(a - 0.6) * 5.6, z: z + 3.2 - row * 1.15, yaw: side > 0 ? Math.PI * 0.86 : Math.PI * 0.14, pose: n % 3 ? "cheer" : "clap", t: t + i * 1.3 };
}
/** The cup goes up. */
export const LIFT = 2.6;

// ---------------------------------------------------------------------------
// Cameras

const ease = (a: number, b: number, t: number) => smooth(clamp((t - a) / (b - a), 0, 1));
const V = (x: number, y: number, z: number): V3 => [x, y, z];

/** Where the men stand who have come out to see the tradition: a loose arc behind it, facing the crowd's side. */
export function traditionAt(mouth: V3, at: V3, i: number, t: number): Stand {
  const u = (i % 8) / 7 - 0.5;
  const back = i >= 8 ? 1.3 : 0;
  return { x: mouth[0] + at[0] - 1.9 - back + Math.abs(u) * 1.3, z: mouth[2] + at[2] + u * 6.4 + (back ? 0.4 : 0), yaw: -u * 0.5, pose: (i + Math.floor(t / 2)) % 3 ? "cheer" : "clap", t: t + i * 1.37 };
}

export function ceremonyShot(c: Pick<ShowCue, "kind" | "stars" | "round">, t: number, mouth: V3, aspect: number, prop?: { at: V3; back: number }): Shot {
  const tall = aspect < 0.8;
  const open = tall ? 1.32 : 1;
  const [mx, , mz] = mouth;
  const { x, z } = STAGE;
  if (c.kind === "walkout") {
    const beat = walkoutBeat(t, c.stars);
    if (t < HOLD) {
      // Outside in the light, creeping toward the dark they are jumping in.
      const u = ease(0, HOLD, t), e = lane(mouth, mix(7.5, 4.2, u), 0.35);
      return { eye: V(e.x, mix(0.9, 1.35, u), e.z), target: V(mx - 1.2, 1.45, mz), fov: 40 * open };
    }
    if (beat < 0) {
      // They come past on both sides of the lens, slowly, and it swings round after them.
      const u = ease(HOLD, BURST, t), back = ease(HOLD + 0.2, BURST - 0.5, t), e = lane(mouth, mix(4.4, 16.5, back), mix(0.2, -0.2, u));
      return { eye: V(e.x, mix(0.55, 1.5, u), e.z), target: V(mx + mix(0.4, 5.5, u), mix(1.35, 1, u), mz + mix(0, 1.6, u)), fov: mix(46, 38, u) * open };
    }
    if (beat < c.stars) {
      const man = walkoutAt(mouth, beat, c.stars, t);
      const u = (t - BURST - beat * STAR) / STAR, s = Math.max(0, man.x - mx), aim = V(Math.max(man.x, mx - 0.5), 1.35, man.z), hand = beat % 2 ? -1 : 1;
      const from = (turn: number, away: number, high: number): Shot => ({ eye: V(aim[0] + Math.cos(man.yaw + turn) * away, high, aim[2] + Math.sin(man.yaw + turn) * away), target: V(aim[0], 1.15, aim[2]), fov: 34 * open });
      // Three ways to look at a man: backing away in front of him, running along beside him, and low from ahead as he goes by and is gone into the light.
      if (beat % 3 === 1 && !tall) return from(hand * mix(0.55, 1.25, ease(0.1, 1, u)), mix(3.5, 3, u), 1.05 + s * 0.02);
      if (beat % 3 === 2 && !tall) return from(hand * mix(0.2, 2.5, ease(0.45, 1, u)), mix(3.6, 3.1, ease(0, 0.6, u)), mix(0.5, 1.5, ease(0.4, 1, u)));
      return from(hand * 0.13, mix(6, 3.9, ease(0.1, 1, u)), 1.05 + s * 0.012);
    }
    // Down among them as they meet, then up and round over the whole team with the stands behind.
    const u = ease(0, POUR, t - BURST - c.stars * STAR), hub = lane(mouth, MEET, 0), a = mix(0.35, 1.75, u), far = mix(9.5, 13.5, u) * (tall ? 1.3 : 1);
    return { eye: V(hub.x + Math.cos(a) * far, mix(1.1, 7.5, ease(0.25, 1, u)), hub.z + Math.sin(a) * far), target: V(hub.x, mix(1.5, 0.9, u), hub.z), fov: 42 * open };
  }
  if (c.kind === "tradition") {
    const at = prop?.at ?? [0.9, 2.4, 0];
    const u = ease(0, LENGTH.tradition, t), a = mix(-0.55, 0.38, u), r = (prop?.back ?? 10) * mix(1.12, 0.82, ease(0, 4, t)) * (tall ? 1.25 : 1);
    const px = mouth[0] + at[0], pz = mouth[2] + at[2];
    return { eye: V(px + Math.cos(a) * r, mix(0.8, 2, u), pz + Math.sin(a) * r), target: V(px, at[1] + 0.3, pz), fov: 42 * open };
  }
  if (c.kind === "coin") {
    // Both sets of captains fit across a phone only from further back.
    const wide = tall ? 1.55 : 1;
    if (t < LANDS - 0.55) {
      const u = ease(0, LANDS, t), p = coinPlace(t).at;
      const a = mix(1.15, 1.5, u);
      return { eye: V(x + Math.cos(a) * 6.2 * wide, 1.2, z + Math.sin(a) * 6.2 * wide), target: V(x, mix(1.35, Math.max(1.5, p[1] * 0.62), ease(TOSS - 0.2, TOSS + 0.5, t)), z), fov: 40 * open };
    }
    const u = ease(LANDS - 0.55, LANDS + 0.5, t);
    if (t < LANDS + 1.05) return { eye: V(x + 0.75, mix(1.9, 0.62, u), z + mix(1.2, 0.72, u)), target: V(x + 0.1, 0.03, z + 0.1), fov: 34 };
    const w = ease(LANDS + 1.05, LENGTH.coin, t);
    return { eye: V(x + mix(1.2, 0.4, w), 1.5, z + mix(6.6, 7.4, w) * wide), target: V(x, 1.15, z), fov: 36 * open };
  }
  if (c.kind === "halfshow") {
    const u = ease(0, LENGTH.halfshow, t), a = mix(2.5, 0.9, u);
    const r = mix(44, 19, ease(0.4, 6, t));
    return { eye: V(x + Math.cos(a) * r, mix(20, 2.6, ease(0.3, 5.5, t)), z + Math.sin(a) * r * 0.8), target: V(x, mix(3, 6.4, ease(0.3, 5.5, t)), z), fov: 48 * open };
  }
  if (c.kind === "podium") {
    const u = ease(0, LENGTH.podium, t), a = mix(2.05, 1.2, u), near = ease(LIFT - 1.2, LIFT + 1.6, t);
    const r = mix(13, 6.4, near) + ease(LIFT + 3, LENGTH.podium, t) * 5.5;
    return { eye: V(x + Math.cos(a) * r, mix(3.4, 1.7, near) + ease(LIFT + 3, LENGTH.podium, t) * 2.2, z + 0.5 + Math.sin(a) * r), target: V(x, mix(1.1, 1.25, near), z), fov: 42 * open };
  }
  const u = ease(0, LENGTH.mvp, t), a = mix(1.95, 1.25, u);
  return { eye: V(x + Math.cos(a) * 4.1, 1.15, z + 0.5 + Math.sin(a) * 4.1), target: V(x, 1.75, z + 0.5), fov: 40 * open };
}
