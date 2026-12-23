/** Punts, kickoffs and place kicks with real bodies: the ball has to clear the rush, the posts are solid, and returns are live. */
import { add, atan2, clamp, dist, len, lerp3, norm, scale, sub, type V3 } from "../math";
import { STRIKE, type Intent, type PlayerBody } from "../physics/body";
import { forecast, noseTo } from "../physics/ball";
import { track } from "../physics/scenes";
import { YARD } from "../physics/units";
import type { JoltModule } from "../physics/world";
import type { FoulName } from "../rules/fouls";
import { FIELD_W, flat, Football, xz, YDS, type KickKind, type PlayInput } from "./football";

const BAR = 3.05;
const POST = 2.82;
const END = 120 * YARD;
/** Seconds a swing takes, and how far into it the foot really gets to the ball: a leg is a heavy thing and follows its muscles late. */
const SWINGS = { punt: 0.56, place: 0.6 };
const MEETS = { punt: 0.69, place: STRIKE + 0.13 };

export class Kick extends Football {
  private kind: KickKind;
  private kicked = -1;
  private from: V3;
  private spotX: number;
  private land: V3 | null = null;
  private landT = 0;
  private touchedBy = -1;
  private returnMan = 11;
  private grounded = -1;
  private passedBar = false;
  /** When his leg started back, and when a punter let go of the ball. */
  private swingAt = -1;
  private dropAt = -1;
  private dropFrom: V3 = [0, 0, 0];

  constructor(J: JoltModule, inp: PlayInput) {
    super(J, inp);
    this.kind = inp.special as KickKind;
    const placed = this.kind === "fg" || this.kind === "pat";
    this.spotX = placed ? this.losX - 7 * YARD : this.losX;
    this.from = [this.spotX, 0.14, inp.ballY * YARD + (placed ? 0.12 : 0)];
    this.facts.kick = { yards: 0, land: 0, good: placed ? false : null, blocked: -1, fair: false, touchback: false, returner: -1, muffed: false, downed: false };
    this.facts.end = "dead";
    if (this.kind === "kickoff" || this.kind === "onside") {
      this.ball.set([this.losX, 0.14, inp.ballY * YARD], noseTo([0.25, 1, 0]));
      this.snapDone = true;
    }
    const mid = FIELD_W / 2;
    for (const x of [END, 0]) {
      for (const z of [mid - POST, mid + POST]) this.w.add({ shape: { kind: "box", half: [0.05, 5.35, 0.05], round: 0.02 }, pos: [x, BAR + 5.35, z], mass: 0, layer: "ground", friction: 0.4, bounce: 0.6 });
      this.w.add({ shape: { kind: "box", half: [0.07, 0.07, POST], round: 0.02 }, pos: [x, BAR, mid], mass: 0, layer: "ground", friction: 0.4, bounce: 0.6 });
    }
  }

  private get placed() {
    return this.kind === "fg" || this.kind === "pat";
  }
  private get free() {
    return this.kind === "kickoff" || this.kind === "onside";
  }

  protected offense(i: number, me: PlayerBody): Intent {
    if (this.whistleAt >= 0) return this.relax(i, me);
    if (me.down) return { vel: [0, 0], rise: true };
    if (this.since < 0) return this.stance(i);
    const c = this.carrier;
    if (c >= 11) return this.hunt(i, me, c);
    if (c === i && this.kicked >= 0) return this.carry(i, me);
    if (this.ball.mode === "loose" && this.kicked >= 0) return this.cover(i, me);
    if (i === 0) return this.kicker(me);
    if (this.kicked >= 0 && !this.placed) return this.cover(i, me);
    if (this.free) return { vel: [0, 0], face: atan2(1, 0), arms: "stance", crouch: 0.3 };
    if (this.placed && i === 10) return this.holder(me);
    if (this.kind === "punt" && i >= 9 && this.since > 0.05) return this.around(i, this.toward(me, [me.com[0] + 5, 0, me.com[2]], me.topSpeed));
    return this.protect(i, me);
  }

