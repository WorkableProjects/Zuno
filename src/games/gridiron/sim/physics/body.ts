/**
 * One player: 22 jointed bodies that match the visible rig bone for bone, driven by joint muscles.
 *
 * Standing and running use a balance force at the hips, and it has a budget. Hits, lean and tacklers hanging on him use
 * the budget up; when it runs out he falls as a free body, and nothing can put him back on his feet.
 */
import {
  add, acos, atan2, clamp, cos, cross, dot, len, lerp3, mix, norm, perp, PI, qAxis, qBasis, QI, qInv, qMul, qRot, qSlerp, qVec, scale, sin, smooth, sub, turn, twoBone,
  type Quat, type V3,
} from "../math";
import { DT, GRAVITY, INCH, LB } from "./units";
import type { EffectKey } from "../abilities/types";
import type { ShapeSpec, World } from "./world";

export const PARTS = ["pelvis", "spine", "chest", "head", "armL", "foreL", "armR", "foreR", "thighL", "shinL", "footL", "thighR", "shinR", "footR",
  "spineLow", "neck", "collarL", "collarR", "handL", "handR", "toeL", "toeR"] as const;
export const P = { pelvis: 0, spine: 1, chest: 2, head: 3, armL: 4, foreL: 5, armR: 6, foreR: 7, thighL: 8, shinL: 9, footL: 10, thighR: 11, shinR: 12, footR: 13,
  spineLow: 14, neck: 15, collarL: 16, collarR: 17, handL: 18, handR: 19, toeL: 20, toeR: 21 } as const;
export const PART_COUNT = PARTS.length;
/** The first fourteen are the ones a pose is made of. The rest sit between them or at their ends, and `complete` puts them there. */
export const BASE_COUNT = 14;

/** Rig measurements in metres for a player this tall; everything scales from it. */
export const RIG_HEIGHT = 1.77;
/** What each part hangs from. */
const PARENT: number[] = [-1, P.spineLow, P.spine, P.neck, P.collarL, P.armL, P.collarR, P.armR, P.pelvis, P.thighL, P.shinL, P.pelvis, P.thighR, P.shinR, P.pelvis, P.chest, P.chest, P.chest, P.foreL, P.foreR, P.footL, P.footR];
/** What each of the first fourteen hangs from when only those are posed. */
export const BASE_PARENT = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12];
/** Where each part meets its parent, in the starting pose (arms out, facing +z). */
export const PIVOT: V3[] = [
  [0, 0.95, 0], [0, 1.09, 0], [0, 1.228, 0], [0, 1.5, 0],
  [0.207, 1.343, 0], [0.462, 1.343, 0], [-0.207, 1.343, 0], [-0.462, 1.343, 0],
  [0.104, 0.9, 0], [0.104, 0.47, 0], [0.104, 0.09, 0], [-0.104, 0.9, 0], [-0.104, 0.47, 0], [-0.104, 0.09, 0],
  [0, 1.01, 0], [0, 1.44, 0], [0.05, 1.343, 0], [-0.05, 1.343, 0], [0.687, 1.343, 0], [-0.687, 1.343, 0], [0.104, 0.045, 0.105], [-0.104, 0.045, 0.105],
];
export const CENTRE: V3[] = [
  [0, 0.95, 0], [0, 1.13, 0], [0, 1.33, 0], [0, 1.6, 0.01],
  [0.335, 1.343, 0], [0.6, 1.343, 0], [-0.335, 1.343, 0], [-0.6, 1.343, 0],
  [0.104, 0.685, 0], [0.104, 0.28, 0], [0.104, 0.045, 0.02], [-0.104, 0.685, 0], [-0.104, 0.28, 0], [-0.104, 0.045, 0.02],
  [0, 1.05, 0], [0, 1.47, 0], [0.13, 1.343, 0], [-0.13, 1.343, 0], [0.74, 1.343, 0], [-0.74, 1.343, 0], [0.104, 0.04, 0.145], [-0.104, 0.04, 0.145],
];
const SHARE = [0.14, 0.13, 0.22, 0.075, 0.029, 0.017, 0.029, 0.017, 0.1, 0.042, 0.009, 0.1, 0.042, 0.009, 0.006, 0.004, 0.006, 0.006, 0.006, 0.006, 0.003, 0.003];
/** Inside him: nothing outside ever touches these. */
const INNER = new Set<number>([P.spineLow, P.neck, P.collarL, P.collarR]);
export const LEGS = new Set<number>([P.thighL, P.shinL, P.footL, P.toeL, P.thighR, P.shinR, P.footR, P.toeR]);
const ARMS = new Set<number>([P.armL, P.foreL, P.handL, P.armR, P.foreR, P.handR]);
/** Halfway up his back and his neck: they get their share from the part above. */
const BETWEEN = new Set<number>([P.spineLow, P.neck]);
/**
 * A joint holds as firmly as the lighter of the two parts it joins is hard to turn. A collarbone or a neck weighs little but sits
 * in the middle of him, so it is as hard to turn as what it is part of; else whatever hangs from it would sag.
 */
const firm = (i: number, b: Build): V3 | undefined => { const own = ({ [P.spineLow]: 0.16, [P.neck]: 0.06, [P.collarL]: 0.4, [P.collarR]: 0.4, [P.handL]: 0.001, [P.handR]: 0.001, [P.toeL]: 0.004, [P.toeR]: 0.004 } as Record<number, number>)[i]; const n = own && own * (b.weightLb / 220); return n ? [n, n, n] : undefined; };
export const FEET: number[] = [P.footL, P.footR, P.toeL, P.toeR];
const LEFT = new Set<number>([P.armL, P.foreL, P.handL, P.collarL, P.thighL, P.shinL, P.footL, P.toeL]);
const THIGH = 0.43;
const SHIN = 0.38;
const UPPER = 0.255;
/** Pads and helmet, kg. */
export const PADS = 6;
const FORE = 0.29;

export interface Build {
  heightIn: number;
  weightLb: number;
  /** 0 to 1. The proof uses these three; later phases map real ratings onto them. */
  speed: number;
  strength: number;
  agility: number;
  /** Ability multipliers on physical numbers. Missing means 1. */
  fx?: Partial<Record<EffectKey, number>>;
}

/** How much of a plant is left to a man who only follows. */
const FOLLOW = 0.4;
export interface Intent {
  /** He goes where somebody else goes: he cannot plant for a cut he has not seen yet. */
  follow?: boolean;
  /** Wanted ground velocity, m/s: x down the field, z across it. */
  vel: [number, number];
  /** Heading to face, radians. Left out, he faces where he is going. */
  face?: number;
  /** 0 upright, 1 as low as he can still drive from. */
  crouch?: number;
  /** Extra forward lean, radians. */
  lean?: number;
  /** World points for the hands. */
  handL?: V3;
  handR?: V3;
  /** How fast those points are moving, so they stay right between decisions. */
  handVel?: V3;
  /** Arm pose when the hands have no target. */
  arms?: "run" | "carry" | "cock" | "follow" | "pump" | "ready" | "stance";
  /** A kick in progress, 0 with the leg drawn back to 1 at the top of the follow-through. The ball leaves at `STRIKE`. */
  kick?: number;
  /** A throw in progress, 0 with the ball at his chest to 1 with the arm across his body. The ball leaves at `RELEASE`. */
  throw?: number;
  /** World point he is watching. His head turns to it as far as a neck can. */
  look?: V3;
  /** Leave his feet to get there. He cannot take it back. */
  dive?: boolean;
  /** Go down feet first. He cannot take that back either. */
  slide?: boolean;
  /** Take off at this many m/s. In the air he can neither steer nor push. */
  jump?: number;
  /** How much he put into a dive, 0 to 1 on top of an ordinary one. */
  power?: number;
  /** Knees up while he is off the ground. */
  tuck?: boolean;
  /** Turn on the spot at this rate, radians a second, instead of facing anywhere. */
  spin?: number;
  /** Get back up when he can. */
  rise?: boolean;
}

/** The point of a throw where the ball leaves the hand. */
export const RELEASE = 0.58;
/** The point of a kick where the foot meets the ball. */
export const STRIKE = 0.46;
/** Seconds from the grass back to his feet. */
const RISE = 1.05;
/** A hit this far past what knocks him down leaves him loose for a moment. Nearly every fall is a controlled one. */
const FLATTENED = 2.6;

