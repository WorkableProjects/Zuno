/** A scripted pass play for the Gridiron GM game page, written as a play log so the game's own players and ball can draw it. */
import * as THREE from "three";
import { CENTRE, PART_COUNT, PIVOT, RIG_HEIGHT } from "../../gridiron/sim/physics/body";
import { PART_FLOATS, frameSize, type PlayLog, type PlayLogPlayer } from "../../gridiron/sim/log/playlog";
import { INCH, YARD } from "../../gridiron/sim/physics/units";

const HZ = 30;
export const SNAP = 1.3;
const THROW = 3.1;
const CATCH = 4.7;
export const LENGTH = 7;
/** The ball just out of his hand: the picture for people who asked for no motion. */
export const STILL_AT = 3.5;
/** Line of scrimmage and the middle of the field, metres. */
export const LOS = 45 * YARD;
export const MID = (80 / 3) * YARD;

type Stance = "three" | "two" | "throw" | "catch";
/** t seconds, metres downfield of the line, metres across from the middle. */
type Key = [number, number, number];
interface Man { team: 0 | 1; num: number; heightIn: number; weightLb: number; stance: Stance; path: Key[] }

const man = (team: 0 | 1, num: number, stance: Stance, weightLb: number, x: number, z: number, ...moves: Key[]): Man =>
  ({ team, num, stance, weightLb, heightIn: weightLb > 270 ? 77 : weightLb > 230 ? 75 : 73, path: [[0, x, z], [SNAP, x, z], ...moves] });

/** Index of the passer and of the man he throws to. */
const QB = 0;
const TARGET = 8;
const CENTER = 1;

const MEN: Man[] = [
  man(0, 12, "throw", 222, -4.6, 0, [2.3, -7.4, 0], [THROW, -6.8, 0.2], [LENGTH, -5.6, 0.2]),
  ...[-2.9, -1.45, 0, 1.45, 2.9].map((z, i) => man(0, [71, 66, 55, 63, 76][[2, 0, 1, 3, 4][i]] ?? 70, "three", 312, -0.55, z, [2.2, -1.9, z * 1.2], [3.4, -2.6, z * 1.35], [LENGTH, -2.6, z * 1.35])),
  man(0, 87, "three", 252, -0.6, 4.5, [3, 6, 6], [4.7, 11, 5], [6.4, 13, 4]),
  man(0, 28, "two", 214, -6.6, 1.6, [2.4, -5, 2.6], [4, -2, 6], [6, 1, 9]),
  man(0, 11, "two", 196, -0.7, -15, [2.6, 9, -15], [3.6, 16, -13], [CATCH, 24, -8], [5.9, 34, -6], [LENGTH, 39, -5]),
  man(0, 83, "two", 190, -1.2, 15, [3, 13, 15], [4.6, 19, 10], [LENGTH, 24, 8]),
  man(0, 18, "two", 188, -1.1, -8.5, [2.6, 7, -8], [3.8, 8, -2], [6, 11, 3]),
  ...[-2.2, -0.75, 0.9, 3.6].map((z, i) => man(1, 91 + i * 2, "three", i === 1 || i === 2 ? 305 : 262, 0.6, z, [2, -0.9, z * 1.25], [THROW, -3.6 + Math.abs(z) * 0.4, z * 0.9], [LENGTH, -4.4, z * 0.7])),
  man(1, 52, "two", 240, 4.4, -3.6, [3, 8, -5], [CATCH, 14, -5], [LENGTH, 27, -6]),
  man(1, 54, "two", 244, 4.8, 0.4, [3, 7, 1], [LENGTH, 13, 0]),
  man(1, 58, "two", 236, 4.3, 4.6, [3, 7, 6], [LENGTH, 14, 5]),
  man(1, 24, "two", 195, 4.6, -15, [2.6, 10, -14.4], [3.6, 15.5, -13], [CATCH, 22.4, -9], [5.9, 32.6, -6.6], [LENGTH, 38, -5.5]),
  man(1, 21, "two", 193, 5, 14.6, [3, 14, 14], [4.6, 18, 10.8], [LENGTH, 23, 8.6]),
  man(1, 32, "two", 204, 12.5, -6, [2.6, 16, -7], [CATCH, 26.5, -9.5], [5.9, 33.5, -7], [LENGTH, 38, -6]),
  man(1, 41, "two", 210, 11.5, 6, [3, 15, 5], [LENGTH, 25, 1]),
];

