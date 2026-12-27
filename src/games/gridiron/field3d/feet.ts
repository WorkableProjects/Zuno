/**
 * Where both feet of every man are at every moment of a film, one path for each. A foot that is down does not move, not by a
 * centimetre, whatever the body over it does: blocked, shoved, shuffling or turning round. To get anywhere it has to be lifted.
 * Running it follows the footfalls of stride.ts; slower than that it stands where the physics had it until that is no longer under
 * him, and then takes a step there.
 */
import { atan2, clamp, mix, norm, PI, qRot, scale, sin, smooth, sub, type Quat, type V3 } from "../sim/math";
import { frameSize, PART_FLOATS, type PlayLog } from "../sim/log/playlog";
import { CENTRE, P, PART_COUNT, PIVOT } from "../sim/physics/body";
import type { Foot } from "./stride";

interface Strider { speed(i: number, t: number): number; foot(i: number, side: 1 | -1, t: number): Foot }
interface One { x: number; z: number; y: number; toe: number; way: V3; run: boolean; off: [number, number]; step: number; from: [number, number]; to: [number, number]; sure: number }
/** Ankle x, y, z, toe down, way x and z, and 1 while it is planted. */
const N = 7;
/** Metres a second at which he starts to stride, and at which he stops again. */
const GO = 0.95, STOP = 0.55;
/** How far the ground under him may get from the foot before it moves, of his size, and how long that step takes. */
const AWAY = 0.13, STEP = 0.2;
const ANKLE = 0.09;

export class Feet {
  private out: Float32Array;
  private seen = 0;
  private readonly men: One[][];
  private readonly each: number;
  constructor(private readonly log: PlayLog, private readonly strides: Strider, private readonly scales: readonly number[], private readonly live = false) {
    this.each = log.players.length * 2 * N;
    this.out = new Float32Array(this.each * Math.max(1, live ? 240 : log.frames));
    this.men = log.players.map(() => [0, 1].map(() => ({ x: 0, z: 0, y: 0, toe: 0, way: [1, 0, 0] as V3, run: false, off: [0, 0], step: -1, from: [0, 0], to: [0, 0], sure: 0 })));
    this.grow();
  }
  /** Works out whatever has been filmed since the last time. */
  grow() {
    const { log } = this;
    if (this.out.length < log.frames * this.each) { const more = new Float32Array(log.frames * this.each * 2); more.set(this.out); this.out = more; }
    for (; this.seen < log.frames; this.seen++) for (let i = 0; i < log.players.length; i++) this.frame(this.seen, i);
  }
  /** The ankle in the film itself, the way that foot points, and how far its toe points down. */
  private film(f: number, i: number, n: number): { at: V3; way: V3; toe: number } {
    const d = this.log.data, k = this.scales[i] ?? 1, part = n ? P.footR : P.footL, o = f * frameSize(this.log.players.length) + (i * PART_COUNT + part) * PART_FLOATS;
    const q: Quat = [d[o + 3], d[o + 4], d[o + 5], d[o + 6]], a = qRot(q, scale(sub(PIVOT[part], CENTRE[part]), k)), z = qRot(q, [0, 0, 1]);
    return { at: [d[o] + a[0], d[o + 1] + a[1], d[o + 2] + a[2]], way: norm([z[0], 0, z[2]], [1, 0, 0]), toe: clamp(-atan2(z[1], Math.sqrt(z[0] * z[0] + z[2] * z[2])), -0.3, 1) };
  }
  private frame(f: number, i: number) {
    const { log, strides } = this, dt = 1 / log.hz, t = f * dt, k = this.scales[i] ?? 1, both = this.men[i], v = strides.speed(i, t), first = f === 0;
    both.forEach((s, n) => {
      const film = this.film(f, i, n), run = !first && (s.run ? v > STOP : v > GO), other = both[1 - n];
      let planted = true, y = film.at[1], toe = film.toe, way = film.way;
      if (first) { s.x = film.at[0]; s.z = film.at[2]; s.y = y; s.way = way; }
      else if (run) {
        const x = strides.foot(i, n ? -1 : 1, t);
        if (!s.run) { s.off = [s.x - x.ankle[0], s.z - x.ankle[2]]; s.step = -1; }
        // What is left between the two is made up while the foot is in the air, and only then.
        const far = Math.sqrt(s.off[0] ** 2 + s.off[1] ** 2);
        if (!x.planted || far > 0.55 * k) { const less = x.planted ? 0.7 : 0.8; s.off = [s.off[0] * less, s.off[1] * less]; }
        s.x = x.ankle[0] + s.off[0];
        s.z = x.ankle[2] + s.off[1];
        [y, toe, way, planted] = [x.ankle[1], x.toe, x.way, x.planted];
      } else {
        const gone = Math.sqrt((film.at[0] - s.x) ** 2 + (film.at[2] - s.z) ** 2);
        // Coming out of a run the foot in the air is put down where he stops.
        const start = s.step < 0 && (gone > AWAY * k || (s.run && s.y > 0.16 * k)) && (other.step < 0 || gone > 0.34 * k);
        if (start) { s.step = t; s.from = [s.x, s.z]; }
        if (s.step >= 0) {
          const u = clamp((t - s.step) / STEP, 0, 1), left = STEP * (1 - u), g = Math.min(log.frames - 1, f + Math.round(left * log.hz)), there = this.live ? film : this.film(g, i, n);
          const go = smooth(u);
          s.x = mix(s.from[0], there.at[0], go);
          s.z = mix(s.from[1], there.at[2], go);
          y = Math.max(y, (ANKLE + 0.065 * sin(PI * u)) * k);
          toe = mix(toe, 0.35 * sin(PI * u), 0.6);
          planted = false;
          if (u >= 1) s.step = -1;
        }
      }
      s.run = run;
      // Between two ways of moving it is eased over; in a stride the roll off the toe is exact, or the toe would creep.
      s.sure = run ? Math.min(1, s.sure + 0.12) : Math.max(0, s.sure - 0.12);
      s.y = first ? y : mix(s.y, y, mix(0.55, 1, s.sure));
      s.toe = first ? toe : mix(s.toe, toe, mix(0.45, 1, s.sure));
      // A foot on the grass does not turn on it either.
      const by = planted && !first ? mix(0.06, 1, s.sure) : mix(0.3, 1, s.sure);
      s.way = norm([mix(s.way[0], way[0], by), 0, mix(s.way[2], way[2], by)], way);
      this.out.set([s.x, s.y, s.z, s.toe, s.way[0], s.way[2], planted ? 1 : 0], f * this.each + (i * 2 + n) * N);
    });
  }
  /** One of his feet: `side` 1 is the left. */
  foot(i: number, side: 1 | -1, t: number): Foot {
    const f = clamp(t * this.log.hz, 0, Math.max(0, this.seen - 1)), a = Math.floor(f), b = Math.min(this.seen - 1, a + 1), u = f - a, o = (i * 2 + (side > 0 ? 0 : 1)) * N, p = a * this.each + o, q = b * this.each + o, d = this.out;
    const m = (c: number) => mix(d[p + c], d[q + c], u);
    return { ankle: [m(0), m(1), m(2)], toe: m(3), way: norm([m(4), 0, m(5)], [1, 0, 0]), planted: d[p + 6] > 0 };
  }
}
