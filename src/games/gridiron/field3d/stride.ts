/**
 * Where a running man's feet come down. The recording says where his hips go; this works out the footfalls that take them there:
 * each foot is put on the grass once, stays on that spot while he passes over it, rolls off the toe and swings through to the next
 * one. It is worked out for the whole film when it is loaded, so any moment of it can be asked for in any order.
 */
import { clamp, mix, norm, qRot, smooth, type V3 } from "../sim/math";
import { frameSize, PART_FLOATS, type PlayLog } from "../sim/log/playlog";
import { P, PART_COUNT } from "../sim/physics/body";

/** One foot on the grass: from, to, where its middle is, and which way it points. */
export interface Fall { on: number; off: number; x: number; z: number; way: V3 }
/** Where an ankle is, how far the toe points down, and which way the foot points. */
export interface Foot { ankle: V3; toe: number; way: V3; planted: boolean }

/** Metres from one foot to the other: a walk, a jog, a sprint. Heavy men take shorter ones. */
export const stepLength = (speed: number, k: number, heft = 0) => k * (0.52 + 0.157 * Math.min(speed, 10.5)) * (1 - 0.1 * heft);
/** Metres he travels while one foot is down. */
export const groundLength = (speed: number, k: number) => Math.min(k * (0.62 + 0.024 * speed), stepLength(speed, k) * 1.25);
/** The highest an ankle comes on its way through: a shuffle, a jog, and knee height at a sprint. */
export const swingHeight = (speed: number, k: number) => k * Math.min(0.42, 0.06 + 0.037 * speed);
/** Ankle over the sole, ankle to the ball of the foot, and to the heel. */
const ANKLE = 0.09, BALL = 0.13;