  private holder(me: PlayerBody): Intent {
    const spot = this.from;
    const it: Intent = { vel: [0, 0], face: atan2(1, 0), crouch: 1, arms: "ready" };
    if (this.carrier === 10 && this.kicked < 0) {
      // Down it goes, laces out.
      this.ball.release([0, 0, 0], [0, 0, 0], "loose");
      this.ball.set(spot, noseTo([0.1, 1, 0]));
      this.after.clear();
    }
    it.handL = add(spot, [0, 0.2, 0]);
    it.handR = add(spot, [0, 0.1, 0.05]);
    void me;
    return it;
  }

  private kicker(me: PlayerBody): Intent {
    const t = this.since;
    const SWING = SWINGS[this.kind === "punt" ? "punt" : "place"];
    if (this.swingAt >= 0) {
      const u = (this.t - this.swingAt) / SWING;
      // The ball leaves when the foot gets to it: low for a place kick, about knee high for a punt.
      const meets = MEETS[this.kind === "punt" ? "punt" : "place"];
      if (this.kicked < 0 && u >= meets) this.strike(me);
      if (u < 1) return { vel: [u < STRIKE ? Math.min(3, Math.max(1.6, me.comVel[0])) : 1.3, 0], face: atan2(1, 0), kick: u, lean: u < STRIKE ? -0.06 : 0.12, arms: "ready" };
    }
    if (this.kicked >= 0) return this.free && this.t - this.kicked > 1.2 ? this.cover(0, me) : { vel: [1.5, 0], arms: "ready" };
    if (this.kind === "punt") {
      if (this.carrier !== 0) return { vel: [0, 0], face: atan2(1, 0), arms: "ready", crouch: 0.2 };
      const had = this.t - this.snapGive;
      if (had > 1.5 || (had > 1.02 && this.heat(me).gap < 2.4)) {
        // Out in front of the kicking leg and let go, laces up.
        this.dropFrom = this.ball.pos;
        this.dropAt = this.swingAt = this.t;
        return { vel: [2.3, 0], face: atan2(1, 0), kick: 0, arms: "ready" };
      }
      return { vel: [had > 0.7 ? 2.3 : 0.6, 0], face: atan2(1, 0), arms: "ready" };
    }
    // The plant foot lands beside the ball, so the kicking leg swings straight through it.
    const target: V3 = [this.spotX - 0.16, 0, this.from[2] - 0.14];
    const go = this.free ? t > 0.15 : this.snapDone && t > 0.52;
    if (!go) return { vel: [0, 0], face: atan2(1, 0), arms: "stance" };
    const pace = len(flat(me.comVel));
    if (xz(target, me.com) < Math.max(0.3, pace * MEETS.place * SWING * 0.72) || me.com[0] > target[0]) {
      this.swingAt = this.t;
      return { vel: [Math.min(3, pace), 0], face: atan2(1, 0), kick: 0, arms: "ready" };
    }
    return this.toward(me, target, this.free ? 5.6 : 4.4, { arms: "run" });
  }

