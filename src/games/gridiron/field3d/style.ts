/**
 * How a man carries himself. The physics decides where everybody goes, who falls and who has the ball; this only bends the
 * drawn body the way a person would while doing it: leaning into a run, loading up a throw, trailing his legs in the air,
 * jolting when he is hit. It reads the recording and changes nothing in it. Every man has habits of his own, and every play
 * varies them a little, but the same moment of the same film always looks the same.
 */
import { LiveStrides } from "./liveStride";
import { add, clamp, cross, dot, lerp3, mix, norm, qAxis, qBasis, qInv, qMul, qNorm, qRot, qSlerp, scale, smooth, sub, twoBone, type Quat, type V3 } from "../sim/math";
import { frameSize, PART_FLOATS, type PlayLog, type PlayLogEvent, type ThrowHow } from "../sim/log/playlog";
import { armFrames, BASE_COUNT, CENTRE, complete, P, PART_COUNT, PIVOT } from "../sim/physics/body";
import type { Gait } from "../gmGait";
import { motionFor, type QbMotion } from "../gmMotion";
import { arm, PARENT } from "./ceremonyPlan";
import { rng } from "./look";
import { Feet } from "./feet";
import { Strides } from "./stride";

const Y: V3 = [0, 1, 0];
/** Up from 0 at `a` to 1 at `b`, and back to 0 at `d` from `c`. */
const bump = (t: number, a: number, b: number, c: number, d: number) => (t <= a || t >= d ? 0 : t < b ? smooth((t - a) / (b - a)) : t > c ? 1 - smooth((t - c) / (d - c)) : 1);

interface Habit { lean: number; twist: number; sink: number; loose: number; air: number; load: number; follow: number; tilt: number; bounce: number }
/** Where a quarterback keeps the ball, in the frame of his chest: by the throwing shoulder, off his pads, nose up. A right-hander's. */
const HOLD: V3 = [-0.13, 0.01, 0.31];
const NOSE = norm([-0.3, 0.86, 0.36]);
const HOLD_TURN: Quat = (() => { const c = cross([1, 0, 0], NOSE); return qNorm([c[0], c[1], c[2], 1 + NOSE[0]]); })();
/** Nose toward the target, for the way back and through. */
const THROWN = norm([0.05, 0.2, 1]);
const THROW_TURN: Quat = (() => { const c = cross([1, 0, 0], THROWN); return qNorm([c[0], c[1], c[2], 1 + THROWN[0]]); })();
/** Palms: the throwing hand behind the ball and the other one on the front of it. */
const PALMS: Record<1 | -1, V3> = { [-1]: [-0.075, -0.025, -0.045], 1: [0.075, -0.01, 0.03] };
const PAIR = Array.from({ length: PART_COUNT }, (_, p) => (p === P.armL ? P.armR : p === P.armR ? P.armL : p === P.foreL ? P.foreR : p === P.foreR ? P.foreL : p === P.thighL ? P.thighR : p === P.thighR ? P.thighL : p === P.shinL ? P.shinR : p === P.shinR ? P.shinL : p === P.footL ? P.footR : p === P.footR ? P.footL : p));
/** What sits on the end of something, left and right in turn. */
const ENDS = [[P.handL, P.foreL], [P.handR, P.foreR], [P.toeL, P.footL], [P.toeR, P.footR]] as const;
const flip = (v: V3): V3 => [-v[0], v[1], v[2]];
const flipTurn = (q: Quat): Quat => [q[0], -q[1], -q[2], q[3]];

interface Moment { t: number; kind: string; at: number; value: number; other: number }

/** Longer than any play. */
const NEVER = 1e6;
/** Where the hand and the ball are when a man has it tucked away, from the middle of his chest. */
const TUCK_HAND: V3 = [-0.13, -0.15, 0.24], TUCK_BALL: V3 = [-0.19, -0.115, 0.2];
/** Moments in which the ball leaves the arm it is carried in, or reaches for something. */
const LETS_GO = new Set<string>(["throw", "pumpfake", "handoff", "pitch", "lateral", "fake", "fumble", "stretch", "reach", "effort", "pylon", "vault", "sidearm", "jumpthrow", "divethrow", "snap", "catch", "interception"]);
export class Styles {
  private readonly habits: Habit[];
  private readonly lives: Moment[][];
  private readonly size: number;
  private readonly strides: Pick<Strides, "speed" | "phase" | "foot">;
  private readonly feet: Feet;
  private rel: number;
  private readonly pos: V3[] = Array.from({ length: PART_COUNT }, () => [0, 0, 0]);
  private readonly rot: Quat[] = Array.from({ length: PART_COUNT }, () => [0, 0, 0, 1]);
  /** How far the ball is carried along with the hand that holds it. */
  readonly shift: { at: V3; turn: Quat; from: V3 } = { at: [0, 0, 0], turn: [0, 0, 0, 1], from: [0, 0, 0] };

