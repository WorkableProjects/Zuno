/**
 * A down of football with a person on the field. The same bodies, brains and rules as any other play: one man at a time takes his
 * orders from a controller, everyone else goes on thinking for himself, and a man who is let go of thinks for himself again.
 * What his hands ask for still has to come off: his ratings, the man in front of him and the timing decide that.
 */
import { FILL, FULL, judge, type Throw } from "./passMeter";
import { add, atan2, clamp, len, mix, norm, scale, sub, type V3 } from "../math";
import { P, type Intent, type PlayerBody } from "../physics/body";
import { track } from "../physics/scenes";
import { chase } from "../physics/stage";
import { forecast } from "../physics/ball";
import { DT, YARD } from "../physics/units";
import type { MoveName } from "../log/playlog";
import { flip, flipDefense } from "../plan/build";
import { preSnap } from "../plan/motion";
import type { DefPlan, PlayPlan } from "../plan/types";
import { ADJUST, COACH, DEFADJUST, DEFCOACH, DEFROUTE, GLOBAL, breakOf, hotKind, hotMenu, restem, STEM, hotDefender, buttonsOf, FACES, hotRoute, KEYS, PROTECT, shiftDefense, playMenu, targetsOf, type Menu, type Page, type Pick } from "../control/menus";
import { isWay, PadReader, REST, stick, TAP, type Btn, type PadEvent, type PadState } from "../control/pad";
import type { SheetId } from "../control/scheme";
import { Football, FIELD_W, flat, xz, YDS, type Latch, type PlayInput } from "./football";
import { Boot, type BootState, type BootUse, type KickStyle } from "./boot";
import { reachOf } from "./flight";
import { Kick } from "./kick";
import { runMoves } from "./moves";
import type { JoltModule } from "../physics/world";

/** How far off a controlled throw goes, for each metre a second it flies, by accuracy from 0 (40) to 1 (99 and more). */
/** Bends like a power of about 1.4, out of square roots: those are the same in every browser. */
const bend = (x: number) => { const v = Math.max(0, x), q = Math.sqrt(Math.sqrt(v)); return v * q * Math.sqrt(q); };
export const aimMiss = (acc: number): number => 0.0022 + 0.034 * bend(1 - acc);

export interface LiveSetup {
  /** 0 plays offense (or kicks), 1 plays defense (or returns). */
  side: 0 | 1;
  /** What he can change to at the line. */
  audibles: Page<PlayPlan>[];
  defAudibles: Page<DefPlan>[];
  covers: Page<DefPlan>[];
  /** Backups by name for the men who may come out: their place in the lineup. */
  subs: Array<{ index: number; text: string }>;
  /** Seconds on the play clock. */
  clock: number;
  /** He is this man from the snap to the whistle, whoever has the ball. The other twenty-one play as they always do. */
  lock?: number;
  /** What he knows about this look from film, said once at the line. */
  seen?: string;
  /** Which kicking meter he wants. */
  meter?: KickStyle;
}
/** What the screen needs to know, sent when it changes. */
export interface LiveState {
  me: number;
  locked: boolean;
  sheet: SheetId;
  /** Before the snap. */
  set: boolean;
  menu: Menu | null;
  /** Who may be thrown to, left to right, and the button each of them has. */
  targets: number[];
  buttons: Btn[];
  /** Drawn on the grass while it is asked for. */
  art: boolean;
  /** The arm is back: how full the meter is, 0 to 1. */
  power: number;
  /** How wide the gold is to either side of its middle, and once he has let go, what kind of throw it was. */
  gold: number;
  timing: Throw | null;
  note: string;
  /** Before the snap: the choice this play leaves to him. */
  hint: string;
  /** Whose assignment is lit up on the grass for a moment because it has just changed: their places, everybody's when it says all. */
  lit: number[] | "all" | null;
  /** Goes up when the plan on the field changes. */
  changed: number;
  /** A kick of his own, while he lines it up. */
  boot: BootState | null;
  /** The ball is up: where it comes down, in yards from the line, seconds until it does and seconds it was up in all. */
  drop: Drop | null;
}
export interface Drop { x: number; y: number; left: number; whole: number; kick: boolean }
/** Things the screen has to do for him. */
export type LiveCall = { do: "timeout" } | { do: "sub"; index: number } | { do: "zoom"; by: 1 | -1 } | { do: "vision" } | { do: "crowd"; quiet: boolean } | { do: "tempo"; to: "hurry" | "normal" | "chew" };

export interface Live {
  setup(o: LiveSetup): void;
  pad(s: PadState): void;
  readonly state: LiveState;
  readonly calls: LiveCall[];
  /** The arm is on its way: when the ball will leave, or -1. */
  readonly leaves: number;
}
const NEVER = 1e6;
/** Seconds a dive or a hurdle can be held for: at the end of it he goes by himself. */
const WOUND = 0.55;
/** How much of a full one that was, 0 to 1. */
const loaded = (held: number) => clamp((held - TAP) / (WOUND - TAP), 0, 1);
const MOVE_SECS: Partial<Record<MoveName, number>> = { juke: 0.46, spin: 0.44, stiffarm: 0.55, hurdle: 0.86, truck: 0.5, hesitate: 0.52, reach: 0.5 };
const EMPTY: LiveSetup = { side: 0, audibles: [], defAudibles: [], covers: [], subs: [], clock: 25 };