  /** A dropped ball on its way from his hands to his foot. */
  private dropped(me: PlayerBody, u: number): V3 {
    return lerp3(add(this.dropFrom, [(me.com[0] - this.dropFrom[0] + 0.3) * u, 0, 0]), [me.com[0] + 0.45, 0.42, me.com[2] + 0.12], u * u);
  }
  /** The kick itself: leg speed from power, direction and contact from accuracy. */
  private strike(me: PlayerBody) {
    const pow = this.q(0, "kpw");
    const acc = this.q(0, "kac");
    const w = this.inp.weather;
    const cold = 1 - (0.05 * w.snow + 0.02 * w.wet) * this.fx(0, "weatherLoss");
    const p = this.fx(0, "kickPower") * cold;
    // A good snap gets there on the laces and on time, wet ball or not.
    const snapped = this.free ? 1 : 0.85 + 0.15 * this.fx(1, "catchTiming");
    const slick = this.free ? 1 : 0.7 + 0.3 * this.fx(1, "weatherLoss");
    const err = (1.35 - acc) * this.fx(0, "kickAim") * snapped * (1 + (0.25 * w.wet + 0.3 * w.snow) * slick);
    let vel: V3;
    let spin: V3;
    let at: V3 = add(this.from, [0.1, 0.12, 0]);
    if (this.kind === "punt") {
      at = [me.com[0] + 0.5, 0.45, me.com[2] + 0.12];
      const speed = (21.4 + 4.6 * pow) * p * (1 + this.noise() * 0.045 * err);
      // Closer to the goal line he takes something off and hangs it higher.
      const room = 100 - this.yards(at) - 6;
      const tan = room < 46 ? 1.45 : 1.12;
      const u = Math.sqrt(1 + tan * tan);
      const sp = room < 46 ? Math.min(speed, Math.sqrt(room * YARD * 9.81 * u * u / (2 * tan)) * 1.1) : speed;
      const side = this.noise() * 0.12 * err + (me.com[2] > FIELD_W / 2 ? -0.06 : 0.06);
      vel = [sp / u, (sp * tan) / u, (sp / u) * side];
      spin = scale(norm(vel), 45);
    } else if (this.kind === "onside") {
      const side = this.inp.plan.side;
      vel = [9.5 + this.rand() * 1.6, 2.6 + this.rand(), side * (6 + this.rand() * 1.5)];
      spin = [this.noise() * 5, 0, -28];
    } else if (this.kind === "kickoff") {
      const speed = (30.4 + 4.2 * pow) * p * (1 + this.noise() * 0.03 * err);
      const tan = 0.98;
      const u = Math.sqrt(1 + tan * tan);
      vel = [speed / u, (speed * tan) / u, (speed / u) * (this.noise() * 0.1 * err + (this.inp.plan.side * 0.1))];
      spin = [0, 0, -16];
    } else {
      // Aim for the middle of the posts, allowing for most of the wind.
      const mid = FIELD_W / 2;
      const dx = END - at[0];
      const speed = (30.2 + 5.2 * pow) * p * (1 + this.noise() * 0.02 * err);
      const tan = 0.78;
      const u = Math.sqrt(1 + tan * tan);
      // How far the wind would carry a straight one, and how much of that this kicker allows for.
      const blown = (wind: V3) => {
        let z = at[2];
        forecast(at, [speed / u, (speed * tan) / u, ((speed / u) * (mid - at[2])) / dx], wind, 5, (_t, p) => {
          z = p[2];
          return p[0] >= END || p[1] < 0;
        }, 0.6);
        return z;
      };
      const drift = w.wind[2] ? blown(w.wind) - blown([0, 0, 0]) : 0;
      const read = 0.7 + 0.25 * acc;
      const aim = (mid - at[2] - drift * read) / dx;
      const pressure = clamp((2.6 - this.heat(me).gap) / 2.6, 0, 1) * 0.3;
      vel = [speed / u, (speed * tan) / u, (speed / u) * (aim + this.noise() * 0.041 * err * (1 + pressure))];
      spin = [this.noise() * 2, 0, -22];
    }
    this.w.ignore(this.ball.body, 0);
    this.ball.pos = at;
    this.ball.release(vel, spin, "air", this.kind === "punt" ? noseTo(vel) : noseTo([0.2, 1, 0]));
    this.w.ignore(this.ball.body, 0);
    this.kicked = this.t;
    this.forward = false;
    this.thrownAt = this.t;
    this.facts.carrier = -1;
    this.log("kick", 0, undefined, len(vel));
    this.tell("throw");
    this.tell("run");
    for (const l of [...this.latches]) if (l.by < 11 && this.kind === "punt") this.unlatch(l, 0.4);
    this.see();
  }
  /** Where it will come down, refreshed as it flies. */
  private see() {
    forecast(this.ball.pos, this.w.vel(this.ball.body), this.ball.wind, 6, (t, p) => {
      this.land = p;
      this.landT = t;
      return p[1] < 1.2 && t > 0.3;
    });
  }

  /** Get to where the ball is going, in lanes, then break down on the returner. */
  private cover(i: number, me: PlayerBody): Intent {
    if (this.free && this.kind === "kickoff" && this.grounded < 0 && this.carrier < 0) return { vel: [0, 0], face: atan2(1, 0), arms: "ready", crouch: 0.4 };
    if (this.ball.mode === "loose") {
      const live = this.free || this.touchedBy >= 11;
      const it = this.scramble(me);
      // An untouched punt may be downed, not advanced.
      if (!live && this.kind === "punt" && dist(this.ball.pos, me.com) < 1.5 && this.facts.end === "dead") {
        this.facts.kick!.downed = true;
        this.finish("dead", this.ball.pos);
      }
      return it;
    }
    if (!this.land) return { vel: [0, 0] };
    const lane = this.inp.plan.players[i].at.x * 0.45 * YARD;
    const left = this.land[0] - me.com[0];
    return this.around(i, this.toward(me, [this.land[0] - 1.5, 0, this.land[2] + lane * clamp(left / 25, 0, 1)], me.topSpeed));
  }

