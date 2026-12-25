/** Footfalls for a film that is still being made: the same steps as stride.ts, with the next one always a guess until it lands. */
import { clamp, mix, norm, qRot, smooth, type V3 } from "../sim/math";
import { frameSize, PART_FLOATS, type PlayLog } from "../sim/log/playlog";
import { P, PART_COUNT } from "../sim/physics/body";
import { footOf, groundLength, stepLength, type Fall, type Foot } from "./stride";

interface Man { turn: number; pace: number; k: number; heft: number; x: number; z: number; vx: number; vz: number; way: V3; feet: [Side, Side] }
interface Side { was: Fall; is: Fall; next: Fall; count: number }
/** Below this many turns a second nobody is stepping. */
const STILL = 0.12;

export class LiveStrides {
  private readonly men: Man[];
  private seen = 0;
  constructor(private readonly log: PlayLog, scales: readonly number[]) {
    this.men = log.players.map((p, i) => {
      const none = (): Side => { const f: Fall = { on: 0, off: 99, x: 0, z: 0, way: [1, 0, 0] }; return { was: f, is: f, next: f, count: 0 }; };
      return { turn: (p.num * 0.37) % 1, pace: 0, k: scales[i] ?? 1, heft: clamp(((p.weightLb * 703) / (p.heightIn * p.heightIn) - 27) / 15, 0, 1), x: 0, z: 0, vx: 0, vz: 0, way: [1, 0, 0], feet: [none(), none()] };
    });
  }
  grow() {
    const { log } = this, size = frameSize(log.players.length), d = log.data, dt = 1 / log.hz;
    for (; this.seen < log.frames; this.seen++) {
      const f = this.seen, t = f * dt;
      this.men.forEach((m, i) => {
        const o = f * size + i * PART_COUNT * PART_FLOATS + P.pelvis * PART_FLOATS, first = f === 0;
        const [x, z] = [d[o], d[o + 2]], r = qRot([d[o + 3], d[o + 4], d[o + 5], d[o + 6]], [0, 0, 1]);
        const [vx, vz] = first ? [0, 0] : [(x - m.x) / dt, (z - m.z) / dt];
        m.vx += (vx - m.vx) * 0.22;
        m.vz += (vz - m.vz) * 0.22;
        m.pace = Math.hypot(m.vx, m.vz);
        const step = 2 * stepLength(m.pace, m.k, m.heft);
        if (m.pace > 0.25) m.turn += (m.pace * dt) / step;
        [m.x, m.z] = [x, z];
        m.way = norm([r[0], 0, r[2]], m.way);
        const rate = m.pace / step, span = groundLength(m.pace, m.k) / step;
        m.feet.forEach((s, n) => {
          const shift = n ? 0.5 : 0, side = m.k * mix(0.1, 0.045, smooth((m.pace - 1.5) / 6)) * (1 + 0.35 * m.heft) * (n ? -1 : 1);
          /** The foot of the step that comes down at `at`, seen from now. */
          const fall = (at: number): Fall => {
            const wait = rate > STILL ? (at - m.turn) / rate : 0.4, mid = rate > STILL ? wait + (span * 0.42) / rate : 0;
            return { on: t + wait, off: t + (rate > STILL ? wait + span / rate : 9), x: m.x + m.vx * mid + m.way[2] * side, z: m.z + m.vz * mid - m.way[0] * side, way: m.way };
          };
          const c = Math.floor(m.turn - shift);
          if (first) { s.count = c; s.is = s.was = { ...fall(m.turn), on: 0, off: 99 }; }
          else if (c > s.count) { s.count = c; s.was = s.is; s.is = { ...s.next, on: t }; }
          // How long it stays down depends on how fast he goes over it.
          s.is.off = t < s.is.off || rate <= STILL ? (rate > STILL ? Math.max(s.is.on + 0.05, t + (c + shift + span - m.turn) / rate) : t + 9) : s.is.off;
          s.next = fall(c + 1 + shift);
        });
      });
    }
  }
  speed(i: number, _t: number) { return this.men[i].pace; }
  phase(i: number, _t: number) { const x = this.men[i].turn; return x - Math.floor(x); }
  foot(i: number, side: 1 | -1, t: number): Foot {
    const m = this.men[i], s = m.feet[side > 0 ? 0 : 1];
    return t < s.is.on - 0.001 ? footOf(s.was, s.is, t, m.pace, m.k) : footOf(s.is, s.next, t, m.pace, m.k);
  }
}