/** Where he is at `t`, easing through each leg of his path. */
function where(m: Man, t: number): [number, number] {
  const p = m.path;
  let i = 0;
  while (i < p.length - 2 && t > p[i + 1][0]) i++;
  const [t0, x0, z0] = p[i];
  const [t1, x1, z1] = p[i + 1];
  let u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  // Getting off the line takes a moment, and so does stopping.
  if (i === 1) u = u * u * (1.6 - 0.6 * u);
  if (i === p.length - 2) u = u * (1.5 - 0.5 * u * u);
  return [LOS + x0 + (x1 - x0) * u, MID + z0 + (z1 - z0) * u];
}

/** Joint angles in radians. Arms hang from the model's T pose; `lift` raises them out again. */
interface Pose { lean: number; thighL: number; thighR: number; kneeL: number; kneeR: number; swingL: number; swingR: number; liftL: number; liftR: number; elbowL: number; elbowR: number }
const STANCE: Record<Stance | "set", Pose> = {
  three: { lean: 1.15, thighL: -1.35, thighR: -0.75, kneeL: 1.75, kneeR: 1.6, swingL: 0.5, swingR: 1.2, liftL: -1.3, liftR: -1.4, elbowL: 1, elbowR: 0.1 },
  two: { lean: 0.42, thighL: -0.75, thighR: -0.2, kneeL: 0.9, kneeR: 0.7, swingL: 0.45, swingR: 0.25, liftL: -1.2, liftR: -1.2, elbowL: 1.1, elbowR: 1.1 },
  throw: { lean: 0.3, thighL: -0.6, thighR: -0.6, kneeL: 0.9, kneeR: 0.9, swingL: 0.9, swingR: 0.9, liftL: -1.2, liftR: -1.2, elbowL: 1.1, elbowR: 1.1 },
  catch: { lean: 0.42, thighL: -0.6, thighR: -0.3, kneeL: 0.8, kneeR: 0.8, swingL: 0.4, swingR: 0.4, liftL: -1.2, liftR: -1.2, elbowL: 1.1, elbowR: 1.1 },
  set: { lean: 0.12, thighL: -0.3, thighR: 0.05, kneeL: 0.4, kneeR: 0.25, swingL: 0.8, swingR: 0.8, liftL: -1.15, liftR: -1.15, elbowL: 1.5, elbowR: 1.5 },
};

