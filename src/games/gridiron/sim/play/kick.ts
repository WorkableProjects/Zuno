/** Punts, kickoffs and place kicks with real bodies: the ball has to clear the rush, the posts are solid, and returns are live. */
import { add, atan2, clamp, cos, sin, dist, len, lerp3, norm, scale, sub, type V3 } from "../math";
import { P, STRIKE, type Intent, type PlayerBody } from "../physics/body";
import { forecast, noseTo } from "../physics/ball";
import { track } from "../physics/scenes";
import { YARD } from "../physics/units";
import type { JoltModule } from "../physics/world";
import type { FoulName } from "../rules/fouls";
import { swung, type BootState } from "./boot";
import { bendOf, broadOf, drawnKick, hardness, launch, legSpeed, spinOf, type Drawn, placeSpread } from "./flight";
import { buildKick, type KickPlans } from "../plan/kicks";
import type { Pt } from "../plan/types";
import { FIELD_W, flat, Football, xz, YDS, type KickKind, type PlayInput } from "./football";

const BAR = 3.05;
const POST = 2.82;
const END = 120 * YARD;
/** Seconds a swing takes, and how far into it the foot really gets to the ball: a leg is a heavy thing and follows its muscles late. */
const SWINGS = { punt: 0.56, place: 0.6 };
const MEETS = { punt: 0.69, place: STRIKE + 0.13 };

export class Kick extends Football {
  protected kind: KickKind;
  protected kicked = -1;
  protected from: V3;
  protected spotX: number;
  protected land: V3 | null = null;
  protected landT = 0;
  protected touchedBy = -1;
  /** Who fields it. With two men back, whoever is nearer to where it comes down. */
  protected returnMan = 11;
  protected sp: KickPlans;
  protected backs: number[];
  /** Men who have reached their place in the return, and whether the reverse (or its fake) has happened. */
  protected placedMen = new Set<number>();
  protected swapped = false;
  protected fielded = -1;
  protected grounded = -1;
  protected passedBar = false;
  /** When his leg started back, and when a punter let go of the ball. */
  protected swingAt = -1;
  /** A knuckling kick moves late, and hands miss it. */
  protected flutter = false;
  protected dropAt = -1;
  protected dropFrom: V3 = [0, 0, 0];

  constructor(J: JoltModule, inp: PlayInput) {
    super(J, inp);
    this.kind = inp.special as KickKind;
    this.sp = inp.kicks ?? buildKick(this.kind, inp.plan.side).sp;
    this.backs = this.sp.ret.players.flatMap((m, i) => (m.job.do === "return" ? [11 + i] : []));
    if (!this.backs.length) this.backs = [11];
    this.returnMan = this.backs[0];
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
    const job = this.sp.kick.players[i].job;
    if (job.do === "cover" && this.kind === "punt" && this.since > 0.05) return this.around(i, this.down(i, me) ?? this.toward(me, [me.com[0] + 5, 0, me.com[2]], me.topSpeed));
    // Gone before the ball is: a head start down the field, and one man fewer in front of the punter.
    if (this.kind === "punt" && job.do === "protect" && job.early && this.since > 0.75) {
      const l = this.latches.find((x) => x.by === i);
      if (l) this.unlatch(l, 3);
      return this.around(i, this.toward(me, [me.com[0] + 6, 0, me.com[2]], me.topSpeed));
    }
    return this.protect(i, me);
  }

  /** The points drawn for a man covering a kick, before he goes to the ball. */
  protected down(i: number, me: PlayerBody): Intent | null {
    const job = this.sp.kick.players[i].job;
    return job.do === "cover" && job.pts?.length ? this.follow(i, this.road(job.pts), me.topSpeed, 0.7) : null;
  }
  /** Men on the return have no route to look up: they keep going the way they are going. */
  protected ahead(i: number, t: number): V3 {
    if (i < 11) return super.ahead(i, t);
    const me = this.players[i];
    return add(me.com, scale(flat(me.comVel), t));
  }
  /** Where a spot drawn against the waiting returner is now that the ball has picked the real place. */
  protected onReturn(p: Pt, home: Pt = this.sp.ret.players[this.backs[0] - 11].at): V3 {
    const at = this.fielded >= 0 ? this.caughtAt : (this.land ?? this.players[this.returnMan].com);
    return [clamp(at[0] + (p.y - home.y) * YARD, 6 * YARD, 114 * YARD), 0, clamp(at[2] + (p.x - home.x) * YARD, 1.5, FIELD_W - 1.5)];
  }
  protected caughtAt: V3 = [0, 0, 0];

