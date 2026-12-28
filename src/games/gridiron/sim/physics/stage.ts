/**
 * Runs one play: the fixed tick, the hands (tackles and catches) and the recorder. Decisions come in as "brains", called
 * 30 times a second, so the same stage serves the proof scenes now and the real football AI later.
 */
import { add, clamp, dist, len, lerp3, norm, perp, qAxis, qRot, rng, scale, sub, type V3 } from "../math";
import { frameSize, logHead, PART_FLOATS, type PlayLog, type PlayLogEvent } from "../log/playlog";
import { aimThrow, Ball, forecast, noseTo, SPIRAL } from "./ball";
import { P, PART_COUNT, PlayerBody, type Build, type Intent } from "./body";
import { DT, HZ } from "./units";
import { World, type JoltModule } from "./world";

export interface Spawn {
  team: 0 | 1;
  num: number;
  build: Build;
  at: [number, number];
  yaw: number;
}
export type Brain = (s: Stage, me: PlayerBody) => Intent;

export interface Hold {
  id: number;
  who: PlayerBody;
  on: PlayerBody;
  hand: "L" | "R";
  since: number;
  leg: boolean;
}

export const BRAIN_EVERY = 4;
export const RECORD_EVERY = 2;
const GRABBABLE = [P.pelvis, P.spine, P.chest, P.thighL, P.thighR];
const ANKLES = [...GRABBABLE, P.shinL, P.shinR];

export class Stage {
  readonly w: World;
  readonly players: PlayerBody[] = [];
  readonly brains: Brain[] = [];
  readonly ball: Ball;
  readonly events: PlayLogEvent[] = [];
  readonly rand: () => number;
  t = 0;
  step = 0;
  whistleAt = -1;
  /** Tacklers currently allowed to grab, and whom. */
  readonly after = new Map<number, number>();
  /** Who is trying to catch the ball. */
  catcher: PlayerBody | null = null;
  catchSkill = 0.75;
  protected holds: Hold[] = [];
  protected intents: Intent[] = [];
  protected frames: Float32Array[] = [];
  protected holders: number[] = [];
  protected touched = new Set<string>();
  protected tried = -1;
  /** Worst figures seen, for the pass marks. */
  readonly worst = { speed: 0, sink: 0, ballGap: 0, grabGap: 0, bad: 0 };
  stepMs = 0;

  constructor(protected J: JoltModule, readonly spawns: Spawn[], seed: number, ballAt: V3) {
    this.w = new World(J);
    this.rand = rng(seed);
    this.w.add({ shape: { kind: "box", half: [90, 0.5, 60], round: 0.02 }, pos: [55, -0.5, 24], mass: 0, layer: "ground", friction: 0.8, bounce: 0.35 });
    spawns.forEach((s, i) => {
      this.players.push(new PlayerBody(this.w, i, s.build, s.at, s.yaw));
      this.intents.push({ vel: [0, 0] });
      this.brains.push(() => ({ vel: [0, 0] }));
    });
    this.ball = new Ball(this.w, ballAt);
  }

  log(kind: PlayLogEvent["kind"], who?: number, by?: number, value?: number, clean?: number) {
    this.events.push({ t: this.t, kind, who, by, value, clean });
  }

  whistle() {
    if (this.whistleAt >= 0) return;
    this.whistleAt = this.t;
    this.log("whistle");
  }

  throwTo(target: (t: number) => V3, speed: number, error: V3) {
    const p = this.ball.holder!;
    const { vel, time } = aimThrow(this.ball.pos, target, speed, this.ball.wind);
    const v = add(vel, error);
    const nose = noseTo(v);
    this.ball.release(v, scale(norm(v), SPIRAL), "air", nose);
    this.log("throw", p.id, undefined, len(v), 1);
    return time;
  }

