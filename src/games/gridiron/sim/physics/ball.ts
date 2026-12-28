/**
 * The ball in flight, in hands and on the ground. It has one owner at a time (see ../../gmBall.ts). While it is held it is
 * not a physics body at all: its place is worked out from the hands, so there is nothing that could come loose.
 */
import { add, atan2, cross, dist, dot, len, lerp3, norm, perp, qAxis, qBasis, qInv, qMul, qRot, qSlerp, scale, smooth, sub, type Quat, type V3 } from "../math";
import { P, type PlayerBody } from "./body";
import { DT, GRAVITY } from "./units";
import type { World } from "./world";

export const BALL_MASS = 0.41;
const HALF_LONG = 0.14;
const HALF_WIDE = 0.085;
const AIR = 1.2;
const AREA = 3.141592653589793 * HALF_WIDE * HALF_WIDE;
export const SPIRAL = 62.8;
/** Resistance to turning, about the long axis and across it. */
const ALONG = 1.94e-3;
const ACROSS = 3.21e-3;
const SLICES = 8;

/** Drag on the ball: nose-on 0.14, side-on 0.85. */
const dragOf = (sinSq: number) => 0.14 + 0.71 * sinSq;

export type BallMode = "held" | "air" | "loose" | "dead";

/** How long it takes to put the ball in the other arm. */
const TRADE = 0.26;
export class Ball {
  readonly body: number;
  mode: BallMode = "dead";
  /** Moved by hand (waiting on the turf, or on its way back from the center) instead of by the engine. */
  scripted = false;
  holder: PlayerBody | null = null;
  pos: V3;
  rot: Quat = [0, 0, 0, 1];
  private since = 0;
  private from: V3 = [0, 0, 0];
  private fromRot: Quat = [0, 0, 0, 1];
  /** Hand that took the catch, until the ball is tucked away. */
  first: "L" | "R" | null = null;
  private swap = -1;
  wind: V3 = [0, 0, 0];
  /** Angular momentum, and the spin last handed to the engine. */
  private clearIn = 0;
  private angular: V3 | null = null;
  private given: V3 = [0, 0, 0];

  constructor(private w: World, at: V3) {
    const points: V3[] = [];
    // A pointed ellipsoid: rings that narrow faster than a circle toward the tips.
    for (const [x, r] of [[-1, 0.06], [-0.72, 0.58], [-0.36, 0.9], [0, 1], [0.36, 0.9], [0.72, 0.58], [1, 0.06]]) {
      const n = r < 0.1 ? 3 : 8;
      for (let i = 0; i < n; i++) {
        const a = i / n;
        // Eight fixed directions keep the shape exactly the same in every browser.
        const c = [1, Math.SQRT1_2, 0, -Math.SQRT1_2, -1, -Math.SQRT1_2, 0, Math.SQRT1_2][Math.floor(a * 8)];
        const s = [0, Math.SQRT1_2, 1, Math.SQRT1_2, 0, -Math.SQRT1_2, -1, -Math.SQRT1_2][Math.floor(a * 8)];
        points.push([x * HALF_LONG, c * r * HALF_WIDE, s * r * HALF_WIDE]);
      }
    }
    this.pos = at;
    this.body = w.add({ shape: { kind: "hull", points, round: 0.01 }, pos: at, mass: BALL_MASS, inertia: [ALONG, ACROSS, ACROSS], layer: "ball", friction: 0.6, bounce: 0.55, fast: true });
  }

  /** Give the ball to someone. `grabbed` keeps it where it was caught and draws it in to the hands. */
  give(p: PlayerBody, grabbed: boolean) {
    this.scripted = false;
    this.from = this.pos;
    this.fromRot = this.rot;
    this.first = grabbed ? (dist(this.pos, p.hand("L")) < dist(this.pos, p.hand("R")) ? "L" : "R") : null;
    this.swap = -1;
    this.since = 0;
    this.trade = -1;
    p.trading = false;
    this.w.present(this.body, false);
    this.mode = "held";
    this.holder = p;
    this.carry(0);
  }

  /** Sideways pull in flight, for each metre a second: a kick with a hook in it. */
  bend = 0;
  /** The only way out of someone's hands. */
  release(vel: V3, spin: V3, mode: "air" | "loose", rot = this.rot, bend = 0) {
    this.bend = bend;
    this.broad = 0.01;
    this.scripted = false;
    this.w.present(this.body, true);
    this.w.place(this.body, this.pos, rot, vel, spin);
    this.trade = -1;
    if (this.holder) {
      this.holder.trading = false;
      this.w.ignore(this.body, this.holder.id);
      this.clearIn = 0.3;
    }
    this.rot = rot;
    this.angular = null;
    this.mode = mode;
    this.holder = null;
    this.first = null;
  }