type Player = new (J: JoltModule, inp: PlayInput) => Football;
function byHand<T extends Player>(Base: T) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return class extends (Base as any as new (J: JoltModule, inp: PlayInput) => Football) implements Live {
    state: LiveState = { me: -1, locked: false, sheet: "preoff", set: true, menu: null, targets: [], buttons: [], art: false, power: 0, gold: 0, timing: null, note: "", hint: "", lit: null, changed: 0, boot: null, drop: null };
    calls: LiveCall[] = [];
    protected u = new PadReader();
    protected o: LiveSetup = EMPTY;
    protected raw: PadState = REST;
    /** Things his thumbs have done since the man last decided. */
    protected todo: PadEvent[] = [];
    /** He has moved the stick since he took this man over. Until then the man carries on by himself. */
    protected drove = false;
    protected had = -1;
    protected wasSnapped = false;
    protected hotFor = -1;
    protected motioned = false;
    protected going = false;
    protected audibled = false;
    protected showAt = 0;
    protected coolUntil = 0;
    protected pressed: { b: Btn; at: number; up: number } | null = null;
    protected high = 0;
    protected put: V3 = [0, 0, 0];
    protected strip = -1;
    protected calm = -1;
    protected gripped = 1;
    protected hopping: { until: number; go: V3 } | null = null;
    protected release: { move: MoveName; at: number } | null = null;
    protected proud = -1;
    protected tookOff = false;
    protected base: DefPlan | null = null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    constructor(...a: any[]) {
      super(a[0], a[1]);
      this.players.forEach((p, i) => {
        const ai = this.brains[i];
        this.brains[i] = (s, me) => {
          if (i !== this.state.me) return ai(s, me);
          const it = this.mine(i, p);
          return it ? this.eyes(i, p, it) : ai(s, me);
        };
      });
    }
    setup(o: LiveSetup) {
      this.o = o;
      // The plans are his to change: nothing here may touch the call the engine made.
      this.inp.plan = structuredClone(this.inp.plan);
      this.inp.def = structuredClone(this.inp.def);
      this.base = structuredClone(this.inp.def);
      this.jobs = this.inp.plan.players.map((p) => p.job);
      if (!this.kicking) this.pre = o.side === 0 ? NEVER : this.t + this.theirCount();
      // His own kick waits for him, however long the play clock lets it.
      else if (o.side === 0 && o.lock === undefined) { this.kicksBy = this.makeBoot(); this.pre = NEVER; }
      this.showAt = 1.8 + this.rand() * 4;
      this.take(o.lock ?? this.first());
      if (o.lock !== undefined) this.state.locked = true;
      this.aim(true);
      this.state.hint = this.choice() || this.o.seen || "";
    }
    protected kicksBy: Boot | null = null;
    private upSince = -1;
    /** Asks the air where the ball is going: at chest height for a pass, on the grass for a kick. */
    protected landing(): Drop | null {
      const up = this.ball.mode === "air" && this.whistleAt < 0 && (this.forward || this.live());
      if (!up) { this.upSince = -1; return null; }
      if (this.upSince < 0) this.upSince = this.t;
      const kick = !this.forward, low = kick ? 1.1 : 1.25;
      let at: V3 | null = null, left = 0;
      forecast(this.ball.pos, this.w.vel(this.ball.body), this.ball.wind, 7, (t, p, v) => { if (v[1] < 0 && p[1] < low) { at = p; left = t; return true; } return false; }, this.ball.broad, this.ball.bend);
      if (!at) return null;
      const spot = at as V3, n = (v: number, k: number) => Math.round(v * k) / k;
      return { x: n(YDS(spot[2]) - this.inp.ballY, 5), y: n(YDS(spot[0] - this.losX), 5), left: n(left, 30), whole: n(this.t - this.upSince + left, 10), kick };
    }
    protected makeBoot(): Boot {
      const k = this as unknown as { legFor(loft: number): number }, use = this.inp.special as BootUse, down = 100 - this.inp.los, r = this.inp.off[0].r, g = this.inp.game;
      const late = !!g && g.quarter >= 4 && g.clock < 130 && Math.abs(g.lead) <= 3 && (use === "fg" || use === "pat");
      return new Boot(use, { reach: use === "punt" || use === "kickoff" ? reachOf(r.kpw, use) : 60, goal: down, acc: this.q(0, "kac"), posts: down + 17, needAt: (loft) => k.legFor(loft), icy: late ? 1 : 0, style: this.o.meter });
    }
    /** Aims and swings until the foot is on its way, then lets the play begin. */
    protected lineUp() {
      const b = this.kicksBy;
      if (!b) return;
      if (b.s.phase !== "gone") {
        b.tick(DT, this.thumb, stick(this.raw.rx, this.raw.ry), this.u.held("l2"));
        if (this.o.clock - this.t < 0.25) b.itself(() => this.noise());
      }
      const kick = this as unknown as { boot: BootState | null };
      if ((b.s.phase as BootState["phase"]) === "gone" && !kick.boot) { kick.boot = b.s; this.pre = this.t + 0.02; this.state.note = b.s.said; }
      if (this.step % 4 === 0) this.state.boot = b.s.phase === "gone" && this.live() ? null : { ...b.s, aim: Math.round(b.s.aim * 200) / 200, far: Math.round(b.s.far), loft: Math.round(b.s.loft), curve: Math.round(b.s.curve * 50) / 50, power: Math.round(b.s.power * 100) / 100, needle: Math.round(b.s.needle * 100) / 100, sway: Math.round(b.s.sway * 100) / 100, need: Math.round(b.s.need * 100) / 100 };
    }
    protected keys = new Map<number, Btn>();
    /** Who can be thrown to right now. The buttons are given out once for a play, by where they line up. */
    protected aim(fresh = false) {
      if (fresh) this.keys = buttonsOf(this.inp.plan);
      this.state.targets = targetsOf(this.inp.plan, this.jobs).filter((i) => this.keys.has(i));
      this.state.buttons = this.state.targets.map((i) => this.keys.get(i)!);
    }
    /** What is his to decide after the snap on an option play. */
    protected choice(): string {
      const e = this.o.side === 0 ? this.inp.plan.exchanges.find((x) => x.read) : undefined;
      return !e ? "" : e.kind === "pitch" || e.kind === "lateral" ? "Option: {l1} pitches it, or keep it and run" : this.inp.plan.passer === null ? "Read option: hold {cross} to keep it, or let the back have it" : "RPO: press a receiver to throw it, or let the back have it";
    }
    protected get kicking() { return !!this.inp.special && !["kneel", "spike"].includes(this.inp.special); }
    protected onMine(i: number) { return i >= 0 && i < 11 === (this.o.side === 0); }
    /** The other quarterback takes his time, so there is time to answer what he shows. */
    protected theirCount() { return Math.min(this.o.clock - 1, (this.inp.game?.pace === "hurry" ? 2.2 : 4.2) + this.rand() * 4 + preSnap(this.inp.plan)); }
    /** Whom he starts with: the quarterback, the middle linebacker, or the man back deep. */
    protected first(): number {
      if (this.kicking) return this.o.side === 1 && !["fg", "pat"].includes(this.inp.special!) ? 11 : this.o.side === 0 ? 0 : 16;
      if (this.o.side === 0) return this.inp.plan.passer ?? this.inp.plan.snapTo;
      const backs = this.inp.def.players.map((p, i) => ({ i: i + 11, p })).filter((x) => x.p.role === "LB");
      return (backs.sort((a, b) => Math.abs(a.p.at.x) - Math.abs(b.p.at.x))[0] ?? { i: 15 }).i;
    }
    protected take(i: number, note = "") {
      this.state.me = i;
      this.state.note = note;
      this.drove = false;
      this.release = null;
    }
    steered(i: number) { return i === this.state.me; }
    pad(s: PadState) {
      this.raw = s;
      for (const e of this.u.read(s, this.t)) if (!(this.kicksBy && this.kicksBy.s.phase !== "gone" && this.kicksBy.press(e)) && !this.line(e)) this.todo.push(e);
      if (this.todo.length > 12) this.todo.splice(0, this.todo.length - 12);
    }
    get leaves() {
      if (this.cockAt < 0 || !this.aimAt || !this.ball.holder) return -1;
      const wind = 0.4 * this.fx(this.inp.plan.passer ?? 0, "release");
      return this.pressed ? this.t + (1 - this.armAt(wind)) * wind : this.cockAt + wind;
    }

    // ---------- the stick on the field ----------
    /** Up the screen is the way the camera looks: with the offense, or with him when he is bringing a kick back. */
    protected get way() { return this.kicking && this.o.side === 1 && !["fg", "pat"].includes(this.inp.special!) ? -1 : 1; }
    protected get thumb() { return stick(this.raw.lx, this.raw.ly); }
    protected aimed(x: number, y: number): V3 { return [y * this.way, 0, x * this.way]; }
    protected steer(me: PlayerBody, more: Partial<Intent> = {}, share = 1): Intent {
      const s = this.thumb, go = this.aimed(s.x, s.y);
      const strafe = this.u.held("l2"), top = me.topSpeed * share * (strafe ? 0.64 : this.u.held("r2") ? 1 : 0.82);
      const it: Intent = { vel: [go[0] * top, go[2] * top], ...more };
      if (strafe) { const at = this.ball.pos; it.face = atan2(at[0] - me.com[0], at[2] - me.com[2]); it.crouch = 0.25; }
      return it;
    }
    protected next(...k: Array<PadEvent["k"]>): PadEvent | undefined {
      const n = this.todo.findIndex((e) => k.includes(e.k));
      return n < 0 ? undefined : this.todo.splice(n, 1)[0];
    }

    // ---------- at the line ----------
    /** Buttons that mean something for the whole side, not for one man. True when it was one. */
    protected line(e: PadEvent): boolean {
      if (this.whistleAt >= 0) return true;
      if (e.k === "down" && e.b === "l3" && e.again && this.o.lock === undefined) {
        this.state.locked = !this.state.locked;
        this.state.note = this.state.locked ? "Player locked" : "Player unlocked";
        return true;
      }
      const before = !this.snapDone && this.since < 0 && !this.kicking;
      if (!before) {
        if (e.k !== "down") return false;
        // Another man: the one the stick points at, or the one nearest to the ball.
        const engaged = this.o.side === 1 && this.heldBy(this.state.me).length > 0;
        const wants = engaged ? e.b === "cross" : e.b === "circle";
        const has = this.carrier === this.state.me, throwing = this.state.me === this.inp.plan.passer && !this.facts.thrown && has;
        if (wants && !has && !throwing) { this.swap(); return true; }
        return false;
      }
      if (this.state.menu) return this.choose(e);
      if (e.k === "flick") {
        if (this.o.side === 0) { if (e.way === "down") this.calls.push({ do: "crowd", quiet: true }); else if (e.way === "up") this.calls.push({ do: "crowd", quiet: false }); return true; }
        if (isWay(e.way, "left") || isWay(e.way, "right")) this.shift(isWay(e.way, "left") ? "lineL" : "lineR", `Line shifts ${isWay(e.way, "left") ? "left" : "right"}`);
        else this.shift(e.way === "up" ? "spread" : "pinch", e.way === "up" ? "Line spreads out" : "Line pinches in");
        return true;
      }
      if (e.k !== "down") return e.k === "up";
      const open = (m: Menu) => { this.state.menu = m; };
      switch (e.b) {
        case "up": this.calls.push({ do: "zoom", by: 1 }); return true;
        case "down": this.calls.push({ do: "zoom", by: -1 }); return true;
        case "left": this.calls.push({ do: "vision" }); return true;
        case "right": if (this.o.subs.length) open({ id: "subs", title: "Give him a breather", options: this.o.subs.slice(0, 4).map((x, n) => ({ key: FACES[n], text: x.text })) }); return true;
        case "touch": this.calls.push({ do: "timeout" }); return true;
        case "circle": this.swap(); return true;
        default:
      }
      if (this.o.side === 0) switch (e.b) {
        case "cross": this.snapNow(); return true;
        case "r1": this.fakeSnap(); return true;
        case "l2": open(PROTECT); return true;
        case "l1": open(ADJUST); return true;
        case "triangle": open({ id: "who", title: "Hot route: choose a receiver", options: this.state.targets.map((i, n) => ({ key: this.state.buttons[n], text: `Number ${this.pl[i].num}` })) }); return true;
        case "square": if (this.o.audibles.length) open(playMenu("audible", "Audible", this.o.audibles)); return true;
        case "r3": open(COACH); return true;
        default: return false;
      }
      switch (e.b) {
        case "cross": open(DEFROUTE); return true;
        case "r1": open(KEYS); return true;
        case "l2": open(GLOBAL); return true;
        case "l1": open(DEFADJUST); return true;
        case "triangle": if (this.o.covers.length) open(playMenu("cover", "Coverage audible", this.o.covers)); return true;
        case "square": if (this.o.defAudibles.length) open(playMenu("defaudible", "Audible", this.o.defAudibles)); return true;
        case "r3": open(DEFCOACH); return true;
        default: return false;
      }
    }
    /** An open menu takes everything: one press answers it, a wrong one closes it. */
    protected choose(e: PadEvent): boolean {
      if (e.k === "up" || e.k === "roll") return true;
      const m = this.state.menu!;
      const way = e.k === "flick" ? (isWay(e.way, "up") ? "up" : isWay(e.way, "down") ? "down" : isWay(e.way, "left") ? "left" : "right") : null;
      const key: Pick = e.k === "flick" ? (`r${way}` as Pick) : e.b;
      // Either stick answers where the right one has no meaning of its own.
      const o = m.options.find((x) => x.key === key) ?? (way ? m.options.find((x) => x.key === way) : undefined);
      if (m.pages) this.fromPlays(m, key);
      else this.pickNow(m, o);
      return true;
    }
    /** The audible menus: plays on the face buttons, pages on L1 and R1, and everything can be turned round. */
    protected fromPlays(m: Menu, key: Pick) {
      const off = m.id === "audible", from: Array<Page<PlayPlan | DefPlan>> = off ? this.o.audibles : m.id === "cover" ? this.o.covers : this.o.defAudibles, page = m.page ?? 0, name = m.title.split(":")[0];
      // The D-pad turns the pages as well as the shoulder buttons.
      if (from.length > 1 && (key === "left" || key === "right")) key = key === "left" ? "l1" : "r1";
      if (key === "l1" || key === "r1") { this.state.menu = playMenu(m.id, name, from, (page + (key === "r1" ? 1 : -1) + from.length) % from.length, m.flipped); return; }
      if (key === "l2") { this.state.menu = playMenu(m.id, name, from, page, !m.flipped); return; }
      const play = from[page].plays[(["cross", "circle", "square", "triangle"] as Pick[]).indexOf(key)];
      if (!play && key !== "rleft" && key !== "rright") { this.state.menu = null; return; }
      this.state.menu = null;
      this.state.note = play ? play.name : "Flipped";
      // Without a play it is the one already called that turns round.
      if (off) { const plan = (play?.plan ?? this.inp.plan) as PlayPlan; this.callPlay(m.flipped || !play ? flip(plan) : plan); this.state.changed++; }
      else { const plan = (play?.plan ?? this.inp.def) as DefPlan; this.callDefense(m.flipped || !play ? flipDefense(plan) : plan); }
    }
    protected pickNow(m: Menu, o: Menu["options"][number] | undefined) {
      this.state.menu = null;
      if (!o) return;
      this.state.note = o.text;
      const plan = this.inp.plan, n = m.options.indexOf(o), dir = o.key;
      const every = (r: string) => this.state.targets.forEach((i) => this.reroute(i, r));
      switch (m.id) {
        case "who": this.hotFor = this.state.targets[n]; this.litTill = -1; this.light([this.hotFor]); this.litTill = this.t + 30; this.openRoutes(0); return;
        case "route": {
          if (!o.route) { this.openRoutes(m.leaf ? 0 : 1); return; }
          this.litTill = -1;
          if (o.route === "stem") { this.light([this.hotFor]); this.litTill = this.t + 30; this.state.menu = STEM; return; }
          this.reroute(this.hotFor, o.route);
          break;
        }
        // Deeper and shorter as often as he likes: the menu stays until he is done with it.
        case "stem": if (dir !== "cross") { this.stem(this.hotFor, dir === "up" ? 1 : -1); this.state.menu = STEM; this.litTill = this.t + 30; } else this.litTill = this.t + 1.2; break;
        case "protect":
          if (dir === "left" || dir === "right") plan.slide = dir === "left" ? -1 : 1;
          else for (let i = 6; i < 11; i++) if (["RB", "FB", "TE"].includes(plan.players[i].role)) this.reroute(i, dir === "up" ? "block" : "outR");
          break;
        case "adjust":
          if (n === 0) this.state.targets.forEach((i) => this.reroute(i, plan.players[i].at.x > 0 ? "slantL" : "slantR"));
          else if (n < 3) every(n === 1 ? "hitch" : "go");
          else this.state.targets.forEach((i, k) => this.reroute(i, k < 2 ? "go" : "block"));
          break;
        case "coach":
          if (dir === "right") this.callPlay(flip(plan));
          else this.calls.push({ do: "tempo", to: dir === "up" ? "hurry" : dir === "down" ? "chew" : "normal" });
          break;
        case "subs": this.calls.push({ do: "sub", index: this.o.subs[n].index }); break;
        case "global": this.shift(({ up: "over", down: "under", left: "inside", right: "outside" } as Record<string, string>)[dir], o.text); break;
        case "defadjust": this.shift(({ up: "off", down: "press", left: "backL", right: "backR", square: "backPinch", triangle: "backSpread" } as Record<string, string>)[dir], o.text); break;
        case "keys":
          this.inp.def.keys = dir === "up" ? "pass" : dir === "down" ? "run" : undefined;
          this.inp.def.tackle = dir === "left" ? "strip" : undefined;
          break;
        case "defcoach": if (dir === "right") this.callDefense(this.base!); else this.shift(({ up: "spread", down: "pinch", left: "blitz" } as Record<string, string>)[dir], o.text); break;
        case "defroute": {
          const me = this.players[this.state.me], near = this.state.targets.reduce((a, b) => (xz(this.players[b].com, me.com) < xz(this.players[a].com, me.com) ? b : a), this.state.targets[0] ?? 7);
          this.light([this.state.me]);
          hotDefender(this.inp.def, this.state.me - 11, ({ down: "blitz", up: "deep", left: "left", right: "right", cross: "hook", circle: "man", square: "spy" } as Record<string, string>)[dir], near);
          break;
        }
        default:
      }
      this.state.changed++;
    }
    protected openRoutes(leaf: 0 | 1) {
      const i = this.hotFor, plan = this.inp.plan;
      this.state.note = "";
      this.state.menu = hotMenu(hotKind(plan, i), YDS(this.players[i].com[2]) - this.inp.ballY, leaf, `Number ${this.pl[i].num}`);
    }
    /** His break, so many yards on. */
    protected stem(i: number, by: number) {
      const job = restem(this.jobs[i], by);
      this.inp.plan.players[i].job = this.jobs[i] = job;
      this.state.note = `Breaks at ${Math.round(breakOf(job))} yards`;
      this.light([i]);
    }
    protected reroute(i: number, how: string) {
      // The smart route is the one he has, broken off just past the marker.
      if (how === "smart") { const to = Math.max(3, this.inp.toGo + 1); if (breakOf(this.jobs[i]) > 0) this.stem(i, to - breakOf(this.jobs[i])); this.state.note = "Breaks past the marker"; return; }
      const p = this.inp.plan.players[i], at = { x: YDS(this.players[i].com[2]) - this.inp.ballY, y: YDS(this.players[i].com[0] - this.losX) };
      // Somebody who has a handoff or a fake to make keeps it.
      if (this.inp.plan.exchanges.some((x) => x.to === i || x.from === i)) return;
      const job = hotRoute(at, how), way = job.do === "route" && job.vs ? (this.inp.def.players.some((d) => d.job.do === "man" && d.job.on === i) ? job.vs.man : job.vs.zone) : null;
      p.job = this.jobs[i] = way && job.do === "route" ? { ...job, vs: undefined, pts: way, sit: way === job.vs!.zone } : job;
      const { reads } = this.inp.plan;
      if (p.job.do === "route" && !reads.includes(i)) reads.push(i);
      if (p.job.do !== "route") this.inp.plan.reads = reads.filter((x) => x !== i);
      this.aim();
      if (this.o.side === 0) this.light([i]);
    }
    protected callPlay(plan: PlayPlan) {
      this.inp.plan = structuredClone(plan);
      this.jobs = this.inp.plan.players.map((p) => p.job);
      this.exchDone = this.inp.plan.exchanges.map(() => false);
      this.audibled = true;
      this.light("all");
      this.motioned = false;
      this.facts.passer = this.inp.plan.passer ?? -1;
      this.leg.fill(0);
      this.aim(true);
      const run = this.inp.plan.players.find((p) => p.job.do === "carry");
      this.hole = this.at(run?.job.do === "carry" ? run.job.pts.reduce((a, b) => (Math.abs(b.y - 0.8) < Math.abs(a.y - 0.8) ? b : a)) : { x: 0, y: 0.8 });
      this.state.hint = this.choice() || this.o.seen || "";
      this.take(this.first(), this.state.note);
      // The defense sees it and turns its men to the new look.
      for (const d of this.inp.def.players) if (d.job.do === "man" && this.jobs[d.job.on]?.do === "block" && d.job.on < 6) d.job.on = this.state.targets[0] ?? 7;
    }
    protected callDefense(d: DefPlan) {
      this.inp.def = structuredClone(d);
      for (const p of this.inp.def.players) p.show = undefined;
      this.light("all");
      this.state.changed++;
    }
    protected shift(how: string, note: string) { shiftDefense(this.inp.def, how); this.light("all"); this.state.note = note; this.state.changed++; }
    protected snapNow() {
      const moves = this.inp.plan.players.some((p) => p.motion?.path.length) && !this.motioned && !this.audibled;
      if (moves && !this.going) { this.going = true; this.pre = this.t + preSnap(this.inp.plan) + 0.35; this.state.note = "Motion"; return; }
      this.pre = Math.min(this.pre, this.t + 0.1);
    }
    /** A hard count. Poor readers lean, and a defense that is hiding something may give it away. */
    protected fakeSnap() {
      this.state.note = "Hut!";
      this.log("fake", this.inp.plan.passer ?? 0);
      this.inp.plan.count = "hard";
      for (let d = 11; d < 22; d++) {
        const p = this.inp.def.players[d - 11];
        if (this.rand() > 0.35 + 0.5 * this.q(d, "awr")) { if (p.show) p.show = undefined; this.lurch.set(d, this.t + 0.3); }
      }
    }
    protected litTill = -1;
    /** Shows what they will do now, without anybody having to ask for the play art. */
    protected light(who: number[] | "all") {
      const was = this.state.lit;
      this.state.lit = who === "all" || (was === "all" && this.t < this.litTill) ? "all" : [...new Set([...(was && was !== "all" && this.t < this.litTill ? was : []), ...who])];
      this.litTill = this.t + 2.8;
    }
    protected lurch = new Map<number, number>();
    protected swap() {
      if (this.o.lock !== undefined) return;
      const { me } = this.state, s = this.thumb, from = this.players[me].com, before = !this.snapDone && this.since < 0;
      const [a, b] = this.o.side === 0 ? [0, 11] : [11, 22];
      const list: number[] = [];
      for (let i = a; i < b; i++) if (i !== me && !this.players[i].down && !(this.o.side === 0 && i > 0 && i < 6 && before)) list.push(i);
      if (!list.length) return;
      const go = this.aimed(s.x, s.y);
      const spot = this.ball.mode === "air" && this.catchSpot ? this.catchSpot : this.ball.pos;
      let to = list[0], best = 1e9;
      for (const i of list) {
        const d = flat(sub(this.players[i].com, from)), gap = len(d);
        const cost = Math.abs(s.x) + Math.abs(s.y) > 0.4 ? gap * (1.6 - (d[0] * go[0] + d[2] * go[2]) / Math.max(0.1, gap)) + (d[0] * go[0] + d[2] * go[2] < 0 ? 50 : 0)
          : before ? (((i - me + 22) % 11) || 11) : xz(this.players[i].com, spot) + (this.heldBy(i).length ? 6 : 0);
        if (cost < best) { best = cost; to = i; }
      }
      this.take(to);
    }

    protected stance(i: number): Intent {
      const p = this.inp.plan.players[i], me = this.players[i];
      // After a change of play, or before a motion of his own, he stands where the plan has him.
      if (this.audibled && !this.kicking) {
        const to = this.at(p.at);
        if (xz(me.com, to) > 0.3 && !(p.motion && this.pre < NEVER)) return this.toward(me, to, 4.6, { face: atan2(1, 0), arms: "ready" }, 0.3);
      }
      return super.stance(i);
    }

    // ---------- every tick ----------
    /** He threw this one himself. */
    protected ours = false;
    /** The last stretch of a bullet he threw bends a little toward the hands it was meant for: a step he could not have known about. */
    protected guide() {
      if (!this.ours || this.ball.mode !== "air" || !this.forward || this.tracker < 0 || this.facts.tippedBy >= 0) return;
      const r = this.players[this.tracker], b = this.ball.pos, v = this.w.vel(this.ball.body), pace = Math.sqrt(v[0] * v[0] + v[2] * v[2]);
      const left = xz(b, r.com) / Math.max(6, pace);
      if (r.down || left > 0.5 || left < 0.04) return;
      // A loft he runs under by himself, and only needs it brought to his hands at the very end.
      const hands = scale(add(r.hand("L"), r.hand("R")), 0.5), near = this.loft || left < 0.22, to = near ? hands : r.com;
      if (this.loft && (left > 0.3 || b[1] > 3.2)) return;
      const off = [to[0] + r.comVel[0] * left - (b[0] + v[0] * left), (near ? clamp(hands[1], 0.7, 2.3) : 1.35 * r.k) - (b[1] + v[1] * left - 4.905 * left * left), to[2] + r.comVel[2] * left - (b[2] + v[2] * left)];
      // Thrown well past him it stays there: this mends a step, not a bad throw.
      if (Math.sqrt(off[0] * off[0] + off[2] * off[2]) > 2.6) return;
      const pull = (d: number, most: number) => 0.41 * clamp((2 * d) / (left * left), -most, most);
      this.w.force(this.ball.body, [pull(off[0], 12), pull(off[1], 5), pull(off[2], 12)]);
    }
    tick() {
      if (this.stale && Math.abs(this.thumb.x) + Math.abs(this.thumb.y) < 0.05) this.stale = false;
      this.guide();
      this.lineUp();
      const s = this.state;
      if (this.step % 4 === 0 && s.me >= 0) {
        const before = !this.snapDone && this.since < 0;
        s.set = before && !this.kicking;
        if (before && !this.kicking) this.atTheLine();
        else s.menu = null;
        const h = this.carrier;
        // The man with the ball is his, unless he asked to stay with another one.
        if (!s.locked && this.onMine(h) && h !== s.me && !(h === this.inp.plan.snapTo && !this.snapDone) && this.whistleAt < 0) this.take(h);
        else if (!s.locked && this.o.side === 0 && this.had >= 0 && this.had < 11 && h < 0 && this.ball.mode === "air" && this.forward && this.tracker >= 0 && !this.kicking && s.me !== this.tracker) this.take(this.tracker);
        if (this.snapDone && !this.wasSnapped) {
          this.wasSnapped = true;
          // A receiver's button pressed before the ball is in his hands still counts: he throws as soon as he can.
          if (this.o.side === 1 || this.kicking) this.todo.length = 0;
          if (!s.locked && this.o.side === 0 && !this.kicking) this.take(this.inp.plan.snapTo);
        }
        this.had = h;
        s.sheet = this.sheet();
        if (s.lit && (!before || this.t > this.litTill || (this.litTill > this.t + 20 && !["route", "stem"].includes(s.menu?.id ?? "")))) s.lit = null;
        s.art = before ? this.u.held("r2") : false;
        // In steps: the screen does not need to hear of every hair.
        s.power = this.pressed && this.cockAt >= 0 ? Math.round(40 * this.filled()) / 40 : 0;
        if (this.pressed && this.cockAt >= 0) s.gold = Math.round(200 * this.band()) / 200;
        s.timing = this.t < this.judgedTill ? this.verdict!.said : null;
        s.drop = this.landing();
        if (this.step % 240 === 0) s.note = "";
      }
      super.tick();
    }
    /** The other side has its say at the line too: it shifts, checks to something else, and stops pretending. */
    protected atTheLine() {
      if (this.o.clock - this.t < 0.2 && this.pre > this.t + 0.2) this.pre = this.t + 0.05;
      if (this.t > this.showAt) {
        this.showAt = this.t + 3 + this.rand() * 6;
        if (this.o.side === 0) {
          const hidden = this.inp.def.players.filter((p) => p.show), roll = this.rand();
          if (hidden.length) hidden[Math.floor(this.rand() * hidden.length)].show = undefined;
          else if (roll < 0.3) shiftDefense(this.inp.def, this.rand() < 0.5 ? "lineL" : "lineR");
          else if (roll < 0.45) shiftDefense(this.inp.def, this.rand() < 0.5 ? "backL" : "backR");
          else if (roll < 0.55) shiftDefense(this.inp.def, "press");
        } else if (this.inp.plan.kind !== "run" && !this.inp.plan.trick && !this.going) {
          // Five or more coming and a quarterback who sees it: somebody runs hot.
          const rush = this.inp.def.players.filter((p) => !p.show && p.job.do === "rush").length, qb = this.inp.plan.passer ?? 0;
          if (rush > 4 && this.rand() < 0.75 * this.reads(qb) && this.state.targets.length) this.reroute(this.state.targets[Math.floor(this.rand() * Math.min(3, this.state.targets.length))], this.rand() < 0.5 ? "slantL" : "hitch"), this.log("fake", qb);
          else if (this.rand() < 0.3) this.log("fake", qb);
        }
      }
      if (this.state.menu) {
        // The left stick answers as well as the right.
        const p = this.thumb, k = Math.abs(p.x) > Math.abs(p.y) ? (p.x > 0 ? "right" : "left") : p.y > 0 ? "up" : "down";
        if (Math.abs(p.x) + Math.abs(p.y) > 0.75 && !this.leaned) { this.leaned = true; const m = this.state.menu; if (m.pages) { if (k === "left" || k === "right") this.fromPlays(m, k === "left" ? "l1" : "r1"); else if (k === "down") this.state.menu = null; } else this.pickNow(m, m.options.find((x) => x.key === k)); }
      }
      if (Math.abs(this.thumb.x) + Math.abs(this.thumb.y) < 0.3) this.leaned = false;
    }
    protected leaned = false;
    protected sheet(): SheetId {
      const { me } = this.state, c = this.carrier;
      if (!this.snapDone && this.since < 0 && !this.kicking) return this.o.side === 0 ? (this.state.locked && me > 5 ? "receiver" : "preoff") : "predef";
      if (c === me) return me === this.inp.plan.passer && !this.facts.thrown && !this.escaping && this.players[me].com[0] < this.losX + 0.2 && !this.kicking ? "passing" : "ballcarrier";
      if (this.kicking && c < 0) return "air";
      // The ball is on its way back from the center.
      if (!this.snapDone && !this.kicking) return this.o.side === 1 ? "coverage" : me > 5 ? "receiver" : this.inp.plan.passer === me ? "passing" : "ballcarrier";
      if (this.ball.mode === "air" && (this.forward || this.kicking)) return "air";
      if (this.onMine(c)) return !this.facts.thrown && c === this.inp.plan.passer && this.jobs[me]?.do === "route" ? "receiver" : "blocking";
      if (this.heldBy(me).length) return "engaged";
      return c === this.inp.plan.passer && !this.facts.thrown && !this.escaping && this.inp.def.players[me - 11]?.job.do !== "rush" ? "coverage" : "pursuit";
    }

    // ---------- the man he has ----------
    /** What his thumbs want of this man. Null leaves it to the man himself. */
    protected mine(i: number, me: PlayerBody): Intent | null {
      if (this.whistleAt >= 0 || me.down) { this.todo.length = 0; return null; }
      const s = this.thumb, pushing = Math.abs(s.x) + Math.abs(s.y) > 0;
      if (pushing) this.drove = true;
      if (!this.snapDone && this.since < 0) return this.kicking ? null : this.waiting(i, me);
      if (this.kicking && !this.live()) return null;
      const c = this.carrier;
      // The release comes with the snap, before the ball has even got to the passer.
      if (c < 0 && !this.snapDone && i > 5 && i < 11 && this.jobs[i].do === "route" && this.state.locked) return this.releasing(i, me, pushing);
      if (this.ball.mode === "loose") return pushing && xz(this.ball.pos, me.com) > 1.8 ? this.steer(me) : null;
      if (i === this.facts.passer && this.throwing && this.t < this.throwing.gone + 0.42) return null;
      if (c === i) {
        if (this.inp.special === "kneel" || this.inp.special === "spike") return null;
        if (!this.kicking) {
          const e = this.inp.plan.exchanges.findIndex((x, n) => !this.exchDone[n] && x.from === i && !x.afterCatch);
          if (e >= 0) return null;
          if (this.inp.plan.passer === i && !this.facts.thrown && !this.escaping && this.facts.read !== "give" && me.com[0] < this.losX + 0.2) return this.inPocket(i, me);
        }
        return this.carrying(i, me);
      }
      if (this.ball.mode === "air" && (this.forward || this.kicking)) return this.underIt(i, me);
      if (this.ball.mode === "air") return null;
      if (c >= 0 && this.onMine(c)) return this.helping(i, me, c);
      if (c >= 0) return this.defending(i, me, c);
      return null;
    }
    /** On kicks: whether the ball is away, so that a man can be steered at all. */
    protected live() { return this.events.some((e) => e.kind === "kick"); }

    protected waiting(i: number, me: PlayerBody): Intent | null {
      const s = this.thumb;
      if ((this.lurch.get(i) ?? 0) > this.t) return { vel: [-0.6, 0], face: atan2(-1, 0), crouch: 0.8, arms: "stance" };
      if (this.state.menu || this.leaned) return null;
      if (this.o.side === 0) {
        if (i < 6 || this.state.locked) {
          if (this.state.locked && i > 5) this.tookOff = s.y > 0.5;
          return this.tookOff && i > 5 ? { vel: [0, 0], face: atan2(1, 0), crouch: 0.55, lean: 0.22, arms: "stance" } : null;
        }
        if (Math.abs(s.x) < 0.45) return null;
        // In motion: along the line or behind it, and never toward it.
        const p = this.inp.plan.players[i], to = Math.sign(s.x), edge = to > 0 ? FIELD_W - me.com[2] : me.com[2];
        if (!this.motioned) { this.motioned = true; this.log("motion", i); }
        const y = Math.min(p.at.y, -1.2), x = YDS(me.com[2]) - this.inp.ballY, by = x - p.at.x;
        const job = this.jobs[i];
        if ("pts" in job && job.pts && !this.inp.plan.exchanges.some((e) => e.to === i)) p.job = this.jobs[i] = { ...job, pts: job.pts.map((q) => ({ ...q, x: q.x + by })) } as typeof job;
        p.at = { x, y };
        p.motion = undefined;
        for (const d of this.inp.def.players) if (d.job.do === "man" && d.job.on === i) { d.show = undefined; d.at = { x: d.at.x + by, y: d.at.y }; }
        return { vel: [clamp((this.losX + y * YARD - me.com[0]) * 2, -1.5, 0.4), edge < 1.6 ? 0 : to * 4.8], arms: "run" };
      }
      const d = this.inp.def.players[i - 11];
      if (!d || Math.abs(s.x) + Math.abs(s.y) < 0.2) return null;
      const go = this.aimed(s.x, s.y);
      d.show = undefined;
      d.at = { x: YDS(me.com[2]) - this.inp.ballY, y: Math.max(0.8, YDS(me.com[0] - this.losX)) };
      return { vel: [me.com[0] < this.losX + 0.9 && go[0] < 0 ? 0 : go[0] * 4.8, go[2] * 4.8], face: atan2(-1, 0), arms: "ready", crouch: 0.25 };
    }

    // ---------- options ----------
    protected readsGive(i: number, back: number, key: "end" | "box" | "pitch"): boolean {
      if (!this.steered(i)) return super.readsGive(i, back, key);
      // A receiver called for: the ball comes back out, and the same press throws it.
      if (this.inp.plan.passer !== null) return !this.todo.some((e) => e.k === "down" && this.state.buttons.includes(e.b));
      return !this.u.held("cross");
    }
    protected exchange(i: number, me: PlayerBody, n: number): Intent {
      const e = this.inp.plan.exchanges[n];
      if (!this.steered(i) || !e.read || (e.kind !== "pitch" && e.kind !== "lateral")) return super.exchange(i, me, n);
      const to = this.players[e.to], held = this.t - (this.hands[this.hands.length - 1]?.t ?? -9), at = this.todo.findIndex((x) => x.k === "down" && x.b === "l1");
      const settle = (read: "give" | "keep") => { this.exchDone[n] = this.decided = true; this.facts.read = read; };
      if (at >= 0 && held > 0.2 && !to.down && xz(me.com, to.com) < 11) {
        this.todo.splice(at, 1);
        settle("give");
        this.pitch(i, e.to);
        this.moveOn(i);
        return { vel: [me.comVel[0], me.comVel[2]], arms: "ready" };
      }
      // Turned up the field, or too late for it: it is his.
      if (me.com[0] > this.losX + 0.4 || this.since > e.at + 3) { settle("keep"); this.kept = true; this.note("keep", i, undefined, true); this.tell("run"); this.begin(i); }
      const s = this.thumb, job = this.jobs[i];
      if ((s.x || s.y) && held > 0.2) return { ...this.steer(me, { arms: "ready" }), face: undefined };
      const on = "pts" in job && job.pts ? this.follow(i, job.pts.map((p) => this.at(p)), me.topSpeed * 0.8, 0.6) : null;
      return on ? { ...on, arms: "ready" } : { vel: [1.4, 2.4 * this.inp.plan.side], arms: "ready" };
    }

    // ---------- throwing ----------
    protected inPocket(i: number, me: PlayerBody): Intent {
      const s = this.thumb, aiming = this.u.held("l2");
      if (this.since > 0.3)
      for (let e = this.next("down", "up", "flick", "roll"); e; e = this.next("down", "up", "flick", "roll")) {
        // L1 is the tight end when it is tapped alone. Held while another receiver is pressed, it puts that one up high.
        if (e.k === "down" && e.b === "l1") { this.lofted = false; continue; }
        const te = e.k === "up" && e.b === "l1" && !this.lofted;
        if (e.k === "up" && this.pressed?.b === e.b && this.pressed.up < 0) this.pressed.up = Math.max(this.pressed.at + e.held, this.cockAt);
        if (e.k === "flick") this.direct(i, me, e.x, e.y);
        if (e.k !== "down" && !te) continue;
        if (e.k !== "down" && e.k !== "up") continue;
        if (e.b === "r3") { this.cockAt = -1; this.aimAt = null; this.throwaway(i, me); return { vel: [0, 0], arms: "follow" }; }
        const n = this.state.buttons.indexOf(e.b), who = n < 0 ? undefined : this.state.targets[n];
        if (who === undefined) continue;
        if (e.k === "down") { this.raised = this.u.held("l1"); this.lofted ||= this.raised; } else this.raised = false;
        if (this.cockAt >= 0 && e.k === "down" && e.again && this.pressed?.b === e.b) {
          // The second tap: he shows it and keeps it.
          this.cockAt = -1;
          this.aimAt = null;
          this.pressed = null;
          this.pump = { at: this.t - 0.1, who, sold: false };
          this.facts.pumps++;
          this.note("pumpfake", i, who);
        } else if (this.cockAt < 0 && !this.pump) {
          this.aimAt = { who, speed: 0 };
          this.cockAt = this.t;
          this.pressed = e.k === "up" ? { b: e.b, at: this.t - e.held, up: this.t } : { b: e.b, at: this.t, up: -1 };
          this.facts.separation = this.openness(me.com, who).sep;
          this.pickThrow(i, me, who, this.heat(me).gap);
        }
      }
      if (this.pump) return this.pumping(i, me);
      this.high = this.raised ? 0.55 : 0;
      const at = this.aimed(s.x, s.y);
      this.put = aiming ? [at[0] * 1.5, 0, at[2] * 1.5] : [0, 0, 0];
      const x = YDS(me.com[2]) - this.inp.ballY, side = Math.sign(x) as 1 | -1;
      if (!this.outside && Math.abs(x) > 4.4 && this.since > 0.8) { this.outside = side; this.outAt = this.t; this.facts.extended = true; this.note("extend", i, undefined, true); }
      if (this.cockAt >= 0) return this.passing(i, me);
      const heat = this.heat(me);
      if (heat.gap < 2.5) this.facts.pressure = Math.max(this.facts.pressure, this.since);
      if (heat.gap < 2.2 && this.since > 0.8 && !this.events.some((e) => e.kind === "pressure")) this.log("pressure", i, heat.who);
      if ((Math.abs(s.x) + Math.abs(s.y) === 0 || aiming)) {
        // Hands off the stick: he takes his drop and stands in there.
        const job = this.jobs[i], depth = job.do === "pass" ? job.depth : 5;
        const back = !this.drove && me.com[0] > this.losX - depth * YARD + 0.4;
        return this.twoHands(me, { vel: [back ? -4.4 : 0, (this.t * 2.3) % 1 < 0.5 ? 0.4 : -0.4], face: atan2(1, 0), arms: "ready", crouch: 0.08 });
      }
      const going = this.u.held("r2") && (s.y > 0.35 || !!this.outside) && this.losX - me.com[0] < 7.5 * YARD && this.since > 0.6;
      if (!going) this.tucked = null; else if (!this.tucked) this.tucked = { at: this.t, up: s.y > 0.35 }; else this.tucked.up ||= s.y > 0.35;
      const run = this.u.held("r2"), it = this.steer(me, { arms: run ? "carry" : "ready" }, run ? 1 : 0.72);
      return run ? it : this.twoHands(me, { ...it, face: atan2(1, 0) });
    }
    protected lofted = true;
    /** A man with a controller needs a moment longer to see it than the computer does: his line gives it to him. */
    protected pocketHelp(): number { return this.steered(this.inp.plan.passer ?? 0) ? 0.6 : 1; }
    protected leastPocket(by: number): number { return this.steered(this.inp.plan.passer ?? 0) ? 1.9 + 0.7 * this.q(by, "pbk") : 0; }
    protected raised = false;
    /** The nearest receiver is waved to where the stick points. */
    protected direct(i: number, me: PlayerBody, x: number, y: number) {
      // In front of him first: that is who he is looking at.
      const up = this.state.targets.filter((r) => !this.players[r].down), ahead = up.filter((r) => this.players[r].com[0] > me.com[0] + 0.5), list = ahead.length ? ahead : up;
      if (!list.length) return;
      const who = list.reduce((a, b) => (xz(this.players[b].com, me.com) < xz(this.players[a].com, me.com) ? b : a));
      const p = this.players[who].com, at = { x: YDS(p[2]) - this.inp.ballY, y: YDS(p[0] - this.losX) };
      this.jobs[who] = { do: "route", pts: [{ x: at.x + x * 5, y: at.y + y * 5 }, { x: at.x + x * 16, y: at.y + y * 16 }] };
      this.drilled.add(who);
      this.leg[who] = 0;
      this.note("playmaker", i, who, true);
    }
    /** How full the meter is. */
    protected filled(): number { const p = this.pressed; return p ? Math.min(FULL, ((p.up >= 0 ? p.up : this.t) - p.at) / FILL) : 0; }
    /** The gold: wider for an accurate man with his feet set, narrower with somebody in his face, on the run, and far down the field. */
    protected band(): number {
      const i = this.inp.plan.passer ?? 0, me = this.players[i], yards = this.aimAt ? YDS(xz(me.com, this.players[this.aimAt.who].com)) : 10;
      const acc = this.armOf(i, yards).arm, heat = clamp((3 - this.heat(me).gap) / 2, 0, 1), moving = clamp((len(flat(me.comVel)) - 2) / 4, 0, 1);
      return (0.075 + 0.055 * acc) * (1 - 0.3 * heat) * (1 - 0.2 * moving) * (1 - 0.18 * clamp((yards - 18) / 20, 0, 1));
    }
    protected verdict: ReturnType<typeof judge> | null = null;
    protected judgedTill = -1;
    /** The arm goes back with the button and waits there; letting go brings it through. */
    protected armAt(wind: number): number {
      const p = this.pressed;
      if (!p || !this.steered(this.inp.plan.passer ?? 0)) return super.armAt(wind);
      if (p.up < 0 && this.t - p.at >= FILL * FULL) p.up = this.t;
      const back = (secs: number) => Math.min(0.6, secs / wind);
      return p.up < 0 ? back(this.t - this.cockAt) : Math.min(1, back(Math.max(0, p.up - this.cockAt)) + (this.t - p.up) / (wind * 0.85));
    }
    protected touch(usual: number, arm: number, metres: number) {
      this.loft = 0;
      this.verdict = null;
      if (!this.steered(this.facts.passer) || !this.pressed) return usual;
      this.verdict = judge(this.filled(), this.band());
      this.judgedTill = this.t + 1.3;
      this.stale = true;
      this.pressed = null;
      this.ours = true;
      // Up and over: high enough to drop in behind somebody, and it takes its time.
      if (this.verdict.pass === 0) { this.loft = 0.7 + metres * 0.04; return arm; }
      // From a ball with a little air under it to as hard as he can, short of tearing somebody's hands off.
      const soft = Math.min(arm, usual * 0.92), hard = Math.min(arm * 1.05, 18.5 + metres * 0.48);
      return mix(soft, Math.max(soft, hard), this.verdict.power);
    }
    /** He always aims as well as he can. How well that is depends on his accuracy over that distance, the rush in his face, and a perfect bullet helps. */
    protected timed(metres: number) {
      const j = this.verdict;
      if (!j) return null;
      const who = this.facts.passer, heat = clamp((3 - this.heat(this.players[who]).gap) / 2, 0, 1), acc = this.q(who, metres < 9.2 ? "tas" : metres < 18.3 ? "tam" : "tad");
      // Metres a second to the side: next to nothing at 99, and a little more with every step down from there.
      const miss = aimMiss(acc) * (j.said === "Perfect bullet" ? 0.55 : 1) * (1 + 0.8 * heat);
      return { luck: miss / (0.008 + 0.02 * (1 - acc)), off: 0 };
    }
    /** He feels the wind and throws into it: a good one almost all of it. */
    protected feelsWind(): V3 { return this.verdict ? scale(this.ball.wind, 0.7 + 0.3 * this.q(this.facts.passer, "awr")) : [0, 0, 0]; }
    /**
     * Out in front of him, where his hands are: over the shoulder when he runs away, a step ahead when he crosses, and at his
     * chest when he sits down. Aimed at his middle it would hit him in the back.
     */
    protected leadOf(who: number, t: number, from: V3, settled: boolean): V3 {
      if (!this.verdict) return [0, 0, 0];
      const a = this.ahead(who, t), b = this.ahead(who, t + 0.12), v = scale(sub(b, a), 1 / 0.12), pace = len(flat(v)), k = this.players[who].k;
      const come = norm(flat(sub(a, from)), [1, 0, 0]);
      if (settled || pace < 1.5) return [come[0] * -0.25, -0.02, come[2] * -0.25];
      const go = norm(flat(v)), away = Math.max(0, go[0] * come[0] + go[2] * come[2]), far = 0.12 + 0.18 * away;
      return [go[0] * far, away * 0.12 * k, go[2] * far];
    }
    protected loft = 0;
    /** Who has had the ball, and since when. */
    private has = -1;
    private hasAt = 0;
    protected hang(metres: number): number { return this.loft || super.hang(metres); }
    protected putAt(): V3 { return this.steered(this.facts.passer) ? [this.put[0], this.high, this.put[2]] : [0, 0, 0]; }

    // ---------- running ----------
    protected carrying(i: number, me: PlayerBody): Intent | null {
      const dir = this.dirOf(i);
      if (this.inp.plan.passer === i && !this.facts.thrown && !this.escaping && !this.kicking) this.takeOff(i, me);
      else if (i === this.inp.plan.snapTo && this.inp.plan.passer === null && !this.kept && this.since > 0.4 && len(flat(me.comVel)) > 1.4) { this.kept = true; this.tell("run"); }
      // Getting his feet down by the sideline is instinct.
      if (this.pendingCatch && Math.min(me.com[2], FIELD_W - me.com[2]) < 1.4 && this.how2[i] !== "rac") { this.toes ??= this.how2[i] === "possession" || this.rand() < 0.3 + 0.5 * this.q(i, "awr"); return null; }
      const u = this.u;
      // A button that went down before he had the ball belongs to what it was pressed for: the throw, the catch, the handoff.
      if (this.has !== i) { this.has = i; this.hasAt = this.t; }
      const his = (ago: number) => this.t - ago > this.hasAt + 0.12, passer = i === (this.inp.plan.passer ?? this.inp.plan.snapTo);
      for (let e = this.next("down", "up", "flick", "roll"); e; e = this.next("down", "up", "flick", "roll")) {
        if (e.k === "roll") this.tryMove(i, me, "spin", e.side);
        else if (e.k === "flick") {
          if (u.held("l2") && isWay(e.way, "up")) this.tryMove(i, me, "reach", 1);
          else if (e.way === "up") this.tryMove(i, me, "truck", 1);
          else if (e.way === "down") this.tryMove(i, me, "hesitate", 1);
          else this.tryMove(i, me, "juke", this.sideOf(me, e.x, e.y));
        } else if (e.k === "up") {
          // One tap slides a quarterback who has taken off. Anybody else has to mean it: twice.
          if (e.b === "square" && e.held < TAP && passer && his(e.held)) return this.getDown(i, me);
          // Let go early it is the usual one. The longer he gathered himself, the bigger it gets.
          if (e.b === "triangle" && this.loading === "triangle") { this.loading = null; this.tryMove(i, me, "hurdle", 1, loaded(e.held)); }
          if (e.b === "square" && e.held >= TAP && his(e.held) && this.loading === "square") return this.layout(i, me, loaded(e.held));
        } else switch (e.b) {
          case "square": if (e.again && !passer && his(0.4)) return this.getDown(i, me); this.loading = "square"; break;
          case "triangle": this.loading = "triangle"; break;
          case "circle": this.tryMove(i, me, "spin", this.thumb.x < 0 ? -1 : 1); break;
          case "cross": if (!u.held("l2")) this.tryMove(i, me, "stiffarm", 1); break;
          case "l1": if (this.toss(i, me)) return { vel: [me.comVel[0], me.comVel[2]], arms: "ready" }; break;
          default:
        }
      }
      // Held all the way: he goes with everything he has, without waiting for the thumb. Before that he sinks into it and gives up a little speed.
      const load = this.loading, age = load && u.held(load) ? u.age(load, this.t) : 0;
      if (load && !u.held(load)) this.loading = null;
      else if (load && his(age) && this.t > this.coolUntil) {
        if (age >= WOUND) {
          if (load === "square") return this.layout(i, me, 1);
          this.loading = null;
          this.tryMove(i, me, "hurdle", 1, 1);
        } else if (age >= TAP * 0.7) return { ...this.steer(me, { arms: "carry", crouch: 0.2 + 0.35 * loaded(age), lean: load === "square" ? 0.3 : 0.05 }, 0.95), face: undefined };
      }
      const act = this.acts[i];
      if (act && this.t < act.until) return this.perform(me, act);
      this.acts[i] = null;
      // X, R2 and L2 together: he shows it to everybody, one hand on the ball.
      if (u.held("cross") && u.held("r2") && u.held("l2")) {
        if (this.t > this.proud + 1.5) {
          this.note("showboat", i, undefined, true);
          // In somebody's face it costs fifteen.
          const near = this.players.find((o) => o.id >= 11 !== i >= 11 && xz(o.com, this.players[i].com) < 2.6);
          if (near) this.foul("Taunting", i, 1.4, near.id);
        }
        this.proud = this.t;
        return this.steer(me, { arms: "run", face: undefined, crouch: 0, handR: add(me.part(P.chest), [dir * 0.1, 0.55, 0.45]), handVel: me.comVel }, 0.9);
      }
      const fresh = this.facts.caught?.who === i ? (this.t - this.pickT < 0.55 && this.how2[i] !== "rac" ? 0.6 : 0.9) : 1;
      if (u.held("r1")) {
        this.wrapped = i;
        this.wrapTill = this.t + 0.1;
        return this.twoHands(me, this.steer(me, { arms: "carry", crouch: 0.35, lean: 0.2 }, 0.9 * fresh));
      }
      const near = this.threat(me, 1.6);
      const it = this.steer(me, { arms: "carry", crouch: near ? 0.3 : 0.05, lean: near ? 0.15 : 0 }, fresh);
      it.face = undefined;
      return it;
    }
    /** Which side of the way he is running a push of the stick is on. */
    protected sideOf(me: PlayerBody, x: number, y: number): 1 | -1 {
      const v = flat(me.comVel), go = len(v) > 1.5 ? norm(v) : ([this.dirOf(me.id), 0, 0] as V3), to = this.aimed(x, y);
      return -go[2] * to[0] + go[0] * to[2] >= 0 ? 1 : -1;
    }
    /** The button he is gathering himself on. */
    private loading: "square" | "triangle" | null = null;
    /** Off his feet for it, with as much behind it as he had time for. Whoever he lands on feels that too. */
    protected layout(i: number, me: PlayerBody, power: number): Intent {
      const s = this.thumb, go = s.x || s.y ? norm(this.aimed(s.x, s.y)) : ([this.dirOf(i), 0, 0] as V3);
      this.loading = null;
      if (this.t <= this.coolUntil) return this.steer(me, { arms: "carry" }, 1);
      this.coolUntil = this.t + 2;
      this.note("dive", i, undefined, true).value = power;
      this.runsInto(i, me, power);
      return { vel: [go[0] * me.topSpeed, go[2] * me.topSpeed], dive: true, power };
    }
    /** The nearest man in the way of something big is moved by it. */
    private runsInto(i: number, me: PlayerBody, power: number) {
      if (power < 0.3) return;
      for (const p of i < 11 ? this.players.slice(11) : this.players.slice(0, 11)) if (!p.down && xz(p.com, me.com) < 1.9 && (p.com[0] - me.com[0]) * this.dirOf(i) > -0.3) p.shock += 0.8 * power;
    }
    protected tryMove(i: number, me: PlayerBody, move: MoveName, side: 1 | -1, power = 0) {
      const now = this.acts[i];
      // A stick on its way round starts out as a juke.
      const turned = move === "spin" && now?.move === "juke" && this.t - now.from < 0.16;
      if ((now && this.t < now.until && !turned) || (this.t < this.coolUntil && !turned)) return;
      const dir = this.dirOf(i), v = flat(me.comVel), speed = len(v), s = this.thumb;
      const head = speed > 1.5 ? norm(v) : s.x || s.y ? norm(this.aimed(s.x, s.y)) : ([dir, 0, 0] as V3);
      const [from, to] = i < 11 ? [11, 22] : [0, 11];
      let who = -1, near = 4.2, crowd = 0, spot = { ahead: 9, side: 0 };
      for (let d = from; d < to; d++) {
        const p = this.players[d];
        if (p.down && !p.stretched(this.t)) continue;
        const r = flat(sub(p.com, me.com)), gap = len(r), ahead = r[0] * head[0] + r[2] * head[2];
        if (ahead < -0.5 || gap > 4.5) continue;
        crowd++;
        if (gap < near) { near = gap; who = d; spot = { ahead, side: -r[0] * head[2] + r[2] * head[0] }; }
      }
      const secs = (MOVE_SECS[move] ?? 0.45) + (move === "hurdle" ? 0.17 * power : 0);
      let ok = who < 0;
      if (who >= 0 && move !== "reach") {
        const him = this.players[who], rel = sub(him.comVel, me.comVel), d = flat(sub(him.com, me.com));
        const closing = -(rel[0] * d[0] + rel[2] * d[2]) / Math.max(0.1, near), low = him.stretched(this.t) || him.part(P.chest)[1] < 1.08 * him.k;
        const could = runMoves(this.skills(i), { threat: { ...spot, closing, low, skills: this.skills(who) }, crowd: crowd - 1, roomL: 4, roomR: 4, speed, toGoal: 30, toMarker: -1, down: 1, protect: false, free: me.carries === "L" ? -1 : 1 }).find((c) => c.move === move);
        // The right move for the man in front of him, made as he arrives. Too early or too late and he is not fooled.
        const when = near < 0.9 ? 0.45 : near < 2.9 ? 1 : 0.6;
        ok = this.rand() < clamp((could ? could.chance * 1.2 + 0.1 : 0.16) * when + 0.14 * power, 0.03, 0.93);
      } else if (move === "reach") ok = true;
      if (power && move === "hurdle") this.runsInto(i, me, power * 0.6);
      const act = this.start(i, { power, move, side, on: who, ok, go: head, note: this.note(move, i, who >= 0 ? who : undefined, ok && who >= 0) }, secs);
      if (power) act.note.value = power;
      this.coolUntil = act.until + 0.16 + 0.2 * (this.pl[i].tired ?? 0);
      if (ok && who >= 0 && move !== "reach") this.beaten(act, this.players[who], head, secs, this.q(i, "str"));
    }
    protected getDown(i: number, me: PlayerBody): Intent {
      this.note(i === (this.inp.plan.passer ?? this.inp.plan.snapTo) ? "slide" : "giveup", i, undefined, true);
      this.gaveUp = true;
      this.slidAt = this.t;
      return { vel: [me.comVel[0], me.comVel[2]], slide: true };
    }
    protected toss(i: number, me: PlayerBody): boolean {
      const [a, b] = i < 11 ? [0, 11] : [11, 22], dir = this.dirOf(i);
      let to = -1, best = 12;
      for (let k = a; k < b; k++) {
        const p = this.players[k], gap = xz(p.com, me.com);
        if (k !== i && !p.down && !(k > 0 && k < 6) && gap < best && gap > 1 && (p.com[0] - me.com[0]) * dir < -0.2) { best = gap; to = k; }
      }
      if (to < 0) return false;
      this.note("lateral", i, to, true);
      this.pitch(i, to);
      return true;
    }
    protected exposed(c: number): number { return c === this.state.me && this.t - this.proud < 0.3 ? 0.5 : super.exposed(c); }

    // ---------- the ball is up ----------
    /** The stick has not been back in the middle since the ball was thrown. */
    protected stale = false;
    protected underIt(i: number, me: PlayerBody): Intent | null {
      const off = i < 11 === (this.o.side === 0 && !this.kicking) && i < 11;
      for (let e = this.next("down", "up", "flick", "roll"); e; e = this.next("down", "up", "flick", "roll")) {
        if (e.k !== "down") continue;
        if (off) {
          if (e.b === "triangle") this.how2[i] = "aggressive";
          else if (e.b === "square") { this.how2[i] = "rac"; this.note("rac", i, undefined, true); }
          else if (e.b === "cross") { this.how2[i] = "possession"; this.note("possession", i, undefined, true); }
          else if (e.b === "l1") this.how2[i] = "spectacular";
        } else if (e.b === "triangle") this.hawk = this.t + 3;
        else if (e.b === "square" && !(this.swatting[i] > this.t)) { this.swatting[i] = this.t + 1.2; this.hawk = -1; this.note("swat", i, this.tracker >= 0 ? this.tracker : undefined); }
        else if (e.b === "cross") { this.hitHim = this.t + 2.5; this.hawk = -1; }
      }
      const m = this.meet(me), s = this.thumb, pushing = Math.abs(s.x) + Math.abs(s.y) > 0;
      if (off || this.kicking) {
        const how = this.how2[i], high = this.highBall(me);
        if (how === "aggressive" && high && !me.flying && high.t < high.jump / 9.81 + 0.07 && this.t >= (this.spent[i] ?? 0)) {
          this.note("jumpcatch", i, undefined);
          this.spent[i] = this.t + 0.8;
          return { ...track(me, high.at, high.t, this.w.vel(this.ball.body)), jump: high.jump };
        }
        if (how === "spectacular" && m && m.t < 0.42) {
          const miss = xz(m.at, add(me.com, scale(flat(me.comVel), m.t)));
          if (miss > 0.8 && miss < 1.9 && this.t >= (this.spent[i] ?? 0)) { this.note("divecatch", i); this.spent[i] = this.t + 2; return { ...track(me, m.at, m.t, this.w.vel(this.ball.body)), dive: true }; }
          if (!(this.oneHand[i] > this.t)) { this.oneHand[i] = this.t + 0.7; this.note("onehand", i); }
        }
        // He goes to the ball himself until he is told otherwise, and always for the last step.
        if (!pushing || !this.drove || (m && m.t < 0.55 && xz(m.at, me.com) < 2.4)) return null;
        // The thumb that moved the quarterback is still over when the ball goes. It counts for the receiver once it has been let go.
        if (this.stale) return null;
        const it = this.steer(me);
        if (m && xz(m.at, me.com) < 3.5) it.look = this.ball.pos;
        return it;
      }
      if (this.u.held("l1") || (!this.drove && this.hawk < this.t && this.hitHim < this.t)) return null;
      if (this.hawk > this.t && m && xz(m.at, me.com) < 9) return this.goUp(i, me, m) ?? track(me, m.at, m.t, this.w.vel(this.ball.body));
      if (this.hitHim > this.t && this.tracker >= 0 && this.tracker < 11) {
        const him = this.players[this.tracker], gap = xz(him.com, me.com), left = m ? m.t : 0;
        return this.toward(me, add(him.com, scale(him.comVel, clamp(Math.max(gap / 9, left * 0.6), 0, 0.8))), me.topSpeed, { crouch: gap < 2 ? 0.4 : 0, lean: gap < 1.6 ? 0.3 : 0 });
      }
      if (m && m.t < 0.45 && xz(m.at, me.com) < 1.7) return null;
      return this.steer(me);
    }
    protected hawk = -1;
    protected hitHim = -1;
    protected handsOf(i: number): number {
      if (i !== this.state.me) return super.handsOf(i);
      const how = this.how2[i];
      return how ? { possession: 1.26, aggressive: 1.18, spectacular: 1.05, rac: 1 }[how] : 1.16;
    }

    // ---------- a teammate has it ----------
    protected helping(i: number, me: PlayerBody, c: number): Intent | null {
      const s = this.thumb, pushing = Math.abs(s.x) + Math.abs(s.y) > 0, job = i < 11 ? this.jobs[i] : null;
      if (job?.do === "route" && !this.facts.thrown && c === this.inp.plan.passer && !this.escaping) return this.releasing(i, me, pushing);
      // A back on his way to a handoff has somewhere to be.
      if (this.inp.plan.exchanges.some((e, n) => !this.exchDone[n] && e.to === i)) return null;
      const foe = this.nearest(me.com, i < 11 ? 11 : 0, i < 11 ? 22 : 11), him = foe >= 0 ? this.players[foe] : null, gap = him ? xz(him.com, me.com) : 99;
      for (let e = this.next("down", "up", "flick", "roll"); e; e = this.next("down", "up", "flick", "roll")) {
        if (e.k !== "flick" || !him || gap > 2.3 || this.t < this.coolUntil) continue;
        this.coolUntil = this.t + 1.4;
        const d = norm(flat(sub(him.com, me.com)), [1, 0, 0]);
        if (isWay(e.way, "down")) { this.cuts.push({ on: foe, until: this.t + 0.7, note: this.note("cutblock", i, foe) }); return { vel: [d[0] * me.topSpeed, d[2] * me.topSpeed], dive: true, crouch: 1 }; }
        const ok = this.rand() < clamp(0.36 + 0.5 * (this.q(i, "rbk") - this.q(foe, "str")) + (this.pl[i].weightLb - this.pl[foe].weightLb) / 260 + 0.3, 0.08, 0.85);
        this.note("impactblock", i, foe, ok);
        if (ok) { him.shock += 2.4; this.shove = { by: me, on: him, dir: norm([d[0], 0.15, d[2]]), newtons: 900 + 700 * me.build.strength, until: this.t + 0.08 }; }
        else this.cool[i] = this.t + 0.7;
      }
      const l = this.latchOf(i);
      if (l) {
        const it = this.drive(i, me, l.on, true);
        if (pushing) { const go = this.aimed(s.x, s.y), k = this.u.held("r2") ? 1 : 0.6; it.vel = [it.vel[0] * 0.4 + go[0] * 2.2 * k, it.vel[1] * 0.4 + go[2] * 2.2 * k]; }
        if (this.u.held("r2")) l.work = Math.max(0, l.work - 0.004);
        return it;
      }
      if (!pushing || !this.drove) return null;
      if (him && gap < 1.5 && !(i < 6 && this.facts.thrown)) return this.meet2(i, me, foe, true);
      return this.steer(me, { arms: "ready" });
    }
    /** Off the line: four ways to get past the man in front of him, then the route is his. */
    protected releasing(i: number, me: PlayerBody, pushing: boolean): Intent | null {
      const u = this.since;
      if (!this.release && u < 0.65) {
        const e = this.todo.find((x) => x.k === "flick" || (x.k === "down" && x.b === "cross"));
        const move: MoveName | null = this.u.held("l2") ? "footfire" : this.u.held("r2") ? "justgo" : e?.k === "flick" ? "hopstep" : e ? "changeup" : null;
        if (move) {
          this.release = { move, at: this.t };
          const d = this.nearest(me.com, 11, 22), close = d >= 0 && xz(this.players[d].com, me.com) < 3;
          const ok = !close || this.rand() < clamp(0.3 + 0.5 * this.q(i, "rte") + 0.25 * me.build.agility - 0.55 * this.q(d, "mcv") + (this.tookOff && move === "justgo" ? 0.12 : 0), 0.08, 0.85);
          this.note(move, i, close ? d : undefined, ok && close);
          if (ok && close) this.sold.set(d, { until: this.t + 0.4, vel: [0.6, -Math.sign(this.thumb.x || 1) * 1.4] });
          if (e?.k === "flick") this.hopping = { until: this.t + 0.28, go: this.aimed(e.x, 0.25) };
        }
      }
      this.todo.length = 0;
      const r = this.release, k = r ? this.t - r.at : 9;
      if (this.hopping && this.t < this.hopping.until) return { vel: [this.hopping.go[0] * 5, this.hopping.go[2] * 5.6], face: atan2(1, 0), crouch: 0.3, arms: "run" };
      if (r?.move === "footfire" && k < 0.34) return { vel: [0.9, (this.t * 9) % 1 < 0.5 ? 1.3 : -1.3], face: atan2(1, 0), crouch: 0.35, arms: "run" };
      if (r?.move === "changeup" && k < 0.5) return { vel: [me.topSpeed * 0.45, this.thumb.x * 2], arms: "run" };
      if (!pushing || !this.drove || u < 0.25) return null;
      return this.steer(me, { arms: "run" });
    }

    // ---------- defense ----------
    protected defending(i: number, me: PlayerBody, c: number): Intent | null {
      const him = this.players[c], gap = xz(him.com, me.com), s = this.thumb, pushing = Math.abs(s.x) + Math.abs(s.y) > 0;
      const held = this.heldBy(i), loaded = this.launch.get(i);
      if (loaded && this.t < loaded.until) return this.hunt(i, me, c);
      if ((this.hop.get(i) ?? 0) > this.t) return i >= 11 ? this.rush(i, me, { x: 0, y: -6 }, false, c) : null;
      const act = this.acts[i];
      const go0 = norm(flat(sub(him.com, me.com)), [-1, 0, 0]);
      if (act && this.t < act.until && held.length) return this.performRush(me, act, go0);
      for (let e = this.next("down", "up", "flick", "roll"); e; e = this.next("down", "up", "flick", "roll")) {
        if (e.k === "up") continue;
        if (held.length) { const it = this.engagedMove(i, me, held[0], go0, e, c, gap); if (it) return it; continue; }
        if (e.k === "roll") continue;
        if (e.k === "flick") {
          const b = this.blockerNear(i, me, gap);
          if (b >= 0) { this.blowUp(i, me, b); continue; }
          if (gap > 4.2 || this.t < this.coolUntil) continue;
          this.coolUntil = this.t + 1;
          const lead = clamp(gap / 11, 0.05, 0.35), to = norm(flat(sub(add(him.com, scale(him.comVel, lead)), me.com)), go0);
          if (e.way === "up") { this.launch.set(i, { until: this.t + clamp(gap / 8, 0.12, 0.45) + 0.12, go: to }); this.judged.add(i); return this.hunt(i, me, c); }
          if (e.way === "down") { this.note("cutstick", i, c, gap < 2); if (gap < 1.7) him.shock += 0.7; this.reach(i, him); return this.leaves0(me, him, to, true); }
          if (isWay(e.way, "left")) { this.note("divetackle", i, c); this.reach(i, him); return this.leaves0(me, him, to, false); }
          this.calm = this.t + 0.8;
          this.note("wrap", i, c, gap < 2.2);
          continue;
        }
        if (e.b === "square" && this.t > this.coolUntil) { this.coolUntil = this.t + 1.2; this.note("divetackle", i, c); this.reach(i, him); return this.leaves0(me, him, gap < 3 ? norm(flat(sub(add(him.com, scale(him.comVel, 0.18)), me.com)), go0) : pushing ? norm(this.aimed(s.x, s.y)) : go0, false); }
        if (e.b === "r1") this.strip = this.t + 0.6;
        if (e.b === "triangle" && this.aimAt && gap < 6 && this.t > this.coolUntil) { this.coolUntil = this.t + 1.2; this.hop.set(i, this.t + 0.55); this.note("batdown", i, c); }
      }
      if (this.u.held("l1")) return null;
      if (held.length) {
        const b = this.players[held[0].by], d = pushing ? norm(this.aimed(s.x, s.y)) : go0, v = (1.6 + 1.9 * this.q(i, "str")) * (this.u.held("r2") ? 1.15 : 0.9);
        if (this.u.held("r2")) held[0].work += 0.0035 * (0.5 + this.q(i, "prs"));
        this.reach(i, him);
        const it: Intent = { vel: [d[0] * v, d[2] * v], face: atan2(go0[0], go0[2]), crouch: 0.6, lean: 0.15, arms: "ready" };
        if (gap > 1.5) this.handsOn(it, b, b.part(P.chest), norm(flat(sub(b.com, me.com))));
        return it;
      }
      // Up on a receiver at the line: hands on him.
      if (this.u.held("cross") && !this.facts.thrown && c === this.inp.plan.passer && i >= 11) {
        const r = this.state.targets.reduce((a, b) => (xz(this.players[b].com, me.com) < xz(this.players[a].com, me.com) ? b : a), this.state.targets[0] ?? 7), man = this.players[r];
        if (xz(man.com, me.com) < 2.4 && man.com[0] < this.losX + 5 * YARD) {
          const d = norm(flat(sub(man.com, me.com)), [-1, 0, 0]), it: Intent = { vel: [d[0] * 2.4 + 0.6, d[2] * 3.2], face: atan2(d[0], d[2]), crouch: 0.35, arms: "ready" };
          this.handsOn(it, man, man.part(P.chest), d);
          return it;
        }
      }
      const selling = this.sold.get(i);
      if (selling && this.t < selling.until && !this.holding(i) && this.calm < this.t) { this.after.delete(i); return { vel: selling.vel, crouch: 0.35, arms: "ready" }; }
      if (!this.drove) return null;
      const slow = this.u.held("cross") || this.calm > this.t;
      if (slow) this.calm = Math.max(this.calm, this.t + 0.05);
      if (!pushing && gap > 2) return { vel: [0, 0], face: atan2(go0[0], go0[2]), crouch: 0.3, arms: "ready" };
      const it = this.steer(me, { arms: gap < 4 ? "ready" : "run", ...(slow ? { crouch: 0.5 } : {}) }, slow ? 0.62 : 1);
      if (gap < 2.1) {
        // Arms round him when he gets there, and the last step helps him find his man.
        this.reach(i, him);
        const wrap = chase(c)(this, me), toward = it.vel[0] * go0[0] + it.vel[1] * go0[2];
        if (wrap.handL) Object.assign(it, { handL: wrap.handL, handR: wrap.handR, handVel: wrap.handVel, crouch: wrap.crouch, lean: wrap.lean });
        if (toward > 0 || !pushing) { const k = pushing ? 0.45 : 1; it.vel = [it.vel[0] * (1 - k) + wrap.vel[0] * k, it.vel[1] * (1 - k) + wrap.vel[1] * k]; }
      }
      return it;
    }
    protected leaves0(me: PlayerBody, him: PlayerBody, to: V3, low: boolean): Intent {
      const legs = him.part(low ? P.shinL : P.pelvis);
      return { vel: [to[0] * me.topSpeed, to[2] * me.topSpeed], dive: true, handL: legs, handR: him.part(low ? P.shinR : P.pelvis), handVel: him.comVel };
    }
    protected engagedMove(i: number, me: PlayerBody, l: Latch, go: V3, e: PadEvent, c: number, gap: number): Intent | null {
      if (e.k === "down") {
        if (e.b === "triangle" && gap < 7) { this.hop.set(i, this.t + 0.55); this.note("batdown", i, c); return null; }
        if (e.b !== "circle" || this.t < this.coolUntil) return null;
        this.coolUntil = this.t + 0.7;
        // Off the block and to the ball: strength against strength, better the longer he has worked at it.
        const b = l.by, chance = 0.22 + 0.4 * l.work + 0.4 * (this.q(i, "str") - (l.run ? this.q(b, "rbk") : this.q(b, "pbk")));
        if (this.rand() < clamp(chance, 0.05, 0.85)) l.work = 1;
        return null;
      }
      if (e.k === "up" || this.t < this.coolUntil) return null;
      const move: MoveName = e.k === "roll" ? "rushspin" : e.way === "up" ? "bull" : e.way === "down" ? "longarm" : e.way.startsWith("up") ? "club" : e.way.startsWith("down") ? "swim" : "rip";
      const b = l.by, quick = me.build.agility - this.players[b].build.agility, strong = this.q(i, "str") - this.q(b, "str"), heavy = (this.pl[i].weightLb - this.pl[b].weightLb) / 260;
      const base = 0.34 + 0.42 * (this.q(i, "prs") - this.q(b, l.run ? "rbk" : "pbk"));
      const by: Partial<Record<MoveName, number>> = { swim: 0.28 * quick, rushspin: 0.4 * quick + 0.04, rip: 0.28 * strong, club: 0.2 * strong + 0.12 * quick, bull: 0.42 * strong + heavy, longarm: 0.3 * strong + (this.pl[i].heightIn - this.pl[b].heightIn) / 40 };
      // The same thing twice is easier to stop.
      const again = this.lastRush === move ? 0.12 : 0;
      this.lastRush = move;
      this.coolUntil = this.t + 0.95;
      return this.rushWith(i, me, l, go, move, this.rand() < clamp(base + (by[move] ?? 0) - again, 0.06, 0.8));
    }
    protected lastRush: MoveName | null = null;
    /** A blocker who is closer than the ball, coming to get him. */
    protected blockerNear(i: number, me: PlayerBody, gap: number): number {
      const [a, b] = i < 11 ? [11, 22] : [0, 11], c = this.carrier;
      let who = -1, near = Math.min(2.2, gap - 0.3);
      for (let k = a; k < b; k++) if (k !== c && !this.players[k].down) { const d = xz(this.players[k].com, me.com); if (d < near) { near = d; who = k; } }
      return who;
    }
    protected blowUp(i: number, me: PlayerBody, b: number) {
      if (this.t < this.coolUntil) return;
      this.coolUntil = this.t + 1.1;
      const him = this.players[b], ok = this.rand() < clamp(0.3 + 0.5 * (this.q(i, "str") - this.q(b, "rbk")) + 0.3 * this.q(i, "tak") + (this.pl[i].weightLb - this.pl[b].weightLb) / 260, 0.08, 0.85);
      this.note("blowup", i, b, ok);
      if (!ok) return;
      him.shock += 1.9;
      this.cool[b] = this.t + 1.3;
      const d = norm(flat(sub(him.com, me.com)), [-1, 0, 0]);
      this.shove = { by: me, on: him, dir: d, newtons: 700 + 700 * me.build.strength, until: this.t + 0.08 };
    }
    protected strips(by: number): boolean { return by === this.state.me && this.t < this.strip; }
    protected holdOf(p: PlayerBody): number {
      if (p.id !== this.state.me) return super.holdOf(p);
      return super.holdOf(p) * (this.t < this.strip ? 0.72 : this.calm > this.t ? 1.22 : 1);
    }
  };
}
export const LiveFootball = byHand(Football);
export const LiveKick = byHand(Kick);