export class Strides {
  private readonly falls: Array<[Fall[], Fall[]]>;
  /** How far round each man is at each frame; a whole number is his left foot coming down. */
  private readonly turns: Float32Array[];
  private readonly pace: Float32Array[];
  private readonly hz: number;
  constructor(log: PlayLog, private readonly scales: readonly number[]) {
    const size = frameSize(log.players.length), n = log.frames;
    this.hz = log.hz;
    this.falls = [];
    this.turns = [];
    this.pace = [];
    log.players.forEach((man, i) => {
      const o = i * PART_COUNT * PART_FLOATS + P.pelvis * PART_FLOATS, k = scales[i] ?? 1, d = log.data;
      const heft = clamp(((man.weightLb * 703) / (man.heightIn * man.heightIn) - 27) / 15, 0, 1);
      const x = new Float32Array(n), z = new Float32Array(n), v = new Float32Array(n), turn = new Float32Array(n);
      const reach = Math.max(1, Math.round(log.hz * 0.05));
      for (let f = 0; f < n; f++) {
        let [sx, sz, c] = [0, 0, 0];
        for (let g = Math.max(0, f - reach); g <= Math.min(n - 1, f + reach); g++) { sx += d[g * size + o]; sz += d[g * size + o + 2]; c++; }
        x[f] = sx / c; z[f] = sz / c;
      }
      const wide = Math.max(1, Math.round(log.hz * 0.08));
      for (let f = 0; f < n; f++) { const a = Math.max(0, f - wide), b = Math.min(n - 1, f + wide); v[f] = b > a ? (Math.hypot(x[b] - x[a], z[b] - z[a]) * log.hz) / (b - a) : 0; }
      turn[0] = (man.num * 0.37) % 1;
      for (let f = 1; f < n; f++) turn[f] = turn[f - 1] + Math.hypot(x[f] - x[f - 1], z[f] - z[f - 1]) / (2 * stepLength(v[f], k, heft));
      const facing = (f: number): V3 => {
        const q = f * size + o + 3, r = qRot([d[q], d[q + 1], d[q + 2], d[q + 3]], [0, 0, 1]);
        return norm([r[0], 0, r[2]], [1, 0, 0]);
      };
      const at = (turns: number): number => { let [a, b] = [0, n - 1]; while (b - a > 1) { const m = (a + b) >> 1; if (turn[m] <= turns) a = m; else b = m; } return a + clamp((turns - turn[a]) / Math.max(1e-6, turn[b] - turn[a]), 0, 1); };
      const both = ([1, -1] as const).map((s) => {
        const list: Fall[] = [], shift = s > 0 ? 0 : 0.5;
        for (let c = Math.floor(turn[0] - shift) - 1; c + shift <= turn[n - 1] + 1; c++) {
          const down = c + shift, f0 = clamp(at(down), 0, n - 1), speed = v[Math.round(f0)];
          const span = groundLength(speed, k) / (2 * stepLength(speed, k, heft));
          const under = clamp(at(down + span * 0.42), 0, n - 1), g = Math.floor(under), h = Math.min(n - 1, g + 1), u = under - g, way = facing(g);
          // Feet nearly on one line at a sprint, a hand's width apart at a walk.
          const side = k * mix(0.1, 0.045, smooth((speed - 1.5) / 6)) * (1 + 0.35 * heft) * s;
          // Before the film begins and after it ends he goes on the way he was going.
          const before = Math.min(0, down + span * 0.42 - turn[0]), after = Math.max(0, down + span * 0.42 - turn[n - 1]);
          const go = 2 * stepLength(speed, k, heft) * (before + after);
          const off = clamp(at(down + span), 0, n - 1);
          list.push({ on: f0 / log.hz, off: Math.max(off, f0 + 0.5) / log.hz, x: mix(x[g], x[h], u) + way[2] * side + way[0] * go, z: mix(z[g], z[h], u) - way[0] * side + way[2] * go, way });
        }
        return list;
      });
      this.falls.push(both as [Fall[], Fall[]]);
      this.turns.push(turn);
      this.pace.push(v);
    });
  }
  private read(list: Float32Array, t: number): number {
    const f = clamp(t * this.hz, 0, list.length - 1), a = Math.floor(f);
    return mix(list[a], list[Math.min(list.length - 1, a + 1)], f - a);
  }
  /** Metres a second, evened out over a step. */
  speed(i: number, t: number) { return this.read(this.pace[i], t); }
  /** How far round he is: 0 as the left foot lands, a half as the right one does. */
  phase(i: number, t: number) { const x = this.read(this.turns[i], t); return x - Math.floor(x); }
  /** One of his feet: `side` 1 is the left. */
  foot(i: number, side: 1 | -1, t: number): Foot {
    const k = this.scales[i] ?? 1, list = this.falls[i][side > 0 ? 0 : 1], v = this.speed(i, t);
    let n = 0;
    while (n < list.length - 2 && list[n + 1].on <= t) n++;
    return footOf(list[n], list[n + 1] ?? list[n], t, v, k);
  }
}
/** Between one footfall and the next: on the spot, or on its way through. */
export function footOf(a: Fall, b: Fall, t: number, v: number, k: number): Foot {
  {
    const fast = smooth((v - 2) / 5);
    const lands = mix(-0.22, 0.06, fast), leaves = mix(0.55, 0.95, fast);
    /** The ankle, with the ball of the foot on the spot and the toe pointing down by `toe`. */
    const over = (x: number, z: number, way: V3, toe: number): V3 => {
      const [c, s] = [Math.cos(toe), Math.sin(toe)], back = toe < 0 ? BALL : BALL * c - ANKLE * s, up = toe < 0 ? ANKLE + 0.02 * Math.min(1, -toe * 4) : ANKLE * c + BALL * s;
      return [x + way[0] * (BALL * 0.5 - back) * k, up * k, z + way[2] * (BALL * 0.5 - back) * k];
    };
    if (t <= a.off) {
      const u = clamp((t - a.on) / Math.max(1e-3, a.off - a.on), 0, 1);
      const toe = u < 0.2 ? mix(lands, 0, smooth(u / 0.2)) : leaves * smooth((u - 0.5) / 0.5);
      return { ankle: over(a.x, a.z, a.way, toe), toe, way: a.way, planted: true };
    }
    const u = clamp((t - a.off) / Math.max(1e-3, b.on - a.off), 0, 1);
    const from = over(a.x, a.z, a.way, leaves), to = over(b.x, b.z, b.way, lands);
    // Up behind him first, then forward with the knee, and down in front.
    const go = smooth(clamp(u * 1.04, 0, 1)), high = swingHeight(v, k) * Math.sin(Math.PI * Math.min(1, u ** 0.82)) ** 1.15;
    const way = norm([mix(a.way[0], b.way[0], u), 0, mix(a.way[2], b.way[2], u)], a.way);
    return { ankle: [mix(from[0], to[0], go), mix(from[1], to[1], u) + high, mix(from[2], to[2], go)], toe: mix(leaves, lands, smooth(clamp(u * 1.35, 0, 1))), way, planted: false };
  }
}