const blend = (a: Pose, b: Pose, u: number): Pose => {
  const out = { ...a };
  for (const k of Object.keys(out) as (keyof Pose)[]) out[k] = a[k] + (b[k] - a[k]) * u;
  return out;
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function running(phase: number, amount: number): Pose {
  const s = Math.sin(phase);
  return {
    lean: 0.14 + 0.18 * amount,
    thighL: -0.25 - 0.8 * s * amount, thighR: -0.25 + 0.8 * s * amount,
    kneeL: 0.35 + 1.35 * Math.max(0, Math.cos(phase)) * amount, kneeR: 0.35 + 1.35 * Math.max(0, -Math.cos(phase)) * amount,
    swingL: 1.05 * s * amount, swingR: -1.05 * s * amount, liftL: -1.3, liftR: -1.3, elbowL: 1.5, elbowR: 1.5,
  };
}

function poseOf(m: Man, i: number, t: number, speed: number, gone: number): Pose {
  let pose = STANCE[m.stance];
  if (t > SNAP) {
    const moving = clamp01(speed / 4.5);
    pose = blend(blend(STANCE.set, running(gone * 2.1 + i, clamp01(speed / 7)), moving), pose, 1 - clamp01((t - SNAP) / 0.35));
  }
  if (i === QB && t > SNAP + 0.2) {
    // Ball at the chest, then cocked behind the ear, then whipped through.
    const ready: Pose = { ...pose, swingR: 0.5, liftR: -1.1, elbowR: 2, swingL: 0.6, liftL: -1.1, elbowL: 1.7 };
    const cocked: Pose = { ...pose, lean: -0.1, swingR: -0.5, liftR: 0.35, elbowR: 2, swingL: 1.4, liftL: -0.6, elbowL: 0.6 };
    const through: Pose = { ...pose, lean: 0.4, swingR: 1.5, liftR: -0.35, elbowR: 0.25, swingL: 0.1, liftL: -1.3, elbowL: 1.2 };
    pose = t < THROW - 0.45 ? ready : t < THROW - 0.1 ? blend(ready, cocked, clamp01((t - THROW + 0.45) / 0.3)) : blend(cocked, through, clamp01((t - THROW + 0.1) / 0.16));
  }
  if (i === TARGET && t > CATCH - 0.55) {
    const reach: Pose = { ...pose, swingL: 2.1, swingR: 2.1, liftL: -0.55, liftR: -0.55, elbowL: 0.5, elbowR: 0.5 };
    const tuck: Pose = { ...pose, swingR: 0.5, liftR: -1.25, elbowR: 2.2 };
    pose = t < CATCH ? blend(pose, reach, clamp01((t - CATCH + 0.55) / 0.35)) : blend(reach, tuck, clamp01((t - CATCH) / 0.3));
  }
  return pose;
}

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const axis = (a: THREE.Vector3, angle: number) => new THREE.Quaternion().setFromAxisAngle(a, angle);
const PARENT = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12];

/** Each part's own turn against its parent, in the order of the rig's parts. */
function turns(p: Pose): THREE.Quaternion[] {
  const none = new THREE.Quaternion();
  const arm = (side: 1 | -1, swing: number, lift: number) => axis(X, -swing).multiply(axis(Z, side * lift));
  return [
    none, axis(X, p.lean * 0.6), axis(X, p.lean * 0.4), axis(X, -p.lean * 0.75),
    arm(1, p.swingL, p.liftL), axis(Y, -p.elbowL), arm(-1, p.swingR, p.liftR), axis(Y, p.elbowR),
    axis(X, p.thighL), axis(X, p.kneeL), axis(X, -(p.thighL + p.kneeL) * 0.6), axis(X, p.thighR), axis(X, p.kneeR), axis(X, -(p.thighR + p.kneeR) * 0.6),
  ];
}

/** Writes one player's fourteen parts, feet on the grass, and returns where his hands are. */
function body(data: Float32Array, at: number, pose: Pose, x: number, z: number, yaw: number, k: number) {
  const local = turns(pose);
  const q: THREE.Quaternion[] = [];
  const centre: THREE.Vector3[] = [];
  for (let i = 0; i < PART_COUNT; i++) {
    const p = PARENT[i];
    if (p < 0) {
      q.push(axis(Y, yaw).multiply(local[i]));
      centre.push(new THREE.Vector3(x, CENTRE[i][1] * k, z));
      continue;
    }
    q.push(q[p].clone().multiply(local[i]));
    const joint = new THREE.Vector3(PIVOT[i][0] - CENTRE[p][0], PIVOT[i][1] - CENTRE[p][1], PIVOT[i][2] - CENTRE[p][2]).multiplyScalar(k).applyQuaternion(q[p]).add(centre[p]);
    centre.push(new THREE.Vector3(CENTRE[i][0] - PIVOT[i][0], CENTRE[i][1] - PIVOT[i][1], CENTRE[i][2] - PIVOT[i][2]).multiplyScalar(k).applyQuaternion(q[i]).add(joint));
  }
  const drop = Math.min(centre[10].y, centre[13].y) - 0.06 * k;
  for (let i = 0; i < PART_COUNT; i++) {
    data.set([centre[i].x, centre[i].y - drop, centre[i].z, q[i].x, q[i].y, q[i].z, q[i].w], at + i * PART_FLOATS);
  }
  const hand = (i: number, side: number) => new THREE.Vector3(side * 0.16 * k, 0, 0).applyQuaternion(q[i]).add(centre[i]).setY(centre[i].y - drop);
  return { left: hand(5, 1), right: hand(7, -1) };
}

