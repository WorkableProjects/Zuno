/** A few seconds of one quarterback alone: he waits, takes the snap, looks, throws. Made up, not simulated, so that a stance and a throw can be looked at on their own. */
import { add, norm, qAxis, qMul, qNorm, qRot, scale, smooth, sub, twoBone, type Quat, type V3 } from "../sim/math";
import { frameSize, type PlayLog, type ThrowHow } from "../sim/log/playlog";
import { armFrames, CENTRE, complete, P, PART_COUNT, PIVOT, scaleOf } from "../sim/physics/body";
import { writePose } from "./ceremonyPlan";

export const SNAP = 1.9;
const CAUGHT = 2.22;
export const THROW = 4.1;
const HZ = 60;
const LONG = 5.6;
/** How fast he rolls out, m/s. */
const RUN = 4.6;
export type Scene = "stance" | "pocket" | "throw" | "all";
/** The part of the film each look plays round and round, and how fast. */
export const WINDOW: Record<Scene, { from: number; to: number; rate: number }> = { stance: { from: 0, to: SNAP + 0.5, rate: 1 }, pocket: { from: SNAP - 0.1, to: THROW - 0.45, rate: 1 }, throw: { from: THROW - 0.95, to: THROW + 1.05, rate: 0.55 }, all: { from: 0, to: LONG - 0.1, rate: 1 } };

export function motionFilm(man: { num: number; heightIn: number; weightLb: number }, how: ThrowHow = "pocket"): PlayLog {
  const size = frameSize(1), frames = Math.round(LONG * HZ), body = PART_COUNT * 7;
  const data = new Float32Array(frames * size), holder = new Int8Array(frames).fill(-1);
  const k = scaleOf({ ...man, speed: 0, strength: 0, agility: 0 });
  for (let f = 0; f < frames; f++) {
    const t = f / HZ, o = f * size;
    // He faces down the field, toward larger x.
    const v = t - THROW;
    // Rolling out to his right, and still going as he lets it go.
    const going = how === "run" ? smooth((t - CAUGHT - 0.2) / 0.5) * (1 - smooth((v - 0.7) / 0.6)) : 0;
    const across = how === "run" ? Math.max(0, t - CAUGHT - 0.45) * RUN * (1 - 0.25 * smooth((v - 0.7) / 0.6)) : 0;
    writePose(data, { x: 0, z: 0, yaw: going * (1.05 - 0.7 * smooth((v + 0.3) / 0.3)), pose: going > 0.5 ? "run" : "stand", t: going > 0.5 ? t : 1, speed: RUN }, k, o);
    // Up and down again, or over on his side and onto the grass.
    const leap = v + 0.27;
    const air = how === "jump" ? Math.max(0, 2.75 * leap - 4.9 * leap * leap) : 0;
    const fall = how === "dive" ? smooth((v + 0.42) / 0.75) : 0;
    const tip = qAxis([1, 0, 0], fall * 1.42);
    for (let p = 0; p < PART_COUNT; p++) {
      const q = o + p * 7;
      let at: V3 = [data[q], data[q + 1], data[q + 2]];
      if (fall) {
        at = qRot(tip, at);
        at[1] = Math.max(0.1, at[1] + 0.5 * Math.sin(Math.min(1, fall) * Math.PI) * 0.5 + 0.12 * fall);
        at[2] += fall * 0.35;
        const turn = qMul(tip, [data[q + 3], data[q + 4], data[q + 5], data[q + 6]] as Quat);
        for (let c = 0; c < 4; c++) data[q + 3 + c] = turn[c];
      }
      data[q] = at[0]; data[q + 1] = at[1] + air; data[q + 2] = at[2] + across;
    }
    const held = t >= CAUGHT && t < THROW;
    if (held) holder[f] = 0;
    const u = (t - SNAP) / (CAUGHT - SNAP);
    const at = t < SNAP ? [5, 0.14, 0] : t < CAUGHT ? [5 - 4.62 * u, 0.4 + 0.78 * u + 0.5 * u * (1 - u), 0] : held ? [0.38, 1.18 * k, across] : [0.5 + 17 * v, (how === "dive" ? 1.1 : how === "sidearm" ? 1.5 : how === "jump" ? 2.3 : 1.95) * k + 3.4 * v - 4.9 * v * v, (THROW - CAUGHT - 0.45) * (how === "run" ? RUN : 0)];
    data.set([...at, 0, 0, 0.7071, 0.7071], o + body);
  }
  return { hz: HZ, frames, data, holder, players: [{ team: 0, ...man }] as unknown as PlayLog["players"], events: [{ t: SNAP, kind: "snap", who: 0 }, { t: THROW, kind: "throw", who: 0, how }] };
}