  /** Where the ball will cross a height a player can reach, nearest to him. */
  meet(p: PlayerBody, horizon = 3): { at: V3; t: number } | null {
    let best: { at: V3; t: number } | null = null;
    let score = Infinity;
    const top = p.k * 2.0;
    forecast(this.ball.pos, this.w.vel(this.ball.body), this.ball.wind, horizon, (t, q) => {
      if (q[1] < 0.25) return true;
      if (q[1] > top) return false;
      const run = Math.sqrt((q[0] - p.com[0]) ** 2 + (q[2] - p.com[2]) ** 2);
      // Prefer chest height, and a point he can get to in time.
      // Late on, go by where his own momentum is taking him: that is what his hands can really reach.
      const near = Math.sqrt((q[0] - p.com[0] - p.comVel[0] * t) ** 2 + (q[2] - p.com[2] - p.comVel[2] * t) ** 2);
      const s = Math.max(0, run - p.topSpeed * t) * 4 + Math.abs(q[1] - 1.35) + (t < 0.6 ? near * 2.5 : run * 0.15);
      if (s < score) {
        score = s;
        best = { at: q, t };
      }
      return false;
    }, undefined, this.ball.bend);
    return best;
  }

  protected catching() {
    const p = this.catcher;
    const b = this.ball;
    if (!p || p.down || b.mode !== "air" || this.t - this.tried < 0.25) return;
    const l = p.hand("L");
    const r = p.hand("R");
    const mid = lerp3(l, r, 0.5);
    const v = this.w.vel(b.body);
    // Closest the ball gets to the hands during this step, so a fast ball cannot skip past.
    const rel = sub(v, p.comVel);
    const u = clamp(-dotTo(sub(b.pos, mid), rel) / Math.max(1e-6, dotTo(rel, rel)), 0, DT);
    const near = add(b.pos, scale(rel, u));
    const both = dist(near, mid) < 0.2 && dist(l, r) < 0.5;
    const one = Math.min(dist(near, l), dist(near, r)) < 0.13;
    if (!both && !one) return;
    // Stop the ball over the give in the arms, against how hard he can hold it.
    const speed = len(rel);
    const need = (0.41 * speed * speed) / (2 * 0.28);
    const grip = (both ? 620 : 240) * (0.6 + 0.55 * this.catchSkill) * (1 - 0.35 * clamp(p.shock / 2, 0, 1));
    if (grip >= need) {
      b.pos = near;
      b.give(p, true);
      this.log("catch", p.id, undefined, speed);
    } else {
      this.tried = this.t;
      b.release(add(scale(v, 0.25), [0, 1.5, 0]), scale(this.w.spin(b.body), 0.3), "air");
      this.log("drop", p.id, undefined, speed);
    }
  }

  private shaken = new Map<number, number>();
  protected tackling() {
    for (const [who, on] of this.after) {
      const a = this.players[who];
      const b = this.players[on];
      const laid = a.stretched(this.t);
      if (a.down && !laid && a.downAt < this.t - 0.25) continue;
      for (const hand of ["L", "R"] as const) {
        if (this.holds.some((h) => h.who === a && h.hand === hand)) continue;
        // Shaken off: it takes a moment to get that hand back on him.
        if (this.t - (this.shaken.get(a.id * 2 + (hand === "L" ? 0 : 1)) ?? -9) < 0.35) continue;
        const palm = a.hand(hand);
        let part = -1;
        // Laid out, he takes whatever he can reach, ankles included.
        let near = this.armLength + (laid ? 0.14 : 0);
        for (const i of laid ? ANKLES : GRABBABLE) {
          const d = dist(palm, b.part(i));
          if (d < near) {
            near = d;
            part = i;
          }
        }
        if (part < 0) continue;
        const centre = b.part(part);
        const at = add(centre, scale(norm(sub(palm, centre)), Math.min(near, 0.12)));
        const id = this.w.grip(a.parts[hand === "L" ? P.foreL : P.foreR], b.parts[part], palm, at, 0.02);
        this.holds.push({ id, who: a, on: b, hand, since: this.t, leg: part >= P.thighL });
        this.log("grip", b.id, a.id);
      }
    }
    for (const p of this.players) p.burden = 0;
    for (const h of [...this.holds]) {
      const force = this.w.gripForce(h.id, DT);
      const strong = this.holdOf(h.who);
      const held = this.t - h.since;
      if (force > strong) {
        this.drop(h);
        this.shaken.set(h.who.id * 2 + (h.hand === "L" ? 0 : 1), this.t);
        this.log("break", h.on.id, h.who.id, force);
        continue;
      }
      // Being held wears down his footing. A hand on the leg is worst.
      h.on.burden += ((h.leg ? 0.9 : 0.5) + this.dragRate * held) * this.loadOn(h.on, h.who);
    }
  }
  /** How fast hanging on wears a runner down, per second. */
  protected dragRate = 0.9;
  /** How close a palm has to be to get hold of him, metres. */
  protected armLength = 0.31;
  /** How hard his hands can hold, newtons. */
  protected holdOf(p: PlayerBody): number {
    return 1100 + 1300 * p.build.strength;
  }
  /** How much one pair of hands costs the runner's footing. */
  protected loadOn(_runner: PlayerBody, _by: PlayerBody): number {
    return 1;
  }
  protected drop(h: Hold) {
    this.w.release(h.id);
    this.holds = this.holds.filter((x) => x !== h);
  }
  holding(who: number): number {
    return this.holds.filter((h) => h.who.id === who).length;
  }