  /** Where the ball belongs in the holder's hands. */
  private rest(arm = this.holder!.carries): { pos: V3; rot: Quat } {
    const p = this.holder!, left = arm === "L";
    const r = this.w.rot(p.parts[left ? P.foreL : P.foreR]);
    const along = qRot(r, [left ? 1 : -1, 0, 0]);
    // Tucked against the inside of the forearm, nose in the hand.
    const pos = add(p.hand(arm), add(scale(along, -0.06), qRot(r, [0, 0.0, 0.085])));
    return { pos, rot: r };
  }

  private trade = -1;
  /** Into his other arm. True when it goes: not while he is still catching it, or already changing. */
  change(arm: "L" | "R"): boolean {
    const p = this.holder;
    if (!p || this.mode !== "held" || this.first || this.trade >= 0 || p.carries === arm) return false;
    p.carries = arm;
    p.trading = true;
    this.trade = 0;
    return true;
  }
  /** Just caught: the hand it came to may as well keep it. */
  keep(): boolean {
    const p = this.holder;
    if (!p || !this.first || this.swap >= 0 || p.carries === this.first) return false;
    p.carries = this.first;
    return true;
  }
  /** In the first moment of a catch. */
  get arriving() { return this.first !== null && this.since < 0.13; }

  carry(dt: number) {
    if (this.mode !== "held" || !this.holder) return;
    this.since += dt;
    const tuck = this.rest();
    if (!this.first) {
      this.pos = tuck.pos;
      this.rot = tuck.rot;
      if (this.trade >= 0) {
        // Across his body, both arms round it, never out in the open.
        this.trade += dt;
        const u = smooth(this.trade / TRADE), old = this.rest(this.holder.carries === "L" ? "R" : "L");
        this.pos = lerp3(old.pos, tuck.pos, u);
        this.rot = qSlerp(old.rot, tuck.rot, u);
        if (this.trade >= TRADE) { this.trade = -1; this.holder.trading = false; }
      }
      this.reachIn();
      return;
    }
    // Into the hand that caught it, then across to the carrying arm once the hands are together.
    const palm = this.holder.hand(this.first);
    const other = this.holder.hand(this.first === "L" ? "R" : "L");
    // The other hand comes to it before it goes anywhere, unless that hand is busy.
    if (this.swap < 0 && this.since > 0.12 && (dist(palm, other) < 0.24 || this.since > 0.42)) this.swap = this.since;
    const near = lerp3(this.from, palm, 0.75 * smooth(this.since / 0.12));
    if (this.since < 0.12) this.from = add(this.from, scale(this.holder.comVel, dt));
    const inHand = this.since < 0.12 ? near : lerp3(palm, add(palm, scale(norm(sub(this.holder.part(P.chest), palm)), 0.06)), 1);
    const u = this.swap < 0 ? 0 : smooth((this.since - this.swap) / 0.1);
    this.pos = lerp3(inHand, tuck.pos, u);
    this.rot = qSlerp(this.fromRot, tuck.rot, u);
    if (u >= 1) this.first = null;
    this.reachIn();
  }
  /** At full stretch the ball is never further out than a standing man's arms really go. */
  private reachIn() {
    const p = this.holder!;
    if (p.down) return;
    const hip = p.part(P.pelvis);
    const x = this.pos[0] - hip[0];
    const z = this.pos[2] - hip[2];
    const l = Math.sqrt(x * x + z * z);
    if (l > 1) this.pos = [hip[0] + x / l, this.pos[1], hip[2] + z / l];
  }