  protected defense(i: number, me: PlayerBody): Intent {
    if (this.whistleAt >= 0) return this.relax(i, me);
    if (me.down) return { vel: [0, 0], rise: true };
    const plan = this.inp.def.players[i - 11];
    if (this.since < 0) return { vel: [0, 0], face: atan2(-1, 0), crouch: plan.at.y < 2 ? 0.7 : 0.25, arms: "stance" };
    const c = this.carrier;
    if (c === i) return this.carry(i, me);
    if (c >= 11) return this.escort(i, me, c);
    if (c >= 0 && this.kicked >= 0) return this.hunt(i, me, c);
    // The ball is gone: anyone about to run into the kicker throws on the brakes and goes around him. A slow one gets there too late.
    const leg = this.players[0];
    if (!this.free && this.kicked >= 0 && this.t - this.kicked > this.delay[i] * 1.15 && this.t - this.kicked < 1.3 && !leg.down && xz(leg.com, me.com) < 3.6 && me.com[0] > leg.com[0] - 0.4) {
      const side = Math.sign(me.com[2] - leg.com[2]) || (i % 2 ? 1 : -1);
      const quick = 0.55 + 0.45 * this.q(i, "awr");
      return { vel: [1.2 * (1 - quick), side * me.topSpeed * 0.8 * quick], face: atan2(leg.com[0] - me.com[0], leg.com[2] - me.com[2]), arms: "ready" };
    }
    if (this.kicked < 0 || this.placed) {
      if (this.free || plan.at.y > 3) return { vel: [0, 0], face: atan2(-1, 0), arms: "ready", crouch: 0.3 };
      if (this.kicked >= 0) return { vel: [0, 0], arms: "ready" };
      // Hold up the coverage on a punt; come hard after a place kick.
      const rushers = this.kind === "punt" ? i % 2 === 0 && i < 17 : true;
      if (this.kind === "punt" && i >= 20) return this.manCover(i, me, i === 20 ? 9 : 10, false);
      if (!rushers) return this.toward(me, [this.losX + 0.5, 0, me.com[2]], 1.5, { face: atan2(-1, 0), arms: "ready", crouch: 0.5 }, 0.4);
      return this.rush(i, me, { x: plan.at.x * 0.55, y: -4 }, false, 0);
    }
    if (this.ball.mode === "loose") {
      const near = xz(this.ball.pos, me.com);
      if (this.kind === "punt" && this.touchedBy < 11) return near < 4 ? this.toward(me, add(me.com, scale(norm(flat(sub(me.com, this.ball.pos))), 3)), 4) : { vel: [0, 0] };
      return this.scramble(me);
    }
    // The return man goes to the ball, everyone else sets up in front of him.
    if (i === this.returnMan) return this.settle(me);
    if (this.kind === "onside") return this.scramble(me);
    if (this.kind === "kickoff" && this.grounded < 0) return { vel: [0, 0], face: atan2(-1, 0), arms: "ready", crouch: 0.3 };
    const t = this.nearest(me.com, 0, 11, (d) => this.heldBy(d).length > 0);
    if (t >= 0 && xz(this.players[t].com, me.com) < 5 && this.players[t].com[0] < me.com[0] + 1.5) return this.meet2(i, me, t, true);
    return this.land ? this.around(i, this.toward(me, [this.land[0] - 12, 0, this.land[2] + (me.com[2] - this.land[2]) * 0.6], me.topSpeed * 0.8)) : { vel: [0, 0] };
  }

  private settle(me: PlayerBody): Intent {
    if (!this.land) return { vel: [0, 0], face: atan2(-1, 0) };
    const left = this.landT - 0;
    const deep = this.yards(this.land);
    if (this.kind === "punt" && deep > 92 && left > 0.2) return this.toward(me, [this.land[0] - 5, 0, this.land[2] + 4], 3, { face: atan2(-1, 0) }, 0.4);
    if (left < 0.6) {
      const m = this.meet(me, 1.2);
      if (m) return { ...track(me, m.at, m.t, this.w.vel(this.ball.body)), face: atan2(-1, 0) };
    }
    return this.toward(me, [this.land[0] + 0.25, 0, this.land[2]], me.topSpeed, { face: atan2(-1, 0), arms: "ready" }, 0.22);
  }