/** How much bigger than the rig he is. */
export const scaleOf = (b: Build) => (b.heightIn * INCH) / RIG_HEIGHT;
/** How much thicker, given his mass in pads. */
export const girthOf = (b: Build, mass: number) => clamp(Math.sqrt((mass / 100) * (1.85 / (scaleOf(b) * RIG_HEIGHT))), 0.85, 1.3);

/** 0 for a lean man, 1 for the heaviest there are, by weight for height. */
export const heftOf = (b: Pick<Build, "heightIn" | "weightLb">) => clamp(((b.weightLb * 703) / (b.heightIn * b.heightIn) - 27) / 15, 0, 1);

export function partShapes(b: Build): ShapeSpec[] {
  const k = scaleOf(b);
  const girth = girthOf(b, b.weightLb * LB + PADS);
  // The middle carries the extra weight of a heavy man, so he takes up the room he should in a pile.
  const belly = 1 + 0.32 * heftOf(b);
  const cap = (half: number, radius: number, along: "x" | "y"): ShapeSpec => ({ kind: "capsule", half: half * k, radius: radius * girth * k, along });
  const foot: ShapeSpec = { kind: "box", half: [0.045 * k, 0.045 * k, 0.095 * k], round: 0.02 };
  const toe: ShapeSpec = { kind: "box", half: [0.043 * k, 0.03 * k, 0.04 * k], round: 0.015 };
  const hand: ShapeSpec = { kind: "sphere", radius: 0.048 * k };
  return [
    cap(0.06, 0.12 * mix(1, belly, 0.4), "x"), cap(0.05, 0.12 * belly, "x"),
    { kind: "box", half: [0.2 * k * girth, 0.12 * k, 0.12 * k * girth], round: 0.05 },
    { kind: "sphere", radius: 0.15 },
    cap(0.08, 0.05, "x"), cap(0.09, 0.042, "x"), cap(0.08, 0.05, "x"), cap(0.09, 0.042, "x"),
    cap(0.13, 0.08, "y"), cap(0.13, 0.055, "y"), foot, cap(0.13, 0.08, "y"), cap(0.13, 0.055, "y"), foot,
    cap(0.05, 0.11 * belly, "x"), cap(0.02, 0.055, "y"), cap(0.04, 0.045, "x"), cap(0.04, 0.045, "x"), hand, hand, toe, toe,
  ];
}

const vy0 = (v: V3) => Math.max(0, v[1]);
/** An upper arm and forearm pointing along `d` and `d2`, the elbow folding the way elbows do. */
export const armFrames = (s: number, d: V3, d2: V3, flex = perp(d, d2)): [Quat, Quat] => {
  const frame = (dir: V3, fl: V3): Quat => {
    const z = perp(dir, fl);
    const x = scale(dir, s);
    return qBasis(x, cross(z, x), z);
  };
  return [frame(d, flex), frame(d2, cross(cross(d, flex), d2))];
};
const V3S = (x: number, y: number, z: number): V3 => norm([x, y, z]);
/**
 * The arms of a right-handed throw, at the points of the motion: ball up by the ear with the front hand out at the target;
 * elbow up and the forearm laid back; the ball gone, arm high and long; down across the body to the other hip.
 * Upper arm and forearm, for the throwing arm and then the front one, in the chest's frame.
 */
const THROW: Array<{ at: number; arm: [V3, V3]; front: [V3, V3]; twist: number }> = [
  { at: 0, arm: [V3S(-0.45, -0.85, 0.25), V3S(0.25, 0.25, 0.95)], front: [V3S(0.45, -0.85, 0.25), V3S(-0.25, 0.25, 0.95)], twist: 0 },
  { at: 0.22, arm: [V3S(-0.82, 0.05, -0.45), V3S(-0.1, 0.96, 0.05)], front: [V3S(0.8, -0.05, 0.55), V3S(0.35, 0.1, 0.92)], twist: -0.55 },
  { at: 0.42, arm: [V3S(-0.9, 0.3, 0.05), V3S(-0.3, 0.5, -0.8)], front: [V3S(0.85, -0.25, 0.2), V3S(0.3, 0.05, 0.95)], twist: -0.25 },
  { at: RELEASE, arm: [V3S(-0.52, 0.62, 0.58), V3S(-0.18, 0.8, 0.58)], front: [V3S(0.5, -0.8, -0.2), V3S(-0.2, 0.2, 0.95)], twist: 0.3 },
  { at: 0.74, arm: [V3S(-0.1, 0.05, 0.99), V3S(0.35, -0.35, 0.87)], front: [V3S(0.45, -0.85, -0.3), V3S(-0.3, 0.25, 0.9)], twist: 0.5 },
  { at: 1, arm: [V3S(0.12, -0.72, 0.68), V3S(0.72, -0.62, 0.3)], front: [V3S(0.45, -0.88, -0.2), V3S(-0.35, 0.2, 0.9)], twist: 0.35 },
];
function throwAt(u: number) {
  let k = 1;
  while (k < THROW.length - 1 && THROW[k].at < u) k++;
  const [a, b] = [THROW[k - 1], THROW[k]];
  const x = smooth(clamp((u - a.at) / (b.at - a.at), 0, 1));
  const lim = (p: [V3, V3], q: [V3, V3]): [V3, V3] => [norm(lerp3(p[0], q[0], x)), norm(lerp3(p[1], q[1], x))];
  return { arm: lim(a.arm, b.arm), front: lim(a.front, b.front), twist: mix(a.twist, b.twist, x) };
}
/** Resting arms in the chest's frame for a left arm: upper arm, then forearm. Face down, face up, and the other hand of each. */
const REST: V3[][] = [
  [[0.82, 0.3, 0.2], [0.1, 0.95, 0.3]], [[0.6, -0.75, 0.2], [0.35, -0.85, 0.4]],
  [[0.72, -0.6, -0.2], [-0.45, -0.55, 0.5]], [[0.85, -0.35, -0.25], [0.45, -0.85, 0.05]],
].map((pair) => pair.map((v) => norm(v as V3)));

const side = (part: number) => (LEFT.has(part) ? 1 : -1);
const Y3: V3 = [0, 1, 0], Z3: V3 = [0, 0, 1];
/** How a collarbone goes with the upper arm, both as seen from the chest: up a little when it lifts, forward when it reaches. */
export function collarOf(s: number, armInChest: Quat): Quat {
  const d = qRot(armInChest, [s, 0, 0]);
  return qMul(qAxis(Z3, s * 0.18 * Math.max(-0.6, d[1])), qAxis(Y3, -s * 0.22 * d[2]));
}
/**
 * Puts the parts a pose does not mention where they belong: the ones in the middle halfway between their neighbours, and hands and
 * toes on the end of what carries them. `ends` false leaves hands and toes alone.
 */
export function complete(d: Float32Array, k: number, offset = 0, ends = true) {
  const turn = (i: number): Quat => [d[offset + i * 7 + 3], d[offset + i * 7 + 4], d[offset + i * 7 + 5], d[offset + i * 7 + 6]];
  const put = (i: number, host: number, q: Quat) => {
    const h = turn(host), o = offset + host * 7, joint = qRot(h, scale(sub(PIVOT[i], CENTRE[host]), k)), arm = qRot(q, scale(sub(CENTRE[i], PIVOT[i]), k));
    for (let c = 0; c < 3; c++) d[offset + i * 7 + c] = d[o + c] + joint[c] + arm[c];
    for (let c = 0; c < 4; c++) d[offset + i * 7 + 3 + c] = q[c];
  };
  const chest = turn(P.chest);
  put(P.spineLow, P.pelvis, qSlerp(turn(P.pelvis), turn(P.spine), 0.5));
  put(P.neck, P.chest, qSlerp(chest, turn(P.head), 0.5));
  for (const [c, a] of [[P.collarL, P.armL], [P.collarR, P.armR]]) put(c, P.chest, qMul(chest, collarOf(side(c), qMul(qInv(chest), turn(a)))));
  if (!ends) return;
  put(P.handL, P.foreL, turn(P.foreL));
  put(P.handR, P.foreR, turn(P.foreR));
  // With the heel up the toes stay on the grass.
  for (const [e, host] of [[P.toeL, P.footL], [P.toeR, P.footR]]) {
    const q = turn(host), down = Math.max(0, -qRot(q, Z3)[1]), high = d[offset + host * 7 + 1] - 0.09 * down;
    put(e, host, qMul(q, qAxis([1, 0, 0], -Math.min(0.9, atan2(down, Math.sqrt(Math.max(0, 1 - down * down)))) * clamp((0.2 * k - high) / (0.06 * k), 0, 1))));
    d[offset + e * 7 + 1] = Math.max(d[offset + e * 7 + 1], 0.03 * k);
  }
}

