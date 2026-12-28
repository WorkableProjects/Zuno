/** Short scenes with a head coach, between plays: what he does when something has just happened to him. Who, where, when and the camera. */
import { clamp, mix, smooth, type V3 } from "../sim/math";
import type { Shot } from "./cameras";
import type { Act, Goal } from "./life";

export const BITS = ["slam", "qbtalk", "signal", "rookie", "pace", "hug", "huddle", "stare", "bath"] as const;
export type Bit = (typeof BITS)[number];
interface Beat { t: number; /** 0 the coach, 1 and 2 the players with him. */ who: 0 | 1 | 2; act: Act; x?: number; z?: number; yaw?: number; pace?: number; talk?: boolean }
export interface BitPlan { long: number; men: 0 | 1 | 2; at: Array<{ x: number; z: number; yaw: number; act: Act }>; beats: Beat[]; shot: { from: V3; to: V3; aim: V3; fov: number } }
const H = Math.PI / 2, P = Math.PI;
/** Everything as if the field were in front of him (+z) and he stood on the spot. */
export const BIT: Record<Bit, BitPlan> = {
  slam: { long: 5, men: 0, at: [{ x: 0, z: 0, yaw: H, act: "palms" }], beats: [{ t: 0.9, who: 0, act: "slam" }, { t: 3.2, who: 0, act: "hips", x: 0.7, pace: 1 }], shot: { from: [1.5, 1.6, 3.5], to: [0.9, 1.45, 3], aim: [0.1, 1.2, 0], fov: 36 } },
  qbtalk: { long: 6.4, men: 1, at: [{ x: -0.45, z: 0, yaw: 0.35, act: "card" }, { x: 0.5, z: 0.1, yaw: P - 0.35, act: "listen" }], beats: [{ t: 2, who: 0, act: "poke", talk: true }, { t: 2.4, who: 1, act: "nod" }, { t: 4, who: 0, act: "shoulder", talk: true }], shot: { from: [-0.7, 1.55, 3.2], to: [0.2, 1.5, 2.7], aim: [0, 1.38, 0], fov: 34 } },
  signal: { long: 5, men: 0, at: [{ x: 0, z: 0, yaw: H, act: "ear" }], beats: [{ t: 1.4, who: 0, act: "sign", talk: true }, { t: 4, who: 0, act: "clap" }], shot: { from: [-1.1, 1.5, 3.6], to: [-0.4, 1.45, 2.9], aim: [0, 1.25, 0], fov: 36 } },
  rookie: { long: 5.6, men: 1, at: [{ x: -0.4, z: 0, yaw: 0.2, act: "shoulder" }, { x: 0.42, z: 0.05, yaw: P - 0.25, act: "chin" }], beats: [{ t: 0.1, who: 0, act: "shoulder", talk: true }, { t: 2.4, who: 1, act: "nod" }, { t: 4.1, who: 0, act: "clap" }], shot: { from: [1, 1.62, 3], to: [0.4, 1.55, 2.5], aim: [0.02, 1.42, 0], fov: 34 } },
  pace: { long: 6, men: 0, at: [{ x: -1.6, z: 0, yaw: 0, act: "ear" }], beats: [{ t: 0.05, who: 0, act: "ear", x: 1.3, yaw: 0, pace: 1.25, talk: true }, { t: 2.9, who: 0, act: "card" }, { t: 4.1, who: 0, act: "ear", x: -0.6, yaw: P, pace: 1.25, talk: true }], shot: { from: [0, 1.55, 4.2], to: [0.2, 1.5, 3.7], aim: [0, 1.2, 0], fov: 38 } },
  hug: { long: 4.8, men: 1, at: [{ x: -0.6, z: 0, yaw: 0, act: "clap" }, { x: 1.9, z: 0.2, yaw: P, act: "cheer" }], beats: [{ t: 0.1, who: 1, act: "bear", x: 0.18, z: 0, yaw: P, pace: 3 }, { t: 1, who: 0, act: "bear", x: -0.18, yaw: 0, pace: 1.4 }, { t: 3.6, who: 0, act: "clap" }], shot: { from: [-1.4, 1.6, 3.2], to: [-0.5, 1.55, 2.7], aim: [0.02, 1.35, 0], fov: 35 } },
  huddle: { long: 6, men: 2, at: [{ x: 0, z: -0.5, yaw: H, act: "yell" }, { x: -0.72, z: 0.32, yaw: -0.7, act: "huddle" }, { x: 0.72, z: 0.32, yaw: P + 0.7, act: "huddle" }], beats: [{ t: 0.05, who: 0, act: "yell", talk: true }, { t: 3, who: 0, act: "poke", talk: true }, { t: 4.6, who: 0, act: "fist" }, { t: 4.8, who: 1, act: "fist" }, { t: 4.8, who: 2, act: "fist" }], shot: { from: [1.3, 1.9, 3.2], to: [0.5, 1.75, 2.8], aim: [0, 1.25, -0.2], fov: 36 } },
  stare: { long: 4.4, men: 0, at: [{ x: 0, z: 0, yaw: H, act: "fold" }], beats: [{ t: 1.8, who: 0, act: "chin" }], shot: { from: [0.5, 1.58, 2.4], to: [0.25, 1.6, 1.7], aim: [0, 1.5, 0], fov: 32 } },
  bath: { long: 6.4, men: 2, at: [{ x: 0, z: 0, yaw: H, act: "clap" }, { x: -2.6, z: -1.3, yaw: 0.4, act: "show" }, { x: -2.2, z: -0.6, yaw: 0.2, act: "cheer" }], beats: [{ t: 0.05, who: 1, act: "show", x: -0.12, z: -0.72, yaw: H, pace: 2 }, { t: 0.05, who: 2, act: "cheer", x: 0.75, z: -0.62, yaw: H + 0.4, pace: 2.2 }, { t: 1.75, who: 1, act: "score" }, { t: 2.1, who: 0, act: "crown" }, { t: 3.4, who: 0, act: "score" }, { t: 3.6, who: 1, act: "bear", pace: 1 }], shot: { from: [1.2, 1.7, 4.1], to: [0.4, 1.55, 3.4], aim: [0, 1.4, 0], fov: 38 } },
};
export const BATH = { pour: 1.95, dry: 3 } as const;
/** `out` is 1 on the near sideline, where the field is toward +z, and -1 on the far one. */
export function bitGoal(p: { x?: number; z?: number; yaw?: number; act: Act; pace?: number }, at: { x: number; z: number }, out: 1 | -1): Partial<Goal> {
  return { act: p.act, ...(p.x !== undefined ? { x: at.x + p.x } : {}), ...(p.z !== undefined ? { z: at.z + p.z * out } : {}), ...(p.yaw !== undefined ? { yaw: p.yaw * out } : {}), ...(p.pace ? { pace: p.pace } : {}) };
}
export function bitShot(b: Bit, t: number, at: { x: number; z: number }, out: 1 | -1, open: number): Shot {
  const { shot, long } = BIT[b], u = smooth(clamp(t / long, 0, 1)), k = (i: 0 | 1 | 2) => mix(shot.from[i], shot.to[i], u);
  return { eye: [at.x + k(0) * open, k(1), at.z + k(2) * out * open], target: [at.x + shot.aim[0], shot.aim[1], at.z + shot.aim[2] * out], fov: shot.fov };
}