  tick() {
    super.tick();
    if (this.whistleAt >= 0 || this.kicked < 0) return;
    const b = this.ball;
    if (b.mode === "air" && this.step % 6 === 0) this.see();
    const k = this.facts.kick!;
    const p = b.pos;
    // Picked up off the grass: the kick is measured to where it was fielded.
    if (!this.placed && b.mode === "held" && k.returner < 0 && this.carrier >= 11 && k.blocked < 0) {
      k.returner = this.carrier;
      k.land = this.yards(this.players[this.carrier].com);
    }
    if (b.mode !== "held") {
      k.yards = Math.max(k.yards, YDS(p[0] - (this.placed ? this.spotX : this.losX)));
      if (this.placed) return this.judge(p);
      const y = this.yards(p);
      if (b.mode === "loose") {
        if (this.grounded < 0) {
          this.grounded = this.t;
          k.land = y;
        }
        // Into the end zone untouched, or out of bounds.
        if (y >= 100 && this.touchedBy < 11) {
          k.touchback = true;
          this.log("touchback");
          return this.finish("touchback", p);
        }
        if (len(this.w.vel(b.body)) < 0.35 && this.t - this.grounded > 1.2 && !this.free) {
          k.downed = true;
          return this.finish("dead", p);
        }
      }
      if (y > 109 && b.mode === "air") {
        k.touchback = true;
        this.log("touchback");
        return this.finish("touchback", p);
      }
    }
  }

  /** Up and through, or not. */
  private judge(p: V3) {
    const k = this.facts.kick!;
    const v = this.w.vel(this.ball.body);
    if (!this.passedBar && p[0] >= END) {
      this.passedBar = true;
      const off = p[2] - FIELD_W / 2;
      k.good = p[1] > BAR && Math.abs(off) < POST && this.touchedBy < 0;
      if (k.good) this.log("good", 0);
      else {
        k.miss = p[1] <= BAR ? "short" : off < 0 ? "left" : "right";
        this.log("nogood", 0);
      }
      this.finish("dead", p);
      return;
    }
    if (p[0] > END - 1.5 && v[0] < -0.5) {
      k.miss = "post";
      this.log("nogood", 0);
      this.finish("dead", p);
    } else if (p[1] < 0.2 && this.t - this.kicked > 0.4) {
      k.miss = "short";
      this.log("nogood", 0);
      this.finish("dead", p);
    } else if (this.t - this.kicked > 6) this.finish("dead", p);
  }

  protected officiated(name: FoulName): boolean {
    // Tries and onside scrambles are left alone.
    if (this.kind === "pat" || this.kind === "onside") return false;
    return !["Roughing the passer", "Ineligible man downfield", "Intentional grounding", "Illegal contact", "Defensive holding"].includes(name);
  }
  /** The kicker with his leg up, the returner looking up at the ball, and late hits on him. */
  protected meeting(a: number, b: number, closing: number) {
    const [o, d] = a < 11 ? [a, b] : [b, a];
    if (o >= 11 || d < 11) return;
    if (this.whistleAt >= 0) {
      const late = this.t - this.whistleAt;
      if (late > 0.3 && d === this.facts.carrier && !this.touched.has(`late-${o}`)) {
        this.touched.add(`late-${o}`);
        this.foul("Unnecessary roughness", o, closing * clamp(late / 0.5, 0, 1.4), d);
      }
      return;
    }
    // Once the ball is tipped, or the kick is a free one, he is on his own.
    if (o === 0 && !this.free && this.kicked >= 0 && this.t - this.kicked < 1.2 && this.facts.kick!.blocked < 0 && this.carrier < 0) {
      this.foul("Roughing the kicker", d, closing, o);
      this.foul("Running into the kicker", d, closing, o);
    }
    if (d === this.returnMan && !this.placed && this.kicked >= 0 && this.ball.mode === "air" && this.touchedBy < 11) this.foul("Kick catch interference", o, closing, d, { spotFoul: this.yards(this.players[d].com) - this.inp.los });
  }

  protected finish(end: Parameters<Football["finish"]>[0], at: V3) {
    if (this.whistleAt < 0 && this.kind === "kickoff" && end === "out" && this.touchedBy < 11 && this.carrier < 0 && this.yards(at) < 100) this.foul("Kickoff out of bounds", 0, 9, 0);
    super.finish(end, at);
  }