export class PlayerBody {
  readonly parts: number[] = [];
  readonly mass: number;
  readonly k: number;
  readonly topSpeed: number;
  private readonly heft: number;
  private clock = 0;
  private joints: number[] = [];
  private shapes: ShapeSpec[] = [];
  private partMass: number[] = [];
  private inertia: number[] = [];
  private phase = 0;
  yaw: number;
  /** Speed change he has absorbed lately from other people, m/s. */
  shock = 0;
  /** How much of the balance force is available, 0 to 1. */
  balance = 1;
  private wobble = 0;
  /** How much of his movement is backward or sideways to the way he faces, 0 to 1. */
  private crab = 0;
  private crouch = 0;
  down = false;
  downAt = -1;
  /** Tacklers' hands on him; each takes away some footing. */
  burden = 0;
  /** Grass or turf, dry, wet or snowy: how much grip his cleats have. */
  surface = 1;
  /** Contact balance of a man running with the ball: how much more it takes to knock him off his feet. */
  steady = 1;
  /** 1 fresh, lower when tired. */
  wind = 1;
  private rising = -1;
  private clipped = -1;
  private diving = -1;
  private sliding = -1;
  /** When he took off, and how long that jump lasts. -1 with his feet under him. */
  private tookOff = -1;
  private hang = 0;
  /** Until when a huge hit leaves him loose. */
  private dazed = -1;
  /** The arm he carries the ball in, and whether it is on its way across, with both arms round it. */
  carries: "L" | "R" = "R";
  trading = false;
  /** What his arms were doing when he went down: tucking the ball, or wrapped around somebody. */
  private tucked = false;
  private wrapped = false;
  /** Where his head is turned, from his heading: sideways and down, radians. */
  private gaze: [number, number] = [0, 0];
  private expect: V3 | null = null;
  /** Where each foot stands on the grass, left and right, and the short step it may be taking: from where, and since when. */
  private stood: Array<{ x: number; z: number; fx: number; fz: number; since: number; down: boolean }> = [0, 1].map(() => ({ x: 0, z: 0, fx: 0, fz: 0, since: -1, down: false }));
  private toneNow = 1;
  com: V3 = [0, 0, 0];
  comVel: V3 = [0, 0, 0];

  constructor(private w: World, readonly id: number, readonly build: Build, at: [number, number], yaw: number) {
    this.k = scaleOf(build);
    this.mass = build.weightLb * LB + PADS;
    this.topSpeed = (6.4 + build.speed * 3.3) * (build.fx?.topSpeed ?? 1); // 9.7 m/s is 10.6 yards a second
    this.yaw = yaw;
    this.heft = heftOf(build);
    this.phase = (id * 0.37) % 1;
    const k = this.k;
    const shapes = (this.shapes = partShapes(build));
    const total = SHARE.reduce((a, b) => a + b, 0);
    const turned = qAxis([0, 1, 0], yaw);
    const put = (p: V3): V3 => add(qRot(turned, scale(p, k)), [at[0], 0.01, at[1]]);
    shapes.forEach((shape, i) => {
      const m = (this.mass * SHARE[i]) / total;
      this.partMass.push(m);
            this.parts.push(w.add({ shape, pos: put(CENTRE[i]), rot: turned, mass: m, inertia: firm(i, build), layer: INNER.has(i) ? "inner" : ARMS.has(i) ? "arm" : "body", owner: id, friction: FEET.includes(i) ? 0.05 : 0.55 }));
      // A rough solid-body figure is enough: it only sets how firmly the hips are steadied.
      const r = i === P.chest ? 0.2 : 0.14;
      this.inertia.push(m * r * r * k * k);
    });
    const muscle = (0.75 + 0.5 * build.strength) * (this.mass / 100);
    const Y: V3 = [0, 1, 0];
    const X: V3 = [1, 0, 0];
    const Z: V3 = [0, 0, 1];
    const link = (i: number, twistA: V3, twistB: V3, planeA: V3, planeB: V3, twist: [number, number], swing: [number, number], hz: number, torque: number, bends = false) => {
      const t = (v: V3) => qRot(turned, v);
      this.joints[i] = w.joint({ a: this.parts[PARENT[i]], b: this.parts[i], at: put(PIVOT[i]), twistA: t(twistA), twistB: t(twistB), planeA: t(planeA), planeB: t(planeB), twist, swing, hz, torque: torque * muscle, hinge: bends ? t(twistA) : undefined });
    };
    link(P.spineLow, Y, Y, X, X, [-0.3, 0.3], [0.35, 0.35], 14, 480);
    link(P.spine, Y, Y, X, X, [-0.3, 0.3], [0.35, 0.35], 14, 480);
    link(P.chest, Y, Y, X, X, [-0.5, 0.5], [0.5, 0.5], 12, 420);
    // A neck turns about eighty degrees, shared by its two ends.
    link(P.neck, Y, Y, X, X, [-0.7, 0.7], [0.4, 0.4], 12, 90);
    link(P.head, Y, Y, X, X, [-0.7, 0.7], [0.4, 0.4], 12, 90);
    for (const [arm, fore] of [[P.armL, P.foreL], [P.armR, P.foreR]]) {
      const s = side(arm);
      const mid = norm([0.6 * s, -0.55, 0.45]), collar = s > 0 ? P.collarL : P.collarR, hand = s > 0 ? P.handL : P.handR;
      link(collar, [s, 0, 0], [s, 0, 0], Z, Z, [-0.3, 0.3], [0.4, 0.4], 18, 500);
      link(hand, [s, 0, 0], [s, 0, 0], Z, Z, [-0.9, 0.9], [1.1, 0.5], 10, 14);
      link(arm, mid, [s, 0, 0], perp(mid, Z), Z, [-1.8, 1.8], [1.8, 1.8], 14, 200);
      link(fore, [0, -s, 0], [0, -s, 0], X, X, [-0.05, 2.6], [0.06, 0.06], 14, 140, true);
    }
    for (const [thigh, shin, foot] of [[P.thighL, P.shinL, P.footL], [P.thighR, P.shinR, P.footR]]) {
      link(thigh, [0, -cos(0.6), sin(0.6)], [0, -1, 0], X, X, [-0.6, 0.6], [0.85, 1.3], 14, 380);
      link(shin, X, X, Y, Y, [-0.05, 2.5], [0.06, 0.06], 14, 300, true);
      link(foot, Z, Z, X, X, [-0.35, 0.35], [0.4, 0.85], 12, 110);
      link(foot === P.footL ? P.toeL : P.toeR, X, X, Y, Y, [-0.95, 0.4], [0.06, 0.06], 12, 40, true);
    }
    this.measure();
  }