export const partAt = (d: Float32Array, o: number, p: number): { at: V3; turn: Quat } => { const q = o + p * 7; return { at: [d[q], d[q + 1], d[q + 2]], turn: [d[q + 3], d[q + 4], d[q + 5], d[q + 6]] }; };
export const putPart = (d: Float32Array, o: number, p: number, at: V3, turn: Quat) => d.set([...at, ...turn], o + p * 7);
/** His right leg, swung by hand: hip and knee angles, forward positive. */
function swingLeg(d: Float32Array, o: number, k: number, hipBend: number, knee: number) {
  const pelvis = partAt(d, o, P.pelvis), [th, sh, ft] = [P.thighR, P.shinR, P.footR];
  const hip = add(pelvis.at, qRot(pelvis.turn, scale(sub(PIVOT[th], CENTRE[P.pelvis]), k)));
  const a = qNorm(qMul(pelvis.turn, qAxis([1, 0, 0], -hipBend))), b = qNorm(qMul(a, qAxis([1, 0, 0], knee)));
  const kneeAt = add(hip, qRot(a, scale(sub(PIVOT[sh], PIVOT[th]), k))), ankle = add(kneeAt, qRot(b, scale(sub(PIVOT[ft], PIVOT[sh]), k)));
  putPart(d, o, th, add(hip, qRot(a, scale(sub(CENTRE[th], PIVOT[th]), k))), a);
  putPart(d, o, sh, add(kneeAt, qRot(b, scale(sub(CENTRE[sh], PIVOT[sh]), k))), b);
  putPart(d, o, ft, add(ankle, qRot(b, scale(sub(CENTRE[ft], PIVOT[ft]), k))), b);
}
/** The ball tucked away in his right arm. Returns where it is. */
function tuckBall(d: Float32Array, o: number, k: number): V3 {
  const chest = partAt(d, o, P.chest), root = sub(PIVOT[P.armR], CENTRE[P.chest]), shoulder = add(chest.at, qRot(chest.turn, scale(root, k)));
  const { mid, end } = twoBone([0, 0, 0], scale(sub([-0.13, -0.15, 0.24], root), k), 0.255 * k, 0.278 * k, [-0.7, -0.5, -0.6]);
  const [x, y] = armFrames(-1, norm(mid), norm(sub(end, mid)));
  const [a, b] = [qNorm(qMul(chest.turn, x)), qNorm(qMul(chest.turn, y))];
  putPart(d, o, P.armR, add(shoulder, qRot(a, scale(sub(CENTRE[P.armR], PIVOT[P.armR]), k))), a);
  putPart(d, o, P.foreR, add(add(shoulder, qRot(a, scale(sub(PIVOT[P.foreR], PIVOT[P.armR]), k))), qRot(b, scale(sub(CENTRE[P.foreR], PIVOT[P.foreR]), k))), b);
  return add(chest.at, qRot(chest.turn, scale([-0.19, -0.115, 0.2], k)));
}