  constructor(private readonly log: PlayLog, key: string, private readonly scales: number[], /** The first man is a quarterback, and this is his hand. */ private readonly passer: { left: boolean; motion?: QbMotion } | null = null, /** How each of them moves, when it is known. */ private readonly gaits: Array<Gait | undefined> = [], /** The film is still being made: what is not known yet is guessed from the last pictures. */ private readonly live = false) {
    const thrown = log.events.find((e) => e.kind === "throw" && e.who === 0);
    this.how = thrown?.how ?? "pocket";
    this.own = passer?.motion ? motionFor(passer.motion, this.how) : null;
    let h = 11;
    for (let i = 0; i < key.length; i++) h = (h * 33 + key.charCodeAt(i)) >>> 0;
    this.size = frameSize(log.players.length);
    this.strides = live ? new LiveStrides(log, scales) : new Strides(log, scales);
    if (live) (this.strides as LiveStrides).grow();
    this.feet = new Feet(log, this.strides, scales, live);
    this.habits = log.players.map((p, i) => {
      // Mostly who he is, and a little of the day.
      const own = rng(p.num * 7919 + p.heightIn * 101 + p.weightLb * 13 + p.team * 5);
      const day = rng(h + i * 97);
      const v = (from: number, to: number) => mix(from, to, own() * 0.7 + day() * 0.3);
      return { lean: v(0.75, 1.3), twist: v(0.6, 1.35), sink: v(0.7, 1.35), loose: v(0.5, 1.4), air: day(), load: v(0.7, 1.3), follow: v(0.55, 1.45), tilt: v(-0.16, 0.2), bounce: own() * 6.3 };
    });
    this.lives = log.players.map(() => []);
    const put = (who: number | undefined, e: PlayLogEvent, other: number) => { if (who !== undefined && who >= 0 && this.lives[who]) this.lives[who].push({ t: e.t, kind: e.move ?? e.kind, at: e.t, value: e.value ?? 0, other }); };
    for (const e of log.events) {
      put(e.who, e, e.by ?? -1);
      if (e.kind === "contact") put(e.by, e, e.who ?? -1);
    }
    this.rel = log.events.find((e) => e.kind === "snap" || e.kind === "kick")?.t ?? 0;
    const [me, snapper] = [this.place(0, this.rel), log.players.length > 4 ? this.place(3, this.rel) : null];
    this.gun = !snapper || Math.hypot(me[0] - snapper[0], me[2] - snapper[2]) > 2.2;
    if (passer && !live) this.pocket();
  }
  private heard = 0;
  private seen = 0;
  private windup: { t: number; kind: string; at: number; value: number; other: number } | null = null;
  /** More of the film has arrived. `leaves` is when the ball is about to leave the passer's hand, or -1. */
  grow(leaves: number) {
    const { log } = this;
    if (this.strides instanceof LiveStrides) this.strides.grow();
    this.feet.grow();
    for (; this.heard < log.events.length; this.heard++) {
      const e = log.events[this.heard];
      if (e.kind === "snap" || e.kind === "kick") this.rel = e.t;
      if (e.kind === "throw" && e.who === 0) this.how = e.how ?? "pocket";
      const put = (who: number | undefined, other: number) => { if (who !== undefined && who >= 0 && this.lives[who]) this.lives[who].push({ t: e.t, kind: e.move ?? e.kind, at: e.t, value: e.value ?? 0, other } as never); };
      put(e.who, e.by ?? -1);
      if (e.kind === "contact") put(e.by, e.who ?? -1);
    }
    // The arm goes back before anybody has thrown anything.
    const mine = this.lives[0] as unknown as Array<{ t: number; kind: string; at: number; value: number; other: number }>;
    if (this.windup) { const n = mine.indexOf(this.windup); if (n >= 0) mine.splice(n, 1); this.windup = null; }
    if (leaves >= 0 && !mine.some((e) => e.kind === "throw")) mine.push((this.windup = { t: leaves, kind: "throw", at: leaves, value: 0, other: -1 }));
    if (!this.passer) return;
    for (; this.seen < log.frames; this.seen++) {
      const has = log.holder[this.seen] === 0, open = this.keeps.at(-1), t = this.seen / log.hz;
      if (has && (!open || open[1] < NEVER)) this.keeps.push([t, NEVER]);
      else if (!has && open && open[1] === NEVER) {
        open[1] = t - 1 / log.hz;
        if (this.passer.left || this.own) {
          const o = (this.seen - 1) * this.size;
          this.apply(log.data.slice(o, o + PART_COUNT * PART_FLOATS), 0, open[1], true);
          this.leaves.push({ t: open[1], off: sub(this.shift.at, this.shift.from) });
        }
      }
    }
  }
  /** The quarterback's own way of standing and throwing, and whether he waits for the snap away from the center. */
  private readonly own: QbMotion | null;
  private how: ThrowHow;
  private readonly gun: boolean;
  /** Seconds his arm needs from the start of the windup to the release. */
  private readonly wind = () => (this.own ? mix(0.24, 0.52, this.own.windup / 100) : 0.46);
  /** Where he keeps the ball while he looks, in the frame of his chest. */
  private spot(): V3 {
    const q = this.own;
    if (!q) return HOLD;
    const up = (q.high - 50) / 50, out = (q.out - 50) / 50;
    return add(HOLD, [up > 0 ? -0.05 * up : 0.02 * up, up * (up > 0 ? 0.24 : 0.2), out * 0.09 - Math.max(0, up) * 0.09]);
  }
  /** The throwing hand on its way back, up, through and down: where his palm is in the frame of his chest, and how much of him it has. */
  private swing(t: number): { at: V3; w: number } | null {
    const q = this.own;
    if (!q) return null;
    const e = this.lives[0].find((x) => x.kind === "throw" && t > x.t - 0.6 && t < x.t + 0.62);
    if (!e) return null;
    const u = t - e.t, long = this.wind();
    const [slot, windup, dip, follow] = [q.slot / 100, q.windup / 100, q.dip / 100, q.follow / 100];
    const keys: Array<[number, V3]> = [
      [-long - 0.08, this.spot()], [-long * 0.62, [-0.28, mix(0.04, -0.46, dip), mix(0.16, -0.12, windup)]], [-0.11, [mix(-0.52, -0.36, slot), mix(0.1, 0.4, slot), mix(-0.06, -0.28, windup)]],
      [0, [mix(-0.68, -0.22, slot), mix(0.02, 0.62, slot), 0.24]], [0.13, [mix(-0.42, -0.14, slot), mix(0, 0.2, slot), 0.46]], [0.34, [mix(-0.26, 0.24, follow), mix(-0.12, -0.42, follow), 0.27]], [0.62, [mix(-0.26, 0.16, follow), -0.44, 0.2]],
    ];
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1][0] < u) i++;
    const [[t1, a], [t2, b]] = [keys[i], keys[i + 1]];
    const [t0, z] = keys[Math.max(0, i - 1)], [t3, c] = keys[Math.min(keys.length - 1, i + 2)];
    const x = clamp((u - t1) / (t2 - t1), 0, 1), span = t2 - t1;
    const [xx, xxx] = [x * x, x * x * x];
    // One smooth line through all of it, so the arm never stops on the way.
    const at = [0, 1, 2].map((n) => {
      const m1 = ((b[n] - z[n]) / Math.max(1e-3, t2 - t0)) * span, m2 = ((c[n] - a[n]) / Math.max(1e-3, t3 - t1)) * span;
      return (2 * xxx - 3 * xx + 1) * a[n] + (xxx - 2 * xx + x) * m1 + (3 * xx - 2 * xxx) * b[n] + (xxx - xx) * m2;
    }) as V3;
    return { at, w: bump(u, -long - 0.1, -long + 0.02, 0.32, 0.6) };
  }
  /** When he has the ball in his own hands with a throw or a handoff still to come: from, to. */
  private readonly keeps: Array<[number, number]> = [];
  /** Where the ball was drawn when it left his hand, against where the film has it. */
  private readonly leaves: Array<{ t: number; off: V3 }> = [];
  private pocket() {
    const { log, size } = this;
    let from = -1;
    for (let f = 0; f <= log.frames; f++) {
      const has = f < log.frames && log.holder[f] === 0;
      if (has && from < 0) from = f;
      if (has || from < 0) continue;
      const to = (f - 1) / log.hz;
      this.keeps.push([from / log.hz, to]);
      from = -1;
      if ((!this.passer!.left && !this.own) || f >= log.frames) continue;
      const o = (f - 1) * size;
      this.apply(log.data.slice(o, o + PART_COUNT * PART_FLOATS), 0, to, true);
      this.leaves.push({ t: to, off: sub(this.shift.at, this.shift.from) });
    }
  }
  /** A left-hander's ball leaves from the other side of him. It is back on the film's own line in a moment. */
  drift(t: number): V3 | null {
    for (const { t: at, off } of this.leaves) if (t >= at && t < at + 0.4) return scale(off, 1 - smooth((t - at) / 0.4));
    return null;
  }
  private inLeft(i: number, t: number): number {
    let now = 0, was = 0, at = -9;
    for (const e of this.log.events) { if (e.kind !== "hand" || e.who !== i) continue; if (e.t > t) break; was = now; now = e.value ?? 0; at = e.t; }
    return mix(was, now, smooth((t - at) / 0.26));
  }
  /** When the one who holds it now got it. */
  private since(t: number): number {
    const { holder, hz, frames } = this.log;
    let f = Math.min(frames - 1, Math.max(0, Math.floor(t * hz)));
    const who = holder[f], from = Math.max(0, f - Math.ceil(0.3 * hz));
    while (f > from && holder[f - 1] === who) f--;
    return f === from ? t - 9 : f / hz;
  }
  private ballAt(t: number): { at: V3; turn: Quat } {
    const { log, size } = this;
    const f = clamp(t * log.hz, 0, log.frames - 1);
    const a = Math.floor(f), b = Math.min(log.frames - 1, a + 1), u = f - a;
    const [o, q] = [(a + 1) * size - PART_FLOATS, (b + 1) * size - PART_FLOATS];
    const d = log.data;
    return { at: [0, 1, 2].map((c) => mix(d[o + c], d[q + c], u)) as V3, turn: qSlerp([d[o + 3], d[o + 4], d[o + 5], d[o + 6]], [d[q + 3], d[q + 4], d[q + 5], d[q + 6]], u) };
  }
  /** How much of the two-handed hold is on: gathered after the snap, gone before the arm goes back or the ball is handed over. */
  private holdOn(t: number, speed: number, stands: number): number {
    const k = this.keeps.find(([a, b]) => t >= a && t <= b);
    if (!k) return 0;
    let w = smooth((t - k[0]) / 0.26) * stands * (1 - smooth((speed - 4.6) / 1.4));
    for (const e of this.lives[0]) {
      const u = t - e.t;
      if (e.kind === "throw" || e.kind === "pitch") w *= u < 0 ? 1 - smooth((u + this.wind() + 0.06) / 0.14) : 1;
      else if (e.kind === "pumpfake") w *= 1 - bump(u, -0.12, 0.02, 0.3, 0.52);
      else if (e.kind === "fake" || e.kind === "extend") w *= 1 - bump(u, -0.5, -0.3, 0.15, 0.4);
    }
    // Reaching it out to somebody else, or on his way down with it.
    const end = this.log.events.find((e) => (e.kind === "handoff" || e.kind === "sack" || e.kind === "fumble") && e.t >= k[0] && e.t <= k[1] + 0.2);
    if (end) w *= 1 - smooth((t - end.t + 0.5) / 0.2);
    return w;
  }

  private place(i: number, t: number): V3 {
    const { log, size } = this;
    const end = (log.frames - 1) / log.hz;
    if (this.live && t > end && log.frames > 6) {
      // Not filmed yet: he goes on the way he was going.
      const a = this.place(i, end - 5 / log.hz), b = this.place(i, end), k = ((t - end) * log.hz) / 5;
      return [b[0] + (b[0] - a[0]) * k, b[1], b[2] + (b[2] - a[2]) * k];
    }
    const f = clamp(t * log.hz, 0, log.frames - 1);
    const a = Math.floor(f);
    const b = Math.min(log.frames - 1, a + 1);
    const o = i * PART_COUNT * PART_FLOATS;
    return [0, 1, 2].map((c) => mix(log.data[a * size + o + c], log.data[b * size + o + c], f - a)) as V3;
  }

  private flights: Array<[number, number]> | null = null;
  private flown = -1;
  /** 1 while a pass or a kick is in the air. */
  private flight(t: number): number {
    const ev = this.log.events;
    if (this.flown !== ev.length) {
      this.flown = ev.length; this.flights = [];
      for (const [n, e] of ev.entries()) if (e.kind === "throw" || e.kind === "kick") { const end = ev.slice(n + 1).find((x) => ["catch", "interception", "incomplete", "drop", "good", "nogood", "recovery"].includes(x.kind)); this.flights.push([e.t, end?.t ?? e.t + 3]); }
    }
    return this.flights!.reduce((w, [a, b]) => Math.max(w, bump(t - a, 0.1, 0.38, b - a + 0.05, b - a + 0.45)), 0);
  }
  /** How firmly both hands are on a ball he has just caught, or is about to: up to meet it, closed on it, and let go once it is tucked. */
  private grab(i: number, t: number): number {
    let w = 0;
    for (const e of this.lives[i]) if (e.kind === "catch" || e.kind === "interception") w = Math.max(w, bump(t - e.t, -0.2 - 0.0016 * ((this.gaits[i]?.reach ?? 50) - 50), -0.05, 0.24, 0.5));
    return w;
  }

  /** The trunk as it was over a tenth of a second instead of at one instant, and whatever hangs from it along with it. */
  private even(i: number, t: number, w: number) {
    const { log, size, pos, rot } = this, trunk = [P.pelvis, P.spine, P.chest, P.head], o = i * PART_COUNT * PART_FLOATS, d = log.data;
    const was = trunk.map((p) => ({ at: pos[p], turn: rot[p] }));
    const f = clamp(t * log.hz, 0, log.frames - 1), step = log.hz * 0.026;
    for (const p of trunk) {
      const q: Quat = [0, 0, 0, 0], at: V3 = [0, 0, 0];
      let sum = 0;
      for (let n = -2; n <= 2; n++) {
        const g = clamp(f + n * step, 0, log.frames - 1), a = Math.floor(g), b = Math.min(log.frames - 1, a + 1), u = g - a, e = 3 - Math.abs(n), x = a * size + o + p * PART_FLOATS, y = b * size + o + p * PART_FLOATS;
        const sign = d[x + 3] * rot[p][0] + d[x + 4] * rot[p][1] + d[x + 5] * rot[p][2] + d[x + 6] * rot[p][3] < 0 ? -1 : 1, next = d[y + 3] * rot[p][0] + d[y + 4] * rot[p][1] + d[y + 5] * rot[p][2] + d[y + 6] * rot[p][3] < 0 ? -1 : 1;
        for (let c = 0; c < 4; c++) q[c] += e * mix(d[x + 3 + c] * sign, d[y + 3 + c] * next, u);
        for (let c = 0; c < 3; c++) at[c] += e * mix(d[x + c], d[y + c], u);
        sum += e;
      }
      rot[p] = qNorm(qSlerp(rot[p], qNorm(q), w));
      // Only up and down: where he is on the field is the film's business.
      pos[p] = [pos[p][0], mix(pos[p][1], at[1] / sum, w), pos[p][2]];
    }
    const carry = (parts: number[], n: number) => {
      const p = trunk[n], turn = qNorm(qMul(rot[p], qInv(was[n].turn)));
      for (const q of parts) { pos[q] = add(pos[p], qRot(turn, sub(pos[q], was[n].at))); rot[q] = qNorm(qMul(turn, rot[q])); }
    };
    carry([P.armL, P.foreL, P.armR, P.foreR], 2);
  }

  /** Bends the fourteen parts in `d` (place and turn of each) for man `i` at `t`. Returns true when he carries the ball along. */
  apply(d: Float32Array, i: number, t: number, holds: boolean): boolean {
    const { pos, rot } = this;
    const h = this.habits[i];
    const k = this.scales[i];
    // Hands and toes keep the bend the physics gave them, whatever carries them.
    const ends = ENDS.map(([e, host]) => { const a = e * PART_FLOATS + 3, b = host * PART_FLOATS + 3; return qMul(qInv([d[b], d[b + 1], d[b + 2], d[b + 3]]), [d[a], d[a + 1], d[a + 2], d[a + 3]]); });
    for (let p = 0; p < BASE_COUNT; p++) {
      const o = p * PART_FLOATS;
      pos[p] = [d[o], d[o + 1], d[o + 2]];
      rot[p] = [d[o + 3], d[o + 4], d[o + 5], d[o + 6]];
    }
    // A running trunk rides level. What the physics shakes out of it from one frame to the next is evened out, unless he is hit.
    const shaken = this.lives[i].reduce((w, e) => (e.kind === "contact" || e.kind === "grip" ? Math.max(w, bump(t - e.t, -0.12, 0, 0.3, 0.6)) : w), 0);
    const steady = (1 - shaken) * smooth((qRot(rot[P.chest], Y)[1] - 0.72) / 0.15);
    if (steady > 0.01) this.even(i, t, steady);
    let eyes = 0;
    const up = qRot(rot[P.chest], Y)[1];
    // On his way down or on the ground the physics knows best.
    const stands = smooth((up - 0.62) / 0.22);
    const front = qRot(rot[P.pelvis], [0, 0, 1]);
    const f = norm([front[0], 0, front[2]], [1, 0, 0]);
    const r: V3 = cross(Y, f);
    const [p0, p1, p2] = [this.place(i, t - 0.16), this.place(i, t), this.place(i, t + 0.16)];
    const v = scale(sub(p2, p0), 1 / 0.32);
    const a = scale(add(sub(p2, scale(p1, 2)), p0), 1 / (0.16 * 0.16));
    const speed = Math.hypot(v[0], v[2]);
    const live = smooth((t - this.rel) / 0.35);

    let pitch = 0, roll = 0, yaw = 0, sink = 0, head = 0, look = 0;
    // Everybody finds the ball in the air: the head turns to it first, as far as a neck goes, and the shoulders come a little after.
    const aloft = this.flight(t);
    if (aloft > 0.01 && stands > 0.3) {
      const b = this.ballAt(t).at, to = sub(b, pos[P.head]), sees = qRot(rot[P.head], [0, 0, 1]), far = Math.hypot(to[0], to[2]);
      let off = Math.atan2(to[0], to[2]) - Math.atan2(sees[0], sees[2]);
      off -= Math.round(off / (2 * Math.PI)) * 2 * Math.PI;
      const keen = aloft * stands * (Math.abs(off) > 2.2 ? 0 : 1) * (i >= 1 && i <= 5 ? 0.35 : 1);
      look += clamp(off, -0.95, 0.95) * 0.72 * keen;
      yaw += clamp(off, -0.8, 0.8) * 0.12 * keen;
      eyes = -clamp(Math.atan2(to[1], Math.max(1, far)), -0.2, 0.75) * 0.45 * keen;
    }
    // Men who have hold of each other keep the shapes the physics gave them.
    let free = 1;
    let jolt: V3 = [0, 0, 0];
    let flail = 0;
    const mine = this.lives[i];
    let whirl: { u: number; spin: string } | null = null;
    let load = 0, follow = 0, dive = 0, slide = 0, still = 0;
    for (const e of mine) {
      const u = t - e.t;
      if (u < -1 || u > 1.6) continue;
      switch (e.kind) {
        case "grip": free = Math.min(free, 1 - 0.85 * bump(u, -0.1, 0.05, 0.5, 0.9)); break;
        case "contact": {
          free = Math.min(free, 1 - 0.6 * bump(u, -0.08, 0, 0.2, 0.55));
          if (u < 0 || u > 0.8 || e.value < 2.4 || e.other < 0) break;
          const from = this.place(e.other, e.t);
          const me = this.place(i, e.t);
          const way = norm([me[0] - from[0], 0, me[2] - from[2]], f);
          const hard = clamp((e.value - 1.8) * 0.062, 0, 0.42) * Math.sin(Math.min(1, u / 0.12) * 1.57) * Math.exp(-Math.max(0, u - 0.08) * 6.5);
          jolt = add(jolt, scale(way, hard));
          flail = Math.max(flail, hard * 1.6);
          break;
        }
        case "throw": load = Math.max(load, bump(u, -0.42, -0.13, -0.05, 0.05)); follow = Math.max(follow, bump(u, -0.02, 0.2, 0.34, 0.85)); break;
        case "pumpfake": load = Math.max(load, 0.6 * bump(u, -0.1, 0.12, 0.2, 0.45)); break;
        case "catch": case "interception": case "recovery": case "handoff": still = Math.max(still, bump(u, -0.3, -0.05, 0.06, 0.3)); break;
        case "nolook": look += 0.95 * bump(u, -0.5, -0.3, 0.12, 0.42) * (h.air > 0.5 ? 1 : -1); break;
        case "flip": case "helicopter": whirl = { u, spin: e.kind }; dive = Math.max(dive, bump(u, -0.05, 0.15, 0.6, 1.1)); break;
        case "dive": case "divecatch": case "divetackle": case "reach": case "pylon": case "fallon": dive = Math.max(dive, bump(u, -0.05, 0.15, 0.6, 1.1)); break;
        case "slide": slide = Math.max(slide, bump(u, 0, 0.25, 1, 1.5)); break;
        // The eyes go the other way first.
        case "juke": case "hesitate": look += 0.55 * bump(u, -0.32, -0.16, -0.05, 0.12) * (h.air > 0.5 ? 1 : -1); sink += 0.07 * bump(u, -0.2, 0, 0.08, 0.3); break;
        case "truck": case "stiffarm": pitch += 0.2 * bump(u, -0.2, 0, 0.15, 0.45); sink += 0.05 * bump(u, -0.2, 0, 0.15, 0.45); break;
        default:
      }
    }
    // Two men in each other's way without a grip: their pads must not pass through each other either.
    const calm = free * stands * live;

    // Leaning: into the run, and into the turn, as hard as he is really speeding up.
    const along = dot(a, f), across = dot(a, r);
    const run = smooth((speed - 1.5) / 5);
    pitch += calm * h.lean * clamp(run * 0.15 + along * 0.022, -0.16, 0.34);
    roll += calm * h.lean * clamp(across * 0.024, -0.3, 0.3);
    head = -pitch * 0.62;
    // The shoulders turn against the hips by what his legs are really doing.
    const legs = qRot(rot[P.thighL], Y), other = qRot(rot[P.thighR], Y);
    const stride = clamp(dot(sub(other, legs), f), -1.4, 1.4);
    yaw += calm * h.twist * run * stride * 0.2;
    roll += calm * run * stride * 0.03 * h.loose;
    // Hips: lower at speed, and on his toes when he waits with the ball or watches it.
    const wait = calm * (1 - smooth((speed - 0.6) / 1.6));
    const beat = Math.sin(t * 9.2 + h.bounce);
    sink += h.sink * (calm * run * 0.035 + wait * (0.045 + 0.016 * beat));
    pitch += wait * 0.07 * h.sink;
    roll += wait * 0.025 * Math.sin(t * 4.6 + h.bounce);

    // The throw: weight back and shoulder down, then all of it over the front leg.
    if (load) { pitch -= load * 0.13 * h.load; roll -= load * (0.12 + h.tilt * 0.5) * h.load; yaw -= load * 0.2 * h.load; sink += load * 0.04; }
    const own = this.gaits[i];
    /** One of his own dials, from -1 to 1. */
    const dial = (k: keyof Gait) => (own ? (own[k] - 50) / 50 : 0);
    if (own) {
      // Upright or low, rolling or still: the way he runs.
      pitch += calm * run * dial("lean") * 0.17;
      roll += calm * run * stride * 0.07 * dial("sway");
      yaw += calm * run * stride * 0.1 * dial("sway");
      sink += calm * run * dial("lean") * 0.025;
      head = -pitch * 0.62;
    }
    // Holding his ground against another man.
    const met = own && !holds ? mine.find((e) => e.kind === "contact" && e.other >= 0 && e.t > this.rel) : undefined;
    if (met) {
      const u = t - met.t;
      sink += bump(u, -0.25, 0.05, 0.9, 1.5) * stands * Math.max(0, 0.025 + 0.055 * dial("sit"));
      // He strikes with his hands and his hips come through behind them.
      pitch += bump(u, -0.16, -0.01, 0.06, 0.28) * stands * 0.16 * Math.max(0, 0.4 + dial("punch"));
    }
    // A kicker's leg, and everything that goes with it.
    const boot = mine.find((e) => e.kind === "kick");
    const swung = boot ? bump(t - boot.t, -0.06, 0.16, 0.3, 0.72) * stands : 0, wound = boot ? bump(t - boot.t, -0.34, -0.12, -0.04, 0.05) * stands : 0;
    if (boot) {
      const lay = 0.5 + 0.5 * dial("back");
      pitch += wound * 0.1 - swung * (0.05 + 0.26 * lay);
      roll += (wound * 0.16 + swung * 0.2) * (0.7 + 0.5 * dial("balance"));
      yaw += swung * 0.35 - wound * 0.25;
      head += swung * 0.2;
      sink -= swung * Math.max(0, 0.05 + 0.13 * dial("hop"));
    }
    const qb = i === 0 ? this.own : null;
    const [finish, turnIn] = qb ? [mix(0.35, 1.6, qb.follow / 100), mix(0.25, 1.75, qb.hips / 100)] : [h.follow, 1];
    if (qb && load) yaw -= load * 0.2 * h.load * (turnIn - 1);
    if (qb && (load || follow)) roll += Math.max(load, follow) * ((qb.slot - 50) / 50) * 0.15 - Math.max(load, follow * 0.7) * ((qb.tilt - 50) / 50) * 0.34;
    if (follow) { pitch += follow * 0.46 * finish; roll += follow * h.tilt * 0.6; yaw += follow * 0.55 * (qb ? turnIn : h.follow); sink += follow * 0.03; head += follow * 0.12; }
    if (still) { const q = 1 - still; pitch *= q; roll *= q; yaw *= q; }

    // Side-on in the pocket, the front shoulder toward the field.
    const hold = this.passer && i === 0 && holds ? this.holdOn(t, speed, stands) : 0;
    yaw -= hold * 0.4 * (qb ? 1 + ((qb.side - 50) / 50) * 0.9 : 1);
    // Before the snap he stands the way he likes to stand.
    const set = qb && this.gun ? stands * (1 - smooth((t - this.rel - 0.04) / 0.4)) * (1 - smooth((speed - 0.7) / 1)) : 0;
    const swing = qb ? this.swing(t) : null;
    // Falling, he still gets the arm through.
    const grip = this.how === "dive" ? Math.max(stands, 0.9) : stands;
    if (qb) {
      const squat = qb.squat / 100, restless = Math.sin(t * 7.4 + h.bounce) * (qb.bounce / 100);
      sink += set * (0.4 * squat + 0.022 * restless) + hold * (((qb.crouch - 50) / 50) * 0.1 + ((qb.feet - 40) / 60) * 0.02 * beat);
      const over = set * (0.3 * squat + ((qb.lean - 40) / 60) * 0.26) + hold * ((qb.crouch - 50) / 50) * 0.09;
      pitch += over;
      head -= over * 0.72;
      roll += set * 0.02 * Math.sin(t * 3.7 + h.bounce) * (qb.bounce / 100);
    }
    const stepUp = qb ? Math.max(0, ...mine.map((e) => (e.kind === "throw" ? bump(t - e.t, -0.32, -0.06, 0.22, 0.7) : 0))) * (qb.stride / 100) * stands : 0;
    sink += stepUp * 0.06;

    const pieces: Array<[number, Quat]> = [];
    const about = (axis: V3, angle: number): Quat => qAxis(axis, angle);
    const lean = (share: number, twist: number): Quat => qMul(about(Y, yaw * twist), qMul(about(r, pitch * share + dot(jolt, f) * share), about(f, -roll * share - dot(jolt, r) * share)));
    if (Math.abs(pitch) + Math.abs(roll) + Math.abs(yaw) + Math.abs(look) + Math.abs(jolt[0]) + Math.abs(jolt[2]) > 1e-4) {
      pieces.push([P.spine, lean(0.5, 0.45)], [P.chest, lean(0.5, 0.55)]);
    }

    // Everything above the waist follows what it hangs from.
    // How much of the ball is in his left arm: 0 none of it, 1 all, and on its way across in between.
    const lefty = holds ? this.inLeft(i, t) : 0, F = lefty > 0.5 ? P.foreL : P.foreR, ballArm = lefty > 0.5 ? 1 : -1;
    const before = holds ? { at: pos[F], turn: rot[F] } : null;
    const upper = [P.spine, P.chest, P.head, P.armL, P.foreL, P.armR, P.foreR];
    const local = new Map<number, Quat>();
    const joint = new Map<number, V3>();
    for (const p of upper) {
      const q = PARENT[p];
      local.set(p, qMul(qInv(rot[q]), rot[p]));
      // The recording's own offsets are kept, so loose joints stay as loose as they were.
      joint.set(p, qRot(qInv(rot[q]), sub(add(pos[p], qRot(rot[p], scale(sub(PIVOT[p], CENTRE[p]), k))), pos[q])));
    }
    const drop = clamp(sink, -0.02 - swung * 0.18, 0.17 + set * 0.36 + hold * 0.12) * k * stands;
    if (drop) pos[P.pelvis] = [pos[P.pelvis][0], pos[P.pelvis][1] - drop, pos[P.pelvis][2]];
    // In a squat the hips go back as well as down.
    if (qb && set > 0.001) { const sit = -0.15 * set * (qb.squat / 100) * k; pos[P.pelvis] = [pos[P.pelvis][0] + f[0] * sit, pos[P.pelvis][1], pos[P.pelvis][2] + f[2] * sit]; }
    const extra = new Map(pieces);
    // The free hand: out in front to aim, tucked in on the way through, thrown wide by a hit.
    const aim = load * 0.75;
    const tuck = follow * 0.6;
    if (aim > 0.01 || tuck > 0.01) {
      const [ua, fa] = aim > tuck ? arm(1, 0.42, -1.2, 0.35) : arm(1, 1.25, 0.25, 1.75);
      const w = Math.max(aim, tuck) * (holds && aim > tuck ? smooth((t - (mine.find((e) => e.kind === "throw")?.t ?? t) + 0.32) / 0.12) : 1);
      local.set(P.armL, qSlerp(local.get(P.armL)!, ua, w));
      local.set(P.foreL, qSlerp(local.get(P.foreL)!, fa, w));
    }
    // The arms: how hard he swings them, and where the ball rides.
    if (own && run * calm > 0.05 && !aim) for (const [ua, fa, s] of [[P.armL, P.foreL, 1], [P.armR, P.foreR, -1]] as const) {
      if (holds && s === ballArm) {
        const tight = dial("ball"), w = calm * run;
        local.set(ua, qMul(qAxis([1, 0, 0], -0.24 * tight * w), local.get(ua)!));
        local.set(fa, qMul(local.get(fa)!, qAxis([0, 1, 0], 0.34 * s * tight * w)));
      } else local.set(ua, qMul(qAxis([1, 0, 0], s * stride * 0.42 * dial("arms") * calm * run), local.get(ua)!));
    }
    // Free arms swing against his legs, elbows bent: hand to the chin, elbow back past the ribs. A hand that is up for something stays up.
    const busy = mine.some((e) => ["stiffarm", "swat", "batdown", "punchout", "bighit", "swim", "rip", "bull", "rushspin", "jumpcatch", "divecatch", "onehand", "throw", "pumpfake", "tushpush"].includes(e.kind) && Math.abs(t - e.t) < 0.75);
    const striding = calm * smooth((speed - 2.2) / 2.2) * smooth((dot(norm(v, f), f) - 0.55) / 0.3);
    if (striding > 0.02 && !busy && !(this.passer && i === 0 && holds)) for (const [ua, fa, s] of [[P.armL, P.foreL, 1], [P.armR, P.foreR, -1]] as const) {
      if (holds && s === ballArm) continue;
      const w = striding * (1 - smooth((pos[fa][1] - pos[P.chest][1] - 0.02 * k) / (0.14 * k)));
      if (w < 0.02) continue;
      const go = Math.cos(this.strides.phase(i, t) * 2 * Math.PI - 0.35) * s, hard = mix(0.42, 0.78, smooth((speed - 3) / 5)) * (1 + 0.35 * dial("arms"));
      const [x, y] = arm(s, 1.32, go * hard + 0.12, 1.62 - go * 0.24);
      local.set(ua, qSlerp(local.get(ua)!, x, w));
      local.set(fa, qSlerp(local.get(fa)!, y, w));
    }
    // The far arm goes out and up to balance a kick.
    if (swung + wound > 0.01) {
      const [ua, fa] = arm(1, mix(0.7, 1.75, 0.5 + 0.5 * dial("balance")), 0.25, 0.4), w = Math.max(swung, wound * 0.8);
      local.set(P.armL, qSlerp(local.get(P.armL)!, ua, w));
      local.set(P.foreL, qSlerp(local.get(P.foreL)!, fa, w));
    }
    if (flail > 0.02 && !holds) for (const [p, s] of [[P.armL, 1], [P.armR, -1]] as const) local.set(p, qMul(qAxis([0, 0, 1], s * flail * h.loose), local.get(p)!));
    if (dive > 0.01 && up < 0.75) extra.set(P.chest, qMul(about(r, -0.22 * dive), extra.get(P.chest) ?? [0, 0, 0, 1]));
    for (const p of upper) {
      const q = PARENT[p];
      const base = qMul(rot[q], local.get(p)!);
      const x = extra.get(p);
      const old = rot[p];
      let to = x ? qMul(x, base) : base;
      // His eyes stay on the game: the head gives back most of the lean.
      if (p === P.head) to = qMul(about(Y, look - yaw * 0.7 + (dot(jolt, r)) * 0.4), qMul(about(r, head + eyes - dot(jolt, f) * 1.1), qMul(about(f, roll * 0.55), qSlerp(old, base, 0.35 + 0.65 * smooth((Math.abs(jolt[0]) + Math.abs(jolt[2])) * 6)))));
      rot[p] = qNorm(to);
      const hinge = add(pos[q], qRot(rot[q], joint.get(p)!));
      pos[p] = add(hinge, qRot(rot[p], scale(sub(CENTRE[p], PIVOT[p]), k)));
    }
    /** One arm, bent so that its palm is at a place in the frame of his chest. */
    const reach = (s: 1 | -1, spot: V3, pole: V3, w: number) => {
      const [ua, fa] = s > 0 ? [P.armL, P.foreL] : [P.armR, P.foreR];
      const chest = rot[P.chest], root = sub(PIVOT[ua], CENTRE[P.chest]);
      const palm = sub(spot, root), far = Math.sqrt(dot(palm, palm));
      const { mid, end } = twoBone([0, 0, 0], scale(palm, k * Math.min(1, 0.528 / Math.max(1e-6, far))), 0.255 * k, 0.278 * k, pole);
      const [x, y] = armFrames(s, norm(mid), norm(sub(end, mid)));
      rot[ua] = qNorm(qSlerp(rot[ua], qMul(chest, x), w));
      rot[fa] = qNorm(qSlerp(rot[fa], qMul(chest, y), w));
      const shoulder = add(pos[P.chest], qRot(chest, scale(root, k)));
      pos[ua] = add(shoulder, qRot(rot[ua], scale(sub(CENTRE[ua], PIVOT[ua]), k)));
      pos[fa] = add(add(shoulder, qRot(rot[ua], scale(sub(PIVOT[fa], PIVOT[ua]), k))), qRot(rot[fa], scale(sub(CENTRE[fa], PIVOT[fa]), k)));
    };
    if (qb && set > 0.01 && !holds) {
      const w = set * (1 - smooth((t - this.rel - 0.02) / 0.22)), up = qb.hands / 100;
      if (w > 0.01) for (const s of [1, -1] as const) reach(s, [s * mix(0.17, 0.08, up), mix(-0.42, 0.02, up), mix(0.26, 0.33, up)], [0.7 * s, -0.6, -0.4], w);
    }
    if (swing && swing.w > 0.01) reach(-1, swing.at, [-0.8, mix(-0.7, -0.1, qb!.slot / 100), -0.45], swing.w * grip);
    let ball: { at: V3; turn: Quat } | null = null;
    let was: { at: V3; turn: Quat } | null = null;
    if (before) {
      was = { at: before.at, turn: before.turn };
      if (this.passer && i === 0) {
        was = this.ballAt(t);
        // With the arm that carries it, as the film has it, and then up into both hands.
        const turned = qNorm(qMul(rot[F], qInv(before.turn)));
        ball = { at: add(pos[F], qRot(turned, sub(was.at, before.at))), turn: qMul(turned, was.turn) };
        if (swing && swing.w > 0.001) {
          // In his palm all the way round, not where the film's own arm would have it.
          const w = swing.w * grip;
          const hand = add(pos[P.foreR], qRot(rot[P.foreR], scale([-0.2, -0.055, 0.01], k)));
          ball = { at: lerp3(ball.at, hand, w), turn: qSlerp(ball.turn, qMul(rot[P.chest], THROW_TURN), w) };
        }
        if (hold > 0.001) {
          const pat = 0.012 * Math.sin(t * 7.1 + h.bounce);
          const spot = add(this.spot(), [0, pat + 0.02 * (h.air - 0.5), 0]);
          const chest = rot[P.chest];
          const at = add(pos[P.chest], qRot(chest, scale(spot, k)));
          const turn = qMul(chest, HOLD_TURN);
          ball = { at: lerp3(ball.at, at, hold), turn: qSlerp(ball.turn, turn, hold) };
          for (const [s, ua, fa] of [[1, P.armL, P.foreL], [-1, P.armR, P.foreR]] as const) {
            const shoulder = add(pos[P.chest], qRot(chest, scale(sub(PIVOT[ua], CENTRE[P.chest]), k)));
            const palm = scale(sub(add(spot, PALMS[s]), sub(PIVOT[ua], CENTRE[P.chest])), k);
            const { mid, end } = twoBone([0, 0, 0], palm, 0.255 * k, 0.278 * k, [0.55 * s, -0.85, -0.25]);
            const [a, b] = armFrames(s, norm(mid), norm(sub(end, mid)));
            rot[ua] = qNorm(qSlerp(rot[ua], qMul(chest, a), hold));
            rot[fa] = qNorm(qSlerp(rot[fa], qMul(chest, b), hold));
            pos[ua] = add(shoulder, qRot(rot[ua], scale(sub(CENTRE[ua], PIVOT[ua]), k)));
            const elbow = add(shoulder, qRot(rot[ua], scale(sub(PIVOT[fa], PIVOT[ua]), k)));
            pos[fa] = add(elbow, qRot(rot[fa], scale(sub(CENTRE[fa], PIVOT[fa]), k)));
          }
        }
      }
    }

    // Catching: palms on either side of the ball, as far as his arms really go.
    const grab = !hold && stands > 0.3 ? this.grab(i, t) * stands : 0;
    if (grab > 0.01) {
      const at = ball?.at ?? (before ? add(pos[F], qRot(qNorm(qMul(rot[F], qInv(before.turn))), sub(this.ballAt(t).at, before.at))) : this.ballAt(t).at);
      const chest = rot[P.chest], into = qInv(chest);
      const b = scale(qRot(into, sub(at, pos[P.chest])), 1 / k);
      // One hand: the one on the ball's side. The other stays out of it until the ball is his.
      const basket = Math.max(0, 0.45 + 0.55 * dial("basket")) * (1 - smooth((b[2] - 0.08) / 0.24));
      const alone = mine.find((e) => e.kind === "onehand" && t > e.t - 0.1 && t < e.t + 1.1);
      const single = alone && !mine.some((e) => (e.kind === "catch" || e.kind === "interception") && t > e.t + 0.16) ? (holds ? -1 : b[0] >= 0 ? 1 : -1) : 0;
      for (const [s, ua, fa] of [[1, P.armL, P.foreL], [-1, P.armR, P.foreR]] as const) {
        const root = sub(PIVOT[ua], CENTRE[P.chest]);
        // The hands close from the sides, a little behind the ball, thumbs together when it is high.
        if (single && s !== single) continue;
        const palm = sub(add(b, [s * (single ? 0.02 : 0.082), (b[1] > 0.3 ? -0.02 : -0.035) - 0.055 * basket, -0.03 + 0.03 * basket]), root);
        const far = Math.sqrt(dot(palm, palm));
        const w = grab * (1 - smooth((far - 0.55) / 0.22));
        if (w < 0.01) continue;
        const { mid, end } = twoBone([0, 0, 0], scale(palm, k * Math.min(1, 0.528 / far)), 0.255 * k, 0.278 * k, [0.6 * s, -0.8, -0.2]);
        const [a, f2] = armFrames(s, norm(mid), norm(sub(end, mid)));
        rot[ua] = qNorm(qSlerp(rot[ua], qMul(chest, a), w));
        rot[fa] = qNorm(qSlerp(rot[fa], qMul(chest, f2), w));
        pos[ua] = add(add(pos[P.chest], qRot(chest, scale(root, k))), qRot(rot[ua], scale(sub(CENTRE[ua], PIVOT[ua]), k)));
        const elbow = add(add(pos[P.chest], qRot(chest, scale(root, k))), qRot(rot[ua], scale(sub(PIVOT[fa], PIVOT[ua]), k)));
        pos[fa] = add(elbow, qRot(rot[fa], scale(sub(CENTRE[fa], PIVOT[fa]), k)));
      }
      if (before && !ball) {
        // The arm that carries it has moved to the ball, so the ball stays where it was and is not dragged along.
        const own = this.ballAt(t);
        was = own;
        ball = { at, turn: own.turn };
      }
    }

    // Carrying it: high and tight against his ribs, in the crook of the arm, and it stays there. The arm that holds a ball does not swing.
    if (before && stands > 0.02) {
      const off = mine.reduce((w, e) => (LETS_GO.has(e.kind) ? Math.max(w, bump(t - e.t, -0.42, -0.2, 0.16, 0.4)) : w), 0);
      const w = stands * (1 - hold) * (1 - (swing ? Math.min(1, swing.w * 1.4) : 0)) * (1 - grab) * (1 - off) * smooth((t - this.since(t)) / 0.22);
      if (w > 0.01) {
        const raw = this.ballAt(t), chest = rot[P.chest], turned = qMul(qInv(before.turn), raw.turn), now = ball?.at ?? add(pos[F], qRot(qMul(rot[F], qInv(before.turn)), sub(raw.at, before.at)));
        // Changing arms, the two of them meet over the ball in front of his chest and only then does the first let go.
        const over_ = Math.min(1, lefty * 2), back = Math.min(1, (1 - lefty) * 2), mid: V3 = [0, -0.13, 0.27];
        if (lefty < 1) reach(-1, lerp3(TUCK_HAND, mid, over_), [-0.7, -0.5, -0.6], w * back);
        if (lefty > 0) reach(1, lerp3(mid, [-TUCK_HAND[0], TUCK_HAND[1], TUCK_HAND[2]], 1 - back), [0.7, -0.5, -0.6], w * over_);
        if (!ball) was = raw;
        const at = add(pos[P.chest], qRot(chest, scale([TUCK_BALL[0] * (1 - 2 * lefty), TUCK_BALL[1], TUCK_BALL[2] + 0.12 * lefty * (1 - lefty)], k))), turn = qMul(rot[F], turned);
        ball = { at: lerp3(now, at, w), turn: ball ? qSlerp(ball.turn, turn, w) : turn };
      }
    }

    // Legs: the hips sank but the feet stay where the film has them. In the air they are his own.
    // A running stride leaves the ground too, but only a jump takes the hips up with it.
    const low = Math.min(pos[P.footL][1], pos[P.footR][1]) - 0.05 * k;
    const air = smooth((low - 0.1) / 0.2) * smooth((pos[P.pelvis][1] - 1.06 * k) / (0.2 * k));
    // Running, his feet are where his footfalls are. The one on the grass does not move until he is past it.
    const kicks = boot ? bump(t - boot.t, -0.55, -0.3, 0.6, 0.95) : 0;
// Everybody's are, all the time he is on them. Only a quarterback setting up places his by hand.
    // A lineman folded over in a block stands as firmly as anybody: what counts is that his hips are up.
    const onFeet = smooth((pos[P.pelvis][1] / k - 0.5) / 0.14) * smooth((up - 0.15) / 0.3);
    const runs = onFeet * (1 - Math.max(air, dive, slide, kicks, Math.min(1, follow * 1.5), Math.min(1, load * 1.5), Math.min(1, stepUp * 2), qb ? Math.min(1, set * 2) : 0));
    if (runs > 0.01) {
      const feet = ([1, -1] as const).map((s) => this.feet.foot(i, s, t));
      // The hips give a little so that a leg never has to stretch to reach its own footprint.
      let give = 0;
      const long = 0.795 * k;
      feet.forEach((x, n) => {
        const hip = add(pos[P.pelvis], qRot(rot[P.pelvis], scale(sub(PIVOT[n ? P.thighR : P.thighL], CENTRE[P.pelvis]), k)));
        const [dx, dz] = [x.ankle[0] - hip[0], x.ankle[2] - hip[2]], flat = dx * dx + dz * dz;
        if (x.planted) give = Math.max(give, hip[1] - x.ankle[1] - Math.sqrt(Math.max(0.09, long * long - flat)));
      });
      const down = clamp(give, 0, 0.09 * k) * runs;
      if (down) for (const p of [P.pelvis, ...upper]) pos[p] = [pos[p][0], pos[p][1] - down, pos[p][2]];
      feet.forEach((x, n) => {
        const [s, th, sh, ft] = n ? [-1, P.thighR, P.shinR, P.footR] as const : [1, P.thighL, P.shinL, P.footL] as const;
        const hip = add(pos[P.pelvis], qRot(rot[P.pelvis], scale(sub(PIVOT[th], CENTRE[P.pelvis]), k)));
        const out: V3 = [x.way[2] * s * 0.12, 0.1, -x.way[0] * s * 0.12];
        const { mid, end } = twoBone(hip, x.ankle, 0.43 * k, 0.38 * k, add(x.way, out));
        const [q1, q2] = [frame(sub(hip, mid), x.way), frame(sub(mid, end), x.way)];
        const heading = qAxis(Y, Math.atan2(x.way[0], x.way[2]));
        const settle = (w: number, upper2: Quat, lower: Quat) => {
          rot[th] = qNorm(qSlerp(rot[th], upper2, w));
          rot[sh] = qNorm(qSlerp(rot[sh], lower, w));
          pos[th] = add(hip, qRot(rot[th], scale(sub(CENTRE[th], PIVOT[th]), k)));
          const knee = add(hip, qRot(rot[th], scale(sub(PIVOT[sh], PIVOT[th]), k)));
          pos[sh] = add(knee, qRot(rot[sh], scale(sub(CENTRE[sh], PIVOT[sh]), k)));
          const ankle = add(knee, qRot(rot[sh], scale(sub(PIVOT[ft], PIVOT[sh]), k)));
          pos[ft] = add(ankle, qRot(rot[ft], scale(sub(CENTRE[ft], PIVOT[ft]), k)));
          return ankle;
        };
        rot[ft] = qNorm(qSlerp(rot[ft], qMul(heading, qAxis([1, 0, 0], x.toe)), runs));
        const ankle = settle(runs, q1, q2);
        // Halfway between standing and striding the two can meet under the grass. The foot goes on top of it.
        const deep = 0.045 * k - pos[ft][1];
        if (deep > 0.004) { const raised = twoBone(hip, [ankle[0], ankle[1] + deep, ankle[2]], 0.43 * k, 0.38 * k, add(x.way, out)); settle(1, frame(sub(hip, raised.mid), x.way), frame(sub(raised.mid, raised.end), x.way)); }
      });
    }
    for (const [s, th, sh, ft] of runs > 0.6 ? [] : [[1, P.thighL, P.shinL, P.footL], [-1, P.thighR, P.shinR, P.footR]] as const) {
      const hip = add(pos[P.pelvis], qRot(rot[P.pelvis], scale(sub(PIVOT[th], CENTRE[P.pelvis]), k)));
      const lead = (h.air > 0.5) === (s > 0);
      if (air > 0.01 || dive > 0.01 || slide > 0.01) {
        // Knees by habit: one up and one behind, both tucked, or a scissor.
        const kind = Math.floor(h.air * 6) % 3;
        const [hipBend, knee] = slide > 0.01 ? (lead ? [-1.1, 0.25] : [-0.9, 1.9]) : dive > 0.01 && up < 0.7 ? (lead ? [0.12, 0.35] : [0.3, 0.95]) : kind === 0 ? (lead ? [-1.15, 1.5] : [0.28, 0.75]) : kind === 1 ? [-0.75, 1.35] : lead ? [-0.7, 0.4] : [0.42, 0.55];
        const w = Math.max(air * 0.7, dive * 0.55 * (up < 0.7 ? 1 : 0), slide * 0.8);
        const thigh = qMul(rot[P.pelvis], qMul(qAxis([1, 0, 0], hipBend), qAxis([0, 0, 1], s * 0.07)));
        const shin = qMul(thigh, qAxis([1, 0, 0], knee));
        const keep = qMul(qInv(rot[sh]), rot[ft]);
        rot[th] = qNorm(qSlerp(rot[th], thigh, w));
        rot[sh] = qNorm(qSlerp(rot[sh], shin, w));
        rot[ft] = qNorm(qMul(rot[sh], keep));
        pos[th] = add(hip, qRot(rot[th], scale(sub(CENTRE[th], PIVOT[th]), k)));
        const kneeAt = add(hip, qRot(rot[th], scale(sub(PIVOT[sh], PIVOT[th]), k)));
        pos[sh] = add(kneeAt, qRot(rot[sh], scale(sub(CENTRE[sh], PIVOT[sh]), k)));
        const ankle = add(kneeAt, qRot(rot[sh], scale(sub(PIVOT[ft], PIVOT[sh]), k)));
        pos[ft] = add(ankle, qRot(rot[ft], scale(sub(CENTRE[ft], PIVOT[ft]), k)));
        // Never into the grass.
        const deep = 0.05 * k - pos[ft][1];
        if (deep > 0) for (const q of [th, sh, ft]) pos[q] = [pos[q][0], pos[q][1] + deep, pos[q][2]];
      } else if (drop > 0.001 || follow > 0.05 || set > 0.01 || stepUp > 0.01 || swung > 0.01 || (own && run * calm > 0.05)) {
        // The back foot comes off the ground as he finishes the throw.
        const kick = s < 0 ? follow * (qb ? 0.3 * (qb.leg / 100) : 0.15 * h.follow) : 0;
        // Feet where he likes them, and the front one out toward the target as he throws.
        const wide = qb ? set * s * ((qb.width - 40) / 60) * 0.13 * k : 0;
        const fore = qb ? (set * s * ((qb.stagger - 50) / 50) * 0.17 + (s > 0 ? stepUp * 0.3 : 0)) * k : 0;
        const ankle = add(pos[ft], qRot(rot[ft], scale(sub(PIVOT[ft], CENTRE[ft]), k)));
        // Knees and heels: a foot already off the ground comes higher, and one behind him comes up toward his seat.
        const off = Math.max(0, ankle[1] - 0.13 * k), behindHim = Math.max(0, -dot(sub(ankle, hip), f));
        const lift = own ? calm * run * (off * 0.55 * dial("knees") + Math.min(0.22, off * 0.9) * smooth(behindHim / 0.35) * 0.7 * dial("heel")) : 0;
        // The kicking foot finishes high; with a hop the other one leaves the grass as well.
        const high = swung * (s < 0 ? 0.3 * Math.max(0, 0.45 + dial("leg")) : 0.24 * Math.max(0, dial("hop")));
        const to: V3 = [ankle[0] - f[0] * kick * 0.5 + r[0] * wide + f[0] * fore, ankle[1] + kick + lift + high, ankle[2] - f[2] * kick * 0.5 + r[2] * wide + f[2] * fore];
        const [long, short] = [Math.abs(PIVOT[sh][1] - PIVOT[th][1]) * k, Math.abs(PIVOT[ft][1] - PIVOT[sh][1]) * k];
        const was = qRot(rot[th], [0, 0, 1]);
        const { mid, end } = twoBone(hip, to, long, short, was);
        const aimAt = (from: V3, dest: V3, old: Quat): Quat => { const now = qRot(old, [0, -1, 0]); return qNorm(qMul(between(now, norm(sub(dest, from), now)), old)); };
        rot[th] = aimAt(hip, mid, rot[th]);
        rot[sh] = aimAt(mid, end, rot[sh]);
        pos[th] = add(hip, qRot(rot[th], scale(sub(CENTRE[th], PIVOT[th]), k)));
        pos[sh] = add(mid, qRot(rot[sh], scale(sub(CENTRE[sh], PIVOT[sh]), k)));
        if (kick > 0.01 || wide || fore || lift > 1e-4 || high > 1e-4) { rot[ft] = qNorm(qMul(about(r, kick * 2.6), rot[ft])); pos[ft] = add(end, qRot(rot[ft], scale(sub(CENTRE[ft], PIVOT[ft]), k))); }
      }
    }

    // Head over heels, or round and round: the whole of him turns about his middle, ball and all, and he is back the right way up to land.
    const round = whirl as { u: number; spin: string } | null;
    if (round && round.u > -0.02 && round.u < 0.74) {
      const v2 = clamp(round.u / 0.7, 0, 1), flip = round.spin === "flip", q = flip ? about(r, 6.2832 * smooth(v2)) : about(Y, 6.2832 * 1.5 * v2), hub = pos[P.pelvis], up2: V3 = [0, (flip ? 0.95 : 0.42) * 4 * v2 * (1 - v2) * k, 0];
      const turned = (p: V3): V3 => add(add(hub, up2), qRot(q, sub(p, hub)));
      if (before && !ball) { const raw = this.ballAt(t); was = raw; ball = { at: add(pos[F], qRot(qMul(rot[F], qInv(before.turn)), sub(raw.at, before.at))), turn: qMul(qMul(rot[F], qInv(before.turn)), raw.turn) }; }
      if (ball) ball = { at: turned(ball.at), turn: qNorm(qMul(q, ball.turn)) };
      for (let p = 0; p < BASE_COUNT; p++) { pos[p] = p === P.pelvis ? add(hub, up2) : turned(pos[p]); rot[p] = qNorm(qMul(q, rot[p])); }
    }
    // A left-hander is the same man in a mirror: everything but his hips changes sides.
    const mirror = this.passer?.left && i === 0;
    const hips = pos[P.pelvis], way = rot[P.pelvis], back = qInv(way);
    const over = (at: V3): V3 => add(hips, qRot(way, flip(qRot(back, sub(at, hips)))));
    const turnOver = (q: Quat): Quat => qNorm(qMul(way, flipTurn(qMul(back, q))));
    if (mirror && ball) {
      const since = this.keeps.find(([a, b]) => t >= a && t <= b)?.[0] ?? t;
      const w = smooth((t - since) / 0.14);
      ball = { at: lerp3(ball.at, over(ball.at), w), turn: qSlerp(ball.turn, turnOver(ball.turn), w) };
    }
    for (let p = 0; p < BASE_COUNT; p++) {
      const o = p * PART_FLOATS;
      const from = mirror ? PAIR[p] : p;
      const at = mirror ? over(pos[from]) : pos[from];
      const turn = mirror ? turnOver(rot[from]) : rot[from];
      for (let c = 0; c < 3; c++) d[o + c] = at[c];
      for (let c = 0; c < 4; c++) d[o + 3 + c] = turn[c];
    }
    complete(d, k, 0, false);
    ENDS.forEach(([e, host], n) => {
      const h = host * PART_FLOATS, o = e * PART_FLOATS, turn: Quat = [d[h + 3], d[h + 4], d[h + 5], d[h + 6]], bent = qNorm(mirror ? flipTurn(ends[n ^ 1]) : ends[n]);
      const q = qNorm(qMul(turn, bent)), at = add([d[h], d[h + 1], d[h + 2]], add(qRot(turn, scale(sub(PIVOT[e], CENTRE[host]), k)), qRot(q, scale(sub(CENTRE[e], PIVOT[e]), k))));
      for (let c = 0; c < 3; c++) d[o + c] = at[c];
      for (let c = 0; c < 4; c++) d[o + 3 + c] = q[c];
    });
    if (!before) return false;
    if (ball && was) {
      this.shift.from = was.at;
      this.shift.at = ball.at;
      this.shift.turn = qNorm(qMul(ball.turn, qInv(was.turn)));
      return true;
    }
    this.shift.from = before.at;
    this.shift.at = pos[F];
    this.shift.turn = qNorm(qMul(rot[F], qInv(before.turn)));
    return true;
  }
}

/** A bone that points up along `y`, its front toward `z`. */
function frame(y: V3, z: V3): Quat {
  const b = norm(y, [0, 1, 0]), x = norm(cross(b, z), [1, 0, 0]);
  return qBasis(x, b, cross(x, b));
}
/** The shortest turn that takes one direction to another. */
function between(a: V3, b: V3): Quat {
  const c = cross(a, b);
  const w = 1 + dot(a, b);
  return w < 1e-5 ? [1, 0, 0, 0] : qNorm([c[0], c[1], c[2], w]);
}