  part(i: number): V3 { return this.w.pos(this.parts[i]); }
  /** Where an upper arm hangs from his collarbone. */
  private shoulder(arm: number): V3 {
    const c = arm === P.armL ? P.collarL : P.collarR;
    return add(this.part(c), qRot(this.w.rot(this.parts[c]), scale(sub(PIVOT[arm], CENTRE[c]), this.k)));
  }
  /** Aims a joint. What a back or a neck is asked for is shared by its two ends. */
  private aim(i: number, q: Quat) {
    const half = i === P.spine ? P.spineLow : i === P.head ? P.neck : -1;
    if (half < 0) return this.w.aim(this.joints[i], q);
    const h = qSlerp(QI, q, 0.5);
    this.w.aim(this.joints[half], h);
    this.w.aim(this.joints[i], h);
  }
  /** Whether the arm on this side (1 left, -1 right) is round the ball. */
  private holds(s: number) { return this.trading || s === (this.carries === "L" ? 1 : -1); }
  /** World position of a palm. */
  hand(s: "L" | "R"): V3 {
    return this.part(s === "L" ? P.handL : P.handR);
  }
  /** The ground pushes back on whatever a hard fall has driven into it, before anybody can see it. */
  private pushOut() {
    for (let i = 0; i < PART_COUNT; i++) {
      const deep = this.depth(i) - 0.022;
      if (deep <= 0) continue;
      const vy = this.w.vel(this.parts[i])[1];
      this.w.force(this.parts[i], [0, this.partMass[i] * clamp(4200 * deep - 60 * Math.min(0, vy), 0, 420), 0]);
    }
  }
  /** How far any part of him is below the grass, metres. */
  sunk(): number {
    let low = 0;
    for (let i = 0; i < PART_COUNT; i++) low = Math.max(low, this.depth(i));
    return low;
  }
  private depth(i: number): number {
      const s = this.shapes[i];
      const y = this.part(i)[1];
      if (y > 0.4) return 0;
      const q = this.w.rot(this.parts[i]);
      let r = 0;
      if (s.kind === "sphere") r = s.radius;
      else if (s.kind === "capsule") r = s.radius + s.half * Math.abs(qRot(q, s.along === "x" ? [1, 0, 0] : [0, 1, 0])[1]);
      else if (s.kind === "box") {
        // Rounded corners: the box shrunk by its rounding, then that much added back.
        r = s.round;
        for (let a = 0; a < 3; a++) r += (s.half[a] - s.round) * Math.abs(qRot(q, [a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0])[1]);
      }
      return r - y;
  }
  private measure() {
    const c: V3 = [0, 0, 0];
    const v: V3 = [0, 0, 0];
    for (let i = 0; i < PART_COUNT; i++) {
      const m = this.partMass[i] / this.mass;
      const p = this.w.pos(this.parts[i]);
      const q = this.w.vel(this.parts[i]);
      for (let a = 0; a < 3; a++) {
        c[a] += p[a] * m;
        v[a] += q[a] * m;
      }
    }
    this.com = c;
    this.comVel = v;
  }

  fall(t: number) {
    if (this.down) return;
    // Caught by the legs in the air: he sees the grass coming and gets his front under him, not his head.
    this.clipped = this.tookOff >= 0 ? t : -1;
    this.tookOff = -1;
    this.down = true;
    this.downAt = t;
    const over = this.shock / this.stout();
    this.dazed = over > FLATTENED ? t + 0.35 + 0.15 * Math.min(2, over - FLATTENED) : -1;
    for (const f of FEET) this.w.friction(this.parts[f], 0.7);
  }

  /** Laid out in a dive, hands still out in front. */
  stretched(t: number) { return this.diving >= 0 && t - this.diving < 0.55; }
  get flying() { return this.tookOff >= 0; }
  /** Push off the ground: a change of speed along his run and upward, more for the trunk than the legs. */
  private spring(along: number, up: number, legs: number) {
    const s = Math.sqrt(this.comVel[0] ** 2 + this.comVel[2] ** 2);
    const go: V3 = s > 1 ? [this.comVel[0] / s, 0, this.comVel[2] / s] : qRot(qAxis([0, 1, 0], this.yaw), [0, 0, 1]);
    for (let i = 0; i < PART_COUNT; i++) {
      const m = (this.partMass[i] / DT) * (LEGS.has(i) ? legs : 1);
      this.w.force(this.parts[i], [go[0] * along * m, up * m, go[2] * along * m]);
    }
  }
  /** The speed change that knocks him off his feet, m/s. */
  /** Takes his feet from under him: `much` times what he can stand, before anything he can do about it. */
  knock(much: number) { this.shock = Math.max(this.shock, this.stout() * much); }
  private stout() { return (2.6 + 1.4 * this.build.strength) * this.f("balance") * this.steady; }
  /** Which way a direction points out of one of his parts. */
  private inPart(i: number, v: V3): V3 { return qRot(qInv(this.w.rot(this.parts[i])), v); }

  private f(k: EffectKey) { return this.build.fx?.[k] ?? 1; }