/** The same for any other man: he runs, goes up for a ball, meets a blocker or kicks one. */
export type GaitScene = "run" | "catch" | "block" | "kick";
export const GAIT_WINDOW: Record<GaitScene, { from: number; to: number; rate: number }> = { run: { from: 0.3, to: 4.3, rate: 0.8 }, catch: { from: 0.9, to: 2.7, rate: 0.55 }, block: { from: 0.9, to: 3, rate: 0.8 }, kick: { from: 0.4, to: 2.9, rate: 0.55 } };
export function gaitFilm(man: { num: number; heightIn: number; weightLb: number }, scene: GaitScene, oneHand = false): PlayLog {
  const size = frameSize(1), frames = Math.round(4.6 * HZ), data = new Float32Array(frames * size), holder = new Int8Array(frames).fill(-1);
  const k = scaleOf({ ...man, speed: 0, strength: 0, agility: 0 }), at = 1.8;
  const pace = scene === "run" ? 7 : scene === "catch" ? 5 : scene === "block" ? 0 : 0;
  for (let f = 0; f < frames; f++) {
    const t = f / HZ, o = f * size, approach = scene === "kick" ? Math.min(0, t - at) : 0;
    const moving = scene === "run" || scene === "catch" || (scene === "kick" && t > at - 0.75 && t < at - 0.18);
    const x = scene === "kick" ? (t < at - 0.75 ? -2.2 : t < at - 0.12 ? -2.2 + ((t - at + 0.75) / 0.63) * 2.1 : Math.min(0.5, -0.1 + (t - at + 0.12) * 0.7)) : pace * t + Math.min(0, approach);
    writePose(data, { x, z: 0, yaw: 0, pose: moving ? "run" : "stand", t: moving ? t : 1, speed: scene === "kick" ? 4 : pace }, k, o);
    if (scene === "kick" && t > at - 0.34) {
      // Back, through the ball, up, and down again.
      const v = t - at, key = [[-0.34, -0.5, 0.6], [-0.14, -0.75, 1.55], [0, 0.28, 0.25], [0.17, 1.45, 0.08], [0.34, 1.2, 0.35], [0.75, 0, 0.05], [9, 0, 0.05]];
      let i = 0;
      while (i < key.length - 2 && key[i + 1][0] < v) i++;
      const w = smooth(Math.min(1, (v - key[i][0]) / (key[i + 1][0] - key[i][0])));
      swingLeg(data, o, k, mix(key[i][1], key[i + 1][1], w), mix(key[i][2], key[i + 1][2], w));
    }
    const home = scene === "run" || (scene === "catch" && t > at + 0.35) ? tuckBall(data, o, k) : null;
    const has = scene === "run" || (scene === "catch" && t >= at);
    if (has) holder[f] = 0;
    const u = t - at, chest = [x + 0.36, 1.32 * k, 0], wide = oneHand ? 0.5 : 0.06;
    const ball = scene === "catch" ? (u < 0 ? [x + 0.42 - u * 14, 1.62 * k - 2.2 * u - 4.9 * u * u + (oneHand ? 0.12 : 0), wide - u * 1.2] : [x + mix(0.42, 0.2, Math.min(1, u / 0.35)), mix(1.62, 1.18, Math.min(1, u / 0.35)) * k, mix(wide, 0.24, Math.min(1, u / 0.35))])
      : scene === "run" ? [x + 0.2, 1.14 * k, 0.24] : scene === "kick" ? (u < 0 ? [0.05, 0.14, 0.12] : [0.05 + 19 * u, 0.3 + 15 * u - 4.9 * u * u, 0.12 - u]) : [chest[0] + 30, 0.14, 0];
    complete(data, k, o);
    if (home) ball.splice(0, 3, ...home);
    data.set([...ball, 0, 0, 0.7071, 0.7071], o + PART_COUNT * 7);
  }
  const events: PlayLog["events"] = [{ t: 0.05, kind: "snap", who: 0 }];
  if (scene === "catch") { if (oneHand) events.push({ t: at - 0.35, kind: "move", move: "onehand", who: 0 }); events.push({ t: at, kind: "catch", who: 0 }); }
  if (scene === "block") events.push({ t: at, kind: "contact", who: 0, by: 1, value: 2 });
  if (scene === "kick") events.push({ t: at, kind: "kick", who: 0 });
  return { hz: HZ, frames, data, holder, players: [{ team: 0, ...man }] as unknown as PlayLog["players"], events };
}
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