/** The whole play, one frame after another. */
export function heroPlay(): PlayLog {
  const players: PlayLogPlayer[] = MEN.map(({ team, num, heightIn, weightLb }) => ({ team, num, heightIn, weightLb }));
  const frames = Math.round(LENGTH * HZ);
  const size = frameSize(players.length);
  const data = new Float32Array(frames * size);
  const holder = new Int8Array(frames).fill(-1);
  const yaw = MEN.map((m) => (m.team ? -Math.PI / 2 : Math.PI / 2));
  const gone = MEN.map(() => 0);
  const spiral = new THREE.Quaternion();
  const from = new THREE.Vector3();
  const flight = (to: THREE.Vector3, u: number) => new THREE.Vector3().lerpVectors(from, to, u).setY(from.y + (to.y - from.y) * u + 4 * 6.5 * u * (1 - u));
  // Where the catch is made: the receiver's place then, at the height of his hands.
  const [cx, cz] = where(MEN[TARGET], CATCH);
  const meet = new THREE.Vector3(cx + 0.45, 2.05, cz);
  const ball = new THREE.Vector3();
  for (let f = 0; f < frames; f++) {
    const t = f / HZ;
    let qbHand = ball, hands = ball;
    MEN.forEach((m, i) => {
      const [x, z] = where(m, t);
      const [nx, nz] = where(m, t + 1 / HZ);
      const speed = Math.hypot(nx - x, nz - z) * HZ;
      gone[i] += speed / HZ;
      // Passer and blockers keep facing forward while they give ground.
      const backing = !m.team && nx < x - 1e-4;
      let want = m.team ? -Math.PI / 2 : Math.PI / 2;
      if (t > SNAP && speed > 1.2 && !backing && !(i === QB)) want = Math.atan2(nx - x, nz - z);
      yaw[i] += Math.atan2(Math.sin(want - yaw[i]), Math.cos(want - yaw[i])) * 0.25;
      const held = body(data, f * size + i * PART_COUNT * PART_FLOATS, poseOf(m, i, t, speed, gone[i]), x, z, yaw[i], (m.heightIn * INCH) / RIG_HEIGHT);
      if (i === QB) qbHand = held.right;
      if (i === TARGET) hands = held.left.clone().lerp(held.right, 0.5);
    });
    if (t < SNAP) {
      ball.set(LOS, 0.1, MID);
      spiral.identity();
    } else if (t < SNAP + 0.3) {
      const u = (t - SNAP) / 0.3;
      ball.set(LOS, 0.1, MID).lerp(qbHand, u).setY(0.1 + (qbHand.y - 0.1) * u);
      holder[f] = u < 0.5 ? CENTER : -1;
    } else if (t < THROW) {
      ball.copy(qbHand);
      from.copy(qbHand);
      holder[f] = QB;
      spiral.setFromAxisAngle(Y, 0);
    } else if (t < CATCH) {
      const u = (t - THROW) / (CATCH - THROW);
      ball.copy(flight(meet, u));
      const nose = flight(meet, Math.min(1, u + 0.02)).sub(flight(meet, Math.max(0, u - 0.02))).normalize();
      spiral.setFromUnitVectors(X, nose).multiply(axis(X, (t - THROW) * 28));
    } else {
      ball.copy(hands);
      holder[f] = TARGET;
    }
    data.set([ball.x, ball.y, ball.z, spiral.x, spiral.y, spiral.z, spiral.w], f * size + size - PART_FLOATS);
  }
  return { hz: HZ, frames, players, data, holder, events: [] };
}