  drive(intent: Intent, t: number) {
    this.clock = t;
    const { w, k } = this;
    this.measure();
    // What other people did to him since the last step.
    if (this.expect) {
      const dx = this.comVel[0] - this.expect[0];
      const dz = this.comVel[2] - this.expect[2];
      const jolt = Math.sqrt(dx * dx + dz * dz);
      // His feet can answer a steady push, more so when he is low and strong. Only what they cannot answer unbalances him.
      const brace = (3 + 4 * this.crouch + 3 * this.build.strength) * DT;
      this.shock += Math.max(0, jolt - brace);
    }
    // With nobody hanging on him he gets his feet back under him sooner: a stumble, and on he goes.
    this.shock *= 1 - (DT / (this.burden ? 0.3 : 0.2)) * this.f("balanceRecover");
    this.expect = [this.comVel[0], this.comVel[1], this.comVel[2]];
    if (this.down) this.pushOut();
    if (this.down && this.rising < 0) {
      if (intent.rise && t - this.downAt > 0.75 && this.burden === 0 && len(this.comVel) < 2.5) {
        this.rising = t;
        // Off his belly he comes up the way his head points; off his back he sits up toward his feet.
        const spine = qRot(w.rot(this.parts[P.chest]), [0, 1, 0]);
        const s = this.inPart(P.chest, [0, -1, 0])[2] > -0.2 ? 1 : -1;
        this.yaw = atan2(spine[0] * s, spine[2] * s);
        this.gaze = [0, 0];
        this.tucked = this.wrapped = false;
      }
      else {
        this.grounded(t);
        return;
      }
    }
    if (intent.dive && this.rising < 0) {
      this.diving = t;
      this.fall(t);
      // A launch, not a collapse: both legs drive him up and out, faster than he was running. How far depends on his legs and his weight.
      const legs = clamp(0.55 + 0.45 * this.build.agility - Math.max(0, this.mass - 105) / 110, 0.3, 1), v = Math.sqrt(this.comVel[0] ** 2 + this.comVel[2] ** 2);
      if (v > 1) this.yaw = atan2(this.comVel[0], this.comVel[2]);
      const more = clamp(intent.power ?? 0, 0, 1);
      this.spring(clamp(this.topSpeed * 1.12 - v, 0.7, 2.1) * legs + 0.3 + 1.1 * more * legs, 1.2 + 0.75 * more + 1.35 * legs - clamp(this.comVel[1], -0.4, 0.6), 0.92);
      this.grounded(t);
      return;
    }
    if (intent.slide && this.rising < 0) {
      this.sliding = t;
      this.fall(t);
      for (const f of FEET) w.friction(this.parts[f], 0.05);
      // He faces the way he is going, whatever he was doing a moment ago.
      this.yaw = atan2(this.comVel[0], this.comVel[2]);
      this.grounded(t);
      return;
    }
    const up = this.rising >= 0 ? clamp((t - this.rising) / RISE, 0, 1) : 1;
    if (this.rising >= 0 && up >= 1) {
      this.rising = -1;
      this.down = false;
      this.wobble = 0;
      this.shock = 0;
      for (const f of FEET) this.w.friction(this.parts[f], 0.05);
    }
    const getting = up < 1;
    if (getting) intent = this.push(intent, up);
    else {
      this.tucked = intent.arms === "carry";
      this.wrapped = !!intent.handL && !!intent.handR;
    }
    const crouch = clamp(intent.crouch ?? 0, 0, 1);
    this.crouch = crouch;
    const speed = Math.sqrt(this.comVel[0] ** 2 + this.comVel[2] ** 2);
    const wantSpeed = Math.sqrt(intent.vel[0] ** 2 + intent.vel[1] ** 2);

    // Heading.
    const face = intent.face ?? (wantSpeed > 0.5 ? atan2(intent.vel[0], intent.vel[1]) : this.yaw);
    const maxTurn = (5 + 5 * this.build.agility) * DT;
    const accel = this.f("accel") * this.wind;
    this.yaw += intent.spin ? intent.spin * DT : clamp(turn(this.yaw, face), -maxTurn, maxTurn);
    const head = qAxis([0, 1, 0], this.yaw);

    // Feet: forward, braking and sideways push share one amount of grip.
    let ax = (intent.vel[0] - this.comVel[0]) / 0.12;
    let az = (intent.vel[1] - this.comVel[2]) / 0.12;
    const push = Math.sqrt(ax * ax + az * az);
    const along = speed > 0.5 ? (ax * this.comVel[0] + az * this.comVel[2]) / speed : push;
    // Drive fades toward top speed; braking and cutting do not.
    const legs = along > 0 ? (5.5 + 3 * this.build.agility) * accel * clamp(1.15 - speed / this.topSpeed, 0.1, 1) : 8.5;
    // Only a man who runs the way he faces can do it: backing up, that much brake would tip him over.
    const fore = speed > 2.2 ? clamp((2 * (sin(this.yaw) * this.comVel[0] + cos(this.yaw) * this.comVel[2])) / speed - 0.3, 0, 1) : 0;
    // Weight before direction. A new way to go means the hips go down first, then the outside foot takes it all at once.
    const against = fore > 0 && !getting && !this.wrapped && !this.burden ? clamp((0.94 * speed - (wantSpeed > 0.5 ? (intent.vel[0] * this.comVel[0] + intent.vel[1] * this.comVel[2]) / Math.max(wantSpeed, speed) : 0)) / (0.6 * speed), 0, 1) * fore : 0;
    this.load += (against - this.load) * (DT / (DT + (against > this.load ? 0.05 : 0.11)));
    // The one who chooses where it goes plants first. Whoever follows him reads it in his hips, and his own foot comes down late.
    const planted = this.load * (2.4 + 3.6 * this.build.agility) * this.f("push") * (intent.follow ? FOLLOW : 1);
    const limit = getting ? 1.5 : Math.min((legs + crouch * (1 + 2 * this.build.strength)) * this.f("push") + planted, (0.95 + 0.38 * this.load) * GRAVITY) * this.surface;
    if (push > limit) {
      ax *= limit / push;
      az *= limit / push;
    }

    // Balance budget.
    const upP = qRot(w.rot(this.parts[P.pelvis]), [0, 1, 0]);
    const upC = qRot(w.rot(this.parts[P.chest]), [0, 1, 0]);
    const lean = acos(clamp(upP[1] * 0.6 + upC[1] * 0.4, -1, 1));
    const allowed = 0.75 + (intent.lean ?? 0) + crouch * 0.35;
    const pelvisY = this.part(P.pelvis)[1];
    // Up and down with every step, a little more for a heavy man, and lower when he is going backward or sliding along.
    const bob = 0.016 * (1 + 0.6 * this.heft) * k * cos(4 * PI * this.phase) * smooth((speed - 1) / 3) * (1 - crouch);
    const stand = PIVOT[0][1] * k * (1 - 0.24 * crouch - 0.05 * this.crab - 0.085 * this.load * (1 - crouch)) - 0.03 + bob;
    this.balance = clamp(1 - this.shock / this.stout(), 0, 1) * clamp((allowed + 0.5 - lean) / 0.5, 0, 1) * clamp(1 - (0.27 * this.burden) / this.steady, 0, 1);
    this.wobble = this.balance < 0.35 ? this.wobble + DT : Math.max(0, this.wobble - 2 * DT);
    if (getting) this.balance = 0.35 + 0.65 * up;
    else if (this.wobble > (this.burden ? 0.3 : 0.55) || (lean > allowed + (this.burden > 0 ? 0.45 : 0.72) && (this.burden > 0 || this.wobble > 0.14)) || pelvisY < 0.5 * PIVOT[0][1] * k) {
      this.fall(t);
      this.grounded(t);
      return;
    }
    const b = this.balance;
    // Off his feet on purpose: he comes down where he was going.
    if (intent.jump && this.tookOff < 0 && !getting && b > 0.6 && pelvisY > stand - 0.14) {
      this.tookOff = t;
      this.hang = (2 * intent.jump) / GRAVITY;
      this.spring(0, intent.jump - vy0(this.comVel), 1);
    } else if (this.tookOff >= 0 && t - this.tookOff > this.hang * 0.6 && (pelvisY < stand + 0.03 || t - this.tookOff > this.hang + 0.12)) this.tookOff = -1;
    const flying = this.tookOff >= 0;
    if (flying) ax = az = 0;
    // Shaken or worn out, everything he does with a muscle he does with less of it.
    this.setTone(mix(0.65, 1, b) * mix(0.7, 1, clamp(this.wind, 0, 1)));
    // Going over with nobody holding him: the free hand goes down to the grass and pushes him up again.
    if (this.wobble > 0.05 && !this.burden && !getting && !flying && !(this.carries === "L" ? intent.handR : intent.handL) && lean > 0.5 && intent.throw === undefined) {
      const s = Math.sqrt(this.comVel[0] ** 2 + this.comVel[2] ** 2) || 1, left = this.carries === "L" ? -1 : 1, side3 = qRot(head, [0.22 * k * left, 0, 0]);
      intent = { ...intent, [left > 0 ? "handL" : "handR"]: [this.com[0] + (this.comVel[0] / s) * 0.55 * k + side3[0], 0.05, this.com[2] + (this.comVel[2] / s) * 0.55 * k + side3[2]], handVel: this.comVel };
    }

    // Lean into the push, the way the ground force has to pass through him.
    const local = qRot(qInv(head), [ax, 0, az]);
    const pitch = clamp(atan2(local[2], GRAVITY) * 0.55 + speed * 0.012, -0.35, 0.5) + (intent.lean ?? 0) + crouch * 0.3;
    const roll = clamp(-atan2(local[0], GRAVITY) * 0.6, -0.45, 0.45);

    const f: V3 = [ax * this.mass * b, 0, az * this.mass * b];
    const vy = this.comVel[1];
    const rest = getting ? mix(Math.min(stand, 0.35 * k), stand, smooth(up)) : stand;
    const lift = flying ? 0 : clamp(this.mass * (GRAVITY * 0.97 + (getting ? 90 : 260) * (rest - pelvisY) - 28 * vy), 0, 2.3 * this.mass * GRAVITY) * Math.min(1, b * 1.7);
    for (const [part, s] of [[P.pelvis, 0.5], [P.spine, 0.2], [P.chest, 0.3]]) w.force(this.parts[part], [f[0] * s, lift * s, f[2] * s]);
    this.expect = [this.expect[0] + (f[0] / this.mass) * DT, 0, this.expect[2] + (f[2] / this.mass) * DT];

    const pose = this.pose(intent, speed, pitch, roll, crouch, head);
    // Steady the trunk.
    for (const i of [P.pelvis, P.spine, P.chest]) {
      const want = qMul(head, pose[i]);
      const err = qVec(qMul(want, qInv(w.rot(this.parts[i]))));
      const spin = w.spin(this.parts[i]);
      const I = this.inertia[i];
      const tq: V3 = [0, 0, 0];
      for (let a = 0; a < 3; a++) tq[a] = I * (2400 * err[a] - 80 * spin[a]);
      const m = len(tq);
      // With nobody holding him he catches himself: the worse he leans the harder he works at it.
      const max = 260 * (this.mass / 100) * mix(this.burden > 0 ? 0.25 : 0.7, 1, b);
      w.torque(this.parts[i], m > max ? scale(tq, max / m) : tq);
    }
    for (let i = 1; i < PART_COUNT; i++) w.aim(this.joints[i], qMul(qInv(pose[PARENT[i]]), pose[i]));
  }

  /** Getting up: hands on the grass, knees under him, then the head comes up last. */
  private push(intent: Intent, up: number): Intent {
    const out: Intent = { ...intent, crouch: Math.max(intent.crouch ?? 0, 1 - up), lean: 0.75 * (1 - smooth(up * 1.25)) };
    if (up > 0.45) return out;
    const face = qAxis([0, 1, 0], this.yaw);
    const c = this.part(P.chest);
    for (const s of [1, -1]) {
      const p = add([c[0], 0.06, c[2]], qRot(face, [0.24 * s, 0, 0.22]));
      if (s > 0) out.handL = p;
      else out.handR = p;
    }
    out.handVel = undefined;
    return out;
  }