  /** Just caught it: bring both hands and the ball in to the chest before running on. */
  protected gather(p: PlayerBody, intent: Intent): Intent {
    const face = qAxis([0, 1, 0], p.yaw);
    const spot = add(p.part(P.chest), qRot(face, [-0.04, -0.1, 0.3]));
    return { ...intent, handL: add(spot, qRot(face, [0.05, 0, 0])), handR: add(spot, qRot(face, [-0.05, 0, 0])) };
  }

  tick() {
    if (this.step % BRAIN_EVERY === 0) this.players.forEach((p, i) => (this.intents[i] = this.brains[i](this, p)));
    this.players.forEach((p, i) => p.drive(p === this.ball.holder && this.ball.first ? this.gather(p, this.intents[i]) : this.intents[i], this.t));
    for (const i of this.intents) {
      if (!i.handVel) continue;
      const by = scale(i.handVel, DT);
      if (i.handL) i.handL = add(i.handL, by);
      if (i.handR) i.handR = add(i.handR, by);
    }
    this.tackling();
    this.ball.fly();
    this.w.step(DT);
    this.t += DT;
    this.step++;
    this.ball.after();
    this.catching();
    this.ball.carry(DT);
    this.contacts();
    this.check();
    if (this.step % RECORD_EVERY === 0) this.record();
  }

  protected contacts() {
    for (const c of this.w.contacts) {
      const a = this.w.owner(c.a);
      const b = this.w.owner(c.b);
      if (a >= 0 && b >= 0 && a !== b && c.speed > 1.5) {
        const key = `${a}-${b}`;
        if (!this.touched.has(key)) {
          this.touched.add(key);
          // Body against body. A swinging hand can be moving far faster than the man.
          const [p, q] = [this.players[a], this.players[b]];
          this.log("contact", a, b, Math.max(0, -dotTo(sub(q.comVel, p.comVel), norm(sub(q.com, p.com)))));
        }
      }
      if (c.a === 0 && c.b === this.ball.body && this.ball.mode === "air") {
        this.ball.mode = "loose";
        this.whistle();
      }
    }
    const h = this.ball.holder;
    if (h?.down && this.whistleAt < 0 && h.part(P.pelvis)[1] < 0.55) {
      this.log("down", h.id);
      this.whistle();
    }
  }

  protected check() {
    const s = this.w.state;
    for (const p of this.players) {
      const v = Math.sqrt(p.comVel[0] ** 2 + p.comVel[2] ** 2);
      if (v > this.worst.speed) this.worst.speed = v;
      for (const i of p.parts) {
        const y = s[i * 13 + 1];
        if (!Number.isFinite(y) || y > 4 || y < -0.5) this.worst.bad++;
      }
    }
    for (const p of this.players) this.worst.sink = Math.max(this.worst.sink, p.sunk());
    const h = this.ball.holder;
    if (h) {
      const gap = Math.min(dist(this.ball.pos, h.hand("L")), dist(this.ball.pos, h.hand("R")));
      // The first moment is the ball meeting outstretched hands; after that it has to be right in them.
      if (this.ball.arriving) this.worst.grabGap = Math.max(this.worst.grabGap, gap);
      else this.worst.ballGap = Math.max(this.worst.ballGap, gap);
    }
  }

  protected record() {
    const n = this.players.length;
    const f = new Float32Array(frameSize(n));
    const s = this.w.state;
    let o = 0;
    for (const p of this.players) for (let i = 0; i < PART_COUNT; i++) {
      const at = p.parts[i] * 13;
      for (let k = 0; k < PART_FLOATS; k++) f[o++] = s[at + k];
    }
    for (const x of [...this.ball.pos, ...this.ball.rot]) f[o++] = x;
    this.frames.push(f);
    this.holders.push(this.ball.holder ? this.ball.holder.id : -1);
  }