  protected contacts() {
    // Out of his hands and on its way to his foot. It is still his ball: hit now, he goes down with it.
    if (this.dropAt >= 0 && this.kicked < 0 && this.carrier === 0) {
      this.ball.pos = this.dropped(this.players[0], clamp((this.t - this.dropAt) / (SWINGS.punt * MEETS.punt), 0, 1));
      this.ball.rot = noseTo([1, 0.12, 0.1]);
    }
    // The base game reads contact only while somebody could be hit with the ball. A kick in the air has its own rules.
    if (this.kicked >= 0 && this.ball.mode === "air") for (const c of this.w.contacts) {
      const [a, b] = [this.w.owner(c.a), this.w.owner(c.b)];
      if (a < 0 || b < 0 || a === b || a < 11 === b < 11 || c.speed < 1.5) continue;
      const [p, q] = [this.players[a], this.players[b]];
      const n = norm(sub(q.com, p.com));
      const v = sub(q.comVel, p.comVel);
      this.meeting(a, b, Math.max(0, -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2])));
    }
    // A hand in the way at the line is a block.
    const ball = this.ball;
    if (this.kicked >= 0 && ball.mode === "air") for (const c of this.w.contacts) {
      const o = c.a === ball.body ? this.w.owner(c.b) : c.b === ball.body ? this.w.owner(c.a) : -1;
      if (o < 0) continue;
      if (this.t - this.kicked < 0.9 && o >= 11 && this.facts.kick!.blocked < 0) {
        this.facts.kick!.blocked = o;
        this.touchedBy = -2;
        this.log("tip", o);
      } else if (o >= 11) this.touchedBy = o;
    }
    if (this.kicked >= 0 && this.t - this.kicked > 0.15 && ball.mode === "air") for (const c of this.w.contacts) if (c.a === 0 && c.b === ball.body) {
      ball.mode = "loose";
      this.tell("loose");
    }
    if (!(this.kicked >= 0 && ball.mode === "air")) super.contacts();
  }

  protected catching() {
    if (this.kicked < 0 || this.placed || this.t - this.kicked < 0.5) return;
    const p = this.players[this.returnMan];
    if (this.ball.mode !== "air" || p.down) return super.catching();
    // Close punt coverage: signal for it.
    const y = this.yards(this.ball.pos);
    if (dist(this.ball.pos, p.com) < 1.5 && this.ball.pos[1] < 1.9 * p.k) {
      const cover = this.nearest(p.com, 0, 11);
      const gap = cover >= 0 ? xz(this.players[cover].com, p.com) : 20;
      const k = this.facts.kick!;
      const hands = Math.min(dist(this.ball.pos, p.hand("L")), dist(this.ball.pos, p.hand("R")));
      if (hands > 0.42 || this.t - this.tries[this.returnMan] < 0.3) return;
      this.tries[this.returnMan] = this.t;
      k.land = y;
      const sure = 0.965 + 0.03 * this.q(this.returnMan, "cat") - 0.02 * this.inp.weather.wet - (gap < 2.5 ? 0.02 : 0);
      if (this.rand() > sure) {
        k.muffed = true;
        this.touchedBy = this.returnMan;
        this.ball.release([this.noise() * 2, 1.5, this.noise() * 2], [4, 3, 6], "loose");
        this.log("drop", this.returnMan);
        this.tell("loose");
        this.facts.fumble = { by: this.returnMan, forcedBy: -1, recovered: -1, spot: y };
        return;
      }
      this.ball.give(p, true);
      this.touchedBy = this.returnMan;
      k.returner = this.returnMan;
      this.log("catch", this.returnMan);
      if (this.kind === "punt" && gap < 5.2 * YARD) {
        k.fair = true;
        this.log("faircatch", this.returnMan);
        this.finish("dead", this.ball.pos);
        return;
      }
      if (y > 100.5 + 1.5 * this.rand() && gap < 45) {
        k.touchback = true;
        this.log("touchback", this.returnMan);
        this.finish("touchback", this.ball.pos);
        return;
      }
      this.grounded = this.t;
      this.turnover(this.returnMan);
      this.tell("run");
      return;
    }
  }
}