  /** Off his feet. He keeps his muscles: he breaks the fall, looks after his head and the ball, then lies like a man lies. */
  private grounded(t: number) {
    const { w } = this;
    if (this.diving >= 0 && t - this.diving < 0.6) {
      // Full stretch: arms out in front, legs trailing, his whole length level with the grass at the top of it.
      this.setTone(mix(0.95, 0.6, smooth((t - this.diving - 0.42) / 0.16)));
      this.layOut(t - this.diving);
      for (let i = 1; i < PART_COUNT; i++) if (!BETWEEN.has(i)) this.aim(i, i === P.armL ? qMul(qAxis([1, 0, 0], -0.5), qAxis([0, 1, 0], -1.35)) : i === P.armR ? qMul(qAxis([1, 0, 0], -0.5), qAxis([0, 1, 0], 1.35)) : i === P.head ? qAxis([1, 0, 0], -0.4) : QI);
      return;
    }
    if (this.sliding >= 0 && t - this.sliding < 1.1) {
      // Feet first: sitting back on one hip, that shin folded under, the other leg out in front with the toes up. Ball high and
      // tight, the free hand up off the grass so nobody breaks a wrist.
      const gone = t - this.sliding;
      const u = smooth(gone / 0.22);
      if (gone < 0.75) this.sitBack(gone);
      this.setTone(mix(0.9, 0.55, smooth((t - this.sliding - 0.5) / 0.4)));
      const under = this.id % 2 ? 1 : -1;
      for (let i = 1; i < PART_COUNT; i++) {
        if (ARMS.has(i) || BETWEEN.has(i)) continue;
        const own = side(i) === under;
        const bend = i === P.thighL || i === P.thighR ? (own ? -0.85 : -0.55) * u : i === P.shinL || i === P.shinR ? (own ? 1.9 : 0.12) * u : i === P.footL || i === P.footR ? (own ? 0.5 : -0.3) * u : i === P.head ? 0.42 * u : 0.14 * u;
        this.aim(i, i === P.thighL || i === P.thighR ? qMul(qAxis([0, 0, 1], (own ? 0.34 : 0.08) * side(i) * u), qAxis([1, 0, 0], bend)) : qAxis([1, 0, 0], bend));
      }
      for (const [arm, fore] of [[P.armL, P.foreL], [P.armR, P.foreR]]) {
        const s = side(arm);
        const [d, d2] = s < 0 ? [norm([0.3 * s, -0.95, -0.1]), norm([-0.35 * s, 0.1, 0.9])] : [norm([0.85 * s, 0.25, 0.25]), norm([0.35 * s, 0.85, 0.35])];
        const [a, f] = armFrames(s, d, d2);
        this.aim(arm, a);
        this.aim(fore, qMul(qInv(a), f));
      }
      return;
    }
    if (this.clipped >= 0 && t - this.clipped < 0.7 && this.part(P.pelvis)[1] > 0.42 * this.k) this.layOut(0.22);
    const since = t - this.downAt;
    const falling = 1 - smooth((since - 0.35) / 0.45);
    this.setTone(t < this.dazed ? 0.1 : mix(0.13, 0.7, falling));
    // Which way the ground is, as his chest feels it: +z is face down.
    const g = this.inPart(P.chest, [0, -1, 0]);
    const prone = g[2] > 0;
    // Chin away from the grass, whichever way he goes down.
    const off = Math.sqrt(g[0] * g[0] + g[2] * g[2]);
    const curl = prone ? 0.05 : 0.16;
    for (const c of [P.collarL, P.collarR]) this.aim(c, QI);
    for (const h of [P.handL, P.handR]) this.aim(h, qAxis([0, 0, 1], -0.25 * side(h)));
    this.aim(P.spine, qAxis([1, 0, 0], curl));
    this.aim(P.chest, qAxis([1, 0, 0], curl));
    this.aim(P.head, off > 0.1 ? qAxis([-g[2] / off, 0, g[0] / off], off * mix(0.14, 0.5, falling)) : QI);
    // One leg drawn up further than the other, never both dead straight.
    const lead = this.id % 2 ? 1 : -1;
    for (const [thigh, shin, foot] of [[P.thighL, P.shinL, P.footL], [P.thighR, P.shinR, P.footR]]) {
      const more = side(thigh) === lead ? 1 : 0;
      const hip = mix(prone ? 0.05 + 0.3 * more : 0.2 + 0.45 * more, 0.35 + 0.35 * more, falling);
      const knee = mix(prone ? 0.15 + 0.45 * more : 0.35 + 0.75 * more, 0.6 + 0.4 * more, falling);
      this.aim(thigh, qMul(qAxis([0, 0, 1], (0.1 + 0.12 * more) * side(thigh)), qAxis([1, 0, 0], -hip)));
      this.aim(shin, qAxis([1, 0, 0], knee));
      this.aim(foot, qAxis([1, 0, 0], prone ? 0.6 : 0.25));
    }
    const drift: V3 = [clamp(this.comVel[0] * 0.09, -0.3, 0.3), 0, clamp(this.comVel[2] * 0.09, -0.3, 0.3)];
    for (const [arm, fore] of [[P.armL, P.foreL], [P.armR, P.foreR]]) {
      const s = side(arm);
      let d: V3;
      let d2: V3;
      if (this.tucked && this.holds(s)) {
        // The ball stays put.
        d = norm([0.3 * s, -0.95, -0.1]);
        d2 = norm([-0.35 * s, 0.1, 0.9]);
      } else if (this.wrapped && since < 0.8) {
        d = norm([0.45 * s, -0.25, 0.85]);
        d2 = norm([-0.75 * s, -0.1, 0.65]);
      } else {
        const pair = REST[(prone ? 0 : 2) + (s === lead ? 0 : 1)];
        d = [pair[0][0] * s, pair[0][1], pair[0][2]];
        d2 = [pair[1][0] * s, pair[1][1], pair[1][2]];
        if (falling > 0) {
          // A hand out to meet the ground on the side he is falling to.
          const shoulder = this.shoulder(arm);
          const spot = this.inPart(P.chest, add([drift[0], 0.05 - shoulder[1], drift[2]], qRot(w.rot(this.parts[P.chest]), [0.12 * s, 0, 0.12])));
          const { mid, end } = twoBone([0, 0, 0], spot, UPPER * this.k, FORE * this.k * 0.95, [0.8 * s, -0.4, -0.5]);
          d = norm(lerp3(d, norm(mid), falling));
          d2 = norm(lerp3(d2, norm(sub(end, mid)), falling));
        }
      }
      const [a, f] = armFrames(s, d, d2);
      this.aim(arm, a);
      this.aim(fore, qMul(qInv(a), f));
    }
  }
  /** Hips down and shoulders back in one move, so his feet get there first and his head last. */
  private sitBack(gone: number) {
    const { w, k } = this;
    const lean = 1.02 * smooth(gone / 0.3);
    const head = qAxis([0, 1, 0], this.yaw);
    for (const [i, share] of [[P.pelvis, 1], [P.spine, 0.95], [P.chest, 0.82]]) {
      const err = qVec(qMul(qMul(head, qAxis([1, 0, 0], -lean * share)), qInv(w.rot(this.parts[i]))));
      const spin = w.spin(this.parts[i]);
      const I = this.inertia[i];
      const tq: V3 = [0, 0, 0];
      for (let a = 0; a < 3; a++) tq[a] = I * (2400 * err[a] - 80 * spin[a]);
      const m = len(tq);
      const max = 320 * (this.mass / 100);
      w.torque(this.parts[i], m > max ? scale(tq, max / m) : tq);
    }
    // The legs let him down; they do not drop him.
    const hip = this.part(P.pelvis)[1];
    const want = mix(0.92, 0.17, smooth(gone / 0.36)) * k;
    const lift = clamp(this.mass * (GRAVITY + 260 * (want - hip) - 28 * this.comVel[1]), 0, 1.7 * this.mass * GRAVITY) * (1 - smooth((gone - 0.4) / 0.2));
    for (const [part, s] of [[P.pelvis, 0.6], [P.spine, 0.2], [P.chest, 0.2]]) w.force(this.parts[part], [0, lift * s, 0]);
  }
  /** In the air on his way to something: the shoulders go first and the hips come up level behind them. */
  private layOut(gone: number) {
    const { w } = this, over = mix(0.35, 1.5, smooth(gone / 0.3)), head = qAxis([0, 1, 0], this.yaw), hold = 1 - smooth((gone - 0.42) / 0.14);
    if (hold <= 0) return;
    for (const [i, share] of [[P.pelvis, 0.97], [P.spine, 1], [P.chest, 0.95], [P.thighL, 1.04], [P.thighR, 1.04]]) {
      const err = qVec(qMul(qMul(head, qAxis([1, 0, 0], over * share)), qInv(w.rot(this.parts[i])))), spin = w.spin(this.parts[i]), I = this.inertia[i], tq: V3 = [0, 0, 0];
      for (let a = 0; a < 3; a++) tq[a] = I * (1700 * err[a] - 66 * spin[a]);
      const m = len(tq), max = 300 * (this.mass / 100) * hold;
      w.torque(this.parts[i], m > max ? scale(tq, max / m) : tq);
    }
  }
  private setTone(x: number) {
    if (Math.abs(x - this.toneNow) < 0.02) return;
    this.toneNow = x;
    for (let i = 1; i < PART_COUNT; i++) this.w.tone(this.joints[i], x);
  }