  /** Play until a second after the whistle, or the time limit. */
  run(limit: number, tail: number | (() => number) = 1.6): PlayLog {
    const t0 = performance.now();
    while (this.t < limit && !(this.whistleAt >= 0 && this.t > this.whistleAt + (typeof tail === "number" ? tail : tail()))) this.tick();
    this.stepMs = (performance.now() - t0) / Math.max(1, this.step);
    return this.film();
  }
  /** What has been recorded so far, from frame `from` on, with its clock starting there. */
  film(from = 0): PlayLog {
    const size = frameSize(this.players.length), frames = this.frames.slice(from), t0 = (from * RECORD_EVERY) / HZ;
    const data = new Float32Array(size * frames.length);
    frames.forEach((f, i) => data.set(f, i * size));
    return {
      ...logHead(),
      hz: HZ / RECORD_EVERY,
      frames: frames.length,
      players: this.men(),
      data,
      holder: Int8Array.from(this.holders.slice(from)),
      events: from ? this.events.filter((e) => e.t >= t0).map((e) => ({ ...e, t: e.t - t0 })) : this.events,
    };
  }
  /** Pictures taken so far, and copies of the ones from `n` on. */
  recorded(): number { return this.frames.length; }
  since0(n: number): { frames: Float32Array[]; holders: number[] } { return { frames: this.frames.slice(n).map((f) => f.slice()), holders: this.holders.slice(n) }; }
  men(): PlayLog["players"] {
    return this.spawns.map((s) => ({ team: s.team, num: s.num, heightIn: s.build.heightIn, weightLb: s.build.weightLb }));
  }

  destroy() {
    this.w.destroy();
  }
}

const dotTo = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Chase someone down and wrap him up. */
export function chase(on: number, effort = 1): Brain {
  return (s, me) => {
    const him = s.players[on];
    s.after.set(me.id, on);
    if (s.whistleAt >= 0 && s.t > s.whistleAt + 0.35) {
      s.after.delete(me.id);
      return { vel: [0, 0], crouch: 0.3 };
    }
    const d = sub(him.com, me.com);
    const gap = Math.sqrt(d[0] * d[0] + d[2] * d[2]);
    const v = me.topSpeed * effort;
    // Run to where he will be, allowing for him still speeding up and for the time it takes to turn.
    const pace = Math.sqrt(him.comVel[0] ** 2 + him.comVel[2] ** 2);
    let to: V3 = norm([d[0], 0, d[2]], [1, 0, 0]);
    let lead = gap / (v + 3);
    for (let n = 0; n < 8; n++) {
      const swing: V3 = [to[0] * v - me.comVel[0], 0, to[2] * v - me.comVel[2]];
      const late = 0.5 * Math.min(lead, len(swing) / 7);
      const grow = pace > 2 ? 1 + 0.5 * (him.topSpeed / pace - 1) * Math.min(1, lead) : 1;
      const x = d[0] + him.comVel[0] * grow * lead + swing[0] * late;
      const z = d[2] + him.comVel[2] * grow * lead + swing[2] * late;
      lead = Math.min(2.5, Math.sqrt(x * x + z * z) / v);
      to = norm([x, 0, z], to);
    }
    const held = s.holding(me.id);
    if (gap > 2.1) return { vel: [to[0] * v, to[2] * v], crouch: gap < 3.5 ? 0.25 : 0, look: him.part(P.chest) };
    // Head up, hips down, arms around his waist.
    const across = perp(norm([d[0], 0, d[2]], [1, 0, 0]), [0, 0, 1]);
    const waist = add(him.part(P.pelvis), scale(him.comVel, 0.06));
    const behind = scale(norm([d[0], 0, d[2]], [1, 0, 0]), 0.1);
    const l = add(add(waist, behind), scale(across, 0.16));
    const r = add(add(waist, behind), scale(across, -0.16));
    const left = dotTo(sub(l, me.com), toLeft(d)) > 0;
    return { vel: [to[0] * v, to[2] * v], face: undefined, crouch: held ? 1 : 0.65, lean: held ? 0.5 : 0.4, handL: left ? l : r, handR: left ? r : l, handVel: him.comVel, look: him.part(P.chest) };
  };
}
/** His left-hand side when looking along `d`. */
const toLeft = (d: V3): V3 => [d[2], 0, -d[0]];