  protected holder(me: PlayerBody): Intent {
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

  protected kicker(me: PlayerBody): Intent {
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
      const out = this.boot ? this.boot.run : this.sp.kick.aim?.to ? this.sp.kick.aim.run : undefined;
      // On the move: a few strides toward the sideline first, the ball ready, gone sooner if somebody gets there.
      if (out && had < 1.45 && !(had > 0.7 && this.heat(me).gap < 2.6)) return { vel: [1.2, out * Math.min(me.topSpeed * 0.8, 5.8)], face: atan2(1, out * 0.9), arms: "ready" };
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

  /** A kick for the corner is aimed at a spot like any drawn one: the pylon when his leg reaches it, or else deep and tight to the sideline. */
  protected cornered(aim: { kind: string; way: number }): Drawn | null {
    if (aim.kind !== "corner" || !aim.way) return null;
    if (this.kind === "kickoff") return { to: { x: aim.way * 19.5, y: 59 }, loft: 46, curve: 0, spin: "back", run: 0 };
    if (this.kind !== "punt") return null;
    const room = 100 - this.inp.los;
    return room <= 54 ? { to: { x: aim.way * 27.5, y: room - 6 }, loft: 48, curve: 0, spin: "spiral", run: 0 } : { to: { x: aim.way * 21.5, y: 46 }, loft: 50, curve: 0, spin: "spiral", run: 0 };
  }

  /** A dropped ball on its way from his hands to his foot. */
  protected dropped(me: PlayerBody, u: number): V3 {
    return lerp3(add(this.dropFrom, [(me.com[0] - this.dropFrom[0] + 0.3) * u, 0, 0]), [me.com[0] + 0.45, 0.42, me.com[2] + 0.12], u * u);
  }
  /** The kick somebody has lined up with his own thumbs, if there is one. */
  protected boot: BootState | null = null;
  /** The share of his leg that gets a place kick over the bar when it leaves at this angle: the flight itself is asked. */
  protected legFor(loft: number): number {
    const at: V3 = add(this.from, [0.1, 0.12, 0]), top = (30.2 + 5.2 * this.q(0, "kpw")) * this.fx(0, "kickPower") * this.chill, a = (loft * Math.PI) / 180;
    const over = (f: number) => { let h = -1; forecast(at, [top * f * cos(a), top * f * sin(a), 0], [this.inp.weather.wind[0], 0, 0], 6, (_t, p) => { if (p[0] >= END) { h = p[1]; return true; } return p[1] < 0; }, 0.6); return h > BAR + 0.3; };
    let lo = 0.05, hi = 1.2;
    if (!over(hi)) return 1.2;
    for (let n = 0; n < 9; n++) { const m = (lo + hi) / 2; if (over(m)) hi = m; else lo = m; }
    return hi;
  }
  protected get chill() { const w = this.inp.weather; return 1 - (0.05 * w.snow + 0.02 * w.wet + 0.045 * (w.cold ?? 0)) * this.fx(0, "weatherLoss"); }
  /** A place kick or an onside kick by hand. The wind has all of it: allowing for that was up to him. */
  protected byHand(b: BootState, at: V3, err: number): { vel: V3; spin: V3; bend: number } {
    const w = swung(b), stray = this.noise() * 0.012 * err;
    if (b.use === "onside") {
      const k = 0.72 + 0.46 * b.power, side = b.aim * 0.95 + w.off * 2 + stray, h = { hop: [9.6, 2.5, -30], roll: [10.8, 0.5, -42], pop: [8.6, 7.1, 20], turn: [9.2, 4.6, 46] }[b.hop];
      return { vel: [h[0] * k, h[1] * k, h[0] * k * side], spin: [b.curve * 22, 0, h[2]], bend: 0 };
    }
    const a = (b.loft * Math.PI) / 180, v = (30.2 + 5.2 * this.q(0, "kpw")) * this.fx(0, "kickPower") * this.chill * b.power * (1 - 0.05 * Math.min(1, Math.abs(b.touch))), mid = (FIELD_W / 2 - at[2]) / (END - at[0]);
    const side = mid + b.aim * 0.21 + w.off + stray;
    this.flutter = b.spin === "knuckle";
    return { vel: [v * cos(a), v * sin(a), v * cos(a) * side], spin: b.spin === "knuckle" ? [1, 0, -3] : [this.noise() * 2, 0, -22], bend: bendOf(w.bend) * 0.8 + (this.flutter ? this.noise() * 0.03 : 0) };
  }
  /** The kick itself: leg speed from power, direction and contact from accuracy. */
  protected strike(me: PlayerBody) {
    const pow = this.q(0, "kpw");
    const acc = this.q(0, "kac");
    const w = this.inp.weather;
    const aim = this.sp.kick.aim ?? { kind: "deep", way: 0 };
    /** Sideways for every metre forward, to come down `inside` metres from the sideline on that side after `far` metres. */
    const toSide = (from: V3, far: number, inside: number) => clamp(((aim.way < 0 ? inside : FIELD_W - inside) - from[2]) / Math.max(12, far), -0.62, 0.62);
    const cold = 1 - (0.05 * w.snow + 0.02 * w.wet + 0.045 * (w.cold ?? 0)) * this.fx(0, "weatherLoss");
    const p = this.fx(0, "kickPower") * cold;
    // A good snap gets there on the laces and on time, wet ball or not.
    const snapped = this.free ? 1 : 0.85 + 0.15 * this.fx(3, "catchTiming");
    const slick = this.free ? 1 : 0.7 + 0.3 * this.fx(3, "weatherLoss");
    const err = (1.35 - acc) * this.fx(0, "kickAim") * snapped * (1 + (0.25 * w.wet + 0.3 * w.snow) * slick);
    let vel: V3;
    let spin: V3;
    let at: V3 = add(this.from, [0.1, 0.12, 0]);
    let bend = 0;
    const mine = this.boot?.phase === "gone" ? this.boot : null;
    const drawn = mine ? null : aim.to && (this.kind === "punt" || this.kind === "kickoff") ? drawnKick(this.sp.kick) : this.cornered(aim);
    if (mine && (mine.use === "fg" || mine.use === "pat" || mine.use === "onside")) ({ vel, spin, bend } = this.byHand(mine, at, err));
    else if (mine) {
      // Downfield: at the mark, as far as the meter took it, and as true as he hit it.
      const use = this.kind as "punt" | "kickoff", s = swung(mine);
      if (use === "punt") at = [me.com[0] + 0.5, 0.45, me.com[2] + 0.12];
      const spot: V3 = [at[0] + ((10 + this.inp.los + mine.far) * YARD - at[0]) * s.share, 0, FIELD_W / 2 + mine.aim * 26.67 * YARD];
      const l = launch(at, spot, mine.loft + this.noise() * err, mine.curve, legSpeed[use](pow) * p, broadOf(mine.spin), scale(w.wind, 0.45)), off = s.off + this.noise() * 0.012 * err, v = l.vel;
      vel = [v[0] - v[2] * off, v[1], v[2] + v[0] * off];
      spin = spinOf(mine.spin, vel);
      this.flutter = mine.spin === "knuckle";
      bend = bendOf(s.bend) + (this.flutter ? this.noise() * 0.035 : 0);
    } else if (drawn) {
      const use = this.kind as "punt" | "kickoff";
      if (use === "punt") at = [me.com[0] + 0.5, 0.45, me.com[2] + 0.12];
      // The spot he was shown, unless that is out of the back: then the last few yards of the field.
      // Aimed by hand on this very snap it goes exactly there, out of the ground if that is what he wants.
      const down = use === "punt" && !aim.own ? Math.min(this.inp.los + drawn.to.y, Math.abs(drawn.to.x) > 23.5 ? 99 : 96) : this.inp.los + drawn.to.y;
      const spot: V3 = [(10 + Math.max(this.inp.los + 8, down)) * YARD, 0, FIELD_W / 2 + drawn.to.x * YARD];
      // The more he asks of the ball, the more there is to get wrong. He plays most of the wind.
      const hard = err * hardness(drawn);
      const l = launch(at, spot, drawn.loft + this.noise() * 1.6 * hard, drawn.curve, legSpeed[use](pow) * p, broadOf(drawn.spin), scale(w.wind, 0.6 + 0.3 * acc));
      const off = this.noise() * 0.07 * hard;
      const v = scale(l.vel, 1 + this.noise() * 0.035 * hard);
      vel = [v[0] - v[2] * off, v[1], v[2] + v[0] * off];
      spin = spinOf(drawn.spin, vel);
      this.flutter = drawn.spin === "knuckle";
      bend = bendOf(drawn.curve) * (1 + this.noise() * 0.18 * hard) + (this.flutter ? this.noise() * 0.035 : 0);
    } else if (this.kind === "punt") {
      at = [me.com[0] + 0.5, 0.45, me.com[2] + 0.12];
      const speed = (21.4 + 4.6 * pow) * p * (1 + this.noise() * 0.045 * err);
      // Closer to the goal line he takes something off and hangs it higher.
      const room = 100 - this.yards(at) - 6;
      const high = aim.kind === "high";
      const corner = aim.kind === "corner" && aim.way !== 0;
      const tan = high ? 1.55 : room < 46 ? 1.45 : 1.12;
      const u = Math.sqrt(1 + tan * tan);
      const sp = room < 46 ? Math.min(speed, Math.sqrt(room * YARD * 9.81 * u * u / (2 * tan)) * 1.1) : speed;
      const far = Math.min(corner ? (room + 3) * YARD : 42 * YARD, 46 * YARD);
      const side = this.noise() * 0.12 * err + (aim.way ? toSide(at, far, corner ? -1.5 : 15.5) : me.com[2] > FIELD_W / 2 ? -0.06 : 0.06);
      // Kicked across the field, the same leg gets it less far down it.
      const v = Math.sqrt(1 + (aim.way ? side * side : 0));
      vel = [sp / u / v, (sp * tan) / u, (sp / u / v) * side];
      spin = scale(norm(vel), 45);
    } else if (this.kind === "onside") {
      const side = this.inp.plan.side;
      vel = [9.5 + this.rand() * 1.6, 2.6 + this.rand(), side * (6 + this.rand() * 1.5)];
      spin = [this.noise() * 5, 0, -28];
    } else if (this.kind === "kickoff") {
      const squib = aim.kind === "squib";
      const tan = squib ? 0.5 : 0.98;
      const u = Math.sqrt(1 + tan * tan);
      const full = (30.4 + 4.2 * pow) * p * (1 + this.noise() * 0.03 * err);
      // Short on purpose: about the five.
      const near = Math.sqrt((95 - this.yards(at)) * YARD * 9.81 * u * u / (2 * tan)) * 1.16 * (1 + this.noise() * 0.035 * err);
      const speed = squib ? Math.min(25, full) : aim.kind === "short" || aim.kind === "high" || aim.kind === "corner" ? Math.min(full, near) : full;
      vel = [speed / u, (speed * tan) / u, (speed / u) * (this.noise() * 0.1 * err + (aim.way ? toSide(at, 63 * YARD, 6) : this.inp.plan.side * 0.1))];
      spin = squib ? [this.noise() * 6, 0, -26] : [0, 0, -16];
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
      vel = [speed / u, (speed * tan) / u, (speed / u) * (aim + this.noise() * placeSpread(acc) * (err / (1.35 - acc)) * (1 + pressure))];
      spin = [this.noise() * 2, 0, -22];
    }
    this.w.ignore(this.ball.body, 0);
    this.ball.pos = at;
    this.ball.release(vel, spin, "air", this.kind === "punt" && (mine ? mine.spin === "spiral" : !drawn || drawn.spin === "spiral") ? noseTo(vel) : noseTo([0.2, 1, 0]), bend);
    this.w.ignore(this.ball.body, 0);
    if (this.placed) {
      // His own line is under it, and so are the men stuck in the middle of the pile: a hand from in there is a rare thing. Whoever comes round the edge has to be beaten.
      this.w.ghost(this.ball.body, true);
      this.pile = new Set(Array.from({ length: 21 }, (_, k) => k + 1).filter((k) => k < 11 || (Math.abs(this.inp.def.players[k - 11].at.x) < 4.2 ? this.rand() > 0.02 : this.rand() > 0.55)));
    }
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
  protected see() {
    forecast(this.ball.pos, this.w.vel(this.ball.body), this.ball.wind, 6, (t, p) => {
      this.land = p;
      this.landT = t;
      return p[1] < 1.2 && t > 0.3;
    }, this.ball.broad, this.ball.bend);
    if (this.land && this.fielded < 0 && !this.placed && this.touchedBy < 11) {
      // Whoever can be under it first has it. When it is short or wide of the men back there, that is one of the men in front.
      const at = this.land;
      const eta = (b: number) => Math.max(0, xz(this.players[b].com, at) - 0.8) / this.players[b].topSpeed + (this.players[b].down ? 3 : 0.3) + (b === this.returnMan ? -0.25 : 0);
      const first = (list: number[]) => list.reduce((a, b) => (eta(b) < eta(a) ? b : a), list[0]);
      this.returnMan = first(this.backs);
      if (this.kind === "kickoff" && eta(this.returnMan) > this.landT + 0.35) {
        const near = first(Array.from({ length: 11 }, (_, d) => 11 + d));
        if (eta(near) < eta(this.returnMan) - 0.5) this.returnMan = near;
      }
    }
  }

  /** Get to where the ball is going, in lanes, then break down on the returner. */
  protected cover(i: number, me: PlayerBody): Intent {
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
    // The man under the ball has the right to catch it: pull up a step short of him until it is there.
    const him = this.players[this.returnMan];
    if (this.ball.mode === "air" && !him.down && xz(him.com, me.com) < 1.6 + (0.75 + 0.25 * this.q(i, "awr")) * (len(flat(me.comVel)) ** 2) / 9 && this.landT < 1.8) {
      const d = norm(flat(sub(him.com, me.com)), [1, 0, 0]);
      const back = xz(him.com, me.com) < 2.6 ? -2 : 0;
      return { vel: [d[0] * back, d[2] * back], face: atan2(d[0], d[2]), arms: "ready", crouch: 0.3 };
    }
    const job = this.sp.kick.players[i].job;
    const path = this.kind === "punt" ? this.down(i, me) : null;
    if (path && xz(this.land, me.com) > 9) return this.around(i, path);
    const lane = ((job.do === "cover" || job.do === "protect") && job.lane !== undefined ? job.lane : this.inp.plan.players[i].at.x * 0.45) * YARD;
    const left = this.land[0] - me.com[0];
    return this.around(i, this.toward(me, [this.land[0] - 1.5, 0, this.land[2] + lane * clamp(left / 25, job.do === "cover" && job.contain ? 0.55 : 0, 1)], me.topSpeed));
  }

  protected defense(i: number, me: PlayerBody): Intent {
    if (this.whistleAt >= 0) return this.relax(i, me);
    if (me.down) return { vel: [0, 0], rise: true };
    const plan = this.inp.def.players[i - 11];
    const job = this.sp.ret.players[i - 11].job;
    if (this.since < 0) return { vel: [0, 0], face: atan2(-1, 0), crouch: plan.at.y < 2 ? 0.7 : 0.25, arms: "stance" };
    const c = this.carrier;
    if (c === i) return this.running(i, me);
    if (c >= 11) return this.partner(i, me, c) ?? this.lead(i, me, c);
    if (c >= 0 && this.kicked >= 0) return this.hunt(i, me, c);
    if (this.lateralTo === i && this.ball.mode === "air") return this.fetch(me);
    // The ball is gone: anyone about to run into the kicker throws on the brakes and goes around him. A slow one gets there too late.
    const leg = this.players[0];
    if (!this.free && this.kicked >= 0 && this.t - this.kicked > this.delay[i] * 1.15 - 0.3 && this.t - this.kicked < 1.3 && !leg.down && xz(leg.com, me.com) < 3.6 && me.com[0] > leg.com[0] - 0.4) {
      const side = Math.sign(me.com[2] - leg.com[2]) || (i % 2 ? 1 : -1);
      const quick = 0.55 + 0.45 * this.q(i, "awr");
      return { vel: [(me.com[0] > leg.com[0] + 0.5 ? 2.2 : 1) * quick, side * me.topSpeed * 0.7 * quick], face: atan2(leg.com[0] - me.com[0], leg.com[2] - me.com[2]), arms: "ready" };
    }
    if (this.kicked < 0 || this.placed) {
      // A punter's steps give away the side: the returner is on his way before the ball is.
      const way = this.sp.kick.aim?.way ?? 0;
      // One rolling out to kick on the run gives away more: it will come out low and short, so the returner creeps up and over.
      const run = this.sp.kick.aim?.to ? this.sp.kick.aim.run ?? 0 : 0;
      if (run && this.kind === "punt" && i === this.returnMan && this.snapDone && this.since > 1.15 - 0.3 * this.q(i, "awr")) return this.toward(me, [this.losX + 36 * YARD, 0, FIELD_W / 2 + run * 11 * YARD], me.topSpeed * 0.8, { face: atan2(-1, 0), arms: "ready" }, 0.6);
      if (way && this.kind === "punt" && i === this.returnMan && this.swingAt >= 0 && this.kicked < 0) return { vel: [0, way * me.topSpeed * (0.4 + 0.5 * this.q(i, "awr"))], arms: "ready" };
      if (this.free || (plan.at.y > 3 && job.do !== "rush" && job.do !== "jam")) return { vel: [0, 0], face: atan2(-1, 0), arms: "ready", crouch: 0.3 };
      if (this.kicked >= 0) return { vel: [0, 0], arms: "ready" };
      // Hold up the coverage on a punt; come hard after a place kick.
      if (job.do === "jam") return this.manCover(i, me, job.on, false);
      if (job.do !== "rush") return this.toward(me, [this.losX + 0.5, 0, me.com[2]], 1.5, { face: atan2(-1, 0), arms: "ready", crouch: 0.5 }, 0.4);
      // Past the line he goes for the spot in front of the kicking foot, not for the man, and gets his hands up as the ball leaves.
      if (this.kind === "punt" && me.com[0] < this.losX - 1.2 * YARD) {
        const spot: V3 = [leg.com[0] + (this.swingAt >= 0 ? 2.4 : 3.2), 0, leg.com[2] + 0.1];
        // Two go all the way. The rest pull up in front, in the ball's path.
        let ahead = 0;
        for (let d = 11; d < 22; d++) if (d !== i && !this.players[d].down && xz(this.players[d].com, spot) < xz(me.com, spot)) ahead++;
        if (ahead > 1) spot[0] += 1.8;
        const gap = xz(spot, me.com);
        const d = norm(flat(sub(this.from, me.com)), [-1, 0, 0]);
        if (gap < 1.5 && this.swingAt >= 0) {
          const up = add(me.part(P.chest), [d[0] * 0.3, 0.75, d[2] * 0.3]);
          return { vel: [0.6, me.comVel[2] * 0.4], face: atan2(d[0], d[2]), jump: 2, handL: up, handR: up, handVel: me.comVel };
        }
        // Close enough: he lets the kicker come to him.
        if (xz(leg.com, me.com) < 2.6) return { vel: [Math.max(0, me.com[0] < leg.com[0] + 2 ? 1.2 : 0), 0], face: atan2(d[0], d[2]), arms: "ready", crouch: 0.2 };
        if (!this.heldBy(i).length) return this.around(i, this.toward(me, spot, me.topSpeed, { arms: "ready" }, 0.5), 0);
      }
      return this.rush(i, me, job.lane, false, 0);
    }
    // It came down in front of him. He plays the bounce if he can have it in his hands before they are on him.
    if (this.ball.mode === "loose" && i === this.returnMan && this.fielded < 0 && this.touchedBy < 11 && this.playable(me)) return this.scramble(me, true);
    if (this.ball.mode === "loose") {
      const near = xz(this.ball.pos, me.com);
      if (this.kind === "punt" && this.touchedBy < 11) return near < 4 ? this.toward(me, add(me.com, scale(norm(flat(sub(me.com, this.ball.pos))), 3)), 4) : { vel: [0, 0] };
      return this.scramble(me);
    }
    // The return man goes to the ball, everyone else sets up in front of him.
    if (i === this.returnMan) return this.settle(me);
    if (this.kind === "onside") return this.scramble(me);
    if (this.kind === "kickoff" && this.grounded < 0) return { vel: [0, 0], face: atan2(-1, 0), arms: "ready", crouch: 0.3 };
    if (job.do === "return" || job.do === "carry") {
      // The other man back waits a few yards behind and to the side, or where the play wants him.
      if (this.sp.ret.swap && this.sp.ret.swap.to === i - 11 && this.land) return this.toward(me, this.onReturn(job.do === "carry" && this.kind === "punt" ? job.pts[0] : plan.at), me.topSpeed * 0.8, { face: atan2(-1, 0), arms: "ready" }, 0.5);
    }
    const t = this.nearest(me.com, 0, 11, (d) => this.heldBy(d).length > 0);
    if (t >= 0 && xz(this.players[t].com, me.com) < 5 && this.players[t].com[0] < me.com[0] + 1.5) return this.meet2(i, me, t, true);
    if (job.do === "wall" && this.land) return this.around(i, this.toward(me, this.onReturn(job.at), me.topSpeed * 0.8, {}, 0.4));
    return this.land ? this.around(i, this.toward(me, [this.land[0] - 12, 0, this.land[2] + (me.com[2] - this.land[2]) * 0.6], me.topSpeed * 0.8)) : { vel: [0, 0] };
  }

  /** Along the drawn return until somebody is on him; then his own eyes take over. */
  protected running(i: number, me: PlayerBody): Intent {
    const job = this.sp.ret.players[i - 11].job;
    const swap = this.sp.ret.swap;
    if (swap && !this.swapped && i === this.returnMan && this.fielded >= 0) this.exchangeOnReturn(i, me, 11 + swap.to, swap.kind);
    const pts = (job.do === "return" || (job.do === "carry" && this.swapped)) ? job.pts : [];
    const busy = swap && !this.swapped && this.t - this.fielded < 2.6;
    if (this.fielded >= 0 && this.leg[i] < pts.length && !this.threat(me, busy ? 1.6 : 3.4)) {
      const it = this.follow(i, pts.map((p) => this.onReturn(p, job.do === "return" ? this.sp.ret.players[i - 11].at : undefined)), me.topSpeed * (busy ? 0.8 : 0.96), 0.7);
      if (it) return this.around(i, { ...it, arms: "carry" });
    }
    return this.carry(i, me);
  }
  /** The man the returner is about to meet, or throw to. */
  protected partner(i: number, me: PlayerBody, c: number): Intent | null {
    const swap = this.sp.ret.swap;
    if (!swap || this.swapped || 11 + swap.to !== i || c !== this.returnMan || this.t - this.fielded > 3.2) return null;
    const him = this.players[c];
    if (swap.kind === "lateral") {
      const job = this.sp.ret.players[i - 11].job;
      const out = job.do === "carry" ? this.onReturn(job.pts[0]) : me.com;
      // Always a step behind him, so the toss is a legal one.
      return this.toward(me, [Math.max(out[0], him.com[0] + 2.5), 0, out[2]], me.topSpeed * 0.8, { face: atan2(him.com[0] - me.com[0], him.com[2] - me.com[2]), arms: "ready" }, 0.3);
    }
    const soon = clamp(xz(him.com, me.com) / 8, 0.05, 0.6);
    return this.toward(me, add(add(him.com, scale(flat(him.comVel), soon)), [0.5, 0, 0]), me.topSpeed * 0.8, { arms: "ready" });
  }
  protected exchangeOnReturn(i: number, me: PlayerBody, to: number, kind: "reverse" | "fake" | "lateral") {
    const mate = this.players[to];
    const held = this.t - this.fielded;
    // Not worth it with somebody already on him.
    if (mate.down || held > 3.2 || (kind !== "lateral" && held > 0.2 && this.threat(me, 1.8))) {
      this.swapped = true;
      return;
    }
    const gap = xz(mate.com, me.com);
    if (kind === "lateral") {
      if (held < 0.7 || mate.com[0] < me.com[0] + 0.3 || (held < 1.7 && !this.threat(me, 6))) return;
      this.swapped = true;
      this.pitch(i, to);
      return;
    }
    if (held < 0.3 || gap > 1.25) return;
    this.swapped = true;
    this.leg[to] = 0;
    // The ones who believe it take their first steps the wrong way.
    const away = Math.sign(kind === "reverse" ? me.comVel[2] : mate.comVel[2]) || 1;
    for (let d = 0; d < 11; d++) if (this.rand() < (kind === "reverse" ? 0.95 : 0.8) - 0.55 * this.q(d, "awr")) {
      const him = this.players[d];
      this.sold.set(d, { until: this.t + 0.25 + 0.6 * (1 - this.q(d, "awr")), vel: [him.comVel[0] * 0.8, him.comVel[2] * 0.4 + away * 2.6] });
    }
    if (kind === "fake") {
      this.log("fake", to, i);
      return;
    }
    this.ball.give(mate, true);
    this.log("handoff", to, i);
    this.tell("run");
    this.begin(to);
    // His first point was the meeting place.
    this.leg[to] = 1;
  }
  /** Get to his place in the return first, hitting anyone who crosses his face, then go with the runner. */
  protected lead(i: number, me: PlayerBody, c: number): Intent {
    const job = this.sp.ret.players[i - 11].job;
    if (job.do === "wall" && !this.placedMen.has(i) && this.fielded >= 0 && this.t - this.fielded < 1.8 && !this.latchOf(i)) {
      const to = this.onReturn(job.at);
      const near = this.nearest(me.com, 0, 11, (d) => this.heldBy(d).length > 0);
      if (xz(me.com, to) < 1.6 || (near >= 0 && xz(this.players[near].com, me.com) < 3.2) || me.com[0] > this.players[c].com[0]) this.placedMen.add(i);
      else return this.around(i, this.toward(me, to, me.topSpeed * 0.92));
    }
    return this.escort(i, me, c);
  }

  /** A ball on the ground he can get to first, with room to do something with it. Near his own goal line he lets it go. */
  protected playable(me: PlayerBody): boolean {
    const b = this.ball.pos, y = this.yards(b);
    if (this.free) return y < 100;
    const cover = this.nearest(b, 0, 11);
    const them = cover >= 0 ? xz(this.players[cover].com, b) : 40;
    const him = xz(me.com, b);
    return y < 92 && him < 26 && him / me.topSpeed + (this.chasing ? 0.1 : 0.45) < them / 8.2;
  }
  private get chasing() { return this.grounded >= 0 && this.t - this.grounded > 0.3; }

  protected settle(me: PlayerBody): Intent {
    if (!this.land) return { vel: [0, 0], face: atan2(-1, 0) };
    const left = this.landT - 0;
    const deep = this.yards(this.land);
    if (this.kind === "punt" && deep > 92 && left > 0.2) return this.toward(me, [this.land[0] - 5, 0, this.land[2] + 4], 3, { face: atan2(-1, 0) }, 0.4);
    // The last stretch is run at the ball itself, not at the spot on the grass.
    if (left < (xz(this.land, me.com) > 2.5 ? 1.5 : 0.7)) {
      const m = this.meet(me, 1.2);
      if (m) return { ...track(me, m.at, m.t, this.w.vel(this.ball.body)), face: atan2(-1, 0) };
    }
    // As fast as it takes to be there and still, half a second before the ball: a sprint when it is far, a glide when it is not.
    const go = flat(sub([this.land[0] + 0.3, 0, this.land[2]], me.com));
    const far = len(go);
    const pace = Math.min(me.topSpeed, Math.max(far / Math.max(0.2, left - 0.5), 1.2 * far), Math.sqrt(2 * 5.2 * far));
    return { vel: far < 0.05 ? [0, 0] : [(go[0] / far) * pace, (go[2] / far) * pace], face: far > 5 ? atan2(go[0], go[2]) : atan2(-1, 0), arms: far > 5 ? "run" : "ready", look: this.ball.pos };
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
      this.returnMan = this.carrier;
      this.fieldedBy(this.players[this.carrier]);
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

  /** The return begins here, and everything drawn for it moves to this spot. */
  protected fieldedBy(p: PlayerBody) {
    this.fielded = this.t;
    this.caughtAt = p.com;
    this.leg[p.id] = 0;
  }

  /** Up and through, or not. */
  protected judge(p: V3) {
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
      // Only what the rusher brings himself. A kicker who follows through into a man standing there has not been fouled.
      const [k, r] = [this.players[o], this.players[d]];
      const n = norm(flat(sub(k.com, r.com)), [-1, 0, 0]);
      const his = Math.min(closing, Math.max(0, r.comVel[0] * n[0] + r.comVel[2] * n[2]) * 1.25);
      this.foul("Roughing the kicker", d, his, o);
      this.foul("Running into the kicker", d, his, o);
    }
    if (d === this.returnMan && !this.placed && this.kicked >= 0 && this.ball.mode === "air" && this.touchedBy < 11) this.foul("Kick catch interference", o, closing, d, { spotFoul: this.yards(this.players[d].com) - this.inp.los });
  }

  protected finish(end: Parameters<Football["finish"]>[0], at: V3) {
    if (this.whistleAt < 0 && this.kind === "kickoff" && end === "out" && this.touchedBy < 11 && this.carrier < 0 && this.yards(at) < 100) this.foul("Kickoff out of bounds", 0, 9, 0);
    super.finish(end, at);
  }

  /** The men a place kick goes past untouched, until it is over the line. */
  protected pile: Set<number> | null = null;
  protected contacts() {
    if (this.pile) {
      const met = this.w.contacts.some((c) => { const o = c.a === this.ball.body ? this.w.owner(c.b) : c.b === this.ball.body ? this.w.owner(c.a) : -1; return o >= 0 && !this.pile!.has(o) && o > 0; });
      if (met || this.ball.pos[0] > this.losX + 2.4 || this.t - this.kicked > 0.55) { this.w.ghost(this.ball.body, false); this.pile = null; }
    }
    const past = this.pile;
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
      if (o < 0 || past) continue;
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
      if (hands > 0.5 || this.t - this.tries[this.returnMan] < 0.3) return;
      this.tries[this.returnMan] = this.t;
      k.land = y;
      const sure = 0.972 + 0.026 * this.q(this.returnMan, "cat") - 0.02 * this.inp.weather.wet - (gap < 2.5 ? 0.02 : 0) - (this.flutter ? 0.09 : 0);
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
      // A great returner trusts his feet with a man almost on him. Another one waves his arm.
      const nerve = clamp(((this.q(this.returnMan, "agi") + this.q(this.returnMan, "spd") + this.q(this.returnMan, "bcv")) / 3 - 0.45) * 2, 0, 1);
      if (this.kind === "punt" && gap < (this.sp.ret.field === "fair" ? 15 : this.sp.ret.field === "run" ? 1.6 : 4.4 - 2.2 * nerve) * YARD) {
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
      this.fieldedBy(p);
      this.turnover(this.returnMan);
      this.tell("run");
      return;
    }
  }
}