  /** Turn the head toward what he is watching, no further and no faster than a neck does. */
  private watch(look: V3 | undefined, head: Quat) {
    let yaw = 0;
    let down = 0;
    if (look) {
      const d = qRot(qInv(head), sub(look, this.part(P.head)));
      yaw = atan2(d[0], d[2]);
      // Something straight behind him: keep looking over the same shoulder.
      if (Math.abs(yaw) > 2.2 && yaw * this.gaze[0] < 0) yaw = -yaw;
      yaw = clamp(yaw, -1.3, 1.3);
      down = clamp(-atan2(d[1], Math.sqrt(d[0] * d[0] + d[2] * d[2])), -0.75, 0.6);
    }
    this.gaze[0] += clamp((yaw - this.gaze[0]) * 14, -9, 9) * DT;
    this.gaze[1] += clamp((down - this.gaze[1]) * 14, -9, 9) * DT;
  }
  /** How far he has sunk into a cut or a stop, 0 to 1. */
  private load = 0;
  /** Where his eyes point, in the world. */
  sight(): V3 { return qRot(this.w.rot(this.parts[P.head]), [0, 0, 1]); }

  /**
   * A foot that is down stays on its spot of grass until his stride lifts it. Standing, it moves only when he has been shoved or has
   * turned so far that it is no longer under him: then it takes one quick step, and never both at once. Changes `target`, which is
   * where the ankle should be as seen from his hips.
   */
  private plant(n: 0 | 1, target: V3, head: Quat, hips: V3, how: "down" | "up" | "still") {
    const f = this.stood[n], other = this.stood[1 - n], k = this.k, d = qRot(head, [target[0], 0, target[2]]), x = hips[0] + d[0], z = hips[2] + d[2];
    const put = (px: number, pz: number, up = 0) => { const l = qRot(qInv(head), [px - hips[0], 0, pz - hips[2]]); target[0] = l[0]; target[2] = l[2]; target[1] += up; };
    if (how === "up") { f.down = false; f.since = -1; return; }
    if (!f.down) { f.down = true; f.x = x; f.z = z; f.since = -1; return; }
    const gone = Math.sqrt((x - f.x) ** 2 + (z - f.z) ** 2);
    if (how === "down") {
      // Cutting or being driven back, the grass gives: he slides no further than it takes.
      if (gone > 0.24 * k) { const by = (gone - 0.24 * k) / gone; f.x += (x - f.x) * by; f.z += (z - f.z) * by; }
      return put(f.x, f.z);
    }
    if (f.since < 0 && gone > 0.15 * k && other.since < 0) { f.since = this.clock; f.fx = f.x; f.fz = f.z; }
    if (f.since >= 0) {
      const u = clamp((this.clock - f.since) / 0.2, 0, 1), go = smooth(u);
      f.x = mix(f.fx, x, go);
      f.z = mix(f.fz, z, go);
      if (u >= 1) f.since = -1;
      return put(f.x, f.z, 0.075 * k * sin(PI * u));
    }
    put(f.x, f.z);
  }
  /** Target rotation of every part in his own heading frame. */
  private pose(intent: Intent, speed: number, pitch: number, roll: number, crouch: number, head: Quat): Quat[] {
    const { k } = this;
    const out: Quat[] = new Array(PART_COUNT).fill(QI);
    const back = qInv(head);
    // Stride. The foot on the ground moves back exactly as fast as he moves forward, so it does not slide.
    // Big men take shorter, quicker steps. Going backward or sideways everybody does.
    const cycle = (1.0 + 0.4 * speed) * k * (1 - 0.1 * this.heft) * (1 - 0.24 * this.crab);
    const contact = Math.min((0.62 + 0.036 * speed) * k, cycle * 0.62);
    const duty = contact / cycle;
    this.phase = (this.phase + (speed / cycle) * DT) % 1;
    const moving = smooth((speed - 0.25) / 0.7);
    const go = speed > 0.2 ? norm(qRot(back, [this.comVel[0], 0, this.comVel[2]]), [0, 0, 1]) : ([0, 0, 1] as V3);
    const sway = sin(this.phase * 2 * PI);
    const backing = clamp(-go[2], 0, 1) * moving;
    const across = clamp(Math.abs(go[0]) - 0.45, 0, 0.55) / 0.55 * moving;
    this.crab += (Math.max(backing, across) - this.crab) * Math.min(1, 9 * DT);
    // Standing, nobody is a statue: he breathes and shifts from foot to foot.
    const idle = (1 - moving) * (1 - 0.7 * crouch);
    const breath = 0.022 * sin(this.clock * 2.1 + this.id * 1.7) * idle;
    const shift = 0.035 * sin(this.clock * 0.75 + this.id * 2.3) * idle;
    // Weight goes over the foot he is on. The heavier he is, the more it shows.
    const rock = (0.02 + 0.05 * this.heft) * sway * moving * clamp(speed / 4, 0, 1) + shift;

    pitch += 0.2 * backing;
    const tilt = qMul(qAxis([1, 0, 0], pitch), qAxis([0, 0, 1], roll - rock));
    const twist = (0.1 + 0.05 * clamp(speed / 8, 0, 1)) * sway * moving;
    out[P.pelvis] = qMul(tilt, qAxis([0, 1, 0], -twist));
    out[P.spine] = qMul(qAxis([1, 0, 0], pitch * 1.08), qAxis([0, 0, 1], roll * 0.9));
    out[P.chest] = qMul(qMul(qAxis([1, 0, 0], pitch * 1.15 + breath), qAxis([0, 0, 1], roll * 0.8 + rock * 0.7)), qAxis([0, 1, 0], twist * 1.7));
    // Eyes stay level, on what he is watching. The shoulders come round a little to help the neck.
    this.watch(intent.look, head);
    if (!intent.handL && !intent.handR) out[P.chest] = qMul(qAxis([0, 1, 0], this.gaze[0] * 0.2), out[P.chest]);
    out[P.head] = qMul(qAxis([0, 1, 0], this.gaze[0]), qAxis([1, 0, 0], pitch * 0.25 + this.gaze[1]));

    // A throw comes from the ground up: hips first, then the shoulders, then the arm.
    const throwing = intent.throw === undefined ? null : throwAt(intent.throw);
    if (throwing) {
      const hips = throwAt(Math.min(1, intent.throw! + 0.1)).twist;
      out[P.pelvis] = qMul(tilt, qAxis([0, 1, 0], hips * 0.45));
      out[P.spine] = qMul(qAxis([0, 1, 0], throwing.twist * 0.6), out[P.spine]);
      out[P.chest] = qMul(qMul(qAxis([0, 1, 0], throwing.twist), qAxis([1, 0, 0], 0.2 * smooth((intent.throw! - 0.45) / 0.3) - 0.1 * smooth(intent.throw! / 0.3) * (1 - smooth((intent.throw! - 0.4) / 0.2)))), out[P.chest]);
    }

    // Legs.
    const pelvisAt = this.part(P.pelvis), pelvisY = pelvisAt[1];
    // The legs hang from where his hips really are, not from where they should be: only then does a foot stay where it is put.
    const pelvisNow = qMul(back, this.w.rot(this.parts[P.pelvis])), hang = qMul(out[P.pelvis], qInv(pelvisNow));
    for (const [thigh, shin, foot, off] of [[P.thighL, P.shinL, P.footL, 0], [P.thighR, P.shinR, P.footR, 0.5]]) {
      const s = side(thigh);
      const u = (this.phase + off) % 1;
      const hip = qRot(pelvisNow, scale(sub(PIVOT[thigh], PIVOT[P.pelvis]), k));
      let reach: number;
      let high: number;
      let toe: number;
      if (u < duty) {
        const q = u / duty;
        reach = contact * (0.42 - q);
        const heel = smooth((q - 0.55) / 0.45);
        high = 0.1 * heel;
        toe = 0.75 * heel;
      } else {
        const q = (u - duty) / (1 - duty);
        reach = contact * mix(-0.58, 0.42, smooth(q));
        // Heels come up behind him to the height of his knees at a sprint, not to his back.
        const up = 0.09 + 0.03 * speed;
        high = 0.1 * (1 - q) + up * sin(PI * Math.min(1, q * 1.08)) * (1 - 0.3 * q);
        toe = mix(0.75, -0.12, smooth(q * 1.4));
      }
      reach *= moving * (1 - 0.12 * this.crab);
      high *= moving * (1 - 0.35 * backing);
      if (this.tookOff >= 0 && intent.tuck) {
        // Over the top: lead leg out in front, the other heel up behind.
        reach = (s > 0 ? 0.62 : -0.34) * k;
        high = s > 0 ? 0.74 : 0.62;
      }
      toe *= moving;
      // Backpedalling he is up on his toes.
      toe = mix(toe, 0.38, backing);
      let bias = 0;
      let go2 = 0;
      if (intent.kick !== undefined) {
        const q = intent.kick;
        if (s > 0) {
          // The plant foot, beside the ball and still under him while the other leg comes through.
          reach = mix(0.16, -0.3, smooth(q)) * k;
          high = 0;
          toe = 0.5 * smooth((q - 0.5) / 0.5);
        } else {
          // Drawn back with the heel up, whipped through the ball, then on up in front of him.
          const back2 = smooth(q / 0.22);
          const through = smooth((q - 0.22) / (STRIKE - 0.22));
          const after = smooth((q - STRIKE) / (0.92 - STRIKE));
          reach = (mix(mix(0, -0.62, back2), 0.12, through) + 0.72 * after) * k;
          high = mix(mix(0, 0.42, back2), 0.06, through) + 0.82 * after;
          toe = mix(0.6, 0.85, through);
        }
        bias = s > 0 ? -0.02 : 0;
      }
      if (throwing && speed < 2.6) {
        // Weight on the back foot, a short step at the target, and the back heel comes up as the hips go through.
        const q = intent.throw!;
        const step = smooth((q - 0.12) / 0.34);
        reach = (s > 0 ? mix(0.04, 0.3, step) : mix(-0.1, -0.24, step) + 0.12 * smooth((q - 0.72) / 0.28)) * k;
        high = s > 0 ? 0.07 * sin(PI * clamp((q - 0.12) / 0.34, 0, 1)) : 0.07 * smooth((q - 0.5) / 0.3);
        toe = s > 0 ? 0 : 0.7 * smooth((q - 0.45) / 0.3);
        go2 = 1;
      }
      const wide = (0.11 + 0.035 * this.heft + 0.05 * this.crab + 0.1 * crouch) * (1 - 0.35 * moving * (1 - crouch) * (1 - this.crab)) * k * s;
      const stagger = (1 - moving) * 0.1 * s * k;
      const target: V3 = [wide + bias + (intent.kick !== undefined || go2 ? 0 : go[0] * reach), -pelvisY + 0.09 * k + high * k, (intent.kick !== undefined || go2 ? reach : go[2] * reach) + (intent.kick !== undefined || go2 ? 0 : stagger)];
      if (intent.kick === undefined && !go2 && this.tookOff < 0) this.plant(s > 0 ? 0 : 1, target, head, pelvisAt, moving > 0.5 ? (u < duty ? "down" : "up") : "still");
      else this.stood[s > 0 ? 0 : 1].down = false;
      const { mid, end } = twoBone(hip, target, THIGH * k, SHIN * k, [0.12 * s, 0.1, 1]);
      const d1 = norm(sub(mid, hip));
      const d2 = norm(sub(end, mid));
      const y1 = scale(d1, -1);
      const z1 = perp(d1, [0.12 * s, 0.1, 1]);
      const x = cross(y1, z1);
      out[thigh] = qMul(hang, qBasis(x, y1, z1));
      const y2 = scale(d2, -1);
      const x2 = norm(sub(x, scale(y2, dot(x, y2))), [1, 0, 0]);
      out[shin] = qMul(hang, qBasis(x2, y2, cross(x2, y2)));
      out[foot] = qAxis([1, 0, 0], toe);
      // The toes stay flat while the heel comes up, and push off last.
      out[s > 0 ? P.toeL : P.toeR] = qAxis([1, 0, 0], toe > 0 && high < 0.13 ? toe * 0.15 : toe);
    }

    // Arms.
    const chestNow = qMul(back, this.w.rot(this.parts[P.chest]));
    for (const [arm, fore] of [[P.armL, P.foreL], [P.armR, P.foreR]]) {
      const s = side(arm);
      const goal = s > 0 ? intent.handL : intent.handR;
      let d: V3;
      let flex: V3;
      let d2: V3;
      let base = out[P.chest];
      if (goal) {
        // Reach from where the shoulder really is.
        const shoulder = this.shoulder(arm);
        const to = qRot(back, sub(goal, shoulder));
        const { mid, end } = twoBone([0, 0, 0], to, UPPER * k, FORE * k, [0.7 * s, -0.8, -0.3]);
        d = norm(mid);
        d2 = norm(sub(end, mid));
        flex = perp(d, d2);
        base = chestNow;
      } else if (throwing) {
        [d, d2] = s < 0 ? throwing.arm : throwing.front;
        flex = perp(d, d2);
      } else {
        const style = intent.arms ?? "run";
        let swing = -s * sway * Math.min(1.12, 0.3 + 0.09 * speed) * moving * (1 - 0.45 * this.crab);
        // The elbow opens as the arm goes back and closes as it comes up.
        let bend = mix(0.45, 1.62 + 0.28 * -s * sway, moving);
        // Off balance, the arms come out to save him.
        let out1 = 0.2 + 0.6 * (1 - this.balance);
        let inward = 0;
        if (style === "carry" && this.holds(s)) {
          swing = -0.25 + swing * 0.15;
          bend = 1.75;
          inward = 0.35;
          out1 = 0.22;
        } else if (style === "stance") {
          swing = 0.25;
          bend = 0.35;
          out1 = 0.12;
        } else if (style === "ready") {
          swing = 0.7;
          bend = 1.35;
          out1 = 0.35;
        } else if ((style === "cock" || style === "follow" || style === "pump") && s > 0) {
          swing = style === "cock" ? 0.9 : style === "pump" ? 0.5 : 0.1;
          bend = 1.3;
        }
        if (style === "cock" && s < 0) {
          d = norm([-0.85, 0.15, -0.45]);
          flex = perp(d, [0, 1, 0.1]);
          bend = 1.75;
        } else if (style === "pump" && s < 0) {
          // The arm comes through and stops at the ear with the ball still in it.
          d = norm([-0.62, 0.3, 0.55]);
          flex = perp(d, [0.35, 0.9, 0.5]);
          bend = 1.2;
        } else if (style === "follow" && s < 0) {
          d = norm([-0.25, 0.35, 0.9]);
          flex = perp(d, [0.4, -1, 0.2]);
          bend = 0.25;
        } else {
          d = norm([out1 * s, -cos(swing), sin(swing)]);
          flex = perp(d, [-inward * s, sin(swing), cos(swing)]);
        }
        d2 = add(scale(d, cos(bend)), scale(flex, sin(bend)));
      }
      // Rotations are given against the target chest, or the real one when the hand has somewhere exact to be.
      const fix = qMul(out[P.chest], qInv(base));
      const [a, f] = armFrames(s, d, d2, flex);
      out[arm] = qMul(fix, a);
      out[fore] = qMul(fix, f);
      // The wrist goes with the forearm: cocked back a little when he pushes or reaches, loose otherwise.
      const hand = s > 0 ? P.handL : P.handR, collar = s > 0 ? P.collarL : P.collarR;
      out[hand] = qMul(out[fore], qAxis([0, 0, 1], goal ? s * 0.35 : -s * 0.12));
      out[collar] = qMul(out[P.chest], collarOf(s, qMul(qInv(out[P.chest]), out[arm])));
    }
    out[P.spineLow] = qSlerp(out[P.pelvis], out[P.spine], 0.5);
    out[P.neck] = qSlerp(out[P.chest], out[P.head], 0.5);
    return out;
  }
}