  /**
   * Air forces and turning for the coming step. A spiral turns half a radian per step, too coarse for the engine's own gyro
   * maths, so its turning is worked out here in small slices and handed over as one clean rotation.
   */
  /** How hard the ground holds on to a ball rolling over it: dry grass, less when it is wet, far more in snow. */
  grass = 1.5;
  /** How side-on it has really been flying, over about the last half turn: 0 for a clean spiral, about 0.5 end over end. */
  broad = 0.01;
  fly() {
    if (this.scripted || (this.mode !== "air" && this.mode !== "loose")) return;
    const w = this.w;
    const v = sub(w.vel(this.body), this.wind);
    const s = len(v);
    const dir: V3 = s > 0.01 ? scale(v, 1 / s) : [1, 0, 0];
    const start = w.rot(this.body);
    const now = w.spin(this.body);
    // Momentum carries over from the last step unless something hit the ball.
    let turnOf = this.angular;
    if (!turnOf || len(sub(now, this.given)) > 1e-3) {
      const n = qRot(start, [1, 0, 0]);
      turnOf = add(scale(now, ACROSS), scale(n, (ALONG - ACROSS) * dot(now, n)));
    }
    let q = start;
    let drag = 0;
    let flat = 0;
    const h = DT / SLICES;
    const spinOf = (l: V3, n: V3) => add(scale(l, 1 / ACROSS), scale(n, (1 / ALONG - 1 / ACROSS) * dot(l, n)));
    const push = (l: V3, n: V3) => {
      const side = sub(l, scale(n, dot(l, n)));
      return sub(scale(cross(dir, n), 6.5e-4 * s * s * dot(n, dir)), scale(side, (1.5e-4 * s) / ACROSS));
    };
    const by = (from: Quat, spin: V3, t: number): Quat => {
      const rate = len(spin);
      return rate < 1e-6 ? from : qMul(qAxis(scale(spin, 1 / rate), rate * t), from);
    };
    for (let i = 0; i < SLICES; i++) {
      const n0 = qRot(q, [1, 0, 0]);
      const half = by(q, spinOf(turnOf, n0), h / 2);
      const nm = qRot(half, [1, 0, 0]);
      const lm = add(turnOf, scale(push(turnOf, n0), h / 2));
      q = by(q, spinOf(lm, nm), h);
      turnOf = add(turnOf, scale(push(lm, nm), h));
      const c = dot(nm, dir);
      drag += dragOf(1 - c * c) / SLICES;
      flat += (1 - c * c) / SLICES;
    }
    this.angular = turnOf;
    this.broad += (flat - this.broad) * Math.min(1, DT / 0.12);
    // A ball struck off centre is pulled across its own path until something touches it.
    w.force(this.body, add(scale(dir, -0.5 * AIR * drag * AREA * s * s), this.mode === "air" && this.bend ? scale([-v[2], 0, v[0]], BALL_MASS * this.bend) : [0, 0, 0]));
    // Rolling: long grass takes the speed out of it, and it settles instead of sliding on for ever.
    if (this.mode === "loose" && this.pos[1] < 0.16) { const g = w.vel(this.body); w.force(this.body, [-g[0] * BALL_MASS * this.grass, 0, -g[2] * BALL_MASS * this.grass]); }
    const d = qMul(q, qInv(start));
    const sign = d[3] < 0 ? -1 : 1;
    const half = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    const angle = 2 * atan2(half, d[3] * sign);
    w.turnAt(this.body, half < 1e-9 ? [0, 0, 0] : scale([d[0], d[1], d[2]], (sign * angle) / (half * DT)));
    this.given = w.spin(this.body);
  }

  /** Put it somewhere without letting the engine touch it. */
  set(pos: V3, rot: Quat) {
    this.w.present(this.body, false);
    this.scripted = true;
    this.pos = pos;
    this.rot = rot;
  }

  after() {
    if (this.mode === "held" || this.scripted) return;
    if (this.clearIn > 0 && (this.clearIn -= DT) <= 0) this.w.ignore(this.body, -1);
    this.pos = this.w.pos(this.body);
    this.rot = this.w.rot(this.body);
  }
}

/** Rotation that points the ball's nose along `dir`. */
export const noseTo = (dir: V3): Quat => {
  const x = norm(dir);
  const y = perp(x, [0, 1, 0]);
  return qBasis(x, y, cross(x, y));
};

/** Flight of a clean spiral, stepped the same way as the real one. `broad` is how side-on it flies: about 0.6 for a ball tumbling end over end. Calls `each` until it returns true or time runs out. */
export function forecast(pos: V3, vel: V3, wind: V3, seconds: number, each: (t: number, p: V3, v: V3) => boolean, broad = 0.01, bend = 0) {
  let p = pos;
  let v = vel;
  const h = DT * 2;
  for (let t = h; t <= seconds; t += h) {
    const a = sub(v, wind);
    const s = len(a);
    const drag = (0.5 * AIR * dragOf(broad) * AREA * s) / BALL_MASS;
    v = [v[0] - (a[0] * drag + a[2] * bend) * h, v[1] - (a[1] * drag + GRAVITY) * h, v[2] - (a[2] * drag - a[0] * bend) * h];
    p = add(p, scale(v, h));
    if (each(t, p, v)) return;
  }
}

/** Launch velocity that puts a clean spiral on `target(t)` as it gets there: the flattest throw his arm can make, or with `hang` one that stays up at least that many seconds. */
export function aimThrow(from: V3, target: (t: number) => V3, speed: number, wind: V3, hang = 0.35): { vel: V3; time: number } {
  let best: { vel: V3; time: number } | null = null;
  let slowest = Infinity;
  for (let time = hang; time <= 8; time += 0.05) {
    const goal = target(time);
    const d = sub(goal, from);
    let vel: V3 = [d[0] / time, d[1] / time + 0.5 * GRAVITY * time, d[2] / time];
    for (let n = 0; n < 3; n++) {
      let end: V3 = from;
      let at = 0;
      forecast(from, vel, wind, time, (t, p) => {
        end = p;
        at = t;
        return false;
      });
      vel = add(vel, scale(sub(goal, end), 1 / at));
    }
    const s = len(vel);
    if (s < slowest) {
      slowest = s;
      best = { vel, time };
    }
    if (s <= speed) return { vel, time };
  }
  // Out of range: the throw that comes closest to what he can do.
  return { vel: scale(best!.vel, speed / slowest), time: best!.time };
}
