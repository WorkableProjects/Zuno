/**
 * One down of football, played out by 22 bodies. Nobody here knows how the play ends. Each player sees what he can see,
 * decides 30 times a second, and pushes; the result is read off the field afterwards.
 *
 * World: metres, offense going toward +x, its right hand toward +z.
 */
import type { EffectKey } from "../abilities/types";
import { add, atan2, clamp, dist, len, mix, norm, qAxis, qRot, scale, sin, smooth, sub, type V3 } from "../math";
import { motionSpeed, motionTime, preSnap } from "../plan/motion";
import type { DefPlan, OffJob, PlayPlan, Pt } from "../plan/types";
import { aimThrow, forecast, noseTo, SPIRAL } from "../physics/ball";
import { FEET, P, RELEASE, type Build, type Intent, type PlayerBody } from "../physics/body";
import { track } from "../physics/scenes";
import { chase, Stage, type Spawn } from "../physics/stage";
import { DT, YARD } from "../physics/units";
import type { JoltModule } from "../physics/world";
import { chooseQuarterback, type QuarterbackOption } from "../brain/quarterback";
import type { MoveName, PlayLogEvent, ThrowHow } from "../log/playlog";
import { chooseThrow, flingsIt, THROWS, throwSkill, wildness } from "./throws";
import { softSpot, stale, takenBy, trades, type Habits } from "../brain/mind";
import { callOf, Crew } from "../rules/crew";
import { FOULS, leanOn, type CrewLean, type Foul, type FoulName } from "../rules/fouls";
import type { KickPlans } from "../plan/kicks";
import { bestLane, escape, pocketStep, pumpBite, pumpChance, slideNow, type Lane, type Man, type QbOrders } from "../brain/pocket";
import { lunge, pickRun, pickRush, shouldSwat, type Skills } from "./moves";

/** How fast the ball leaves his hand at full power, m/s, by throw power from 0 (40) to 1 (99). Past 99 every point adds to it, and nothing ends it: how far he can throw is his arm and nothing else. */
export const armSpeed = (thp: number): number => 19 + 10.5 * thp;
export type RatingKey = "spd" | "str" | "agi" | "awr" | "cat" | "rte" | "thp" | "tas" | "tam" | "tad" | "rbk" | "pbk" | "prs" | "tak" | "mcv" | "zcv" | "bcv" | "kpw" | "kac";
export interface SimPlayer {
  id: number;
  num: number;
  r: Record<RatingKey, number>;
  heightIn: number;
  weightLb: number;
  /** Ability multipliers already worked out for this snap. */
  fx?: Partial<Record<EffectKey, number>>;
  /** 0 fresh to 1 spent. */
  tired?: number;
  /** How readily he goes for the spectacular, 0 to 1. Half when nobody says. */
  flash?: number;
  /** A quarterback on the run: 0 gets down when the grass runs out, 1 fights for every yard. Half when nobody says. */
  grit?: number;
  /** Composure at the snap, 0 to 1: see gmPlays. */
  cool?: number;
  /** Throws with his left. */
  left?: boolean;
}
/** Metres from the middle of the field to where it starts to be one side of it: about the numbers. */
const WIDE = 6.5;

export interface Conditions {
  wind: V3;
  wet: number;
  /** Fog or driving snow between him and what he is looking at, 0 to 1. */
  murk?: number;
  /** A hard, slick ball and stiff hands, 0 to 1. */
  cold?: number;
  /** Heat that drains the legs, 0 to 1. */
  heat?: number;
  snow: number;
}
export type KickKind = "punt" | "kickoff" | "onside" | "fg" | "pat";
export interface PlayInput {
  seed: number;
  plan: PlayPlan;
  def: DefPlan;
  off: SimPlayer[];
  dfn: SimPlayer[];
  /** Yards from the offense's own goal line. */
  los: number;
  toGo: number;
  /** Yards from the offense's left sideline. */
  ballY: number;
  weather: Conditions;
  /** A quarterback kneel or spike needs no contest. */
  special?: "kneel" | "spike" | KickKind;
  /** The two special teams plays behind a kick. Left out, both sides run their standard one. */
  kicks?: KickPlans;
  /** What the coach told his quarterback for this snap. Overrides what is drawn into the play. */
  qb?: QbOrders;
  /** Somebody who moves before the ball does. The play is blown dead there. */
  flinch?: number;
  /** Nobody moves: the play clock ran out, or they are one man too many. The whistle goes all the same. */
  still?: boolean;
  /** What this crew of officials is quick or slow to call. */
  crew?: CrewLean;
  /** Fouls nobody calls on this snap: the league's settings. */
  letGo?: readonly string[];
  /** Men with a flag already today keep their hands to themselves, and are left alone a little longer: 1 is nothing yet. By place, 0 to 21. */
  warned?: number[];
  /** Where the game stands, so players know when to stay in bounds, get out of them, or fight for the marker. */
  game?: GameMoment;
}
/** `clock` is seconds left in the quarter, `lead` the offense's score minus the defense's. */
export interface GameMoment {
  down: number;
  quarter: number;
  clock: number;
  lead: number;
  /** Share of runs in what this offense has called lately, 0 to 1. Only once there is enough to go by. */
  runs?: number;
  /** What the defense has noticed about this offense today. */
  habits?: Habits;
  /** How fast the offense is going, when that is not the usual. */
  pace?: "hurry" | "normal" | "chew";
}

export interface CatchFacts {
  who: number;
  t: number;
  /** Seconds after control when each foot (or another body part) first came down, and how far inside the line it was, metres. */
  feet: Array<{ t: number; inside: number }>;
  complete: boolean | null;
  at: V3;
  reason?: string;
}
export interface PlayFacts {
  end: "tackle" | "out" | "touchdown" | "incomplete" | "safety" | "dead" | "touchback";
  /** Yards from the offense's own goal line where the ball is spotted, and across the field. */
  spot: number;
  spotY: number;
  carrier: number;
  /** Player indexes 0 to 21. */
  tackler: number;
  assist: number;
  passer: number;
  target: number;
  /** Yards past the line where the ball came down or was caught. */
  airYards: number;
  thrown: boolean;
  caught: CatchFacts | null;
  dropped: boolean;
  tippedBy: number;
  interceptor: number;
  intSpot: number;
  fumble: { by: number; forcedBy: number; recovered: number; spot: number } | null;
  sack: number;
  scramble: boolean;
  throwaway: boolean;
  /** Pump fakes he showed, and whether he left the pocket to buy time. */
  pumps: number;
  extended: boolean;
  /** An option was read live: what the quarterback decided at the mesh. */
  read: "keep" | "give" | null;
  pressure: number;
  timeToThrow: number;
  flags: Foul[];
  maxSpeed: number;
  hitForce: number;
  yac: number;
  brokenTackles: number;
  /** Yards of separation at the throw. */
  separation: number;
  handoffTo: number;
  /** The move worth talking about: the one that worked for the man with the ball, or that made the catch or broke it up. */
  move: MoveName | null;
  seconds: number;
  stuck: boolean;
  /** Kicks only. */
  kick?: { yards: number; land: number; good: boolean | null; blocked: number; fair: boolean; touchback: boolean; returner: number; muffed: boolean; downed: boolean; miss?: "left" | "right" | "short" | "post" };
}

export type News = { t: number; kind: "snap" | "run" | "fake" | "throw" | "turnover" | "loose"; at: V3 };
export interface Latch { by: number; on: number; grips: number[]; work: number; luck: number; run: boolean; since: number; /** Trying to put him on his back: until when. 0 is not, or not again. */ finish?: number; /** This one he wins. */ bury?: boolean; /** Seconds a hand has been in somebody's face: the blocker's, and the other man's. */ face?: [number, number]; note?: PlayLogEvent }

/** Seconds from starting the arm back to the ball leaving, for an ordinary release, and for the arm to finish. */
const WINDUP = 0.4;
const FOLLOW = 0.42;
/** A move in progress. */
export interface Act { /** How long he gathered himself for it, 0 to 1. */ power?: number; move: MoveName; side: 1 | -1; on: number; ok: boolean; from: number; until: number; go: V3; note: PlayLogEvent }

export const FIELD_W = (160 / 3) * YARD;
export const YDS = (m: number) => m / YARD;
export const xz = (a: V3, b: V3) => Math.sqrt((a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2);
export const flat = (a: V3): V3 => [a[0], 0, a[2]];

export function bodyOf(p: SimPlayer): Build {
  const of = (x: number) => clamp((x - 40) / 59, 0, 1);
  return {
    heightIn: p.heightIn,
    weightLb: p.weightLb,
    speed: of(p.r.spd),
    strength: of(p.r.str),
    // Big men take longer to get going whatever their footwork.
    agility: clamp(of(p.r.agi) - Math.max(0, p.weightLb - 215) / 420, 0, 1),
    fx: p.fx,
  };
}

/** How readily a foul on the field is seen: above 1, more of them draw a flag. */
const SHARP = 1.08;
/** How hard a hit has to be to take both his feet off the ground. */
const DECLEAT = 9.2;

export class Football extends Stage {
  readonly facts: PlayFacts;
  /** When the ball is snapped, in seconds of this play. A person who has the snap count moves it. */
  pre: number;
  protected pl: SimPlayer[];
  protected news: News[] = [];
  protected delay: number[] = [];
  protected leg: number[] = []; // which point of his path each man is on
  protected latches: Latch[] = [];
  protected cool: number[] = [];
  protected freeSince: number[] = [];
  protected mark: number[] = []; // blocker -> defender
  protected jobs: OffJob[] = [];
  protected bite: number[] = [];
  protected tries: number[] = [];
  protected seenPos: V3[][] = []; // recent places of every man, for slow eyes
  protected read = 0;
  protected readAt = -1;
  protected cockAt = -1;
  protected aimAt: { who: number; speed: number } | null = null;
  protected exchDone: boolean[];
  protected snapDone = false;
  protected snapGive = 0;
  protected forward = false; // the ball in the air is a forward pass
  protected thrownAt = -1;
  protected pendingCatch: CatchFacts | null = null;
  protected landed: V3 | null = null;
  protected stall = 0;
  protected best = -99;
  protected carryStart: V3 | null = null;
  protected pick = -1;
  protected pickT = 0;
  protected hits: number[] = [];
  protected escaping = false;
  protected lateralTo = -1;
  protected tracker = -1;
  protected dragRate = 1.7;
  protected armLength = 0.35;
  protected pushed = new Set<string>();

  constructor(J: JoltModule, readonly inp: PlayInput) {
    const X = (y: number) => (10 + inp.los + y) * YARD;
    const Z = (x: number) => (inp.ballY + x) * YARD;
    const spawns: Spawn[] = [
      ...inp.plan.players.map((p, i): Spawn => ({ team: 0, num: inp.off[i].num, build: bodyOf(inp.off[i]), at: [X(p.at.y), Z(p.at.x)], yaw: atan2(1, 0) })),
      ...inp.def.players.map((p, i): Spawn => ({ team: 1, num: inp.dfn[i].num, build: bodyOf(inp.dfn[i]), at: [X((p.show ?? p.at).y), Z((p.show ?? p.at).x)], yaw: atan2(-1, 0) })),
    ];
    super(J, spawns, inp.seed, [X(0), 0.12, Z(0)]);
    this.pl = [...inp.off, ...inp.dfn];
    const motion = preSnap(inp.plan);
    this.pre = Math.max(1.1, motion + 0.5, inp.def.players.some((p) => p.show) ? 1.4 : 0);
    this.ball.wind = inp.weather.wind;
    this.ball.set([X(0), 0.12, Z(0)], noseTo([1, 0, 0.001]));
    this.exchDone = inp.plan.exchanges.map(() => false);
    const runner = inp.plan.players.find((p) => p.job.do === "carry");
    this.hole = this.at(runner?.job.do === "carry" ? runner.job.pts.reduce((a, b) => (Math.abs(b.y - 0.8) < Math.abs(a.y - 0.8) ? b : a)) : { x: 0, y: 0.8 });
    const surface = 1 - 0.26 * inp.weather.wet - 0.42 * inp.weather.snow;
    this.players.forEach((p, i) => {
      const s = this.pl[i];
      p.surface = surface;
      p.wind = 1 - 0.18 * (s.tired ?? 0) * (1 + 0.7 * (inp.weather.heat ?? 0));
      this.delay.push((i < 11 ? 0.46 - 0.24 * this.reads(i) : 0.43 - 0.235 * this.reads(i)) * this.fx(i, "reaction") * (i >= 11 && inp.game?.pace === "hurry" ? 1.1 + 0.15 * (1 - this.reads(i)) : 1) + this.rand() * 0.06);
      if (i === (inp.plan.passer ?? -1) && inp.plan.count === "first") this.delay[i] += 0.09;
      this.leg.push(0);
      this.cool.push(0);
      this.freeSince.push(-1);
      this.mark.push(-1);
      this.bite.push(0);
      this.tries.push(-1);
      this.seenPos.push([]);
      if (i < 11) this.jobs.push(inp.plan.players[i].job);
      this.brains[i] = () => this.eyes(i, p, this.vault(i, p, i < 11 ? this.offense(i, p) : this.defense(i, p)));
    });
    this.facts = {
      end: "dead", spot: inp.los, spotY: inp.ballY, carrier: -1, tackler: -1, assist: -1, passer: inp.plan.passer ?? -1, target: -1, airYards: 0, thrown: false, caught: null,
      dropped: false, tippedBy: -1, interceptor: -1, intSpot: 0, fumble: null, sack: -1, scramble: false, throwaway: false, pumps: 0, extended: false, read: null, pressure: 0, timeToThrow: 0, flags: [], maxSpeed: 0,
      hitForce: 0, yac: 0, brokenTackles: 0, separation: 0, handoffTo: -1, move: null, seconds: 0, stuck: false,
    };
  }

  // ---------- what a person in control may change (see manual.ts) ----------
  /** Somebody else is deciding for this man: the computer does not change his mind for him. */
  protected steered(_i: number): boolean { return false; }
  /** How far his arm has come, 0 to 1. The ball leaves at 1. */
  protected armAt(wind: number): number { return clamp((this.t - this.cockAt) / wind, 0, 1); }
  /** Thrown by a person: how much of the usual luck there is in it, and what his timing did to it, metres along the throw. Null when nobody but the man himself threw it. */
  protected timed(_metres: number): { luck: number; off: number } | null { return null; }
  /** How hard the ball is thrown, metres a second. `arm` is all he has. */
  protected touch(usual: number, _arm: number, _metres: number): number { return usual; }
  /** How wild a throw is against the usual, 1. */
  protected wild(_gap: number): number { return 1; }
  /** The least time the ball spends in the air: longer puts it up over people. */
  protected hang(_metres: number): number { return 0.35; }
  /** Where the ball is put, away from the man it is thrown to. */
  protected putAt(): V3 { return [0, 0, 0]; }
  /** How firmly he goes at a catch: 1 is the ordinary way. */
  protected handsOf(i: number): number { return this.how2[i] === "possession" ? 1.05 : 1; }
  /** This man is swinging at the ball on purpose. */
  protected strips(_by: number): boolean { return false; }
  /** The way each receiver means to catch this one. */
  protected how2: Array<"rac" | "possession" | "aggressive" | "spectacular" | undefined> = [];

  // ---------- small helpers ----------
  /** A rating as 0 to 1. */
  protected q(i: number, k: RatingKey) {
    return clamp((this.pl[i].r[k] - 40) / 59, 0, 1);
  }
  /** How well he keeps out of trouble, against the men he plays with. Boys are judged as boys: a school's whole line is not one long foul. */
  private lines: [number, number] | null = null;
  protected sense(i: number): number {
    this.lines ??= [0, 11].map((from) => this.pl.slice(from, from + 11).reduce((n, _, k) => n + this.q(from + k, "awr"), 0) / 11) as [number, number];
    return clamp(this.q(i, "awr") + Math.max(0, 0.6 - this.lines[i < 11 ? 0 : 1]), 0, 1);
  }
  protected fx(i: number, k: EffectKey) {
    return this.pl[i].fx?.[k] ?? 1;
  }
  /** How well he reads the field, 0 to 1: awareness, sharpened by what he has learned. */
  protected reads(i: number) {
    return clamp(this.q(i, "awr") * this.fx(i, "vision"), 0, 1);
  }
  protected at(p: Pt): V3 {
    return [(10 + this.inp.los + p.y) * YARD, 0, (this.inp.ballY + p.x) * YARD];
  }
  protected yards(v: V3) {
    return YDS(v[0]) - 10;
  }
  /** Route points, kept a stride inside the sidelines. */
  protected road(pts: Pt[]): V3[] {
    return pts.map((p) => {
      const a = this.at(p);
      return [a[0], 0, clamp(a[2], 1.3, FIELD_W - 1.3)];
    });
  }
  get since() {
    return this.t - this.pre;
  }
  protected get losX() {
    return (10 + this.inp.los) * YARD;
  }
  /** Bell-ish noise around 0, mostly within 1. */
  protected noise() {
    return (this.rand() + this.rand() + this.rand() - 1.5) * 1.15;
  }
  /** The man who took the snap has shown that he is running with it. */
  protected kept = false;
  /** The coach's own play, as opposed to one from the book. */
  protected get drawn() {
    return this.inp.plan.id.startsWith("custom-");
  }
  /** Every change of hands, and who a defender still thinks has the ball. */
  protected hands: Array<{ t: number; who: number }> = [];
  protected believed(i: number): number {
    const now = this.carrier;
    if (now < 0 || now >= 11 || this.hands.length < 2) return now;
    // Close enough to see the ball itself.
    if (xz(this.players[now].com, this.players[i].com) < (this.inp.plan.trick && this.inp.plan.passer === null && this.hands.length > 2 && this.hands.length < 4 ? 1.7 : 2.6) && (i < 11 || this.inView(i, this.ball.pos))) return now;
    // Two real changes of hands on a run (reverses) turn the whole pursuit the wrong way; one is easier to follow.
    // His own man has it: he was going with him anyway.
    const job = i >= 11 ? this.inp.def.players[i - 11].job : null;
    if (job?.do === "man" && job.on === now && this.t >= this.hands[this.hands.length - 1].t + this.delay[i]) return now;
    // Somebody always stays home, and a man who has it figured out does not chase the first fake.
    if (i >= 11 && this.home(i)) return this.t >= this.hands[this.hands.length - 1].t + this.delay[i] * (0.9 + 0.5 * (this.inp.plan.trick ?? 0)) ? now : this.hands[Math.max(0, this.hands.length - 2)].who;
    const turns = this.inp.plan.passer === null && this.inp.plan.exchanges.filter((e) => e.kind !== "fake").length > 1 ? 1.75 : 0.7;
    const slow = this.delay[i] * (this.inp.plan.trick ? 1.25 + turns * this.inp.plan.trick * this.fx(i, "biteOnFakes") : 1);
    let who = this.hands[0].who;
    // By the third change of hands nobody trusts his first look any more, and they wait for the ball to declare itself.
    this.hands.forEach((h, n) => { if (this.t >= h.t + (n >= 3 ? this.delay[i] * 0.8 : slow)) who = h.who; });
    return this.players[who].down ? now : who;
  }
  /** Nobody on his side stands deeper than he does. */
  protected last(i: number): boolean {
    const y = this.inp.def.players[i - 11].at.y;
    return y > 8 && this.inp.def.players.every((d) => d.at.y <= y);
  }
  /** A defensive back on the side the play is leaving: he holds it until the ball is really gone. */
  protected away(i: number, flow: number): boolean {
    const { at } = this.inp.def.players[i - 11];
    return at.y > 4.5 && at.x * flow < -3;
  }
  /** Decided once a play: who keeps his place for the reverse, the throwback and the man left alone. */
  protected staying: boolean[] | null = null;
  /** The backside edge, the deepest man, and whoever is sharp enough to smell it. */
  protected home(i: number): boolean {
    if (!this.staying) {
      const first = this.hands[this.hands.length > 1 ? 1 : 0]?.who ?? 6;
      const flow = Math.sign(this.players[first].comVel[2]) || this.inp.plan.side;
      const spots = this.inp.def.players.map((d, n) => ({ n: n + 11, x: d.at.y, z: d.at.x, job: d.job }));
      const deepest = spots.reduce((a, b) => (b.x > a.x ? b : a)).n;
      // The widest man near the line on the side everybody is running away from.
      const edge = spots.filter((q) => q.x < 6 && q.z * flow < 0).reduce((a, b) => (Math.abs(b.z) > Math.abs(a?.z ?? 0) ? b : a), spots[0]).n;
      const lean = this.inp.plan.trick ?? 0;
      this.staying = this.players.map((_, d) => d >= 11 && (d === deepest || (d === edge && this.rand() < 0.62 + 0.36 * this.q(d, "awr")) || (this.away(d, flow) && this.rand() < 0.45 + 0.45 * this.q(d, "awr")) || this.rand() < (0.12 + 0.42 * this.q(d, "awr") * this.q(d, "awr")) * (1 - 0.35 * lean) / this.fx(d, "biteOnFakes")));
    }
    return this.staying[i];
  }
  /** Which way the man with the ball is going. */
  protected dirOf(i: number): 1 | -1 {
    return i < 11 ? 1 : -1;
  }
  protected get carrier(): number {
    return this.ball.holder?.id ?? -1;
  }
  /** It has gone to somebody who is going to throw it: a back, a receiver, or the quarterback who gave it away a moment ago. Some come up for the run anyway. */
  protected surprise(to: number) {
    if (to !== this.inp.plan.passer || this.facts.thrown) return;
    for (let d = 11; d < 22; d++) {
      const deep = this.inp.def.players[d - 11].job;
      if (this.falls(d, "run") && !(((deep.do === "zone" && deep.deep) || this.last(d)) && this.rand() < 0.6)) this.bite[d] = this.t + 0.6 + 0.8 * (1 - this.q(d, "awr"));
    }
  }
  /** Until when he still sees a pass in what has turned out to be a run. */
  protected dupe: number[] = [];
  /** A run that looks like a pass until the ball is handed over. */
  protected get draws(): boolean { const e = this.inp.plan.exchanges.find((x) => x.kind !== "fake"); return this.inp.plan.kind === "run" && !this.inp.plan.trick && !!e && e.at > 0.8; }
  /**
   * How likely he is to fall for it: slow readers more, men told to look for it more, and everybody more when the other side has
   * been doing the opposite all day. `as` is what he takes it for.
   */
  protected falls(d: number, as: "run" | "pass"): boolean {
    const share = this.inp.game?.runs ?? 0.44, set = as === "run" ? 0.72 + 0.64 * share : 0.72 + 0.64 * (1 - share), keys = this.inp.def.keys;
    return this.rand() < (0.85 - 0.6 * this.q(d, "awr")) * this.fx(d, "biteOnFakes") * set * (keys === as ? 1.35 : keys ? 0.55 : 1);
  }
  protected knows(i: number, kind: News["kind"], extra = 0): boolean {
    if (kind === "run" && this.t < (this.dupe[i] ?? 0)) return false;
    for (const n of this.news) if (n.kind === kind && this.t >= Math.max(n.t, this.noticed(i, n)) + this.delay[i] + extra) return true;
    return false;
  }
  protected tell(kind: News["kind"], at = this.ball.pos) {
    this.news.push({ t: this.t, kind, at });
  }
  /** Where he last registered another man to be. */
  protected seen(i: number, who: number, slow = 1): V3 {
    const m = this.memory[i]?.[who];
    // Lost sight of him: he assumes the man kept going for a moment.
    if (m && this.t - m.t > 0.05) return add(m.at, scale(m.vel, Math.min(0.7, this.t - m.t)));
    const h = this.seenPos[who];
    const back = Math.min(h.length - 1, Math.floor((this.delay[i] * slow) / (4 * DT)));
    return h[h.length - 1 - Math.max(0, back)] ?? this.players[who].com;
  }
  /** How fast he thinks another man is moving. */
  protected paceOf(i: number, who: number): V3 {
    const m = this.memory[i]?.[who];
    return m && this.t - m.t > 0.05 ? scale(m.vel, clamp(1 - (this.t - m.t) / 1.4, 0, 1)) : this.players[who].comVel;
  }

  // ---------- eyes ----------
  /** When and where each defender last saw each man of the offense. */
  protected memory: Array<Array<{ at: V3; vel: V3; t: number }>> = [];
  /** When each man found out about each piece of news. */
  protected heard = new Map<News, number[]>();
  /** In front of his face or in the corner of his eye. Close by, he feels it anyway. */
  protected inView(i: number, at: V3): boolean {
    const me = this.players[i];
    const d = flat(sub(at, me.com));
    const l = len(d);
    if (l < 1.6) return true;
    const s = flat(me.sight());
    return d[0] * s[0] + d[2] * s[2] > -0.17 * l * len(s);
  }
  /** Turned away, he learns of it when he looks round or when his teammates shout. */
  protected noticed(i: number, n: News): number {
    if (i < 11) return n.t;
    let list = this.heard.get(n);
    if (!list) this.heard.set(n, (list = []));
    if (list[i] === undefined) list[i] = this.inView(i, this.ball.pos) ? n.t : Infinity;
    else if (list[i] === Infinity && (this.t > n.t + 0.7 || this.inView(i, this.ball.pos))) list[i] = this.t;
    return list[i];
  }
  /** Adds what he is watching to what he is doing, and keeps up what he has seen. */
  protected eyes(i: number, me: PlayerBody, it: Intent): Intent {
    if (i >= 11) {
      const m = (this.memory[i] ??= []);
      for (let o = 0; o < 11; o++) if (!m[o] || this.inView(i, this.players[o].com)) m[o] = { at: flat(this.players[o].com), vel: flat(this.players[o].comVel), t: this.t };
      for (const n of this.news) this.noticed(i, n);
    }
    // Nobody's hands go exactly where he means them to. Better hands miss by less; it is worse when somebody is on him.
    if (this.ball.mode === "air" && it.handL && it.handR && this.thrownAt >= 0 && dist(this.ball.pos, me.com) < 5) {
      if (this.slipFor !== this.thrownAt) { this.slipFor = this.thrownAt; this.slip.clear(); }
      let e = this.slip.get(i);
      if (!e) this.slip.set(i, (e = [this.noise(), this.noise(), this.noise()]));
      const off = (i >= 11 ? 0.045 : 0.018) + (i >= 11 ? 0.09 : 0.055) * (1 - this.q(i, "cat"));
      const by = scale(e, off * this.fx(i, "catchTiming") * (this.lateralTo === i ? 0.3 : 1));
      it.handL = add(it.handL, by);
      it.handR = add(it.handR, by);
    }
    it.look ??= this.watching(i, me, it);
    if (this.ball.holder === me && this.ball.mode === "held") return this.armed(i, me, it);
    return it;
  }
  /**
   * Which arm the ball is in. Coaches teach the one nearer the sideline: it is further from the men coming over, and the free hand
   * is where they are. In the middle of the field it stays where it is. He changes only when nobody is on him.
   */
  protected armed(i: number, me: PlayerBody, it: Intent): Intent {
    // Whoever may still throw keeps it in his throwing hand.
    if (it.arms !== "carry" && !(it.arms === undefined && this.ball.holder?.carries === "L")) { if (it.arms && it.arms !== "run" && me.carries === "L") this.trades(i, "R"); return me.carries === "L" ? this.flipped(it) : it; }
    const thrower = i < 11 && !this.facts.thrown && !this.facts.caught && (i === this.inp.plan.passer || i === 0) && me.com[0] < this.losX;
    if (!thrower && !me.down && this.whistleAt < 0) {
      const off = me.com[2] - FIELD_W / 2, dir = this.dirOf(i);
      if (Math.abs(off) > WIDE) {
        // A left-handed quarterback is drawn in a mirror, so what is right here is left there.
        const right = (off > 0) === (dir > 0) !== !!(i === 0 && this.pl[i].left), arm = right ? "R" : "L";
        const held = this.t - (this.hands[this.hands.length - 1]?.t ?? -9), act = this.acts[i];
        if (me.carries !== arm && held > 0.3 && !(act && this.t < act.until) && it.handL === undefined && it.handR === undefined && it.jump === undefined && !it.dive && !it.slide && this.heldBy(i).length === 0 && !this.threat(me, 1.7)) this.trades(i, arm);
      } else if (this.ball.keep()) this.log("hand", i, undefined, me.carries === "L" ? 1 : 0);
    }
    return me.carries === "L" ? this.flipped(it) : it;
  }
  private trades(i: number, arm: "L" | "R") { if (this.ball.change(arm)) this.log("hand", i, undefined, arm === "L" ? 1 : 0); }
  /** Everything a runner does with a hand is written for a ball in the right arm. In the left, the hands change places. */
  private flipped(it: Intent): Intent { return it.handL || it.handR ? { ...it, handL: it.handR, handR: it.handL } : it; }
  /** How far off each man's hands are on this throw, and which throw that was. */
  protected slip = new Map<number, V3>();
  protected slipFor = -1;
  protected watching(i: number, me: PlayerBody, it: Intent): V3 | undefined {
    const face = (who: number) => this.players[who].part(P.head);
    const b = this.ball;
    const ahead = (y: number): V3 => {
      const sp = Math.sqrt(it.vel[0] ** 2 + it.vel[1] ** 2);
      return sp > 1 ? add(me.com, [(it.vel[0] / sp) * 9, y, (it.vel[1] / sp) * 9]) : add(me.com, scale(qRot(qAxis([0, 1, 0], me.yaw), [0, 0, 1]), 9));
    };
    const c = this.carrier;
    if (this.whistleAt >= 0) return xz(b.pos, me.com) < 14 ? b.pos : undefined;
    if (b.mode === "loose") return b.pos;
    // Before the snap: the passer goes over the defense from side to side, everyone else has a man or the ball.
    if (!this.snapDone && this.since < 0) {
      if (i === 0) return this.at({ x: 11 * (((this.t * 0.7) % 2 < 1 ? (this.t * 0.7) % 1 : 1 - ((this.t * 0.7) % 1)) * 2 - 1), y: 6 });
      if (i >= 11) {
        const job = this.inp.def.players[i - 11].job;
        return job.do === "man" ? face(job.on) : job.do === "rush" ? b.pos : face(0);
      }
      const man = i < 6 || this.jobs[i].do === "block" ? this.nearest(me.com, 11, 22) : -1;
      return man >= 0 ? face(man) : ahead(0.4);
    }
    // A pass in the air: whoever it concerns looks it all the way in.
    if (b.mode === "air" && (i < 11 || this.knows(i, "throw"))) {
      const block = this.latchOf(i);
      if (block) return face(block.on);
      if (i === this.tracker || i === this.lateralTo || i >= 11 || i === this.facts.passer || xz(b.pos, me.com) < 12) return b.pos;
    }
    if (c === i) {
      if (b.arriving || this.pendingCatch) return b.pos;
      if (i === this.inp.plan.passer && !this.facts.thrown && !this.escaping) return this.scanning(i, ahead(0.4));
      const e = this.inp.plan.exchanges.find((x, n) => !this.exchDone[n] && x.from === i);
      if (e && !e.afterCatch) return face(e.to);
      const t = this.nearest(me.com, i < 11 ? 11 : 0, i < 11 ? 22 : 11, (d) => (this.players[d].com[0] - me.com[0]) * this.dirOf(i) < 0.5);
      return t >= 0 && xz(this.players[t].com, me.com) < 6 ? face(t) : ahead(0.3);
    }
    const hold = this.latchOf(i);
    if (hold) return face(hold.on);
    if (i < 11) {
      const job = this.jobs[i];
      if (c >= 11) return face(c);
      if (this.inp.plan.exchanges.some((x, n) => !this.exchDone[n] && x.to === i && this.since > x.at - 0.5)) return b.pos;
      if (job.do === "route") {
        // Eyes downfield until the break, then back for the ball.
        const last = this.leg[i] >= job.pts.length - 1 && this.since > (job.delay ?? 0) + 0.8;
        return last && !this.facts.thrown && c >= 0 ? face(c) : ahead(0.3);
      }
      if (job.do === "block") {
        const man = this.mark[i] >= 0 ? this.mark[i] : this.nearest(me.com, 11, 22);
        return man >= 0 ? face(man) : undefined;
      }
      return ahead(0.3);
    }
    const job = this.inp.def.players[i - 11].job;
    const who = this.believed(i);
    const chasing = who >= 0 && (this.knows(i, "run") || this.players[who].com[0] > this.losX);
    if (chasing && who !== i) return face(who);
    if (job.do === "man" && !this.facts.thrown) return face(job.on);
    if (job.do === "zone" && this.since > 0.8 && this.inp.plan.kind !== "run") {
      // Quarterback first, with a look over each shoulder for whoever is coming into his area.
      const beat = (this.since * 0.9 + i * 0.31) % 1;
      const r = beat > 0.68 ? this.nearest(me.com, 6, 11) : -1;
      if (r >= 0 && xz(this.players[r].com, me.com) < 14) return face(r);
    }
    return who >= 0 && who !== i ? face(who) : b.pos;
  }
  /** The passer works through his receivers in order and settles on the one he is about to throw to. */
  protected scanning(i: number, ahead: V3): V3 {
    if (this.aimAt) return this.players[this.aimAt.who].part(P.head);
    const reads = this.inp.plan.reads.filter((r) => !this.players[r].down);
    if (!reads.length || this.since < 0.35) return ahead;
    const n = Math.floor((this.since - 0.35) / (0.75 - 0.25 * this.reads(i)));
    return this.players[reads[n % reads.length]].part(P.head);
  }

  protected toward(me: PlayerBody, to: V3, speed: number, more: Partial<Intent> = {}, slowIn = 0): Intent {
    const d = flat(sub(to, me.com));
    const l = len(d);
    if (l < 0.12) return { vel: [0, 0], ...more };
    const v = slowIn ? Math.min(speed, Math.max(0.4, l / slowIn)) : speed;
    return { vel: [(d[0] / l) * v, (d[2] / l) * v], ...more };
  }
  /** How hard he goes up for a hurdle, m/s: over a man who has ducked his head, and over a standing one if he has the gift. */
  protected leapOver(i: number, me: PlayerBody): number { return 3.35 + 0.75 * me.build.agility + 0.25 * (this.pl[i].flash ?? 0.5) - Math.max(0, this.pl[i].weightLb - 225) / 130; }
  protected vaulted: number[] = [];
  /** A man on the ground right in his path, and no time to go round: up and over him, if he has the feet for it. */
  protected vault(i: number, me: PlayerBody, it: Intent): Intent {
    if (!this.snapDone || me.down || me.flying || it.jump || it.dive || it.slide || this.t < (this.vaulted[i] ?? 0) || this.whistleAt >= 0 || this.heldBy(i).length || me.burden > 0) return it;
    const v = flat(me.comVel), speed = len(v);
    if (speed < 4) return it;
    const u = scale(v, 1 / speed);
    for (const o of this.players) {
      if (o === me || !o.down || o === this.ball.holder || o.com[1] > 0.75) continue;
      const dx = o.com[0] - me.com[0], dz = o.com[2] - me.com[2], ahead = dx * u[0] + dz * u[2];
      if (ahead < 0.35 || ahead > 0.3 + speed * 0.13 || Math.abs(-dx * u[2] + dz * u[0]) > 0.42) continue;
      this.vaulted[i] = this.t + 1.1;
      if (this.rand() > 0.3 + 0.65 * me.build.agility - (this.pl[i].weightLb > 280 ? 0.4 : 0)) return it;
      this.note("vault", i, o.id, true);
      return { ...it, jump: 2.3 + 0.6 * me.build.agility, tuck: true };
    }
    return it;
  }
  /** Bend a run around bodies in the way. */
  protected around(i: number, it: Intent, ignore = -1): Intent {
    const me = this.players[i];
    const sp = Math.sqrt(it.vel[0] ** 2 + it.vel[1] ** 2);
    if (sp < 1.5) return it;
    const ux = it.vel[0] / sp;
    const uz = it.vel[1] / sp;
    let turn = 0;
    for (const o of this.players) {
      if (o === me || o.id === ignore) continue;
      const dx = o.com[0] - me.com[0];
      const dz = o.com[2] - me.com[2];
      const ahead = dx * ux + dz * uz;
      if (ahead < 0 || ahead > 2.4) continue;
      const side = -dx * uz + dz * ux;
      if (Math.abs(side) > 0.85) continue;
      turn += (side > 0 ? -1 : 1) * (1 - ahead / 2.4) * (0.9 - Math.abs(side)) * 1.5;
    }
    turn = clamp(turn, -0.9, 0.9);
    if (!turn) return it;
    const v: [number, number] = [ux - uz * turn, uz + ux * turn];
    const l = Math.sqrt(v[0] ** 2 + v[1] ** 2);
    return { ...it, vel: [(v[0] / l) * sp, (v[1] / l) * sp] };
  }
  /** Follow a list of points, slowing into corners. Returns null when done. */
  protected follow(i: number, pts: V3[], speed: number, sharp: number): Intent | null {
    const me = this.players[i];
    while (this.leg[i] < pts.length) {
      const a = pts[this.leg[i]];
      const d = flat(sub(a, me.com));
      const l = len(d);
      const next = pts[this.leg[i] + 1];
      let corner = next ? speed : 0;
      if (next) {
        const n = flat(sub(next, a));
        const c = (d[0] * n[0] + d[2] * n[2]) / Math.max(1e-6, l * len(n));
        corner = speed * clamp(sharp + (1 - sharp) * c, 0.28, 1);
      }
      const past = l < 2 && d[0] * me.comVel[0] + d[2] * me.comVel[2] < 0;
      if (l > (next ? 0.55 : 0.7) && !past) {
        const v = next ? Math.min(speed, Math.sqrt(corner * corner + 9 * Math.max(0, l - 0.5))) : speed;
        return { vel: [(d[0] / l) * v, (d[2] / l) * v] };
      }
      this.leg[i]++;
    }
    return null;
  }

  // ---------- latched blocks ----------
  protected latchOf(by: number) {
    return this.latches.find((l) => l.by === by);
  }
  protected heldBy(on: number) {
    return this.latches.filter((l) => l.on === on);
  }
  protected engage(by: number, on: number, run: boolean) {
    if (this.t < this.cool[by] || this.latchOf(by)) return;
    const a = this.players[by];
    const b = this.players[on];
    if (a.down || b.down) return;
    const gap = xz(a.com, b.com);
    if (gap > 1.0) return;
    // He has to be in front of him, not reaching from behind.
    const d = norm(flat(sub(b.com, a.com)));
    const facing = qRot(qAxis([0, 1, 0], a.yaw), [0, 0, 1]);
    if (d[0] * facing[0] + d[2] * facing[2] < 0.35) return;
    const grips: number[] = [];
    for (const h of ["L", "R"] as const) {
      const palm = a.hand(h);
      const chest = b.part(P.chest);
      const on2 = add(chest, scale(norm(sub(palm, chest)), 0.15));
      if (dist(palm, on2) > 0.45) continue;
      grips.push(this.w.grip(a.parts[h === "L" ? P.foreL : P.foreR], b.parts[P.chest], palm, on2, 0.1));
    }
    if (!grips.length) return;
    // Out in the open, a block has to come from the front.
    if (this.carrier >= 0 && by < 11 === this.carrier < 11 && (by >= 11 || YDS(b.com[0] - this.losX) > 1.5)) {
      const his = qRot(qAxis([0, 1, 0], b.yaw), [0, 0, 1]);
      this.foul("Illegal block in the back", by, (d[0] * his[0] + d[2] * his[2]) * clamp(1.4 - xz(b.com, this.players[this.carrier].com) / 14, 0.3, 1.3), on, { spotFoul: this.yards(b.com) - this.inp.los });
    }
    // Who won the first moment, read off the bodies: lower pads, more weight coming forward, square to him, both hands inside.
    const low = clamp((b.part(P.chest)[1] / b.k - a.part(P.chest)[1] / a.k) / 0.14, -1, 1);
    const heavy = (a.mass * (a.comVel[0] * d[0] + a.comVel[2] * d[2]) + b.mass * (b.comVel[0] * d[0] + b.comVel[2] * d[2])) / (a.mass + b.mass);
    const square = clamp((d[0] * facing[0] + d[2] * facing[2] - 0.35) / 0.65, 0, 1);
    const luck = clamp((this.inp.special ? 1.05 : 0.84) + 0.26 * low + 0.17 * clamp(heavy, -2, 2) + 0.42 * (square - 0.75) + (grips.length > 1 ? 0.24 : -0.08), 0.5, 1.6);
    // Now and then the first blow settles it: he runs right through the block, or right through the man.
    if (run && by < 11 && !this.inp.special && !this.blasted.has(on) && (luck < 0.6 || luck > 1.45)) {
      this.blasted.add(on);
      if (luck > 1) { this.note("impactblock", by, on, true); b.shock += 0.9; }
      else if (this.q(on, "str") > this.q(by, "str")) {
        this.note("blowup", on, by, true);
        a.shock += 0.9;
        for (const g of grips) this.w.release(g);
        this.cool[by] = this.t + 0.6;
        return;
      }
    }
    this.latches.push({ by, on, grips, work: 0, luck, run, since: this.t });
  }
  /** How quickly protection breaks down, against the usual. */
  protected pocketHelp(): number { return 1; }
  /** Seconds after the snap before anybody gets clean through this blocker. */
  protected leastPocket(_by: number): number { return 0; }
  protected blasted = new Set<number>();
  protected unlatch(l: Latch, rest: number) {
    for (const g of l.grips) this.w.release(g);
    this.latches = this.latches.filter((x) => x !== l);
    // A man who sees the next rusher coming is ready for him sooner.
    this.cool[l.by] = this.t + rest / this.fx(l.by, "stuntPickup");
  }
  /** Blocks thrown at a man's legs: whether each of them brought him down is known a moment later. */
  protected cuts: Array<{ on: number; until: number; note: PlayLogEvent }> = [];
  protected noCut = new Set<number>();
  protected fight() {
    if (this.cuts.length) this.cuts = this.cuts.filter((c) => { if (this.players[c.on].down) { c.note.clean = 1; return false; } return this.t < c.until; });
    for (const l of [...this.latches]) {
      const a = this.players[l.by];
      const b = this.players[l.on];
      if (a.down || b.down || xz(a.com, b.com) > 1.5 || this.whistleAt >= 0) {
        if (b.down && !a.down && this.whistleAt < 0) { this.log("pancake", l.on, l.by); if (l.note) l.note.clean = 1; }
        this.unlatch(l, 0.25);
        continue;
      }
      // A hand that slides up under the facemask and stays there.
      if (!l.run && !this.inp.special) for (const [k, x, y] of [[0, a, b], [1, b, a]] as const) {
        const face = y.part(P.head), near = Math.min(dist(x.hand("L"), face), dist(x.hand("R"), face));
        if (near < 0.2 * y.k) { l.face ??= [0, 0]; l.face[k] += DT; this.foul("Illegal use of hands", k ? l.on : l.by, l.face[k], k ? l.by : l.on); }
      }
      const n = this.heldBy(l.on).length;
      const skill = l.run ? 0.55 * this.q(l.on, "str") + 0.45 * this.q(l.on, "tak") : 0.65 * this.q(l.on, "prs") + 0.35 * this.q(l.on, "str");
      const hold = (l.run ? 0.65 * this.q(l.by, "rbk") : 0.65 * this.q(l.by, "pbk")) + 0.35 * this.q(l.by, "str");
      const mass = clamp((this.pl[l.on].weightLb - this.pl[l.by].weightLb) / 300, -0.4, 0.4);
      // Even men take about three seconds to work free.
      const rate = (l.run ? 0.36 : this.inp.plan.trick ? 0.9 : 1.12) * clamp(1 + 1.5 * (skill - hold) + 0.8 * mass, 0.15, 3) * (this.fx(l.on, "handSpeed") / this.fx(l.by, "anchor")) / (n * l.luck) * (l.run ? 1 : this.pocketHelp());
      l.work += rate * DT;
      if (l.work < 1 || (!l.run && this.since < this.leastPocket(l.by))) continue;
      this.log("shed", l.on, l.by);
      this.freeSince[l.on] = this.t;
      this.unlatch(l, 0.55 + 0.35 * this.rand());
      // Beaten, and sometimes a hand stays in the jersey. It has to matter to be a foul worth calling.
      const near = this.carrier >= 0 && this.carrier < 11 === l.by < 11 ? xz(b.com, this.players[this.carrier].com) : 9;
      if (near >= 6) continue;
      void this.rand(); // keeps older seeds playing out the same
      // The quicker he was beaten and the closer his man is to the ball, the harder it is to let go. Good technique and fresh legs help.
      const beaten = clamp(1 - (this.t - l.since) / 2.4, 0, 1);
      this.foul("Offensive holding", l.by, (0.5 * beaten + 0.5 * (1 - near / 6)) * (1.45 - 0.75 * this.sense(l.by)) * (1 + 0.25 * (this.pl[l.by].tired ?? 0)), l.on, { spotFoul: this.yards(b.com) - this.inp.los });
    }
  }
  /** One foul a side at most: the first one bad enough to be seen. */
  /** The seven who watch it. They run with the ball, and a call needs one of them to have seen it. */
  protected crew: Crew | null = null;
  protected foul(name: FoulName, by: number, score: number, on: number, more: { spotFoul?: number } = {}) {
    if (!this.officiated(name) || score <= 0 || this.inp.letGo?.includes(name)) return;
    const a = this.players[by].com, b = this.players[on].com, seen = (this.crew ??= new Crew(this.losX)).sees(name, [(a[0] + b[0]) / 2, 1.2, (a[2] + b[2]) / 2], [by, on], this.players);
    if (score * callOf(seen.view) * SHARP * leanOn(this.inp.crew, name) * (this.inp.warned?.[by] ?? 1) < ((this.inp.special && FOULS[name].kick) || FOULS[name].line)) return;
    const side = by < 11 ? "off" : "def", { flags } = this.facts;
    // A second flag only when the other side fouls as well: then they may cancel out.
    if (flags.length && (this.inp.special || flags.length > 1 || flags[0].on === side)) return;
    const { line: _line, kick: _kick, ...rule } = FOULS[name];
    // Hands to the face cost a blocker more than the man he blocks.
    flags.push({ name, by, ...rule, ...(name === "Illegal use of hands" && side === "off" ? { yards: 10, autoFirst: undefined } : {}), on: side, ...more });
    this.log("flag", by, on, seen.by);
  }
  /** Which fouls the officials look for on this down. */
  protected officiated(_name: FoulName): boolean {
    return !this.inp.special;
  }
  /** Hands on a runner: the bars of his mask, or the back of his collar. */
  protected tackling() {
    super.tackling();
    const c = this.carrier;
    if (c < 0 || this.whistleAt >= 0 || (this.inp.special ? c < 11 : c >= 11)) return;
    for (const h of this.holds) {
      if (h.since !== this.t || h.on.id !== c || h.leg) continue;
      const palm = h.who.hand(h.hand);
      const head = h.on.part(P.head);
      const toHead = dist(palm, head);
      const face = qRot(qAxis([0, 1, 0], h.on.yaw), [0, 0, 1]);
      const from = norm(flat(sub(palm, h.on.com)));
      const front = from[0] * face[0] + from[2] * face[2];
      const reach = clamp(1 - toHead / 0.6, 0, 1);
      const pace = clamp(len(flat(sub(h.on.comVel, h.who.comVel))) / 5, 0, 1);
      if (front > 0) this.foul("Facemask", h.who.id, reach * (0.7 + 0.6 * pace), c);
      else this.foul("Horse-collar tackle", h.who.id, reach * -front * (0.7 + 0.6 * pace), c);
    }
  }
  /** Fouls that are about when and how two men met. */
  protected meeting(a: number, b: number, closing: number) {
    const [o, d] = a < 11 ? [a, b] : [b, a];
    const [off, def] = [this.players[o], this.players[d]];
    const c = this.carrier;
    if (this.whistleAt >= 0) {
      const late = this.t - this.whistleAt;
      if (late > 0.42 && o === this.facts.carrier && !this.touched.has(`late-${d}`)) {
        this.touched.add(`late-${d}`);
        this.foul("Unnecessary roughness", d, closing * clamp(late / 0.5, 0, 1.4), o);
      }
      return;
    }
    // Laid out before he could see it coming: the ball has only just got to him.
    const c0 = this.facts.caught;
    if (this.forward && o >= 6 && c0 && c0.who === o && this.t - c0.t < 0.3) {
      const high = dist(def.part(P.head), off.part(P.head));
      this.foul("Hit on a defenseless receiver", d, closing * clamp(1.5 - high, 0.4, 1.25), o);
    }
    // Late into a man who has already gone down feet first.
    if (this.gaveUp && o === c && this.t > this.slidAt + 0.22) this.foul("Unnecessary roughness", d, closing * clamp((this.t - this.slidAt - 0.22) / 0.3, 0, 1), o);
    // The passer, after the ball is gone. A man already on him when it left has done nothing wrong.
    if (this.facts.thrown && o === this.facts.passer && c !== o) {
      const late = this.t - this.thrownAt;
      // It takes somebody who was on his way to him as it left, could have pulled up, and did not. A man who arrives from across
      // the field, or is shoved into him by a blocker, has not roughed anybody.
      const near = this.rushers.get(d) ?? 99;
      if (late > 0.3 && near < 4.2 && near > 0.9 && !this.heldBy(d).length && closing > 3.4) this.foul("Roughing the passer", d, closing * clamp(late / 0.7, 0, 1.5) * (this.pl[d].weightLb / 250), o);
      return;
    }
    const job = this.jobs[o];
    if (o < 6 || job.do !== "route" || d < 13) return;
    const deep = YDS(off.com[0] - this.losX);
    // Riding a receiver past five yards while the passer still has it.
    if (!this.facts.thrown && c >= 0 && c === this.inp.plan.passer && this.players[c].com[0] < this.losX && !this.escaping && deep > 5.5) {
      const own = Math.max(0, dot3(def.comVel, norm(sub(off.com, def.com))));
      const score = own * clamp((deep - 4.5) / 4, 0, 1.3);
      this.foul(this.aimAt?.who === o ? "Defensive holding" : "Illegal contact", d, score, o);
    }
    // A push-off: the receiver makes the contact, and it buys him the space.
    if (this.ball.mode === "air" && this.forward && c < 0 && o === this.tracker) {
      const his = dot3(off.comVel, norm(sub(def.com, off.com)));
      const mans = dot3(def.comVel, norm(sub(off.com, def.com)));
      if (his > mans + 1) this.foul("Offensive pass interference", o, his - Math.max(0, mans), d);
    }
  }

  // ---------- offense ----------
  protected offense(i: number, me: PlayerBody): Intent {
    if (this.whistleAt >= 0) return this.relax(i, me);
    if (me.down) return { vel: [0, 0], rise: true };
    if (!this.snapDone && this.since < 0) return this.stance(i);
    if (this.ball.mode === "loose") return this.scramble(me);
    const c = this.carrier;
    // The arm comes on through after the ball has gone, and only then does he think about anything else.
    if (i === this.facts.passer && this.throwing && this.t < this.throwing.gone + FOLLOW) return this.followThrough(me);
    if (c >= 11) return this.hunt(i, me, c); // turnover: everybody tackles
    if (c === i) return this.withBall(i, me);
    if (this.ball.mode === "air" && this.forward) return this.airOff(i, me);
    if (this.ball.mode === "air" && !this.forward && this.snapDone && this.lateralTo === i) return this.fetch(me);
    const past = c >= 0 && (this.carryStart !== null || this.facts.thrown) && this.players[c].com[0] > this.losX + 1;
    if (past && this.jobs[i].do !== "carry") return this.escort(i, me, c);
    return this.job(i, me, this.jobs[i]);
  }

  /** He goes too soon, sees nobody else has, and stops. */
  protected jumps(i: number): Intent | null {
    if (this.inp.flinch !== i) return null;
    const u = this.since + 0.5;
    if (u < 0) return null;
    if (u > 0.34 && this.whistleAt < 0) {
      this.log("flag", i, i);
      this.finish("dead", [this.losX, 0, this.inp.ballY * YARD]);
    }
    const dir = i < 11 ? 1 : -1;
    if (this.inp.still) return { vel: [0, 0], face: atan2(dir, 0), arms: "ready" };
    return { vel: [dir * (u < 0.42 ? 3.6 : 0.2), 0], face: atan2(dir, 0), crouch: u < 0.42 ? 0.7 : 0.25, lean: u < 0.42 ? 0.3 : 0, arms: "ready" };
  }
  protected stance(i: number): Intent {
    const early = this.jumps(i);
    if (early) return early;
    const p = i < 11 ? this.inp.plan.players[i] : null;
    if (p?.motion) {
      const pts = p.motion.path.map((x) => this.at(x));
      const fast = motionSpeed(p.motion) * YARD;
      const go = this.pre - motionTime(p.motion, p.at).start - 0.25;
      if (this.t >= go && this.leg[i] < pts.length) {
        const it = this.follow(i, pts, fast, 0.6);
        if (it) return { ...it, arms: "run" };
      }
      return { vel: [0, 0], face: atan2(1, 0), crouch: 0.2, arms: "stance" };
    }
    const line = i >= 1 && i <= 5;
    if (line) return this.threePoint(this.players[i], 1);
    return { vel: [0, 0], face: atan2(1, 0), crouch: i === 0 && this.inp.plan.players[0].at.y > -3 ? 0.55 : 0.3, arms: "stance" };
  }
  /** Down in a stance with a hand on the grass. */
  protected threePoint(me: PlayerBody, dir: 1 | -1): Intent {
    const down: V3 = [me.com[0] + dir * 0.52, 0.12, me.com[2] + dir * 0.12];
    return { vel: [0, 0], face: atan2(dir, 0), crouch: 1, lean: 0.42, arms: "stance", handR: down };
  }

  protected job(i: number, me: PlayerBody, job: OffJob): Intent {
    switch (job.do) {
      case "pass": return this.dropBack(i, me, job.depth);
      case "route": return this.route(i, me, job);
      case "carry":
      case "fake": {
        // Get to the mesh and be ready for the ball.
        const waiting = this.inp.plan.exchanges.find((e, n) => !this.exchDone[n] && (e.to === i || e.from === i));
        const pts = job.pts.map((p) => this.at(p));
        // Two men meeting on the run: once it is time, he goes to the ball and not to a spot on the grass.
        if (waiting && waiting.to === i && waiting.kind === "handoff" && waiting.from !== this.inp.plan.snapTo && this.carrier === waiting.from) {
          const giver = this.players[waiting.from];
          const gap = xz(giver.com, me.com);
          if (gap < 8 && gap > 0.5 && this.since > waiting.at - 0.5) {
            const soon = clamp(gap / 7, 0.05, 0.6);
            // He goes past on the deep side, shoulder to shoulder, not through him.
            const to = sub(add(add(giver.com, scale(giver.comVel, soon)), [-0.45, 0, 0]), me.com);
            const l = Math.max(0.1, len(flat(to)));
            const pace = Math.min(me.topSpeed * 0.86, 2.4 + gap * 3);
            return { vel: [(to[0] / l) * pace, (to[2] / l) * pace], arms: "ready" };
          }
        }
        const slow = waiting && waiting.to === i && waiting.kind !== "pitch" ? 0.84 : waiting ? 0.8 : 1;
        // To meet a man already running he leaves in time to get there; from the quarterback he can wait for the fake to sell.
        const ahead = waiting && waiting.from !== this.inp.plan.snapTo && pts[0] ? clamp(xz(me.com, pts[0]) / 5, 0.55, 1.3) : 0.55;
        const draw = waiting && waiting.to === i && waiting.at > 0.8 && this.since < waiting.at - ahead;
        if (draw) return { vel: [0, 0], face: atan2(1, 0), arms: "ready", crouch: 0.2 };
        const it = this.follow(i, pts, me.topSpeed * slow, 0.62);
        if (it) return { ...it, arms: waiting ? "ready" : "run" };
        const next = this.inp.plan.players[i].next;
        if (job.do === "fake" && next && !waiting) {
          this.jobs[i] = next;
          this.leg[i] = 0;
        }
        return { vel: [0, 0], arms: "ready" };
      }
      default: return this.block(i, me, job);
    }
  }

  /** Coming off the ball and through the break. */
  protected route(i: number, me: PlayerBody, job: Extract<OffJob, { do: "route" }>): Intent {
    const wait = job.delay ?? 0;
    if (this.since < wait) {
      // A back checks for a free rusher before he goes.
      const threat = this.freeRusher(me, 5);
      if (threat >= 0) return this.meet2(i, me, threat, false);
      return { vel: [0, 0], face: atan2(1, 0), arms: "ready", crouch: 0.3 };
    }
    // The passer is out of the pocket. Nobody leaves his route in the middle of it; once it is run, he goes on if he is running free deep, and comes back to help if he is not.
    if (this.outside && !this.drilled.has(i) && !this.facts.thrown && !this.escaping && job.role !== "screen" && this.leg[i] >= job.pts.length && this.t > this.outAt + 0.25 + 0.4 * (1 - this.q(i, "awr")) && !this.runningFree(i, me)) return this.comeBack(i, me);
    if (job.chip) {
      if (this.since < 0.8) {
        const t = this.nearest(me.com, 11, 22, (d) => this.inp.def.players[d - 11].job.do !== "rush" || this.players[d].com[0] > this.losX + 1.5);
        if (t >= 0 && xz(this.players[t].com, me.com) < 5.2) return this.meet2(i, me, t, false);
      } else {
        const l = this.latchOf(i);
        if (l) this.unlatch(l, 3);
      }
    }
    const off = this.offTheLine(i, me);
    if (off) return off;
    const sharp = this.sharpness(i);
    const pts = this.road(job.pts);
    const top = me.topSpeed * this.gait(i, job, this.leg[i], pts.length);
    const it = this.follow(i, pts, top, clamp(1 - (1 - sharp) * this.fx(i, "cutLoss"), 0, 0.97));
    if (it) return this.around(i, it);
    const qb = this.players[this.inp.plan.passer ?? 0].com;
    const look = atan2(qb[0] - me.com[0], qb[2] - me.com[2]);
    if (job.sit || this.since > 6.5) {
      // Settle in the open grass, facing the ball: a man who reads it well finds the hole in the zone and stops in it.
      if (this.since > 1.6 && this.reads(i) > 0.42 && !this.steered(i)) {
        const known = this.pocketed.get(i);
        if (!known || this.t - known.at > 0.34) this.pocketed.set(i, { at: this.t, to: softSpot(me, qb, this.players.filter((o) => o.id >= 11 && !o.down && xz(o.com, me.com) < 12), this.losX, FIELD_W) });
        const to = this.pocketed.get(i)!.to;
        if (to) return this.toward(me, to, 2.2 + 2.6 * this.reads(i), { face: look, arms: "ready" }, 0.4);
      }
      const near = this.nearest(me.com, 11, 22);
      const away = near >= 0 && xz(this.players[near].com, me.com) < 4 ? norm(flat(sub(me.com, this.players[near].com))) : null;
      const drift = this.since > 3.4 && away ? 3.2 : 0.8;
      return { vel: away ? [away[0] * drift * 0.4 - (this.since > 4 ? 0.8 : 0), clampZ(me, away[2] * drift)] : [0, 0], face: look, arms: "ready" };
    }
    // Keep going the way the route was going; bend upfield at the sideline.
    const a = pts[pts.length - 2] ?? me.com;
    const b = pts[pts.length - 1];
    const d = norm(flat(sub(b, a)), [1, 0, 0]);
    const edge = d[2] > 0 ? FIELD_W - me.com[2] : me.com[2];
    const flatten = Math.abs(d[2]) > 0.25 && edge < 3.2;
    if (flatten && Math.abs(d[0]) < 0.5) return { vel: [this.since > 2.6 ? -1.2 : 0.6, 0], face: look, arms: "ready" };
    const end = me.com[0] > (10 + 100 + 8) * YARD;
    if (end) return { vel: [0, d[2] >= 0 ? 2 : -2], face: look };
    return this.around(i, { vel: [flatten ? top : d[0] * top, flatten ? 0 : d[2] * top] });
  }

  protected pocketed = new Map<number, { at: number; to: V3 | null }>();
  /** A man in his face at the snap: each receiver has his own way past him. */
  protected offTheLine(i: number, me: PlayerBody): Intent | null {
    if (i < 6 || this.inp.special || this.since > 0.7) return null;
    let r = this.releases.get(i);
    if (r === undefined) {
      if (this.since > 0.2) return null;
      const d = this.nearest(me.com, 11, 22);
      const job = d >= 11 ? this.inp.def.players[d - 11].job : null;
      const pressed = job?.do === "man" && !!job.press && xz(this.players[d].com, me.com) < 2.2;
      const pick = (this.inp.seed + this.pl[i].num * 7) % 4;
      r = pressed ? (["justgo", "footfire", "hopstep", "changeup"] as const)[pick] : null;
      this.releases.set(i, r);
      if (r) {
        const ok = this.rand() < clamp(0.2 + 0.5 * this.q(i, "rte") + 0.2 * me.build.agility - 0.55 * this.q(d, "mcv"), 0.04, 0.7);
        this.note(r, i, d, ok);
        if (ok) this.sold.set(d, { until: this.t + 0.24, vel: [0.8, 0] });
      }
    }
    if (!r || r === "justgo") return null;
    const u = this.since, way = this.pl[i].num % 2 ? 1 : -1;
    if (r === "footfire" && u < 0.24) return { vel: [1.4, (this.t * 9) % 1 < 0.5 ? 1.2 : -1.2], face: atan2(1, 0), crouch: 0.35, arms: "run" };
    if (r === "hopstep" && u < 0.22) return { vel: [2.4, way * 4], face: atan2(1, 0), crouch: 0.3, arms: "run" };
    if (r === "changeup" && u < 0.32) return { vel: [me.topSpeed * 0.5, 0], arms: "run" };
    return null;
  }
  protected releases = new Map<number, "justgo" | "footfire" | "hopstep" | "changeup" | null>();
  /** Share of his top speed he runs this part of the route at. An easy stem hides the break; a hard one gets there sooner. */
  protected gait(i: number, job: Extract<OffJob, { do: "route" }>, leg: number, legs: number): number {
    const usual = 0.93 + 0.05 * this.q(i, "rte");
    const stem = leg < legs - 1;
    return job.stem === "easy" ? (stem ? usual - 0.24 : Math.min(1, usual + 0.05)) : job.stem === "hard" ? (stem ? Math.min(1, usual + 0.05) : usual - 0.02) : usual;
  }
  /** Where a receiver will be `t` seconds from now if he keeps running his route: the same run, stepped ahead as a point. */
  protected ahead(i: number, t: number): V3 {
    const c = this.futures[i];
    const path = c && c.at === this.step ? c.path : this.future(i);
    const f = Math.min(path.length - 1.001, Math.max(0, t * 30));
    const n = Math.floor(f);
    const u = f - n;
    return [mix(path[n][0], path[n + 1][0], u), 0, mix(path[n][2], path[n + 1][2], u)];
  }
  protected future(i: number): V3[] {
    const me = this.players[i];
    const job = this.jobs[i];
    const isRoute = job.do === "route" || job.do === "carry" || job.do === "fake";
    const pts = isRoute ? this.road(job.pts) : [];
    const sits = job.do === "route" ? job.sit : true;
    let leg = this.leg[i];
    const most = (l: number) => me.topSpeed * (job.do === "route" ? this.gait(i, job, l, pts.length) : 0.8);
    let top = most(leg);
    const sharp = clamp(1 - (1 - this.sharpness(i)) * this.fx(i, "cutLoss"), 0, 0.97);
    const wait = job.do === "route" ? Math.max(job.delay ?? 0, job.chip ? 0.8 : 0) - this.since : 0;
    const legs = (5.5 + 3 * me.build.agility) * me.wind * me.surface;
    let p = flat(me.com);
    let v = flat(me.comVel);
    const h = 1 / 30;
    const path: V3[] = [p];
    for (let n = 0; n < 105; n++) {
      let want: V3 = isRoute ? [0, 0, 0] : v;
      if (n * h >= wait && isRoute) {
        while (leg < pts.length) {
          const d = sub(pts[leg], p);
          const l = len(d);
          const next = pts[leg + 1];
          if (l > (next ? 0.55 : 0.7) && !(l < 2 && d[0] * v[0] + d[2] * v[2] < 0)) {
            let sp = top;
            if (next) {
              const e = sub(next, pts[leg]);
              const c = (d[0] * e[0] + d[2] * e[2]) / Math.max(1e-6, l * len(e));
              const corner = top * clamp(sharp + (1 - sharp) * c, 0.28, 1);
              sp = Math.min(top, Math.sqrt(corner * corner + 9 * Math.max(0, l - 0.5)));
            }
            want = scale(d, sp / l);
            break;
          }
          leg++;
          top = most(leg);
        }
        const hole = this.pocketed.get(i)?.to;
        if (leg >= pts.length && sits && hole) { const d = sub(hole, p), l = len(d); if (l > 0.3) want = scale(d, Math.min(2.2 + 2.6 * this.reads(i), l / 0.4) / l); }
        if (leg >= pts.length && !sits) {
          const a = pts[pts.length - 2] ?? flat(me.com);
          const d = norm(sub(pts[pts.length - 1], a), [1, 0, 0]);
          const edge = d[2] > 0 ? FIELD_W - p[2] : p[2];
          want = Math.abs(d[2]) > 0.25 && edge < 3.2 ? (Math.abs(d[0]) < 0.5 ? [0, 0, 0] : [top, 0, 0]) : scale(d, top);
        }
      }
      let a = scale(sub(want, v), 1 / 0.12);
      const sp = len(v);
      const al = len(a);
      const along = sp > 0.5 ? (a[0] * v[0] + a[2] * v[2]) / sp : al;
      const lim = along > 0 ? legs * clamp(1.15 - sp / me.topSpeed, 0.1, 1) : 8.5 * me.surface;
      if (al > lim) a = scale(a, lim / al);
      v = add(v, scale(a, h));
      p = add(p, scale(v, h));
      path.push(p);
    }
    this.futures[i] = { at: this.step, path };
    return path;
  }
  protected futures: Array<{ at: number; path: V3[] } | undefined> = [];
  protected sharpness(i: number) {
    const job = this.jobs[i];
    const sold = job.do === "route" ? (job.stem === "easy" ? 0.1 : job.stem === "hard" ? -0.08 : 0) : 0;
    return clamp(sold + 0.42 + 0.3 * this.q(i, "rte") + 0.1 * this.q(i, "agi"), 0, 0.95);
  }

  protected nearest(p: V3, from: number, to: number, skip?: (i: number) => boolean): number {
    let best = -1;
    let d = Infinity;
    for (let i = from; i < to; i++) {
      if (this.players[i].down || skip?.(i)) continue;
      const g = xz(this.players[i].com, p);
      if (g < d) {
        d = g;
        best = i;
      }
    }
    return best;
  }
  protected freeRusher(near: PlayerBody, within: number): number {
    const q = this.players[this.inp.plan.passer ?? 0].com;
    return this.nearest(near.com, 11, 22, (i) => this.heldBy(i).length > 0 || xz(this.players[i].com, q) > within + 1.5 || this.players[i].com[0] > this.losX + 2.2 || this.inp.def.players[i - 11].job.do !== "rush");
  }

  // ---------- blocking ----------
  /** Who is pushing the man with the ball this instant, and how hard. */
  protected behind = new Map<number, { by: PlayerBody; on: PlayerBody; newtons: number; until: number }>();
  /** Up against the runner's back with both hands, legs going. It is one more man's weight in the pile, and it moves it. */
  protected push(i: number, me: PlayerBody): Intent {
    const c = this.carrier >= 0 && this.carrier < 11 ? this.carrier : 0, him = this.players[c];
    if (him.down || this.whistleAt >= 0) return { vel: [0, 0], arms: "ready" };
    const side = Math.sign(me.com[2] - him.com[2]) || (i % 2 ? 1 : -1);
    // Shoulder to shoulder with the other one, right behind him.
    const at: V3 = [him.com[0] - 0.5, 0, him.com[2] + side * 0.24], gap = xz(at, me.com), d = norm(flat(sub(at, me.com)), [1, 0, 0]);
    const near = xz(him.com, me.com) < 1.15 && me.com[0] < him.com[0] - 0.12, held = this.t > this.pre && c === this.carrier;
    if (near && held) this.behind.set(i, { by: me, on: him, newtons: (260 + 340 * me.build.strength) * this.fx(i, "push"), until: this.t + 0.07 });
    const vel: [number, number] = near ? [Math.max(2.6, him.comVel[0] + 1.5), d[2] * 1.5] : [d[0] * Math.min(me.topSpeed, 2.2 + gap * 5), d[2] * Math.min(me.topSpeed, 2.2 + gap * 5)];
    const back = (s: 1 | -1): V3 => [him.com[0] - 0.13, him.com[1] - 0.06, him.com[2] + s * 0.13];
    return near ? { vel, face: atan2(1, 0), crouch: 0.42, arms: "ready", handL: back(-1), handR: back(1), handVel: him.comVel } : { vel, face: atan2(1, 0), crouch: 0.25, arms: "ready" };
  }
  protected block(i: number, me: PlayerBody, job: Extract<OffJob, { do: "block" }>): Intent {
    if (job.shove) return this.push(i, me);
    const run = job.style !== "pass" && job.style !== "screen";
    if (job.style === "pull" || job.style === "lead" || job.style === "screen") {
      const wait = job.style === "screen" ? 0.95 : 0;
      if (this.since < wait) return this.protect(i, me);
      const l = this.latchOf(i);
      if (l && job.style === "screen") this.unlatch(l, 0.5);
      const path = [job.to!, ...(job.then ?? [])].map((p) => this.at(p));
      if (this.leg[i] < 1) {
        const it = this.follow(i, path, me.topSpeed * 0.92, 0.7);
        if (it && this.leg[i] < 1) return this.around(i, { ...it, arms: "ready" });
      }
      const t = this.nearest(add(path[path.length - 1], [0, 0, 0]), 11, 22, (d) => this.heldBy(d).length > 0 || xz(this.players[d].com, me.com) > 7 || this.players[d].com[0] < me.com[0] - 1.2);
      if (t >= 0) return this.meet2(i, me, t, true);
      const it = this.follow(i, path, me.topSpeed * 0.9, 0.7);
      return it ? this.around(i, { ...it, arms: "ready" }) : this.escortOr(i, me);
    }
    if (job.style === "stalk") return this.stalk(i, me);
    if (!run) return this.protect(i, me);
    // Run block: the man in his way first, then the next level.
    const latched = this.latchOf(i);
    if (latched) return this.drive(i, me, latched.on, true);
    const t = this.assignRun(i);
    if (t < 0) return this.escortOr(i, me);
    return this.meet2(i, me, t, true);
  }
  /** Every down lineman gets a man, nearest first. Whoever is left doubles for a beat, then climbs to a linebacker. */
  protected runAt = -1;
  /** Where the run is meant to hit. */
  protected hole: V3 = [0, 0, 0];
  protected assignRun(i: number): number {
    if (this.t - this.runAt > 0.2) {
      this.runAt = this.t;
      const mine: number[] = [];
      for (let b = 1; b < 11; b++) {
        const j = this.jobs[b];
        if (j.do === "block" && j.style === "run" && !this.players[b].down) mine.push(b);
      }
      for (const b of mine) this.mark[b] = this.latchOf(b)?.on ?? -1;
      const side = this.inp.plan.side;
      const usedD = new Set<number>(this.latches.filter((l) => l.by < 11).map((l) => l.on));
      const free = new Set(mine.filter((b) => this.mark[b] < 0 && this.t >= this.cool[b] - 0.2));
      const front = (d: number) => this.inp.def.players[d - 11].at.y < 2.6;
      const pass = (want: (d: number) => boolean, far: number) => {
        const pairs: Array<[number, number, number]> = [];
        for (const b of free) for (let d = 11; d < 22; d++) {
          const o = this.players[d];
          if (o.down || usedD.has(d) || !want(d)) continue;
          const dx = o.com[0] - this.players[b].com[0];
          const dz = o.com[2] - this.players[b].com[2];
          if (dx < -0.7 || Math.abs(dz) > far || dx > 8) continue;
          // Easier to reach a man on the side he is already stepping to.
          pairs.push([b, d, Math.abs(dz - side * 0.35) + 0.35 * dx]);
        }
        pairs.sort((x, y) => x[2] - y[2] || x[0] - y[0] || x[1] - y[1]);
        for (const [b, d] of pairs) {
          if (!free.has(b) || usedD.has(d)) continue;
          free.delete(b);
          usedD.add(d);
          this.mark[b] = d;
        }
      };
      pass(front, 3.2);
      if (this.since < 0.6) {
        for (const b of [...free]) {
          const d = this.nearest(this.players[b].com, 11, 22, (x) => !front(x) || this.heldBy(x).length > 1 || this.players[x].com[0] < this.players[b].com[0] - 0.5);
          if (d >= 0 && xz(this.players[d].com, this.players[b].com) < 1.9) {
            this.mark[b] = d;
            free.delete(b);
          }
        }
      }
      pass(() => true, 6);
    }
    return this.mark[i];
  }
  protected escortOr(i: number, me: PlayerBody): Intent {
    const c = this.carrier;
    if (c >= 0 && c !== i) return this.escort(i, me, c);
    return { vel: [1.5, 0], arms: "ready" };
  }
  /** Close on a defender with leverage between him and the ball, then lock on. */
  protected meet2(i: number, me: PlayerBody, t: number, run: boolean): Intent {
    const l = this.latchOf(i);
    if (l) return this.drive(i, me, l.on, run);
    const him = this.players[t];
    const d = flat(sub(him.com, me.com));
    const gap = len(d);
    const lead = clamp(gap / 6, 0, 0.7);
    const aim: V3 = [him.com[0] + him.comVel[0] * lead, 0, him.com[2] + him.comVel[2] * lead];
    // Giving away fifty pounds to a man at full speed, a back goes for his legs. Miss, and there is nobody left in the way.
    if (!run && i >= 6 && gap < 1.75 && gap > 0.95 && !this.noCut.has(i) && this.pl[t].weightLb - this.pl[i].weightLb > 38 && len(flat(him.comVel)) > 2.4) {
      this.noCut.add(i);
      if (this.rand() < 0.2 + 0.25 * this.q(i, "awr")) {
        // Another man already has him up high: that is how knees go.
        const high = this.heldBy(t).find((x) => x.by !== i);
        if (high) this.foul("Chop block", i, this.t - high.since, t);
        this.cuts.push({ on: t, until: this.t + 0.95, note: this.note("cutblock", i, t) });
        return { vel: [(d[0] / gap) * me.topSpeed, (d[2] / gap) * me.topSpeed], face: atan2(d[0], d[2]), crouch: 0.9, lean: 0.5, dive: true, arms: "ready" };
      }
    }
    // He only sees the back of him: a hand on it is a flag. A man who knows better runs alongside until there is a chest to hit.
    if (i < 11 && this.carrier >= 0 && gap < 2 && !this.heldBy(t).length && this.players[this.carrier].com[0] > this.losX + 1) {
      const his = qRot(qAxis([0, 1, 0], him.yaw), [0, 0, 1]);
      if ((his[0] * d[0] + his[2] * d[2]) / Math.max(0.1, gap) > 0.62 && this.reads(i) > 0.4) return { vel: [him.comVel[0] * 0.96, him.comVel[2] * 0.96], face: atan2(d[0], d[2]), crouch: 0.25, arms: "run" };
    }
    this.engage(i, t, run);
    const chest = him.part(P.chest);
    const near = gap < 1.6;
    const it = this.toward(me, aim, gap > 2 ? me.topSpeed * 0.9 : 3.4, { face: atan2(d[0], d[2]), crouch: near ? 0.6 : 0.25, lean: near ? 0.15 : 0, arms: "ready" });
    if (near) this.handsOn(it, him, chest, norm(d));
    return gap > 2.4 ? this.around(i, it, t) : it;
  }
  protected handsOn(it: Intent, him: PlayerBody, chest: V3, go: V3) {
    const left: V3 = [go[2], 0, -go[0]];
    it.handL = add(chest, add(scale(left, 0.13), scale(go, -0.1)));
    it.handR = add(chest, add(scale(left, -0.13), scale(go, -0.1)));
    it.handVel = him.comVel;
  }
  /** Locked on: move him where the play needs him to go. */
  protected drive(i: number, me: PlayerBody, on: number, run: boolean): Intent {
    const him = this.players[on];
    const d = norm(flat(sub(him.com, me.com)), [1, 0, 0]);
    let v: V3;
    if (run) {
      // Turn him away from the ball carrier's lane while driving forward.
      const c = this.carrier >= 0 && this.carrier < 11 && this.players[this.carrier].com[0] > this.losX - 2.5 ? this.players[this.carrier].com : this.hole;
      const away = Math.sign(him.com[2] - c[2]) || (i % 2 ? 1 : -1);
      const close = clamp(1.6 - Math.abs(him.com[2] - c[2]) / 2.2, 0.15, 1);
      v = norm([0.7 * d[0] + 0.25, 0, 0.6 * d[2] + away * 0.75 * close]);
      v = scale(v, 3.4 + 2.6 * (0.6 * this.q(i, "rbk") + 0.4 * this.q(i, "str")));
    } else {
      const qb = this.players[this.inp.plan.passer ?? 0].com;
      // Stay between him and the passer and give ground slowly.
      const side = flat(sub(him.com, qb));
      const want = add(qb, scale(norm(side), Math.max(1.6, len(side) - 0.75)));
      v = scale(sub(want, flat(me.com)), 3.5);
      const l = len(v);
      const wall = this.inp.special === "fg" || this.inp.special === "pat" ? 1 : 0, cap = 3.4 + 1.6 * this.q(i, "pbk") + 0.9 * wall;
      if (l > cap) v = scale(v, cap / l);
      v = add(v, scale(d, 1.2 + 1.3 * this.q(i, "pbk") + 1.1 * wall));
    }
    const it: Intent = { vel: [v[0], v[2]], face: atan2(d[0], d[2]), crouch: 0.6 + 0.15 * this.q(i, "str"), lean: 0.16, arms: "ready" };
    this.handsOn(it, him, him.part(P.chest), d);
    const l = this.latchOf(i);
    if (l && run && l.finish === undefined && this.t - l.since > 0.3) {
      // Once a block, when he feels he has him: run his feet and bury him. If the man keeps his, the blocker is the one leaning.
      const edge2 = 0.6 * this.q(i, "rbk") + 0.4 * this.q(i, "str") - 0.5 * this.q(on, "str") - 0.3 * this.q(on, "tak") + clamp((this.pl[i].weightLb - this.pl[on].weightLb) / 260, -0.25, 0.35);
      l.finish = this.rand() < clamp(0.04 + 0.42 * edge2, 0.015, 0.4) ? this.t + 0.55 : 0;
      if (l.finish) {
        l.note = this.note("pancakeblock", i, on);
        // The better he has him, the worse the other man's feet are when it comes.
        him.shock += 0.6 + 0.6 * this.rand();
        l.bury = this.rand() < 0.16 + 0.6 * clamp(edge2, 0, 0.7);
      }
    }
    if (l?.finish) {
      if (this.t < l.finish) {
        it.vel = [d[0] * (4.6 + 1.6 * me.build.strength), d[2] * (4.6 + 1.6 * me.build.strength)];
        it.lean = 0.42;
        it.crouch = 0.45;
        if (l.bury && this.t > l.finish - 0.3) {
          // He has his feet stopped and his hands under the pads: up and over.
          l.bury = false;
          him.shock += 3.4;
          this.shove = { by: me, on: him, dir: norm([d[0], 0.35, d[2]]), newtons: 1500 + 700 * me.build.strength, until: this.t + 0.11 };
        } else if (!this.shove || this.t > this.shove.until) this.shove = { by: me, on: him, dir: norm([d[0], 0.12, d[2]]), newtons: 360 + 420 * me.build.strength, until: this.t + 0.02 };
      } else { l.finish = 0; l.work += 0.4; }
    }
    return it;
  }
  protected protect(i: number, me: PlayerBody): Intent {
    const l = this.latchOf(i);
    if (l) return this.drive(i, me, l.on, false);
    const qb = this.players[this.inp.plan.passer ?? 0].com;
    const mine = this.assign(i);
    const slot = i <= 5 ? this.at({ x: this.inp.plan.players[i].at.x * 1.12 + (this.inp.plan.slide ?? 0) * 0.6, y: i === 1 || i === 5 ? -2.7 : -1.7 }) : this.at({ x: this.inp.plan.players[i].at.x * 0.8, y: -3.4 });
    if (mine < 0) {
      // Nobody of his own: look for work.
      const help = this.nearest(me.com, 11, 22, (d) => this.inp.def.players[d - 11].job.do !== "rush" || xz(this.players[d].com, me.com) > 3.2);
      if (help >= 0 && this.heldBy(help).length < 2) return this.meet2(i, me, help, false);
      return this.toward(me, slot, 2.6, { face: atan2(1, 0), crouch: 0.5, arms: "ready" }, 0.3);
    }
    const him = this.players[mine];
    const gap = xz(him.com, me.com);
    // In front of a place kick the wall stands: nobody gives ground.
    if (gap < (this.inp.special === "fg" || this.inp.special === "pat" ? 2.6 : 1.5)) return this.meet2(i, me, mine, false);
    // Set to the spot he has to come through.
    const vec = flat(sub(him.com, qb));
    const spot = add(flat(qb), scale(norm(vec), Math.max(2, Math.min(len(vec) - 0.9, 3.9))));
    const target: V3 = him.com[0] > this.losX + 1.5 ? slot : [Math.max(spot[0], slot[0] - 1.6), 0, mix(slot[2], spot[2], 0.8)];
    return this.toward(me, target, 3.4 + 1.6 * this.q(i, "agi"), { face: atan2(him.com[0] - me.com[0], him.com[2] - me.com[2]), crouch: 0.55, arms: "ready" }, 0.18);
  }
  /** Who each protector takes: line inside out, then the back on whoever is left. Refreshed as stunts and blitzes show. */
  protected assignAt = -1;
  protected assign(i: number): number {
    if (this.t - this.assignAt > 0.13) {
      this.assignAt = this.t;
      const line = [3, 2, 4, 1, 5];
      const extra: number[] = [];
      for (let k = 6; k < 11; k++) if (this.jobs[k].do === "block") extra.push(k);
      const rush: number[] = [];
      for (let d = 11; d < 22; d++) if (!this.players[d].down && this.inp.def.players[d - 11].job.do === "rush" && this.players[d].com[0] < this.losX + 5) rush.push(d);
      for (const b of [...line, ...extra]) this.mark[b] = this.latchOf(b)?.on ?? -1;
      const free = [...line, ...extra].filter((b) => this.mark[b] < 0 && !this.players[b].down && this.t >= this.cool[b]);
      const open = rush.filter((d) => !this.latches.some((l) => l.on === d));
      const turned = this.inp.plan.slide ?? 0;
      const pairs: Array<[number, number, number]> = [];
      for (const b of free) for (const d of open) pairs.push([b, d, Math.abs(this.players[b].com[2] + (b < 6 ? turned * 1.1 : 0) - this.players[d].com[2]) + 0.3 * xz(this.players[b].com, this.players[d].com) + (b > 5 && !this.inp.special ? 1.5 + (turned * (this.players[d].com[2] - this.inp.ballY * YARD) > 0 ? 2 : 0) : 0)]);
      pairs.sort((x, y) => x[2] - y[2] || x[0] - y[0] || x[1] - y[1]);
      const usedB = new Set<number>();
      const usedD = new Set<number>();
      for (const [b, d, cost] of pairs) {
        if (usedB.has(b) || usedD.has(d) || cost > 6) continue;
        usedB.add(b);
        usedD.add(d);
        this.mark[b] = d;
      }
    }
    return this.mark[i];
  }
  protected stalk(i: number, me: PlayerBody): Intent {
    const l = this.latchOf(i);
    if (l) return this.drive(i, me, l.on, true);
    const t = this.nearest(me.com, 11, 22, (d) => this.heldBy(d).length > 0);
    if (t < 0) return { vel: [0, 0] };
    const gap = xz(this.players[t].com, me.com);
    if (gap < 1.7) return this.meet2(i, me, t, true);
    return this.toward(me, this.players[t].com, gap > 4 ? me.topSpeed * 0.7 : 2.6, { arms: "ready" });
  }
  /** Who each escort has. Shared out by who can cut off whom, the man most likely to make the tackle first. */
  protected claims = new Map<number, number>();
  protected claimedAt = -1;
  protected convoy(c: number) {
    if (this.t - this.claimedAt < 0.16) return;
    this.claimedAt = this.t;
    this.claims.clear();
    const ball = this.players[c];
    const dir = this.dirOf(c);
    const [own, foe] = c < 11 ? [0, 11] : [11, 0];
    const free: number[] = [];
    for (let k = own; k < own + 11; k++) {
      const p = this.players[k];
      // Behind the ball he is only another pair of legs.
      if (k !== c && !p.down && !this.latchOf(k) && k !== this.facts.passer && (p.com[0] - ball.com[0]) * dir > -1.5 && xz(p.com, ball.com) < 9) free.push(k);
    }
    const threats: Array<[number, number]> = [];
    for (let d = foe; d < foe + 11; d++) {
      const p = this.players[d];
      const ahead = (p.com[0] - ball.com[0]) * dir;
      if (p.down || this.heldBy(d).length || ahead < -1 || ahead > 22) continue;
      threats.push([d, xz(p.com, ball.com) / Math.max(3, p.topSpeed)]);
    }
    threats.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const [d] of threats) {
      const p = this.players[d];
      let best = -1;
      let cost = 9;
      for (const b of free) {
        const me = this.players[b];
        // He has to be able to get between them, not chase from the wrong side.
        const wrong = (me.com[0] - p.com[0]) * dir > 1.2 ? 6 : 0;
        const x = xz(me.com, p.com) + wrong;
        if (x < cost) { cost = x; best = b; }
      }
      if (best < 0) continue;
      free.splice(free.indexOf(best), 1);
      this.claims.set(best, d);
    }
    for (const b of free) this.claims.set(b, -1);
  }
  /** Out in front of (or beside) a runner, looking for someone to hit. */
  protected escort(i: number, me: PlayerBody, c: number): Intent {
    const l = this.latchOf(i);
    if (l) return this.drive(i, me, l.on, true);
    const ball = this.players[c];
    const dir = this.dirOf(c);
    const [from, to] = c < 11 ? [11, 22] : [0, 11];
    // Everybody out in front takes a different man. Whoever has nobody runs ahead of the ball, a lane to each side.
    // At the line it is still the play as drawn; sorting out who has whom is for the open field.
    const open = c >= 11 || !!this.inp.special || (ball.com[0] - this.losX) * dir > 5 || !!this.facts.caught;
    if (open) this.convoy(c);
    const given = open ? this.claims.get(i) : undefined;
    if (given !== undefined && given >= 0 && !this.players[given].down) return this.meet2(i, me, given, true);
    if (given === -1) {
      const rank = [...this.claims].filter(([, d]) => d === -1).findIndex(([b]) => b === i);
      const lane = (rank % 2 ? 1 : -1) * (1.6 + 1.3 * Math.floor(rank / 2));
      return this.around(i, this.toward(me, add(ball.com, [dir * (4.5 + 1.2 * rank), 0, clamp(lane, 2 - ball.com[2], FIELD_W - 2 - ball.com[2])]), me.topSpeed * 0.96));
    }
    const t = this.nearest(add(ball.com, [dir * 3, 0, 0]), from, to, (d) => this.heldBy(d).length > 0 || xz(this.players[d].com, me.com) > 9 || (this.players[d].com[0] - ball.com[0]) * dir < -1);
    if (t >= 0 && (this.players[t].com[0] - me.com[0]) * dir > -0.8) return this.meet2(i, me, t, true);
    return this.around(i, this.toward(me, add(ball.com, [dir * 6, 0, 0]), me.topSpeed * 0.85));
  }

  // ---------- the passer ----------
  protected dropBack(_i: number, me: PlayerBody, depth: number): Intent {
    // Before the snap reaches him, after he has let it go, or getting to his spot while a trick develops.
    if (this.facts.thrown || !this.snapDone || this.news.length < 2) return { vel: [0, 0], face: atan2(1, 0), arms: "ready" };
    return this.toward(me, [this.at({ x: 0, y: -depth })[0], 0, me.com[2]], me.topSpeed * 0.6, { face: atan2(1, 0), arms: "ready" }, 0.3);
  }

  protected withBall(i: number, me: PlayerBody): Intent {
    if (this.inp.special === "kneel" && i === 0) {
      if (this.since > 0.7) this.finish("tackle", me.com);
      return { vel: [-0.8, 0], crouch: 1, arms: "carry" };
    }
    if (this.inp.special === "spike" && i === 0) {
      if (this.since > 0.6) {
        this.ball.release([1.5, -12, 0], [0, 0, 6], "air");
        this.forward = true;
        this.thrownAt = this.t;
        this.facts.thrown = true;
        this.log("throw", 0, undefined, 12);
      }
      return { vel: [0, 0], arms: "cock" };
    }
    // A man who kept it from the snap: they see the run once he goes, without waiting for a handoff that never comes.
    if (i === this.inp.plan.snapTo && this.inp.plan.passer === null && !this.kept && this.since > 0.45 && this.jobs[i].do === "carry" && this.inp.plan.exchanges.every((x, n) => this.exchDone[n] || x.kind === "fake") && (Math.abs(me.comVel[2]) > 2.2 || me.comVel[0] > 1.2)) {
      this.kept = true;
      this.tell("run");
    }
    // Still has something to do with it?
    const e = this.inp.plan.exchanges.findIndex((x, n) => !this.exchDone[n] && x.from === i && !x.afterCatch);
    if (e >= 0) return this.exchange(i, me, e);
    if (this.inp.plan.passer === i && !this.facts.thrown && !this.escaping && this.facts.read !== "give") {
      if (me.com[0] < this.losX + 0.2) return this.passing(i, me);
      // Over the line there is no throwing it any more.
      return this.takeOff(i, me);
    }
    const lat = this.inp.plan.exchanges.findIndex((x, n) => !this.exchDone[n] && x.from === i && x.afterCatch);
    if (lat >= 0 && this.pendingCatch === null) {
      const x = this.inp.plan.exchanges[lat];
      const mate = this.players[x.to];
      const threat = this.nearest(me.com, 11, 22);
      const near = threat >= 0 && xz(this.players[threat].com, me.com) < 3;
      if (!mate.down && xz(mate.com, me.com) < 6 && mate.com[0] < me.com[0] - 0.2 && (near || this.t - this.pickT > x.at)) {
        this.exchDone[lat] = true;
        this.pitch(i, x.to);
      }
    }
    return this.carry(i, me);
  }

  protected exchange(i: number, me: PlayerBody, n: number): Intent {
    const e = this.inp.plan.exchanges[n];
    const to = this.players[e.to];
    const gap = xz(me.com, to.com);
    const job = this.jobs[i];
    const late = this.since - e.at;
    if (e.kind === "pitch" || e.kind === "lateral") {
      // He has to have it before he can give it away.
      const held = this.t - (this.hands[this.hands.length - 1]?.t ?? -9);
      if (e.read && late >= -0.35 && held > 0.28 && !this.decided) {
        const key = this.nearest(me.com, 11, 22, (d) => this.heldBy(d).length > 0 || this.players[d].com[0] < me.com[0] - 0.8);
        const his = key >= 0 ? this.players[key] : null;
        const close = his ? xz(his.com, me.com) : 9;
        // The end takes the pitch man: turn it up inside him. Nobody comes at all: same thing.
        const wide = this.nearest(to.com, 11, 22, (d) => this.heldBy(d).length > 0);
        const taken = wide >= 0 && xz(this.players[wide].com, to.com) < 3.4;
        if ((his && close < 5 && xz(his.com, to.com) < close - 0.4) || (late > 0.3 && taken)) {
          this.decided = true;
          this.exchDone[n] = true;
          this.facts.read = "keep";
          this.kept = true;
          this.jobs[i] = { do: "carry", pts: [this.spotOf(add(me.com, [3, 0, 0])), this.spotOf(add(me.com, [8, 0, 0.6 * this.inp.plan.side]))] };
          this.leg[i] = 0;
          this.note("keep", i, key >= 0 ? key : undefined, true);
          this.tell("run");
          return this.carry(i, me);
        }
        // He commits to the quarterback, and that is the moment to let it go.
        if (close > 2.6 && late < 0.45) {
          const on = "pts" in job ? this.follow(i, job.pts.map((p) => this.at(p)), me.topSpeed * 0.8, 0.6) : null;
          return on ? { ...on, arms: "ready" } : { vel: [1.6, 2.4 * this.inp.plan.side], arms: "ready" };
        }
        this.decided = true;
        this.facts.read = "give";
      }
      if (late >= 0 && held > 0.28 && gap < 9 && !to.down && to.com[0] < me.com[0] + 0.4) {
        this.exchDone[n] = true;
        this.pitch(i, e.to);
        this.moveOn(i);
      }
    } else if (e.read && late >= 0 && e.kind === "fake" && gap < 1.4 && !this.decided && this.readsGive(i, e.to, e.read)) {
      // He pulls nothing: the back really gets it, and the quarterback carries out the fake.
      this.decided = true;
      this.facts.read = "give";
      const got = this.jobs[e.to];
      this.jobs[e.to] = { do: "carry", pts: "pts" in got ? got.pts : [{ x: 0, y: 2 }] };
    } else if (late >= 0 && (e.kind === "fake" && this.facts.read !== "give" ? gap < 1.05 || xz(this.ball.pos, to.com) < 1.0 : xz(this.ball.pos, to.part(P.pelvis)) < 0.88)) {
      // The ball changes hands when it is at the runner's belt, not before.
      this.exchDone[n] = true;
      if (e.kind === "fake" && this.facts.read !== "give") {
        if (e.read && this.inp.plan.passer === null) {
          this.facts.read = "keep";
          this.note("keep", i, e.to, true);
        }
        this.log("fake", e.to, i);
        this.tell("fake");
        for (let d = 11; d < 22; d++) {
          // Bigger bites from men who are slower to read it.
          const deep = this.inp.def.players[d - 11].job;
          const fooled = this.falls(d, "run");
          // The deep man is the last to believe a fake: behind him there is nobody.
          if (fooled && !(((deep.do === "zone" && deep.deep) || this.last(d)) && this.rand() < 0.78)) this.bite[d] = this.t + 0.45 + 0.75 * (1 - this.q(d, "awr"));
        }
        const nx = this.inp.plan.players[e.to].next;
        if (nx) {
          this.jobs[e.to] = nx;
          this.leg[e.to] = 0;
        }
      } else {
        this.ball.give(to, true);
        this.log("handoff", e.to, i);
        if (e.read) this.jobs[i] = { do: "fake", pts: "pts" in job ? job.pts : [{ x: this.inp.plan.side * -4, y: -6 }] };
        this.tell("run");
        // A draw: they have been rushing and dropping, and some of them go on doing it.
        if (this.draws) for (let d = 11; d < 22; d++) if (this.falls(d, "pass") && this.rand() < 0.5) this.dupe[d] = this.t + 0.3 + 0.55 * (1 - this.q(d, "awr"));
        this.surprise(e.to);
        this.facts.handoffTo = e.to;
        this.readyToThrow(e.to);
        this.begin(e.to);
        // He met it on the run, so the spot where he was to take it is behind him now.
        const got = this.jobs[e.to];
        if (i !== this.inp.plan.snapTo && got.do === "carry" && got.pts.length > 1) this.leg[e.to] = Math.max(this.leg[e.to], 1);
        if (!e.read) this.moveOn(i);
      }
    } else if (late > (this.inp.plan.trick ? 2 : 1.3)) {
      // Missed each other: he keeps it.
      this.exchDone[n] = true;
      this.facts.scramble = true;
      this.escaping = true;
    }
    const face = atan2(to.com[0] - me.com[0], to.com[2] - me.com[2]);
    const chest = to.part(P.chest);
    const near = gap < 1.5;
    if (job.do === "pass") {
      // Sell the pass first (draws), or run the fake on the way back.
      const spot = this.at({ x: (this.inp.plan.players[i].at.x + (YDS(to.com[2]) - this.inp.ballY)) / 2, y: Math.min(this.inp.plan.players[i].at.y, -3.2) });
      const it = this.toward(me, e.at > 0.8 ? this.at({ x: 0, y: -5.4 }) : spot, 3.4, { face, arms: "ready" }, 0.3);
      if (near) it.handR = add(chest, [0, -0.25, 0]);
      return it;
    }
    const pts = "pts" in job ? job.pts.map((p) => this.at(p)) : [];
    // He waits at the mesh until the fake is made. A runner slows to put it in the next man's belly.
    const meshing = e.kind === "fake" && i === this.inp.plan.snapTo && late < 0.6;
    const easing = e.kind === "handoff" && i !== this.inp.plan.snapTo && gap < 2.4 && late > -0.15;
    const running = pts.length > 1 && !meshing ? this.follow(i, pts, me.topSpeed * (easing ? 0.45 : 0.8), 0.6) : null;
    const it = running ? { ...running, face: near ? face : undefined, arms: "carry" as const } : pts[0] && !meshing ? this.toward(me, pts[pts.length - 1], 4.2, { face, arms: "ready" }, 0.22) : ({ vel: [0, 0], face, arms: "ready" } as Intent);
    if (near) it.handR = add(chest, [0, -0.25, 0]);
    it.handVel = to.comVel;
    return it;
  }
  /** An option has been read; there is no second look. */
  protected decided = false;
  protected crashLine = 0.9;
  protected spotOf(v: V3): Pt {
    return { x: YDS(v[2]) - this.inp.ballY, y: YDS(v[0]) - 10 - this.inp.los };
  }
  /** The quarterback's eyes at the mesh: is the man he is reading out of the way of the run? */
  protected readsGive(i: number, back: number, key: "end" | "box" | "pitch"): boolean {
    const me = this.players[i];
    let give: boolean;
    if (key === "end") {
      // The end nobody blocks, on the side the quarterback would run to.
      const job = this.inp.plan.players[i].job;
      const s = "pts" in job ? Math.sign(job.pts[job.pts.length - 1].x) || 1 : 1;
      const edge: V3 = [this.losX, 0, me.com[2] + s * 3.4];
      const end = this.nearest(edge, 11, 22, (d) => this.heldBy(d).length > 0 || (this.players[d].com[2] - me.com[2]) * s < 0.3);
      const him = end >= 0 ? this.players[end] : null;
      // Crashing down on the back opens the edge behind him. Sitting there square takes the keep away.
      const crash = him ? -him.comVel[2] * s + Math.max(0, 1.2 - (him.com[0] - this.losX)) * 0.6 : 3;
      give = !!him && crash < this.crashLine && (him.com[2] - me.com[2]) * s < 7;
    } else {
      let box = 0;
      for (let d = 11; d < 22; d++) {
        const p = this.players[d];
        const wide = Math.abs(p.com[2] - this.players[back].com[2]);
        if (p.down || wide > 5.2 || p.com[0] > this.losX + 6.5) continue;
        box++;
      }
      const first = this.inp.plan.reads[0];
      give = box <= 5 || (box === 6 && (first === undefined || this.openness(me.com, first).sep < 2.2));
    }
    // He is not always right.
    return this.rand() < 0.24 * (1 - this.reads(i)) ? !give : give;
  }
  /** What a man does once the ball has left him. */
  protected moveOn(i: number) {
    const next = this.inp.plan.players[i]?.next;
    if (next && this.inp.plan.exchanges.every((e, n) => this.exchDone[n] || e.to !== i)) {
      this.jobs[i] = next;
      this.leg[i] = 0;
    } else if (next) {
      this.jobs[i] = next;
      this.leg[i] = 0;
    }
  }
  /** A man who takes an exchange and is meant to throw (or pitch) next. */
  protected readyToThrow(i: number) {
    const next = this.inp.plan.players[i].next;
    if (this.inp.plan.passer === i && next?.do === "pass" && !this.facts.thrown) this.jobs[i] = next;
  }
  protected pitch(from: number, to: number) {
    // The closer his man, the softer the toss.
    const gap = xz(this.players[from].com, this.players[to].com);
    const { vel } = aimThrow(this.ball.pos, (t) => {
      const a = this.ahead(to, t);
      return [a[0], 1.2, a[2]];
    }, clamp(5 + gap * 1.1, 6.5, 10.5), this.ball.wind);
    const err = 0.35 * (1.1 - this.q(from, "awr")) * clamp(gap / 6, 0.5, 1);
    this.ball.release(add(vel, [this.noise() * err, this.noise() * err * 0.6, this.noise() * err]), [0, 0, -14], "air");
    this.forward = false;
    this.lateralTo = to;
    this.tries[from] = this.t + 0.4;
    this.thrownAt = this.t;
    this.log("pitch", to, from);
    this.tell("run");
    this.surprise(to);
  }
  protected fetch(me: PlayerBody): Intent {
    const m = this.meet(me);
    return m ? track(me, m.at, m.t, this.w.vel(this.ball.body)) : { vel: [0, 0], arms: "ready" };
  }

  /** Pressure on the passer: distance to the nearest man who can reach him, unblocked men counting as closer. */
  protected heat(me: PlayerBody): { gap: number; who: number } {
    let gap = 9;
    let who = -1;
    for (let d = 11; d < 22; d++) {
      const p = this.players[d];
      if (p.down) continue;
      const g = xz(p.com, me.com) + (this.heldBy(d).length ? 1.3 : 0) + (p.com[0] > this.losX + 2 ? 2 : 0);
      if (g < gap) {
        gap = g;
        who = d;
      }
    }
    return { gap, who };
  }

  /** How open a receiver will be when the ball gets there, in yards. */
  protected openness(from: V3, r: number): { sep: number; at: V3; time: number; lane: number } {
    const me = this.players[r];
    const d0 = xz(from, me.com);
    let time = clamp(d0 / 19, 0.3, 2.2) + 0.12;
    let at = this.ahead(r, time);
    time = clamp(xz(from, at) / 19, 0.3, 2.4) + 0.12;
    at = this.ahead(r, time);
    let sep = 9;
    let lane = 9;
    const dir = norm(flat(sub(at, from)), [1, 0, 0]);
    const far = xz(from, at);
    for (let d = 11; d < 22; d++) {
      const p = this.players[d];
      if (p.down) continue;
      // The man covering him is moving too, and mostly the same way.
      const run = Math.min(1.7, time) * 0.88;
      const q: V3 = [p.com[0] + p.comVel[0] * run, 0, p.com[2] + p.comVel[2] * run];
      // He can also close while the ball is in the air, once he sees it go.
      const close = Math.max(0, time - this.delay[d] - 0.3) * 2.8;
      sep = Math.min(sep, YDS(xz(q, at) - close));
      const rel = flat(sub(q, from));
      const along = rel[0] * dir[0] + rel[2] * dir[2];
      if (along > 1.5 && along < far - 1) {
        // A ball lofted over his head is out of reach in the middle of its flight.
        const u = along / far;
        const height = 1.9 + far * 0.35 * u * (1 - u) * (far > 14 ? 1.4 : 0.6);
        if (height < 2.6) lane = Math.min(lane, Math.abs(-rel[0] * dir[2] + rel[2] * dir[0]));
      }
    }
    return { sep, at, time, lane };
  }

  /** Until when a rusher in his face keeps him from throwing. */
  protected rattled = -1;
  protected quarterbackChoice(i: number, me: PlayerBody, hot: boolean): QuarterbackOption | null {
    const awr = this.reads(i);
    const reads = this.inp.plan.reads;
    const options: QuarterbackOption[] = [];
    for (let readIndex = 0; readIndex < reads.length; readIndex++) {
      const who = reads[readIndex];
      const job = this.jobs[who];
      const eligible = job.do === "route" || (job.do === "block" && job.style === "screen");
      if (!eligible || this.players[who].down) continue;
      const o = this.openness(me.com, who);
      // On the move, a throw back across his body has to come from a special arm.
      const across = this.outside ? -(o.at[2] - me.com[2]) * this.outside : 0;
      if (across > 5 && this.q(i, "thp") + awr < 1.35) continue;
      let defender = 40;
      let help = 0;
      for (let d = 11; d < 22; d++) {
        const p = this.players[d];
        if (p.down) continue;
        const dist = xz(p.com, o.at);
        if (dist < 5) {
          defender = Math.max(defender, this.q(d, "mcv") * 100 * 0.6 + this.q(d, "zcv") * 100 * 0.4);
          help += clamp((5 - dist) / 5, 0, 1);
        }
      }
      const depth = YDS(xz(me.com, o.at));
      const lane = clamp(o.lane / 3, 0, 1);
      // Open is open: past a few yards of room, more of it does not make the throw better, but more distance makes it worse.
      const clear = Math.min(o.sep, 3.6);
      const catchChance = clamp(0.62 + clear * 0.07 - Math.max(0, depth - 7) * 0.014 + (this.q(who, "cat") - 0.5) * 0.45 + lane * 0.12, 0.12, 0.96);
      options.push({
        id: who,
        separation: clear,
        lane,
        catchChance,
        yardsAfterCatch: clamp(4 + clear * 0.9 + (this.q(who, "agi") - 0.5) * 8, 0, 20),
        depth,
        toGo: this.inp.toGo,
        toGoal: 100 - this.inp.los,
        receiver: this.q(who, "rte") * 100,
        defender,
        arm: this.q(i, "thp"),
        moving: clamp(len(flat(me.comVel)) / 7 + Math.max(0, across) * 0.05, 0, 1),
        pressure: hot ? 1 : 0,
        routeTiming: job.do === "route" ? clamp(job.pts.length ? 1 - xz(this.players[who].com, this.at(job.pts[0])) / 8 : 0.5, 0, 1) : 0.7,
        sideline: clamp(Math.abs(YDS(this.players[who].com[2] - FIELD_W / 2)) / 26, 0, 1),
        interception: clamp((1 - o.sep / 5) * 0.24 + help * 0.035 + (1 - lane) * 0.12, 0.02, 0.55),
        help,
        readIndex,
        screen: this.inp.plan.kind === "screen" || (job.do === "route" && job.role === "screen") || (job.do === "block" && job.style === "screen"),
        trick: !!this.inp.plan.trick,
        eligible: true,
      });
    }
    const choice = chooseQuarterback(options, {
      awareness: awr,
      clock: this.inp.game && (this.inp.game.quarter === 2 || this.inp.game.quarter >= 4) ? this.inp.game.clock : 900,
      score: this.inp.game?.lead ?? 0,
      fourth: this.inp.game?.down === 4,
      ...(this.inp.game ? { down: this.inp.game.down, protect: this.inp.game.quarter >= 4 && this.inp.game.lead > 0 && this.inp.game.clock < 420 } : {}),
      sidelineBias: awr > 0.65 ? 0.12 : 0.24,
      focusNoise: hot ? 0.18 : 0.1,
    });
    return choice ? options.find((o) => o.id === choice.id) ?? null : null;
  }
  protected get orders(): QbOrders {
    return this.inp.qb ?? this.inp.plan.qb ?? {};
  }
  /** Which side he has left the pocket on, still looking to throw. 0 while he is in it. */
  protected outside: -1 | 0 | 1 = 0;
  protected outAt = -1;
  protected itch: boolean | null = null;
  protected drilled = new Set<number>();
  protected pump: { at: number; who: number; sold: boolean } | null = null;
  /** When he next thinks about showing one. */
  protected pumpAt = -1;
  protected lane: { at: number; to: Lane } | null = null;
  /** Defenders who bought a pump fake: where they are going, and until when. */
  protected jumped = new Map<number, { until: number; to: V3; up: boolean }>();

  /** The defense as he sees it, measured from where he stands. */
  protected around22(me: PlayerBody, within: number): Man[] {
    const out: Man[] = [];
    for (let d = 11; d < 22; d++) {
      const p = this.players[d];
      if (p.down || xz(p.com, me.com) > within) continue;
      const job = this.inp.def.players[d - 11].job;
      out.push({
        x: p.com[0] - me.com[0], z: p.com[2] - me.com[2], vx: p.comVel[0], vz: p.comVel[2], speed: p.topSpeed, held: this.heldBy(d).length > 0,
        blind: job.do === "man" && p.comVel[0] > 2.5 && !this.inView(d, me.com),
      });
    }
    return out;
  }
  protected laneNow(me: PlayerBody): Lane {
    if (!this.lane || this.t - this.lane.at > 0.1) this.lane = { at: this.t, to: bestLane(me.topSpeed * 0.96, this.around22(me, 26), me.com[2] - 0.8, FIELD_W - 0.8 - me.com[2]) };
    return this.lane.to;
  }
  /** Tucks the ball away and runs. */
  protected takeOff(i: number, me: PlayerBody): Intent {
    this.escaping = true;
    this.facts.scramble = i === 0;
    this.pump = null;
    this.cockAt = -1;
    this.aimAt = null;
    this.note("scramble", i, undefined, true);
    this.begin(i);
    return this.carry(i, me);
  }
  /** Both hands on the ball, chest high, the way he is taught to carry it in a crowd. */
  protected twoHands(me: PlayerBody, it: Intent): Intent {
    const left = me.carries === "L";
    it.handL = add(me.hand(me.carries), scale(qRot(qAxis([0, 1, 0], me.yaw), [left ? -1 : 1, 0, 0.2]), 0.12));
    it.handVel = me.comVel;
    return it;
  }
  /** Shows the throw and keeps the ball. Whoever was watching has to decide whether he believes it. */
  protected pumping(i: number, me: PlayerBody): Intent {
    const p = this.pump!;
    const u = this.t - p.at;
    const r = this.players[p.who];
    const look = atan2(r.com[0] - me.com[0], r.com[2] - me.com[2]);
    if (u >= 0.24 && !p.sold) {
      p.sold = true;
      const spot = this.openness(me.com, p.who).at;
      let fooled = false;
      for (let d = 11; d < 22; d++) {
        const him = this.players[d];
        if (him.down || !this.inView(d, this.ball.pos)) continue;
        const job = this.inp.def.players[d - 11].job;
        const near = xz(him.com, me.com);
        const rusher = job.do === "rush";
        if (rusher && (near > 4 || this.heldBy(d).length)) continue;
        const chance = pumpBite({ awr: this.q(d, "awr"), far: xz(him.com, spot), rusher, man: job.do === "man" }) * (rusher ? 1 : this.fx(d, "biteOnFakes"));
        if (this.rand() >= chance) continue;
        fooled = true;
        this.jumped.set(d, { until: this.t + 0.12 + 0.3 + 0.35 * (1 - this.q(d, "awr")), to: spot, up: rusher });
      }
      for (let k = this.events.length - 1; k >= 0; k--) if (this.events[k].move === "pumpfake") {
        this.events[k].clean = fooled ? 1 : 0;
        break;
      }
      // A wet ball does not always stay in the hand.
      if (this.rand() < 0.012 * this.inp.weather.wet) this.knockLoose(i, -1, 0);
    }
    if (u > 0.5) {
      this.pump = null;
      // The next look comes right behind it, while they are still leaning.
      this.readAt = this.t - 1;
    }
    const vel: [number, number] = [clamp(me.comVel[0], -1, 1), clamp(me.comVel[2], -1.4, 1.4)];
    return u < 0.24 ? { vel, face: look - 0.45, throw: (u / 0.24) * 0.46, arms: "cock" } : u < 0.38 ? { vel: [0.5, vel[1]], face: look, arms: "pump" } : this.twoHands(me, { vel, face: atan2(1, 0), arms: "ready" });
  }

  protected passing(i: number, me: PlayerBody): Intent {
    const job = this.jobs[i];
    const depth = job.do === "pass" ? job.depth : -(YDS(me.com[0]) - 10 - this.inp.los);
    const roll = job.do === "pass" ? job.roll : undefined;
    const awr = this.reads(i);
    const legs = clamp(0.65 * this.q(i, "spd") + 0.35 * me.build.agility, 0, 1);
    const heat = this.heat(me);
    const hot = heat.gap < 2.5;
    if (hot) this.facts.pressure = Math.max(this.facts.pressure, this.since);
    if (heat.gap < 2.2 && this.t > this.pre + 0.8 && !this.events.some((e) => e.kind === "pressure")) this.log("pressure", i, heat.who);
    const set = this.at({ x: roll ? roll * 6.5 : clamp(YDS(me.com[2]) - this.inp.ballY, -2, 2) * 0.6, y: -depth });
    const face = atan2(1, 0);
    if (this.pump) return this.pumping(i, me);

    // Arm already coming forward.
    if (this.cockAt >= 0 && this.aimAt && this.outside && me.com[0] > this.losX - 0.35) return this.takeOff(i, me);
    if (this.cockAt >= 0 && this.aimAt) {
      const r = this.players[this.aimAt.who];
      const look = atan2(r.com[0] - me.com[0], r.com[2] - me.com[2]);
      // On the move he squares his shoulders and throws off the run; set, he steps into it.
      const keep = this.outside ? 4.2 : 1.6;
      const stride: [number, number] = [clamp(me.comVel[0], -1.5, keep), clamp(me.comVel[2], -keep - 0.4, keep + 0.4)];
      const wind = WINDUP * this.fx(i, "release") * THROWS[this.how].quick;
      if (this.how === "pocket" && heat.gap < 1.8) this.how = "pressure";
      const u = this.armAt(wind);
      if (this.how !== "dive" && !this.steered(i) && this.t - this.cockAt < wind * 0.75) {
        const better = this.quarterbackChoice(i, me, hot);
        if (better) {
          const covered = better.separation < 0.3 && awr > 0.7;
          if (better.id !== this.aimAt.who && awr > 0.55) {
            this.aimAt = { who: better.id, speed: 0 };
            this.facts.separation = better.separation;
          } else if (covered) {
            // Nobody is open after all: he pulls it back down and keeps looking.
            this.cockAt = -1;
            this.aimAt = null;
            return { vel: stride, face: look, throw: Math.max(0, u - 0.2) * RELEASE, arms: "cock" };
          }
        }
      }
      if (u >= 1) {
        this.throwing = { face: look, gone: this.t };
        this.throwBall(i, me, heat.gap);
        return this.followThrough(me);
      }
      // Side on to begin with, square by the time it leaves.
      // Up over their hands, or off his feet and away from the hit.
      const leave = this.how === "jump" && u > 0.36 ? { jump: 2.3 + 0.8 * this.q(i, "agi") } : {};
      return { ...leave, vel: stride, face: look - 0.6 * (1 - smooth((u - 0.45) / 0.5)), throw: u * RELEASE, arms: "cock" };
    }

    // A free rusher in his face breaks the rhythm: he has to feel him, tuck it and find his feet before he can throw.
    if (heat.gap < 1.9 && !this.heldBy(heat.who).length && this.rattled < 0) this.rattled = this.t + (0.95 - 0.5 * awr) * (0.6 + 0.8 * this.rand());
    const calm = this.t >= this.rattled;
    const reads = this.inp.plan.reads;
    const ready = this.since > this.inp.plan.timing + (this.inp.plan.kind === "screen" ? 0 : 1) - 0.3 * awr;
    // The fake comes before the throw is due, while the pocket still holds and the men underneath are still deciding.
    if (calm && !ready && this.since > Math.max(0.95, this.inp.plan.timing - 0.8) && this.t > this.pumpAt) {
      this.pumpAt = this.t + 0.12;
      const first = this.quarterbackChoice(i, me, false);
      if (first && this.showsIt(i, first, heat.gap, awr)) return this.pumping(i, me);
    }
    // Weigh every route as the coverage develops. The play's read order is only a mild starting bias.
    if (calm && (ready || (hot && this.since > Math.min(this.inp.plan.timing + 0.5, 2.02))) && reads.length) {
      // He looks the moment he is set, then again every beat, quicker the more he has seen.
      const dwell = hot ? 0.12 : 0.34 - 0.2 * awr;
      if (this.readAt < 0) this.readAt = this.t - dwell;
      if (this.t - this.readAt >= dwell) {
        this.readAt = this.t;
        const best = this.quarterbackChoice(i, me, hot);
        if (best) {
          const o = this.openness(me.com, best.id);
          const inReach = xz(me.com, o.at) < (26 + 30 * this.q(i, "thp")) * YARD * Math.max(1, this.fx(i, "armSpeed") ** 2) * (this.outside ? 0.88 : 1.05);
          const late = clamp((this.since - this.inp.plan.timing) / 2.2, 0, 1);
          // With a man in his face he lets go of a tighter one, but he does not throw it to nobody.
          const minimum = best.screen ? 0.15 : mix(best.trick ? 1.5 : 2.5, 0.55, late) - 0.3 * awr - (hot ? 0.2 : 0) + (this.outside ? 0.35 : 0);
          const patient = best.screen || best.trick || this.since < this.inp.plan.timing + (0.15 + 0.55 * awr) || this.outside !== 0;
          if (!me.down && inReach && (o.sep >= minimum || (!patient && late > 0.65))) {
            this.aimAt = { who: best.id, speed: 0 };
            this.cockAt = this.t;
            this.facts.separation = o.sep;
            this.pickThrow(i, me, best.id, heat.gap);
          }
        }
      }
    }
    if (this.cockAt >= 0) return this.passing(i, me);

    // Is there somewhere to go? A set quarterback asks only once the rush or the clock makes him.
    const late = this.since - this.inp.plan.timing - 1.1;
    // Nobody has to stay in there: on some plays a man who can move looks for grass while the rush is still a step or two away.
    this.itch ??= this.rand() < 0.8 * legs * legs;
    const uneasy = this.itch && heat.gap < 3.7;
    const right = FIELD_W - me.com[2];
    if (this.inp.plan.kind !== "screen" && !this.inp.plan.trick && this.since > 1.1 && (hot || uneasy || this.outside || late > 0 || this.orders.run === "go")) {
      const lane = this.laneNow(me);
      const men = this.around22(me, 9);
      const clear = (s: 1 | -1) => Math.min(s > 0 ? right : me.com[2], ...men.filter((m) => m.x < 3.5 && m.z * s > -0.4 && !m.held).map((m) => Math.max(0, m.z * s)));
      const side: 1 | -1 = roll ?? (clear(1) + (this.q(i, "awr") > 0.3 ? 1.2 : 0) >= clear(-1) ? 1 : -1);
      const what = escape({ restless: this.itch, grit: this.pl[i].grit, lane, behind: this.losX - me.com[0], toMarker: this.losX + this.inp.toGo * YARD - me.com[0], down: this.inp.game?.down ?? 1, gap: heat.gap, late: this.outside ? late + 0.6 : late, legs, awr, outside: clear(side), orders: this.orders });
      if (what === "run" && this.rand() < (this.outside ? 0.3 : 0.12 + 0.3 * legs)) return this.takeOff(i, me);
      if (what === "extend" && !this.outside && this.rand() < 0.1 + 0.35 * legs) {
        this.outside = side;
        this.outAt = this.t;
        this.facts.extended = true;
        this.rattled = this.t + 0.25;
        this.note("extend", i, heat.who, true);
      }
    }
    if (this.lastGasp(i, me, heat, awr)) return this.passing(i, me);
    if (this.outside) return this.onTheMove(i, me, heat, awr);

    // Trouble in the pocket: step away from it, or get rid of it.
    if (hot && this.since > 1.0) {
      if (heat.gap < 2.0 && this.pick < 0) {
        this.pick = this.rand() < 0.2 + 0.5 * awr ? 2 : 3;
        this.pickT = this.t;
      }
      const boxed = Math.abs(YDS(me.com[2]) - this.inp.ballY) <= 3.6;
      if (this.pick === 2 && this.t - this.pickT > 0.18 && (!boxed || this.rand() < 0.03)) {
        this.throwaway(i, me);
        return { vel: [0, 0], arms: "follow" };
      }
    }
    // He feels what he can see. What comes from behind him he only knows about late, and a slow-witted one later still.
    const step = pocketStep(this.around22(me, 5).filter((m) => m.x > -0.5 || Math.sqrt(m.x * m.x + m.z * m.z) < 0.9 + 1.3 * awr));
    const need = Math.sqrt(step.x * step.x + step.z * step.z);
    if (need > 0.2 && this.since > 0.9) {
      // Small quick steps with his shoulders still downfield.
      const pace = 1 + 2 * need * (0.4 + 0.35 * legs + 0.35 * awr);
      return this.twoHands(me, { vel: [step.x * pace, step.z * pace], arms: "ready", face, crouch: hot ? 0.25 : 0.12 });
    }
    if (this.since > 6.5) this.throwaway(i, me);
    const back = me.com[0] > set[0] + 0.4 || !!roll;
    const it = this.toward(me, set, back ? (roll ? me.topSpeed * 0.75 : 4.6) : 1.2, { face: roll && this.since > 1.2 ? undefined : face, arms: "ready", crouch: 0.08 }, 0.25);
    // Set, his feet never go dead: a small bounce until the ball is out.
    if (!back) {
      const beat = (this.t * 2.3) % 1;
      it.vel = [it.vel[0], it.vel[1] + (beat < 0.5 ? 0.45 : -0.45)];
      return this.twoHands(me, it);
    }
    return it;
  }
  /** The kind of throw he has decided on. */
  protected how: ThrowHow = "pocket";
  protected gasped = false;
  protected armOf(i: number, yards: number) {
    return { awr: this.q(i, "awr"), agi: this.q(i, "agi"), arm: this.q(i, yards < 10 ? "tas" : yards < 20 ? "tam" : "tad") };
  }
  /** Who stands between him and his man, close enough to get a hand on it. */
  protected laneTo(me: PlayerBody, who: number): { ahead: number; side: number } | null {
    const go = norm(flat(sub(this.players[who].com, me.com)), [1, 0, 0]);
    let best: { ahead: number; side: number } | null = null;
    for (let d = 11; d < 22; d++) {
      const p = this.players[d];
      if (p.down) continue;
      const [x, z] = [p.com[0] - me.com[0], p.com[2] - me.com[2]];
      const ahead = x * go[0] + z * go[2], side = z * go[0] - x * go[2];
      if (ahead > 0.4 && ahead < 3.4 && Math.abs(side) < 0.9 && (!best || ahead < best.ahead)) best = { ahead, side };
    }
    return best;
  }
  protected pickThrow(i: number, me: PlayerBody, who: number, gap: number) {
    const yards = YDS(xz(me.com, this.openness(me.com, who).at));
    this.how = chooseThrow({ gap, moving: len(flat(me.comVel)), lane: this.laneTo(me, who), yards, wet: this.inp.weather.wet, ...this.armOf(i, yards) }, () => this.rand());
  }
  /** One chance a play, with a man on him: get it out as he goes down. */
  protected lastGasp(i: number, me: PlayerBody, heat: { gap: number; who: number }, awr: number): boolean {
    if (this.gasped || me.down || this.since < 1.1 || heat.gap > 1.35 || this.inp.plan.kind === "screen" || me.com[0] > this.losX - 0.4) return false;
    this.gasped = true;
    const best = this.quarterbackChoice(i, me, true);
    if (!best) return false;
    const o = this.openness(me.com, best.id);
    const yards = YDS(xz(me.com, o.at));
    if (yards > 22 + 10 * this.q(i, "thp") || !flingsIt({ ...this.armOf(i, yards), awr }, o.sep, this.inp.game?.down ?? 1, () => this.rand())) return false;
    this.aimAt = { who: best.id, speed: 0 };
    this.cockAt = this.t;
    this.facts.separation = o.sep;
    this.how = "dive";
    return true;
  }
  /** The throw he is in the middle of: which way, and when the ball left. */
  protected throwing: { face: number; gone: number } | null = null;
  protected followThrough(me: PlayerBody): Intent {
    const u = clamp((this.t - this.throwing!.gone) / FOLLOW, 0, 1);
    const on = this.outside ? 0.75 : 0.35;
    // He threw himself at it, and now he lands.
    if (this.how === "dive" && this.t - this.throwing!.gone < 0.12) return { vel: [me.comVel[0], me.comVel[2]], face: this.throwing!.face, throw: mix(RELEASE, 1, u), arms: "follow", dive: true };
    return { vel: [clamp(me.comVel[0] * on + (this.outside ? 0 : 0.5), -1, 4), me.comVel[2] * on], face: this.throwing!.face, throw: mix(RELEASE, 1, u), arms: "follow" };
  }
  /** Whether he shows this throw first. Starts the pump when he does. */
  protected showsIt(i: number, best: QuarterbackOption, gap: number, awr: number): boolean {
    if (this.facts.pumps > 0 || this.outside || best.screen || this.inp.plan.trick) return false;
    // Pumped at the man underneath when somebody is going deep, at his first look otherwise.
    const spot = this.openness(this.players[i].com, best.id);
    const deep = this.inp.plan.reads.some((r) => r !== best.id && this.players[r].com[0] > spot.at[0] + 7) || YDS(spot.at[0] - this.losX) > 14;
    let sitting = 99;
    for (let d = 11; d < 22; d++) if (!this.players[d].down && this.inp.def.players[d - 11].job.do !== "rush") sitting = Math.min(sitting, xz(this.players[d].com, spot.at));
    if (this.rand() >= pumpChance({ gap, sitting, deep, spare: this.inp.plan.timing + 1.6 - this.since, awr, wet: this.inp.weather.wet, orders: this.orders })) return false;
    this.pump = { at: this.t, who: best.id, sold: false };
    this.facts.pumps++;
    this.note("pumpfake", i, best.id);
    return true;
  }
  /** Out of the pocket with his eyes up: around the edge, then flat along the line, until something opens or he runs out of room. */
  protected onTheMove(i: number, me: PlayerBody, heat: { gap: number; who: number }, awr: number): Intent {
    const s = this.outside as 1 | -1;
    const wide = Math.abs(YDS(me.com[2]) - this.inp.ballY);
    const edge = s > 0 ? FIELD_W - me.com[2] : me.com[2];
    // Past the tackles, a ball into the seats costs nothing but the down.
    if (wide > 4.4 && (heat.gap < 1.5 || edge < 2.4 || this.t - this.outAt > 3.4 + awr) && this.orders.run !== "go" && this.rand() < 0.12 + 0.5 * awr) {
      this.throwaway(i, me);
      return { vel: [me.comVel[0] * 0.7, me.comVel[2] * 0.7], arms: "follow" };
    }
    let deep = 0;
    for (const m of this.around22(me, 6)) if (!m.held && m.z * s > -0.6 && m.x > -0.8) deep = Math.max(deep, 1 - Math.sqrt(m.x * m.x + m.z * m.z) / 6);
    const behind = this.losX - me.com[0];
    // Give ground only to get around the last man, then come downhill toward the line.
    const x = deep > 0.35 && wide < 6 ? -0.45 * deep : behind > 4.5 ? 0.35 : behind > 2 ? 0.12 : 0;
    const u = norm([x, 0, edge < 2 ? 0 : s]);
    const v = me.topSpeed * (heat.gap < 2.5 ? 0.96 : 0.82);
    return { vel: [u[0] * v, u[2] * v], arms: heat.gap < 1.6 ? "carry" : "ready", crouch: 0.05 };
  }
  /** Deeper than everybody else on his side and with nobody on him: the ball can still go over the top. */
  protected runningFree(i: number, me: PlayerBody): boolean {
    if (YDS(me.com[0]) - 10 - this.inp.los < 12) return false;
    const near = this.nearest(me.com, 11, 22);
    return (near < 0 || xz(this.players[near].com, me.com) > 2.6 || this.players[near].com[0] < me.com[0] - 1) && [6, 7, 8, 9, 10].every((k) => k === i || this.jobs[k]?.do !== "route" || this.players[k].com[0] <= me.com[0]);
  }
  /**
   * Help for a passer on the run: toward him, to his side of the field, each man at a depth of his own so that they do not bring their
   * defenders together. He goes on moving with him and shows him his hands, as near as he can get without running into his way.
   */
  protected comeBack(i: number, me: PlayerBody): Intent {
    const s = this.outside as 1 | -1, qb = this.players[this.inp.plan.passer ?? 0].com;
    const mates = [6, 7, 8, 9, 10].filter((k) => this.jobs[k]?.do === "route" && !this.players[k].down).sort((a, b) => this.players[a].com[0] - this.players[b].com[0] || a - b), rank = Math.max(0, mates.indexOf(i));
    const x = Math.max(this.losX + 1.5 * YARD, qb[0] + 4 * YARD) + rank * 4.5 * YARD, z = clamp(qb[2] + s * (rank % 2 ? 1.5 : 5) * YARD, 2.2, FIELD_W - 2.2);
    const to: V3 = [Math.min(x, (10 + 100 + 8) * YARD), 0, z], gap = xz(to, me.com), look = atan2(qb[0] - me.com[0], qb[2] - me.com[2]);
    if (gap < 1.1) {
      const near = this.nearest(me.com, 11, 22), away = near >= 0 && xz(this.players[near].com, me.com) < 3 ? norm(flat(sub(me.com, this.players[near].com))) : null;
      return { vel: away ? [away[0] * 1.6, clampZ(me, away[2] * 2.4)] : [0, 0], face: look, arms: "ready" };
    }
    return this.around(i, this.toward(me, to, gap > 5 ? me.topSpeed * 0.94 : me.topSpeed * 0.7, gap > 5 ? {} : { face: look, arms: "ready" }));
  }
  protected throwaway(i: number, me: PlayerBody) {
    if (this.ball.holder !== me) return;
    const side = me.com[2] > FIELD_W / 2 ? 1 : -1;
    const out = side > 0 ? FIELD_W - me.com[2] + 3 : me.com[2] + 3;
    const { vel } = aimThrow(this.ball.pos, () => [Math.max(me.com[0] + 6, this.losX + 3), 0.4, me.com[2] + side * out], 24, this.ball.wind);
    this.throwing = { face: atan2(vel[0], vel[2]), gone: this.t };
    this.ball.release(vel, scale(norm(vel), SPIRAL), "air", noseTo(vel));
    this.log("throw", i, undefined, len(vel), 1);
    this.facts.throwaway = true;
    this.thrown(i);
    // Under pressure, still inside the tackles, with nobody anywhere near it.
    const land = [Math.max(me.com[0] + 6, this.losX + 3), 0, me.com[2] + side * out] as V3;
    const mate = Math.min(...[6, 7, 8, 9, 10].filter((k) => k !== i).map((k) => YDS(xz(this.players[k].com, land))));
    const inside = Math.abs(YDS(me.com[2]) - this.inp.ballY) < 4.2;
    if (inside) this.foul("Intentional grounding", i, (mate / 20) * clamp(1.6 - this.heat(me).gap / 3, 0, 1.4), i);
  }
  /** Where the throw is meant to be caught. Defenders read it off his eyes and shoulders. */
  protected catchSpot: V3 | null = null;
  protected thrown(i: number) {
    // What counts is whether he is still behind the line, not where the ball has got to.
    this.forward = this.players[i].com[0] <= this.losX + 0.35 && this.w.vel(this.ball.body)[0] > -0.4;
    this.thrownAt = this.t;
    for (let d = 11; d < 22; d++) this.rushers.set(d, xz(this.players[d].com, this.players[i].com));
    this.facts.thrown = true;
    this.facts.passer = i;
    this.facts.timeToThrow = this.since;
    if (this.forward) for (let k = 1; k <= 5; k++) this.foul("Ineligible man downfield", k, YDS(this.players[k].com[0] - this.losX), k);
    // They see the arm start back before the ball comes out.
    this.news.push({ t: this.t - 0.3, kind: "throw", at: this.ball.pos });
  }
  /** How much of the wind he allows for when he lets it go. */
  protected feelsWind(): V3 { return [0, 0, 0]; }
  /** How far in front of his middle a ball is put, for a throw that is meant to be perfect. */
  protected leadOf(_who: number, _t: number, _from: V3, _settled: boolean): V3 { return [0, 0, 0]; }
  protected throwBall(i: number, me: PlayerBody, gap: number) {
    const who = this.aimAt!.who;
    const r = this.players[who];
    // Let go high and out in front, over the hands of the rush.
    const look = norm(flat(sub(r.com, me.com)), [1, 0, 0]);
    const kind = THROWS[this.how];
    // How far off the ground he has got himself counts too.
    const lift = this.how === "jump" ? clamp(me.com[1] - 1.0 * me.k, 0, 0.6) : 0;
    this.ball.pos = [me.com[0] + look[0] * 0.35 - look[2] * kind.out, (2.12 + kind.up) * me.k + lift, me.com[2] + look[2] * 0.35 + look[0] * kind.out];
    const from = this.ball.pos;
    const yds = YDS(xz(from, this.openness(me.com, who).at));
    const key: RatingKey = yds < 10 ? "tas" : yds < 20 ? "tam" : "tad";
    const acc = this.q(i, key);
    const moving = len(flat(me.comVel));
    // Without his feet under him the ball does not come out as hard.
    const armFx = 1 - 0.05 * clamp(moving - 2.5, 0, 3);
    const arm = armSpeed(this.q(i, "thp")) * this.fx(i, "armSpeed") * armFx * (1 - 0.08 * this.inp.weather.wet) * kind.power;
    // Take something off the short ones; he has to catch it.
    const speed = this.touch(Math.min(arm, yds < 6 ? 15.5 : yds < 13 ? 19.5 : yds < 20 ? 23 : Infinity), arm, yds * YARD);
    const put = this.putAt(), hang = this.hang(yds * YARD);
    const aim = (t: number): V3 => {
      const a = this.ahead(who, t);
      const job = this.jobs[who];
      const settled = job.do === "route" && job.sit && this.leg[who] >= job.pts.length;
      const lead = this.leadOf(who, t, from, !!settled);
      return [a[0] + (settled ? -0.25 : 0) + put[0] + lead[0], (yds > 22 ? 1.7 : 1.4) + put[1] + lead[1], a[2] + put[2] + lead[2]];
    };
    const { vel, time } = aimThrow(from, aim, speed, this.feelsWind(), hang);
    this.catchSpot = aim(time);
    // Error grows with distance, with a rusher in his face and on the move.
    const keyFx: EffectKey = yds < 10 ? "aimShort" : yds < 20 ? "aimMedium" : "aimDeep";
    const heat = clamp((3 - gap) / 2, 0, 1);
    const spread = this.wild(gap) * wildness(this.how, throwSkill(this.armOf(i, yds))) * (0.0125 + 0.034 * (1 - acc)) * (1 + clamp((yds - 7) / 14, 0, 1.8)) * this.fx(i, keyFx) * (1 + 0.9 * heat * this.fx(i, "aimPressure") * (1.2 - 0.5 * this.q(i, "awr"))) * (1 + 0.09 * moving * this.fx(i, "aimMoving")) * (1 + (this.outside ? 0.5 * clamp((-look[2] * this.outside - 0.1) * 1.5, 0, 1) : 0)) * (1 + 0.32 * this.inp.weather.wet + 0.1 * this.inp.weather.snow + 0.12 * (this.inp.weather.cold ?? 0) + 0.5 * (this.inp.weather.murk ?? 0) * clamp((yds - 9) / 16, 0, 1)) * (1 + clamp(me.shock, 0, 2));
    const s = len(vel), own = this.timed(yds * YARD);
    const err: V3 = own ? scale([this.noise() * 0.9, this.noise() * 0.75, this.noise()], (0.008 + 0.02 * (1 - acc)) * s * own.luck) : [this.noise() * spread * s * 0.9, this.noise() * spread * s * 0.75, this.noise() * spread * s];
    // Let go too early it comes out short, too late it sails.
    const v = add(add(vel, err), own ? scale(look, own.off / Math.max(0.3, time)) : [0, 0, 0]);
    const clean = clamp(1 - heat * 0.35 - me.shock * 0.3, 0.3, 1);
    this.ball.release(v, scale(norm(v), SPIRAL * clean), "air", noseTo(v));
    this.log("throw", i, who, s, clean);
    this.events[this.events.length - 1].how = this.how;
    const trick = ({ sidearm: "sidearm", jump: "jumpthrow", dive: "divethrow" } as Partial<Record<ThrowHow, MoveName>>)[this.how];
    if (trick) this.note(trick, i, who);
    // Nobody near him and nothing to be afraid of: he looks one way and throws the other.
    else if (this.how === "pocket" && s < 17 && heat < 0.25 && this.rand() < 0.01 + 0.09 * Math.max(0, (this.pl[i].cool ?? 0.55) - 0.55) + 0.05 * Math.max(0, (this.pl[i].flash ?? 0.5) - 0.6)) this.note("nolook", i, who);
    this.facts.target = who;
    this.tracker = who;
    this.catchSkill = this.q(who, "cat");
    this.thrown(i);
  }

  // ---------- ball in the air ----------
  protected airOff(i: number, me: PlayerBody): Intent {
    if (i === this.tracker || (i >= 6 && this.jobs[i].do === "route" && xz(me.com, this.ball.pos) < 5 && this.ball.pos[1] < 3)) {
      const m = this.meet(me);
      // How he means to take it: safely when it moves the chains or he is running out of grass, on the run with nobody near.
      if (i === this.tracker && !this.how2[i] && m && m.t < 0.8 && !this.steered(i)) {
        const foe = this.nearest(m.at, 11, 22), room = foe >= 0 ? xz(this.players[foe].com, m.at) : 20, edge = Math.min(m.at[2], FIELD_W - m.at[2]);
        this.how2[i] = edge < 2.5 || ((this.inp.game?.down ?? 1) >= 3 && m.at[0] > this.losX + this.inp.toGo * YARD && room < 3) ? "possession" : room > 4.5 ? "rac" : "aggressive";
      }
      const leap = i === this.tracker || (m && xz(m.at, me.com) < 2) ? this.goUp(i, me, m) : null;
      if (leap) return leap;
      // Finish the break first: the throw was made to where the route goes.
      if (m && i === this.tracker && m.t > 0.75 && this.jobs[i].do === "route") {
        const ideal = this.ahead(i, m.t);
        if (xz(ideal, m.at) < 1.6 + m.t) {
          const it = this.route(i, me, this.jobs[i] as Extract<OffJob, { do: "route" }>);
          const fix = scale(sub(m.at, ideal), 1 / m.t);
          return { ...it, vel: [it.vel[0] + fix[0], it.vel[1] + fix[2]], face: undefined, arms: "run" };
        }
      }
      if (m && (i === this.tracker || xz(m.at, me.com) < 2)) return track(me, m.at, m.t, this.w.vel(this.ball.body));
      if (i === this.tracker && this.landed === null) {
        // Overthrown: run to where it will come down.
        let end: V3 = this.ball.pos;
        forecast(this.ball.pos, this.w.vel(this.ball.body), this.ball.wind, 4, (_t, p) => {
          end = p;
          return p[1] < 0.6;
        });
        return this.toward(me, end, me.topSpeed);
      }
    }
    if (i >= 1 && i <= 5 && this.jobs[i].do === "block") return this.job(i, me, this.jobs[i]);
    if (this.tracker >= 0 && i !== this.tracker && i >= 6) {
      const t = this.players[this.tracker];
      if (xz(t.com, me.com) < 14) return this.stalk(i, me);
    }
    return this.job(i, me, this.jobs[i]);
  }

  // ---------- moves ----------
  protected acts: Array<Act | null> = [];
  /** No new move before this. */
  protected spent: number[] = [];
  /** Defenders already sized up on this carry, so each man is weighed once as he arrives. */
  protected sized = new Map<number, number>();
  /** Of those, the ones he has seen go low. */
  protected lowSeen = new Set<number>();
  /** Bought the fake: until when, and where his feet are still taking him. */
  protected sold = new Map<number, { until: number; vel: [number, number] }>();
  /** Hands that slide off the carrier for a moment. */
  protected slick = new Map<number, number>();

  protected note(move: MoveName, who: number, by?: number, ok = false): PlayLogEvent {
    const e: PlayLogEvent = { t: this.t, kind: "move", move, who, by, clean: ok ? 1 : 0 };
    this.events.push(e);
    return e;
  }
  /** A catch or a swat came off: mark the move that made it. */
  protected cameOff(who: number, ...moves: MoveName[]) {
    for (let k = this.events.length - 1; k >= 0 && this.events[k].t > this.t - 1; k--) {
      const e = this.events[k];
      if (e.kind === "move" && e.who === who && moves.includes(e.move!)) {
        e.clean = 1;
        return;
      }
    }
  }
  protected skills(i: number): Skills {
    return { agi: this.players[i].build.agility, spd: this.q(i, "spd"), str: this.q(i, "str"), bcv: clamp(this.q(i, "bcv") * this.fx(i, "vision"), 0, 1), awr: this.q(i, "awr"), tak: this.q(i, "tak"), weight: this.pl[i].weightLb, tired: this.pl[i].tired ?? 0 };
  }
  /** Late in a half and not ahead: the sideline stops the clock. Late with a lead: it must not. */
  protected clockNeed(i: number): "stop" | "run" | null {
    const g = this.inp.game;
    if (!g) return null;
    const lead = i < 11 ? g.lead : -g.lead;
    if (g.pace === "chew" && lead >= 0 && g.quarter >= 4) return "run";
    if (g.pace === "hurry" && lead <= 0 && g.clock <= 300 && (g.quarter === 2 || g.quarter >= 4)) return "stop";
    if (lead > 0 && g.quarter >= 4 && g.clock <= 240) return "run";
    return g.clock <= 120 && (g.quarter === 2 || (g.quarter >= 4 && lead <= 0)) ? "stop" : null;
  }
  /** Metres from the ball to the marker, or far past it when there is none to reach. */
  protected markerGap(i: number): number {
    return i < 11 ? this.losX + this.inp.toGo * YARD - this.ball.pos[0] : -1;
  }

  /** The runner's answer to whoever is about to hit him. `go` is the lane he has picked. */
  protected runMove(i: number, me: PlayerBody, go: V3): Intent | null {
    const now = this.acts[i];
    if (now && this.t < now.until) return this.perform(me, now);
    this.acts[i] = null;
    if (this.pendingCatch) return null;
    const dir = this.dirOf(i);
    const [from, to] = i < 11 ? [11, 22] : [0, 11];
    const run = flat(me.comVel);
    const speed = len(run);
    const head = speed > 1.5 ? norm(run) : go;
    const goal = ((dir > 0 ? 110 * YARD : 10 * YARD) - this.ball.pos[0]) * dir;
    const marker = this.markerGap(i);
    let near = 9;
    let who = -1;
    let crowd = 0;
    let free = 9;
    let [roomL, roomR] = [me.com[2], FIELD_W - me.com[2]];
    if (dir * head[0] < 0 || Math.abs(head[0]) < 0.1) [roomL, roomR] = [4, 4];
    else if (dir < 0) [roomL, roomR] = [roomR, roomL];
    const seen: Array<{ d: number; gap: number; ahead: number; side: number }> = [];
    for (let d = from; d < to; d++) {
      const o = this.players[d];
      if (o.down && !o.stretched(this.t)) continue;
      const rel = flat(sub(o.com, me.com));
      const gap = len(rel);
      if (gap > 6) continue;
      const ahead = rel[0] * head[0] + rel[2] * head[2];
      const side = -rel[0] * head[2] + rel[2] * head[0];
      const held = this.heldBy(d).length > 0;
      if (!held) free = Math.min(free, gap);
      if (held && gap > 1.6) continue;
      if (ahead > -0.6 && gap < 4.5) crowd++;
      if (ahead > -0.6) seen.push({ d, gap, ahead, side });
      if (!held && gap < near && ahead > -0.4) {
        near = gap;
        who = d;
      }
    }
    // The line first: a yard he can have by leaving his feet.
    const held = me.burden > 0;
    const protect = this.clockNeed(i) === "run";
    const down = this.inp.game?.down ?? 1;
    const line = goal < 3 ? goal : marker > 0 ? marker : 99;
    const last = lunge({ gap: line, goal: goal < 3, held, near: free, crowd, down, protect });
    if (last === "dive" && !(i === 0 && this.q(i, "awr") > 0.6 && goal > 3) && this.rand() < 0.25 + 0.5 * this.q(i, "awr")) {
      this.spent[i] = this.t + 9;
      const edge = Math.min(me.com[2], FIELD_W - me.com[2]);
      // By the sideline the pylon is the nearest point of the end zone: he lays out for it with the ball in front of him.
      if (goal < 3 && edge < 2.6 && speed > 3.5) {
        const side = me.com[2] < FIELD_W / 2 ? -1 : 1, to = norm([dir * Math.max(0.4, goal), 0, side * Math.max(0, edge - 0.25)], [dir, 0, 0]);
        this.note("pylon", i, who, true);
        return { vel: [to[0] * me.topSpeed, to[2] * me.topSpeed], dive: true, handR: add(me.part(P.chest), [to[0] * 0.7, 0.1, to[2] * 0.7]), handVel: me.comVel };
      }
      // Bodies stacked on the line: over the top of them.
      if (goal < 1.7 && crowd >= 3 && !held && me.build.agility > 0.45) {
        const act: Act = { move: "leap", side: 1, on: who, ok: true, go: [dir, 0, 0], note: this.note("leap", i, who, true), from: this.t, until: this.t + 0.6 };
        this.acts[i] = act;
        return this.perform(me, act);
      }
      // At the goal line with a run at it: head over heels into the end zone. Hit in the air on the way, he goes round like a rotor.
      const bold = (this.pl[i].flash ?? 0.5) * 0.6 + (this.pl[i].cool ?? 0.55) * 0.5;
      if (goal < 3 && speed > 4.6 && me.build.agility > 0.5 && !held && this.rand() < bold - 0.2) {
        const spun = who >= 0 && free < 1.5;
        this.note(spun ? "helicopter" : "flip", i, who, true);
        return { vel: [dir * me.topSpeed, 0], dive: true };
      }
      this.note("dive", i, who, true);
      return { vel: [dir * me.topSpeed, 0], dive: true };
    }
    if (last === "reach" && this.t >= (this.spent[i] ?? 0) && this.rand() < 0.2) {
      const note = this.note("reach", i, who, true);
      return this.perform(me, this.start(i, { move: "reach", side: 1, on: who, ok: true, go: [dir, 0, 0], note }, 0.5));
    }
    if (who < 0) return null;
    const him = this.players[who];
    const spot = seen.find((x) => x.d === who)!;
    const closing = -(flat(sub(him.comVel, me.comVel))[0] * (him.com[0] - me.com[0]) + flat(sub(him.comVel, me.comVel))[2] * (him.com[2] - me.com[2])) / Math.max(0.1, near);
    const mine = this.skills(i);
    const loose = this.escaping ? me.com[0] > this.losX + 0.3 : i < 11 && (i === 0 ? this.inp.plan.passer === null || this.facts.read === "keep" : protect && (this.inp.game?.clock ?? 900) < 125 && this.q(i, "awr") > 0.45) && me.com[0] > this.losX + (i === 0 ? 2 : 0.5);
    if (loose && !held && near < 7) {
      const g = this.inp.game;
      const last = protect && (g?.clock ?? 900) < 125 && marker < 0;
      const orders = i === (this.inp.plan.passer ?? this.inp.plan.snapTo) ? this.orders : {};
      if ((i === 0 || last) && slideNow({ gap: near, closing, ahead: spot.ahead, toGoal: goal, toMarker: marker, gained: me.com[0] - this.losX, down, behind: !!g && g.lead < 0 && g.quarter >= 4 && g.clock < 120, protect: last, grit: this.pl[i].grit, others: seen.filter((x) => x.d !== who && x.ahead > -0.3 && !this.heldBy(x.d).length).length, lane: i === 0 ? bestLane(me.topSpeed, this.around22(me, 14), me.com[2], FIELD_W - me.com[2], 0.15).gain : 0, awr: mine.awr, str: mine.str, speed, orders })) {
        this.note("slide", i, who, true);
        this.gaveUp = true;
        this.slidAt = this.t;
        return { vel: [me.comVel[0], me.comVel[2]], slide: true };
      }
    }
    // The sooner he sees it coming, the more time he has to do something about it.
    if (this.t < (this.spent[i] ?? 0) || near > 1.35 + 0.8 * mine.bcv + 0.1 * Math.max(0, closing) || speed < 2.2) return null;
    const low = him.stretched(this.t) || him.part(P.chest)[1] < 1.08 * him.k;
    // Sized up once, unless he goes low: that is something new.
    if (this.t - (this.sized.get(who) ?? -9) < (low && !this.lowSeen.has(who) ? 0.12 : 1.2)) return null;
    if (low) this.lowSeen.add(who);
    this.sized.set(who, this.t);
    for (const x of seen) if (x.d !== who && x.ahead > -0.3 && x.ahead < 4) {
      if (x.side > 0) roomR = Math.min(roomR, x.side);
      else roomL = Math.min(roomL, -x.side);
    }
    // A quarterback who wants the yards goes through people.
    if (i === 0) mine.grit = this.pl[i].grit;
    const pick = pickRun(mine, { threat: { ahead: spot.ahead, side: spot.side, closing, low, skills: this.skills(who) }, crowd: crowd - 1, roomL, roomR, speed, toGoal: goal, toMarker: marker, down, protect, free: me.carries === "L" ? -1 : 1 }, this.rand);
    if (!pick) return null;
    // What he has done three times today, they are waiting for.
    const ok = this.rand() < pick.chance * stale(pick.move, this.inp.game?.habits);
    const note = this.note(pick.move, i, who, ok);
    const secs = { jumpcut: 0.52, juke: 0.46, spin: 0.44, stiffarm: 0.55, hurdle: 0.86, truck: 0.5, hesitate: 0.52 }[pick.move as "juke"] ?? 0.4;
    const act = this.start(i, { move: pick.move, side: pick.side, on: who, ok, go: head, note }, secs);
    if (ok) this.beaten(act, him, head, secs, mine.str);
    return this.perform(me, act);
  }
  /** The move came off: the man it was made on goes the wrong way, or is moved. */
  protected beaten(act: Act, him: PlayerBody, head: V3, secs: number, str: number) {
    const who = him.id;
    if (act.move === "juke" || act.move === "jumpcut" || act.move === "hesitate" || act.move === "spin") {
      // He goes where he was sent: on with the old course, or a step toward the fake.
      const lean = act.move === "juke" || act.move === "jumpcut" ? 1.7 : 0.4;
      const slow = 0.24 + 0.22 * (1 - this.q(who, "awr"));
      const left: V3 = [head[2] * act.side, 0, -head[0] * act.side];
      this.sold.set(who, { until: this.t + 0.1 + slow, vel: [him.comVel[0] * 0.8 + left[0] * lean, him.comVel[2] * 0.8 + left[2] * lean] });
    }
    this.slick.set(who, this.t + secs + 0.12);
    if (act.move === "truck") {
      him.shock += 0.9 + 1.1 * str;
      // A big man who wins it clean leaves the tackler on his back.
      if (this.rand() < 0.2 + 0.45 * str) him.knock(1.5);
    }
  }
  /** Hard cuts on bad ground: the plant foot goes out from under him now and then. A man with balance feels it coming. */
  protected slips(i: number, move: MoveName): boolean {
    const { wet, snow } = this.inp.weather;
    const slick = 0.09 * wet + 0.2 * snow;
    if (slick < 0.02 || !["juke", "jumpcut", "spin", "hesitate"].includes(move)) return false;
    if (this.rand() > slick * (1.3 - 0.6 * this.q(i, "agi"))) return false;
    this.players[i].shock += 1.5 + 0.8 * snow;
    this.note("slip", i, undefined, true);
    return true;
  }
  protected start(i: number, a: Omit<Act, "from" | "until">, secs: number): Act {
    if (this.slips(i, a.move)) a = { ...a, ok: false };
    const act: Act = { ...a, from: this.t, until: this.t + secs };
    this.acts[i] = act;
    this.spent[i] = act.until + 0.55 + 0.5 * (this.pl[i].tired ?? 0);
    return act;
  }
  /** What the body does during a move. Each one costs him speed, sight or a safe grip on the ball. */
  protected perform(me: PlayerBody, a: Act): Intent {
    const top = me.topSpeed;
    const u = this.t - a.from;
    const right: V3 = scale([-a.go[2], 0, a.go[0]], a.side);
    const mix2 = (f: number, r: number, v: number): [number, number] => {
      const d = norm(add(scale(a.go, f), scale(right, r)));
      return [d[0] * v, d[2] * v];
    };
    const him = a.on >= 0 ? this.players[a.on] : null;
    switch (a.move) {
      case "juke":
        // Sell one way off a hard plant, then go the other.
        return u < 0.13 ? { vel: mix2(0.8, -0.6, top * 0.62), face: atan2(a.go[0], a.go[2]), crouch: 0.45, arms: "carry" } : { vel: mix2(0.72, 0.7, top), crouch: 0.2, arms: "carry" };
      case "jumpcut":
        // Both feet down, then a yard to the side through the air.
        return u < 0.1 ? { vel: mix2(0.7, -0.2, top * 0.55), face: atan2(a.go[0], a.go[2]), crouch: 0.6, arms: "carry" } : u < 0.3 ? { vel: mix2(0.3, 1, top * 0.92), face: atan2(a.go[0], a.go[2]), jump: u < 0.16 ? 1.7 + 0.5 * me.build.agility : undefined, tuck: true, arms: "carry" } : { vel: mix2(0.9, 0.3, top), crouch: 0.2, arms: "carry" };
      case "hesitate":
        return u < 0.24 ? { vel: mix2(1, 0, top * 0.42), face: atan2(a.go[0], a.go[2]), crouch: 0.1, arms: "carry" } : { vel: mix2(0.9, 0.44, top), lean: 0.12, arms: "carry" };
      case "spin":
        return { vel: mix2(0.8, u < 0.25 ? 0.6 : 0.2, top * 0.6), spin: -a.side * 14.3, crouch: 0.3, arms: "carry" };
      case "stiffarm": {
        const it: Intent = { vel: mix2(1, 0.28, top * 0.94), crouch: 0.12, arms: "carry" };
        if (him && xz(him.com, me.com) < 1.5) {
          const chest = him.part(P.chest);
          const d = norm(flat(sub(chest, me.com)));
          it.handL = add(chest, scale(d, -0.08));
          it.handVel = him.comVel;
          // A straight arm in the chest, and the same push back on him.
          if (a.ok && xz(him.com, me.com) < 1.1) this.shove = { by: me, on: him, dir: d, newtons: 260 + 420 * me.build.strength, until: this.t + 0.035 };
        }
        return it;
      }
      case "hurdle":
        return { vel: [a.go[0] * top, a.go[2] * top], face: atan2(a.go[0], a.go[2]), jump: u < 0.06 ? this.leapOver(this.players.indexOf(me), me) + 0.85 * (a.power ?? 0) : undefined, tuck: true, arms: "carry" };
      case "leap":
        return { vel: [a.go[0] * top, 0], face: atan2(a.go[0], 0), jump: u < 0.06 ? 3 + 0.7 * me.build.agility : undefined, tuck: u < 0.3, lean: 0.5, arms: "carry", handR: u > 0.2 ? add(me.part(P.chest), [a.go[0] * 0.65, 0.1, 0]) : undefined, handVel: me.comVel };
      case "truck":
        return { vel: him ? this.toward(me, add(him.com, scale(a.go, 2)), top).vel : mix2(1, 0, top), crouch: 0.85, lean: 0.42, arms: "carry" };
      case "reach": {
        const at = add(me.part(P.chest), [a.go[0] * 0.62, 0.05, 0]);
        return { vel: [a.go[0] * top, 0], crouch: 0.5, lean: 0.5, arms: "carry", handR: at, handVel: me.comVel };
      }
      default:
        return { vel: mix2(1, 0, top), arms: "carry" };
    }
  }
  protected shove: { by: PlayerBody; on: PlayerBody; dir: V3; newtons: number; until: number } | null = null;
  protected gaveUp = false;
  /** When somebody from the other side last had a body or a hand on the man with the ball. */
  protected felt = -9;
  /** Whether the man with the ball is down because of somebody. One who only lost his feet gets up and goes on until he is touched. */
  protected tackled(h: PlayerBody): boolean {
    if (this.gaveUp || this.inp.special === "kneel" || this.heldBy(h.id).length || this.holds.some((x) => x.on === h)) return true;
    const brought = Math.max(this.felt, ...this.events.filter((e) => e.kind === "grip" && (e.who === h.id || e.by === h.id)).map((e) => e.t));
    if (brought > h.downAt - 1.1) return true;
    // Falling on a loose ball is the end of it, and so is a catch made on the ground among people.
    const near = this.players.reduce((m, p) => (p.id < 11 !== h.id < 11 && !p.down ? Math.min(m, dist(p.com, h.com)) : m), 99);
    return near < 0.85 || (this.facts.fumble && near < 4) || this.t - h.downAt > 4;
  }
  protected slidAt = -1;
  /** Who has both arms round the ball, and until when. */
  protected wrapped = -1;
  protected wrapTill = 0;
  protected laterals = 0;
  /** What a smart man does with the ball before he thinks of a move: end a game he has won, or keep one alive that is lost. */
  protected wits(i: number, me: PlayerBody): Intent | null {
    const g = this.inp.game;
    if (!g || this.pendingCatch) return null;
    const lead = i < 11 ? g.lead : -g.lead, awr = this.q(i, "awr"), dir = this.dirOf(i);
    const [from, to] = i < 11 ? [11, 22] : [0, 11];
    let near = 20;
    for (let d = from; d < to; d++) if (!this.players[d].down) near = Math.min(near, xz(this.players[d].com, me.com));
    // He has just taken it away with the lead and next to no time left. Nothing good can come of running with it.
    if (i >= 11 && !this.inp.special && lead > 0 && lead <= 16 && g.quarter >= 4 && g.clock < 100 && awr > 0.5 && near < 7 && len(flat(me.comVel)) > 1.5) {
      this.note("giveup", i, undefined, true);
      this.gaveUp = true;
      this.slidAt = this.t;
      return { vel: [me.comVel[0], me.comVel[2]], slide: true };
    }
    // The last play, behind, and about to go down: anybody behind him with room gets it.
    const goal = ((dir > 0 ? 110 * YARD : 10 * YARD) - me.com[0]) * dir;
    if (i < 11 && !this.inp.special && lead < 0 && lead >= -8 && g.quarter >= 4 && g.clock <= 8 && this.laterals < 4 && goal > 3 && me.com[0] > this.losX && (near < 1.9 || me.burden > 0) && this.t - this.pickT > 0.45) {
      let best = -1, room = 2.4;
      for (let k = 0; k < 11; k++) {
        const p = this.players[k], gap = xz(p.com, me.com);
        if (k === i || p.down || gap > 11 || gap < 1.5 || p.com[0] > me.com[0] - 0.6 || (k >= 1 && k <= 5 && gap > 4)) continue;
        let free = 9;
        for (let d = from; d < to; d++) if (!this.players[d].down) free = Math.min(free, xz(this.players[d].com, p.com));
        if (free > room) { room = free; best = k; }
      }
      if (best >= 0) {
        this.laterals++;
        this.note("lateral", i, best, true);
        this.pitch(i, best);
        return { vel: [me.comVel[0], me.comVel[2]], arms: "ready" };
      }
    }
    return null;
  }
  /** How safe the ball is while he shows it to people. */
  protected exposed(c: number): number {
    const a = this.acts[c];
    if (this.wrapped === c && this.t < this.wrapTill) return 1.22;
    if (!a || this.t > a.until) return 1;
    return a.move === "reach" ? 0.62 : a.move === "spin" || a.move === "hurdle" ? 0.82 : a.move === "stiffarm" ? 0.92 : 1;
  }

  /** Working on the blocker in front of him: one try, then he has to set it up again. */
  protected rushMove(i: number, me: PlayerBody, l: Latch, go: V3): Intent | null {
    const now = this.acts[i];
    if (now && this.t < now.until) return this.performRush(me, now, go);
    this.acts[i] = null;
    if (l.run || this.t - l.since < 0.4 || this.t < (this.spent[i] ?? 0) || this.rand() > 0.1 + 0.1 * this.q(i, "prs")) return null;
    const b = l.by;
    const told = this.inp.def.players[i - 11].job;
    const first = told.do === "rush" ? told.move : undefined;
    const wide = Math.abs(this.inp.def.players[i - 11].at.x) > 3.4;
    const pick = pickRush({ prs: this.q(i, "prs"), str: this.q(i, "str"), agi: me.build.agility, awr: this.q(i, "awr"), weight: this.pl[i].weightLb }, { pbk: this.q(b, "pbk"), str: this.q(b, "str"), agi: this.players[b].build.agility, weight: this.pl[b].weightLb }, wide, this.rand, first);
    const ok = this.rand() < pick.chance;
    return this.rushWith(i, me, l, go, this.flavour(i, pick.move), ok);
  }
  /** Long arms and big men have their own way of doing the same thing: the club for the rip, one straight arm for the bull rush. */
  protected flavour(i: number, move: MoveName): MoveName {
    const p = this.pl[i];
    if (move === "rip" && p.weightLb > 268 && p.num % 2 === 0) return "club";
    if (move === "bull" && p.heightIn >= 77) return "longarm";
    return move;
  }
  protected rushWith(i: number, me: PlayerBody, l: Latch, go: V3, move: MoveName, ok: boolean): Intent {
    const b = l.by, him = this.players[b];
    const side = (-(him.com[0] - me.com[0]) * go[2] + (him.com[2] - me.com[2]) * go[0] > 0 ? -1 : 1) as 1 | -1;
    const act = this.start(i, { move, side, on: b, ok, go, note: this.note(move, i, b, ok) }, 0.42);
    this.spent[i] = this.t + 1.35 - 0.3 * this.q(i, "prs");
    // Half beaten when it lands; when it does not, the blocker has him squared up again.
    l.work = ok ? l.work + (0.42 + 0.2 * this.q(i, "prs")) * (l.run ? 1 : this.pocketHelp()) : Math.max(0, l.work - 0.14);
    return this.performRush(me, act, go);
  }
  protected performRush(me: PlayerBody, a: Act, go: V3): Intent {
    const him = this.players[a.on];
    const v = 3.4 + 1.6 * me.build.strength;
    const right: V3 = scale([-go[2], 0, go[0]], a.side);
    const d = norm(add(scale(go, 0.75), scale(right, a.ok ? 0.75 : 0.35)));
    const it: Intent = { vel: [d[0] * v, d[2] * v], face: atan2(go[0], go[2]), crouch: 0.4, lean: 0.12, arms: "ready", handVel: him.comVel };
    const chest = him.part(P.chest);
    // The arm away from his path goes over the blocker's shoulder or under it.
    const near = a.side > 0 ? "handL" : "handR";
    const far = a.side > 0 ? "handR" : "handL";
    const u = clamp((this.t - a.from) / 0.4, 0, 1);
    if (a.move === "swim") {
      it[near] = add(chest, [right[0] * (0.5 * u - 0.1), 0.62 - 0.35 * u, right[2] * (0.5 * u - 0.1)]);
      it[far] = add(chest, [0, 0.05, 0]);
    } else if (a.move === "club") {
      // The heavy hand across his shoulder, and past him on the side it opened.
      it[near] = add(chest, [right[0] * (0.45 - 0.6 * u), 0.22 - 0.12 * u, right[2] * (0.45 - 0.6 * u)]);
      it[far] = add(chest, [0, 0, 0]);
      if (a.ok && u > 0.3 && u < 0.6 && xz(him.com, me.com) < 1.2) this.shove = { by: me, on: him, dir: scale(right, -1), newtons: 240 + 260 * me.build.strength, until: this.t + 0.02 };
    } else if (a.move === "longarm") {
      // One arm locked out in the middle of his chest: he cannot get his hands on.
      it.vel = [go[0] * (v + 0.7), go[2] * (v + 0.7)];
      it.crouch = 0.55;
      it.lean = 0.3;
      it[near] = add(chest, [0, 0.04, 0]);
      if (a.ok && xz(him.com, me.com) < 1.3) this.shove = { by: me, on: him, dir: go, newtons: 260 + 330 * me.build.strength, until: this.t + 0.02 };
    } else if (a.move === "rip") {
      it.crouch = 0.8;
      it.lean = 0.3;
      it[near] = add(chest, [right[0] * 0.3, -0.45 + 0.75 * u, right[2] * 0.3]);
    } else if (a.move === "bull") {
      // Hands inside, pads under his, and drive.
      it.vel = [go[0] * (v + 1.2), go[2] * (v + 1.2)];
      it.crouch = 0.75;
      it.lean = 0.42;
      it.handL = add(chest, [0, 0.02, 0]);
      it.handR = add(chest, [0, -0.04, 0]);
      if (a.ok && xz(him.com, me.com) < 1.2) this.shove = { by: me, on: him, dir: go, newtons: 300 + 380 * me.build.strength, until: this.t + 0.02 };
    } else {
      it.handVel = undefined;
      it.spin = a.ok || u < 0.35 ? -a.side * 14 : a.side * 7;
    }
    return it;
  }

  /** First chance to reach a ball that is still above everyone's hands: where, when, and how hard he has to jump. */
  protected highBall(me: PlayerBody): { at: V3; t: number; jump: number } | null {
    const stand = me.k * 2.02;
    const most = 2.6 + 1.1 * me.build.agility + 0.5 * me.build.speed;
    const top = stand + (most * most) / 19.6;
    let best: { at: V3; t: number; jump: number } | null = null;
    forecast(this.ball.pos, this.w.vel(this.ball.body), this.ball.wind, 0.6, (t, q, v) => {
      if (v[1] > 0 && q[1] > top) return false;
      if (q[1] > top || q[1] < stand - 0.12) return false;
      const x = Math.sqrt((q[0] - me.com[0] - me.comVel[0] * t) ** 2 + (q[2] - me.com[2] - me.comVel[2] * t) ** 2);
      if (x > 0.85) return false;
      best = { at: q, t, jump: clamp((Math.max(0, q[1] - stand) + 4.9 * t * t) / Math.max(0.05, t), 1.6, most) };
      return true;
    });
    return best;
  }
  /** Leaves his feet for the ball: up for a high one, laid out for one he cannot run down. */
  protected goUp(i: number, me: PlayerBody, m: { at: V3; t: number } | null): Intent | null {
    if (me.flying) {
      const h = this.highBall(me) ?? m;
      return h ? track(me, h.at, h.t, this.w.vel(this.ball.body)) : null;
    }
    if (this.t < (this.spent[i] ?? 0)) return null;
    const hands = this.q(i, "cat");
    const sense = 0.35 * this.q(i, "awr") + 0.4 * hands + 0.25 * me.build.agility;
    const high = this.highBall(me);
    // Take it at the top when somebody else is waiting underneath, or when it will not come down to him. On his own he keeps his feet: a ball that is coming down to his hands is not one to jump at.
    const rival = this.nearest(me.com, i < 11 ? 11 : 0, i < 11 ? 22 : 11);
    const fight = rival >= 0 && xz(this.players[rival].com, me.com) < 1.6;
    const beyond = !m || xz(m.at, me.com) > me.topSpeed * m.t + 0.45;
    if (high && high.t < high.jump / 9.81 + 0.05 && (fight || beyond) && this.rand() < 0.5 + 0.5 * sense) {
      this.note("jumpcatch", i, fight ? rival : undefined);
      this.spent[i] = this.t + 0.8;
      return { ...track(me, high.at, high.t, this.w.vel(this.ball.body)), jump: high.jump };
    }
    // Beaten to the spot but not to the ball: a defender goes up with one arm just to get a piece of it.
    if (i >= 11 && high && high.t < high.jump / 9.81 + 0.08 && this.rand() < 0.3 + 0.5 * sense) {
      this.swatting[i] = this.t + 0.8;
      this.spent[i] = this.t + 0.8;
      this.note("leapswat", i, rival >= 0 ? rival : undefined);
      return { ...track(me, high.at, high.t, this.w.vel(this.ball.body)), jump: high.jump };
    }
    if (m && m.t < 0.5 && m.t > 0.12 && this.t >= (this.stoop[i]?.until ?? 0)) {
      const run = len(flat(me.comVel)), gone = add(me.com, scale(flat(me.comVel), m.t)), off = xz(m.at, gone);
      // At his shoelaces: down to it on the run, hands under the ball.
      if (m.at[1] < 0.58 && off < 1.1 && this.rand() < 0.2 + 0.5 * sense) { this.stoop[i] = { until: this.t + 0.55, low: true }; this.note("shoestring", i); }
      // Behind him: plant, turn back into it and take it off the back shoulder.
      else if (m.at[1] >= 0.75 && run > 3 && off > 0.6 && off < 2 && dot3(flat(sub(m.at, gone)), flat(me.comVel)) < 0 && this.rand() < 0.35 + 0.6 * sense) { this.stoop[i] = { until: this.t + 0.5, low: false }; this.note("backshoulder", i); }
    }
    const bend = this.stoop[i];
    if (m && bend && this.t < bend.until) {
      const it = track(me, m.at, m.t, this.w.vel(this.ball.body)), to = norm(flat(sub(m.at, me.com)), [1, 0, 0]);
      return bend.low ? { ...it, crouch: 0.95, lean: 0.55 } : { ...it, vel: [to[0] * me.topSpeed, to[2] * me.topSpeed], face: atan2(this.ball.pos[0] - me.com[0], this.ball.pos[2] - me.com[2]), crouch: 0.45 };
    }
    if (m && m.t < 0.4 && m.t > 0.12 && m.at[1] > 0.7 && this.t >= (this.oneHand[i] ?? 0)) {
      // Just out of reach of both hands, one of them might still get there.
      const off = Math.sqrt((m.at[0] - me.com[0] - me.comVel[0] * m.t) ** 2 + (m.at[2] - me.com[2] - me.comVel[2] * m.t) ** 2);
      if (off > 0.42 && off < 1.15 + 0.3 * this.gift(i)) {
        this.oneHand[i] = this.t + 0.02;
        if (this.rand() < 0.1 + 0.25 * hands + 0.24 * (this.pl[i].flash ?? 0.5) + 0.22 * this.gift(i)) { this.oneHand[i] = this.t + 0.7; this.note("onehand", i); }
        else this.spent[i] = this.t + 0.12;
      }
    }
    if (m && this.t < (this.oneHand[i] ?? 0) && this.oneHand[i] - this.t > 0.1) {
      const it = track(me, m.at, m.t, this.w.vel(this.ball.body));
      if (it.handL && it.handR) {
        const l = dist(me.hand("L"), m.at), r = dist(me.hand("R"), m.at), mid = scale(add(it.handL, it.handR), 0.5);
        if (l < r) { it.handL = mid; it.handR = undefined; } else { it.handR = mid; it.handL = undefined; }
      }
      return it;
    }
    // A bad throw is still a chance: he leaves his feet for anything a full stretch might reach, on either side of the ball.
    if (m && m.t < 0.34 && m.t > 0.1 && m.at[1] < 1.7) {
      const ahead = [me.com[0] + me.comVel[0] * m.t, me.com[2] + me.comVel[2] * m.t];
      const miss = Math.sqrt((m.at[0] - ahead[0]) ** 2 + (m.at[2] - ahead[1]) ** 2);
      const straight = (m.at[0] - me.com[0]) * me.comVel[0] + (m.at[2] - me.com[2]) * me.comVel[2] > 0;
      // His feet will not get him there, not even with a hard last step. A full stretch adds about a metre.
      // A defender who lays out and misses has given up the tackle, so he needs help close by.
      const safe = i < 11 || this.players.some((o) => o.id >= 11 && o.id !== i && !o.down && o.com[0] > me.com[0] && xz(o.com, me.com) < 7);
      if (straight && safe && (i < 11 || hands > 0.3) && miss > 0.6 + 3 * m.t * m.t && miss < 1.8 + 0.4 * this.gift(i) && len(flat(me.comVel)) > 2.2 && this.rand() < 0.4 + 0.5 * sense) {
        this.note("divecatch", i);
        this.spent[i] = this.t + 2;
        return { ...track(me, m.at, m.t, this.w.vel(this.ball.body)), dive: true };
      }
    }
    return null;
  }
  /** 0 for nearly everybody, up to 1 for the few with sure hands and a taste for it: the catches nobody believes until the replay. */
  protected gift(i: number): number { return clamp(((this.pl[i].flash ?? 0.5) - 0.62) / 0.33, 0, 1) * clamp((this.q(i, "cat") - 0.55) / 0.35, 0, 1); }
  /** Bending for a low ball, or turning back for one behind him. */
  protected stoop: Array<{ until: number; low: boolean } | undefined> = [];
  /** Until when he is going after it with one hand. */
  protected oneHand: number[] = [];
  /** Until when this defender is only trying to knock it down. */
  protected swatting: number[] = [];

  // ---------- running with it ----------
  protected begin(i: number) {
    this.hands.push({ t: this.t, who: i });
    this.carryStart = this.players[i].com;
    this.players[i].steady = (this.facts.caught ? 0.88 : 1.22) + 0.6 * this.q(i, "bcv") + 0.15 * this.q(i, "str");
    // Slick jersey, ball tucked: he slides off bodies rather than sticking to them.
    this.players[i].parts.forEach((b, n) => { if (!FEET.includes(n)) this.w.friction(b, 0.12); });
    this.leg[i] = Math.max(0, this.leg[i]);
    this.pick = -1;
    this.sized.clear();
    this.lowSeen.clear();
    this.acts[i] = null;
  }
  /** Look down a fan of lanes and take the one that gains the most before somebody arrives. */
  protected carry(i: number, me: PlayerBody): Intent {
    const dir = this.dirOf(i);
    const job = i < 11 ? this.jobs[i] : null;
    const goalX = dir > 0 ? 110 * YARD : 10 * YARD;
    if (job?.do === "carry" && this.leg[i] < job.pts.length && !this.facts.caught) {
      const pts = job.pts.map((p) => this.at(p));
      const it = this.follow(i, pts, me.topSpeed * 0.94, 0.62);
      // Trust the play until the line, then his own eyes.
      if (it && me.com[0] < this.losX - 2.3 && !this.threat(me, 1.5)) return this.around(i, { ...it, arms: "carry" });
    }
    // A path the coach drew himself is an instruction, not a suggestion for the first two steps: he runs it, bends off it for
    // a tackler, and comes back to it. How strongly depends on how disciplined he is and how much of it is left.
    let pull: V3 | null = null;
    if (this.drawn && job?.do === "carry" && !this.facts.caught && this.facts.read !== "keep") {
      const pts = this.road(job.pts);
      while (this.leg[i] < pts.length - 1 && (xz(pts[this.leg[i]], me.com) < 1.6 || (pts[this.leg[i] + 1][0] > pts[this.leg[i]][0] && me.com[0] > pts[this.leg[i]][0]))) this.leg[i]++;
      const to = pts[Math.min(this.leg[i], pts.length - 1)];
      const d = flat(sub(to, me.com));
      if (this.leg[i] < pts.length && len(d) > 1.2 && (to[0] > me.com[0] - 1 || me.com[0] < this.losX)) {
        pull = norm(d);
        if (!this.threat(me, 1.9)) return this.around(i, { vel: [pull[0] * me.topSpeed * 0.95, pull[2] * me.topSpeed * 0.95], arms: "carry" });
      } else if (this.leg[i] === pts.length - 1) this.leg[i]++;
    }
    // Caught it by the sideline: kill his momentum and drag the feet before anything else.
    if (this.pendingCatch?.who === i) {
      const out = Math.min(me.com[2], FIELD_W - me.com[2]);
      const side = me.com[2] < FIELD_W / 2 ? -1 : 1;
      if (out < 1.4 && me.comVel[2] * side > 0.4) {
        if (this.toes === null) this.toes = this.rand() < 0.3 + 0.35 * this.q(i, "awr") + 0.35 * this.q(i, "cat");
        if (this.toes) return { vel: [me.comVel[0] * 0.6, -side * 1.5], face: me.yaw, crouch: 0.7, lean: 0.2, arms: "carry" };
      }
    }
    // A quarterback who took off keeps his eyes on the way out he saw.
    const seam = i === 0 && this.escaping ? this.laneNow(me) : null;
    const need = this.clockNeed(i);
    const vis = clamp(this.q(i, "bcv") * this.fx(i, "vision"), 0, 1);
    const [from, to] = i < 11 ? [11, 22] : [0, 11];
    const [mf, mt] = i < 11 ? [0, 11] : [11, 22];
    const convoy: Array<[number, number]> = [];
    for (let m = mf; m < mt; m++) if (m !== i && !this.players[m].down) convoy.push([this.players[m].com[0] - me.com[0], this.players[m].com[2] - me.com[2]]);
    let best = -1e9;
    let pick: V3 = [dir, 0, 0];
    const sp = Math.max(3.5, len(flat(me.comVel)));
    const hx = me.comVel[0] / sp;
    const hz = me.comVel[2] / sp;
    for (let a = -8; a <= 8; a++) {
      const ang = a * 0.17;
      // Rational stand-ins for a fan of headings.
      const c = (1 - ang * ang / 4) / (1 + (ang * ang) / 4);
      const s = ang / (1 + (ang * ang) / 4);
      const ux = dir * c;
      const uz = s;
      let free = 14;
      for (let d = from; d < to; d++) {
        const p = this.players[d];
        if (p.down) continue;
        const blocked = this.heldBy(d).length > 0;
        // Where the man will be, not where he is: a runner with vision cuts against the way they are flowing.
        const soon = blocked ? 0 : 0.24 * vis;
        const rx = p.com[0] - me.com[0] + p.comVel[0] * soon;
        const rz = p.com[2] - me.com[2] + p.comVel[2] * soon;
        if (rx * rx + rz * rz > 260) continue;
        // Time until this lane meets him: he closes at his own speed.
        const along = rx * ux + rz * uz;
        const off = Math.abs(-rx * uz + rz * ux);
        if (along < -1.2) continue;
        const v = blocked ? 0.5 : 5.4 + 1.5 * this.q(d, "spd");
        const w = blocked ? 0.5 : 1.1;
        // Distance down the lane where he can cut it off.
        const cut = off - w <= 0 ? Math.max(0, along - 0.8) : along * (sp / (sp + v * 0.55)) + (Math.max(0, off - w) * sp) / v * 0.8;
        free = Math.min(free, Math.max(0, cut));
      }
      for (let m = mf; m < mt; m++) {
        if (m === i || this.players[m].down) continue;
        const rx = this.players[m].com[0] - me.com[0];
        const rz = this.players[m].com[2] - me.com[2];
        const along = rx * ux + rz * uz;
        if (along > 0.2 && along < 2 && Math.abs(-rx * uz + rz * ux) < 0.55) free = Math.min(free, along + 0.4);
      }
      // Right behind a blocker with his man in front of him, or one looking for somebody: that is where the yards are.
      let help = 0;
      for (const m of convoy) {
        const along = m[0] * ux + m[1] * uz, off = Math.abs(-m[0] * uz + m[1] * ux);
        if (along > 0.9 && along < 6) help = Math.max(help, clamp(1 - Math.abs(off - 0.75) / 1.1, 0, 1) * (1 - along / 9));
      }
      const edge = uz > 0 ? (FIELD_W - 0.7 - me.com[2]) / Math.max(0.05, uz) : (me.com[2] - 0.7) / Math.max(0.05, -uz);
      // The clock decides whether the sideline is a wall or a way out.
      const line = Math.max(0, edge);
      const room = need === "stop" && line < free ? Math.min(free, line + 2.5) : Math.min(free, line);
      const gain = room * c + 0.7 * c + (line < (need === "stop" ? 12 : 7) && Math.abs(uz) > 0.2 ? (need === "stop" ? (line < free ? 3.4 : 1.4) * (0.4 + 0.6 * vis) : need === "run" ? -1.6 * vis : 0) : 0);
      const smoothTurn = 1.6 * (ux * hx + uz * hz);
      const score = gain + smoothTurn + 1.1 * vis * help + (pull ? (3.4 + 1.6 * this.q(i, "awr")) * (ux * pull[0] + uz * pull[2]) : 0) + (seam && seam.gain > 2 ? 3 * (ux * seam.x + uz * seam.z) : 0) + this.noise() * (seam ? 0.4 : 0.9) * (1 - vis);
      if (score > best) {
        best = score;
        pick = [ux, 0, uz];
      }
    }
    const wits = this.wits(i, me);
    if (wits) return wits;
    const move = this.runMove(i, me, pick);
    if (move) return move;
    const near = this.threat(me, 2.2);
    const left = Math.abs(goalX - me.com[0]);
    // Lower the shoulder when contact is coming anyway.
    const lower = near && best < 3.2;
    // Secure it first, then run.
    const pace = this.facts.caught?.who !== i ? 1 : this.t - this.pickT < (this.how2[i] === "rac" ? 0.5 : 0.75) ? 0.45 : 0.69;
    // Traffic: the other arm comes over the ball. It costs him a little speed and it keeps the ball.
    let close = 0;
    for (let d = from; d < to; d++) if (!this.players[d].down && xz(this.players[d].com, me.com) < 1.5) close++;
    if (close >= 2 && this.wrapped !== i && this.rand() < 0.01 + 0.05 * this.q(i, "awr")) { this.wrapped = i; this.wrapTill = this.t + 1; this.note("coverup", i, undefined, true); }
    if (this.wrapped === i && this.t > this.wrapTill) this.wrapped = -1;
    if (this.wrapped === i) return this.twoHands(me, { vel: [pick[0] * me.topSpeed * pace * 0.96, pick[2] * me.topSpeed * pace * 0.96], arms: "carry", crouch: 0.4, lean: 0.25 });
    // Nobody left to beat, and he is the sort who lets them know it.
    const home = Math.abs(goalX - me.com[0]);
    if (home < 13 && home > 1.5 && (this.pl[i].flash ?? 0.5) > 0.68 && need !== "stop" && !this.threat(me, 9)) {
      if (!this.showed) { this.showed = true; this.note("showboat", i, undefined, true); }
      return { vel: [pick[0] * me.topSpeed * pace * 0.88, pick[2] * me.topSpeed * pace * 0.88], arms: "carry", handR: add(me.part(P.chest), [dir * 0.1, 0.55, 0.4]), handVel: me.comVel };
    }
    return { vel: [pick[0] * me.topSpeed * pace, pick[2] * me.topSpeed * pace], arms: "carry", crouch: lower ? 0.45 : 0.05, lean: lower ? 0.25 : left < 2 * YARD ? 0.3 : 0 };
  }
  protected showed = false;
  protected threat(me: PlayerBody, within: number): boolean {
    const [from, to] = me.id < 11 ? [11, 22] : [0, 11];
    for (let d = from; d < to; d++) if (!this.players[d].down && !this.heldBy(d).length && xz(this.players[d].com, me.com) < within) return true;
    return false;
  }

  /** How much later a rusher gets off the ball because of the snap count. Reading the ball instead of the voice is a skill. */
  protected count(i: number): number {
    const c = this.inp.plan.count;
    return c === "first" ? 0.035 : c === "hard" ? 0.02 + 0.1 * (1 - this.q(i, "awr")) : 0;
  }
  // ---------- defense ----------
  protected defense(i: number, me: PlayerBody): Intent {
    const plan = this.inp.def.players[i - 11];
    if (this.whistleAt >= 0) return this.relax(i, me);
    if (me.down) return { vel: [0, 0], rise: true };
    if (!this.snapDone && this.since < 0) {
      const early = this.jumps(i);
      if (early) return early;
      const spot = this.at(plan.at);
      const show = plan.show && this.since < -0.85;
      const line = plan.at.y < 1.6;
      let to = show ? this.at(plan.show!) : spot;
      if (plan.job.do === "man") {
        const r = this.inp.plan.players[plan.job.on];
        // Travel with motion: it tells the quarterback it is man.
        if (r?.motion) to = [spot[0], 0, this.players[plan.job.on].com[2] + (spot[2] - this.at(r.motion.path[r.motion.path.length - 1])[2])];
      }
      if (line && xz(me.com, to) < 0.3) return this.threePoint(me, -1);
      return this.toward(me, to, 4.4, { face: atan2(-1, 0), crouch: line ? 0.75 : 0.35, arms: line ? "stance" : "ready" }, 0.35);
    }
    if (this.since < 0.09 + 0.12 * (1 - this.q(i, "awr")) / this.fx(i, "firstStep") + this.count(i) && plan.job.do === "rush") return { vel: [0, 0], crouch: 0.7, arms: "ready" };
    if (this.ball.mode === "loose") return this.scramble(me);
    const c = this.believed(i);
    if (c >= 11) return c === i ? this.carry(i, me) : this.escort(i, me, c);
    if (this.ball.mode === "air" && this.forward && this.knows(i, "throw", this.hidden(i) + (plan.job.do === "zone" && plan.job.eyes ? (plan.job.eyes === "qb" ? -0.09 : 0.07) : 0))) return this.airDef(i, me);
    const bought = this.jumped.get(i);
    if (bought && this.t < bought.until && !this.facts.thrown && c === this.inp.plan.passer && !this.escaping) {
      const h = this.players[c];
      const d = norm(flat(sub(h.com, me.com)), [-1, 0, 0]);
      // Up to bat it down, and the man with the ball goes right by him.
      if (bought.up) return { vel: [me.comVel[0], me.comVel[2]], face: atan2(d[0], d[2]), jump: 2.1 + 0.5 * me.build.agility, handR: add(me.part(P.chest), [d[0] * 0.25, 0.75, d[2] * 0.25]), handL: add(me.part(P.chest), [d[0] * 0.25, 0.7, d[2] * 0.25]), handVel: me.comVel };
      return this.toward(me, bought.to, me.topSpeed * 0.9, { arms: "run" });
    }
    const jump = this.undercut(i, me);
    if (jump) return jump;
    const qb = this.inp.plan.passer ?? this.inp.plan.snapTo;
    const fooled = this.t < this.bite[i] && this.knows(i, "fake");
    const downfield = c >= 0 && (this.players[c].com[0] > this.losX - 0.3 || this.facts.scramble || (this.facts.caught && c === this.facts.caught.who));
    const keys = this.inp.def.keys;
    // The passer has pulled it down and is coming: whoever is nearest underneath goes and gets him, and the others stop giving ground.
    if (this.tucked && c === qb && !this.facts.thrown && !this.escaping && !downfield && plan.job.do !== "rush" && this.t > this.tucked.at + this.delay[i] * 0.8) {
      if (this.comesUp(i, c)) return this.hunt(i, me, c);
      if (plan.job.do === "zone" && !plan.job.deep) { const him = this.players[c].com; return this.toward(me, [Math.min(me.com[0], this.losX + 8), 0, mix(me.com[2], him[2], 0.35)], 4, { face: atan2(him[0] - me.com[0], him[2] - me.com[2]), arms: "ready", crouch: 0.2 }, 0.3); }
    }
    const runSeen = (this.knows(i, "run", keys === "run" ? -0.1 : keys === "pass" ? 0.12 : 0) && c >= 0) || downfield;
    if (runSeen && c >= 0) {
      const throwBack = this.inp.plan.passer !== null && c === this.inp.plan.passer && !this.facts.thrown && this.players[c].com[0] < this.losX && !this.escaping;
      if (!throwBack || plan.job.do === "rush") return this.hunt(i, me, c);
      // Flea flickers and the like: some have already come up and have to get back.
      if (this.knows(i, "run") && this.t < this.bite[i]) return this.hunt(i, me, c);
    }
    if (fooled && plan.job.do !== "rush") return this.toward(me, [this.losX + 0.5, 0, this.players[6].com[2]], me.topSpeed * 0.8);
    if (this.inp.plan.kind === "run" && !this.draws && plan.job.do !== "rush" && this.since > this.delay[i] + 0.15 && c >= 0 && this.inp.plan.exchanges.length > 0 && plan.job.do !== "man") {
      // Linemen firing out is a run key; good readers step up early.
      const deep = plan.job.do === "zone" && plan.job.deep;
      return this.toward(me, [this.losX + (deep ? 8 : 3.2), 0, mix(me.com[2], this.players[6].com[2], 0.5)], (deep ? 1.6 : 2.2) * (keys === "run" ? 1.6 : keys === "pass" ? 0.4 : 1), { face: atan2(-1, 0), arms: "ready" }, 0.4);
    }
    switch (plan.job.do) {
      case "rush":
        // A looping stunt man lets his partner go first.
        if (this.since < (plan.job.delay ?? 0)) return { vel: [0, 0], crouch: 0.6, arms: "ready" };
        return this.rush(i, me, plan.job.lane, !!plan.job.contain, qb);
      case "man": return this.manCover(i, me, this.manOf(i, plan.job.on), !!plan.job.press, plan.job.shade);
      case "spy": {
        // Mirrors him step for step, and comes downhill the moment he leaves the pocket.
        const him = this.players[plan.job.on];
        if (plan.job.on === qb && (this.outside || this.escaping) && this.t > Math.max(this.outAt, 0) + this.delay[i]) return this.hunt(i, me, qb);
        return this.toward(me, [this.losX + 4, 0, him.com[2] + him.comVel[2] * 0.3], 5, { face: atan2(-1, 0), arms: "ready" }, 0.35);
      }
      default: {
        // The run or pass bind: with him outside and close to the line, the nearest underneath man has to come up.
        if (this.outside && !this.escaping && !plan.job.deep && c === qb && this.t > this.outAt + this.delay[i]) {
          const him = this.players[qb];
          if (this.losX - him.com[0] < 3.2 && xz(him.com, me.com) < 11 && this.nearest(him.com, 11, 22, (d) => this.inp.def.players[d - 11].job.do === "rush") === i) return this.around(i, this.toward(me, add(him.com, scale(flat(him.comVel), 0.4)), me.topSpeed * 0.9, { arms: "ready" }), qb);
        }
        return this.zoneCover(i, me, plan.job);
      }
    }
  }

  /** Who has whom in man coverage once receivers have crossed, and when that was last looked at. */
  protected traded = new Map<number, number>();
  protected tradeAt = -1;
  protected manOf(i: number, on: number): number {
    if (this.since > 0.5 && this.since < 3.2 && !this.facts.thrown && this.t - this.tradeAt > 0.1) {
      this.tradeAt = this.t;
      const men = this.inp.def.players.flatMap((p, k) => (p.job.do === "man" && !this.players[k + 11].down && this.jobs[p.job.on].do === "route" ? [{ d: k + 11, on: this.traded.get(k + 11) ?? p.job.on }] : []));
      for (const a of men) for (const b of men) {
        if (a.d >= b.d || Math.min(this.reads(a.d), this.reads(b.d)) < 0.5) continue;
        if (!trades(this.players[a.d], this.players[b.d], this.players[a.on], this.players[b.on])) continue;
        this.traded.set(a.d, b.on); this.traded.set(b.d, a.on);
        [a.on, b.on] = [b.on, a.on];
      }
    }
    return this.traded.get(i) ?? on;
  }
  protected batted = new Set<number>();
  /** Since when the passer has been running with it behind the line, and whether he is coming straight up or to the side. */
  protected tucked: { at: number; up: boolean } | null = null;
  /** The ones who leave what they are doing for him: a spy always, then the nearest who have nobody deep to look after. */
  protected comesUp(i: number, c: number): boolean {
    const free = (d: number) => { const p = this.players[d], j = this.inp.def.players[d - 11].job; return !p.down && (j.do === "spy" || (j.do === "zone" && !j.deep) || (j.do === "man" && this.jobs[j.on].do !== "route")); };
    if (!free(i)) return false;
    const him = this.players[c].com, mine = xz(this.players[i].com, him);
    if (this.inp.def.players[i - 11].job.do === "spy") return true;
    let ahead = 0;
    for (let d = 11; d < 22; d++) if (d !== i && free(d) && xz(this.players[d].com, him) < mine) ahead++;
    return mine < 17 && ahead < (this.tucked!.up ? 3 : 1);
  }
  /** How far every defender was from the passer when the ball left. */
  protected rushers = new Map<number, number>();
  protected hop = new Map<number, number>();
  protected rush(i: number, me: PlayerBody, lane: Pt, contain: boolean, qb: number): Intent {
    const q = this.players[this.carrier >= 0 ? this.carrier : qb];
    const gap = xz(q.com, me.com);
    const held = this.heldBy(i);
    if (this.ball.holder === q) this.reach(i, q);
    // Not going to get there: hands up in the lane as the arm comes forward.
    if (this.aimAt && this.cockAt >= 0 && !this.facts.thrown && gap > 1.3 && gap < 5.5 && me.com[0] > q.com[0] + 0.8 && !this.batted.has(i)) {
      const to = norm(flat(sub(this.players[this.aimAt.who].com, q.com)), [1, 0, 0]), rel = flat(sub(me.com, q.com));
      if (Math.abs(-rel[0] * to[2] + rel[2] * to[0]) < 0.9 && rel[0] * to[0] + rel[2] * to[2] > 1) {
        this.batted.add(i);
        if (this.rand() < 0.03 + 0.2 * this.q(i, "awr")) { this.hop.set(i, this.t + 0.55); this.note("batdown", i, q.id); }
      }
    }
    if ((this.hop.get(i) ?? 0) > this.t) {
      const d = norm(flat(sub(q.com, me.com)), [-1, 0, 0]), chest = me.part(P.chest);
      return { vel: [d[0] * 1.5, d[2] * 1.5], face: atan2(d[0], d[2]), jump: 1.9 + 0.8 * me.build.agility, handL: add(chest, [d[0] * 0.25 - d[2] * 0.16, 0.85, d[2] * 0.25 + d[0] * 0.16]), handR: add(chest, [d[0] * 0.25 + d[2] * 0.16, 0.85, d[2] * 0.25 - d[0] * 0.16]), handVel: me.comVel };
    }
    if (!held.length && gap < 2.3 && this.ball.holder === q) return this.chaseDown(i, me, q.id);
    const l = this.at(lane);
    const passed = me.com[0] < this.losX - 0.4;
    // Once he is on the run, to where he is going and not to where he was.
    const cutoff = this.outside || this.escaping ? clamp(gap / 9, 0, 0.7) : 0;
    let aim: V3 = passed ? add(q.com, scale(flat(q.comVel), cutoff)) : [l[0], 0, l[2]];
    if (contain && passed && me.com[0] > q.com[0]) aim = [q.com[0], 0, q.com[2] + Math.sign(lane.x) * 1.0];
    if (held.length) {
      // Work to his outside shoulder while he fights the hands off.
      const b = this.players[held[0].by];
      const d = norm(flat(sub(q.com, me.com)), [-1, 0, 0]);
      const side = Math.sign(-(b.com[0] - me.com[0]) * d[2] + (b.com[2] - me.com[2]) * d[0]) || Math.sign(lane.x) || 1;
      const v = 3.2 + 1.8 * this.q(i, "str");
      const w = held[0].work;
      if (me.com[0] < this.losX + 1.2) {
        const move = this.rushMove(i, me, held[0], d);
        if (move) return move;
      }
      const it: Intent = { vel: [(d[0] + d[2] * side * 0.5 * w) * v, (d[2] - d[0] * side * 0.5 * w) * v], face: atan2(d[0], d[2]), crouch: 0.6, lean: 0.15, arms: "ready" };
      this.handsOn(it, b, b.part(P.chest), norm(flat(sub(b.com, me.com))));
      return it;
    }
    const burst = this.t - this.freeSince[i] < 0.6 ? 1 : 0.9;
    return this.around(i, this.toward(me, aim, me.topSpeed * burst, { crouch: 0.2, arms: "ready" }));
  }

  protected manCover(i: number, me: PlayerBody, on: number, press: boolean, shade?: "in" | "out"): Intent {
    const r = this.players[on];
    const job = this.jobs[on];
    // Beaten off the line: a step the wrong way before he can turn and go.
    const lost = this.sold.get(i);
    if (lost && this.t < lost.until && this.since < 1.4) return { vel: lost.vel, crouch: 0.35, arms: "ready" };
    // A back who stays in to block frees him up.
    if (job.do === "block" && this.since > 0.8) {
      if (this.inp.plan.kind !== "run" || this.since > 1.5) return this.toward(me, [Math.min(me.com[0], this.losX + 5), 0, mix(me.com[2], r.com[2], 0.5)], 3, { face: atan2(-1, 0) }, 0.4);
    }
    const skill = this.q(i, "mcv");
    const lag = (0.045 + 0.17 * (1 - skill)) * this.fx(i, "reaction");
    const h = this.seenPos[on];
    const back = Math.min(h.length - 1, Math.floor(lag / (4 * DT)));
    const p = h[h.length - 1 - back] ?? r.com;
    const p2 = h[Math.max(0, h.length - 3 - back)] ?? p;
    const v: V3 = scale(sub(p, p2), 1 / Math.max(DT * 4, 4 * DT * Math.min(2, h.length - 1 - back)));
    const cushion = me.com[0] - r.com[0];
    if (press && this.since < 0.7 && cushion > -0.3 && xz(me.com, r.com) < 2) {
      const d = norm(flat(sub(r.com, me.com)));
      const it: Intent = { vel: [d[0] * 1.6 + 0.8, d[2] * 2.6], face: atan2(d[0], d[2]), crouch: 0.35, arms: "ready" };
      this.handsOn(it, r, r.part(P.chest), d);
      return it;
    }
    const closing = me.comVel[0] - r.comVel[0];
    // Off coverage: backpedal and keep the cushion until he eats it up, then turn and run.
    if (cushion > 2.2 && r.com[0] < this.losX + 12) {
      const back2 = clamp(4.6 - (cushion - 3) * 1.4, 0, 5);
      return { vel: [v[0] > 2 ? back2 : 0, clamp((p[2] - me.com[2]) * 2.4 + v[2] * 0.7, -5, 5)], face: atan2(-1, 0), crouch: 0.25, arms: "ready" };
    }
    void closing;
    // In phase: trail his hip, a step to the inside and over the top.
    // Told which shoulder to take, he gives up the other one.
    const inside = (Math.sign(this.inp.ballY * YARD - p[2]) || 1) * (shade === "out" ? -1 : 1);
    const lead = lag + 0.12;
    const spot: V3 = [p[0] + v[0] * lead + 0.55, 0, p[2] + v[2] * lead + inside * (shade ? 0.75 : 0.45)];
    const d = flat(sub(spot, me.com));
    const want: V3 = [v[0] + d[0] * 2.6, 0, v[2] + d[2] * 2.6];
    const l = len(want);
    const top = me.topSpeed;
    const k = l > top ? top / l : 1;
    return { vel: [want[0] * k, want[2] * k], arms: "run" };
  }

  protected zoneCover(i: number, me: PlayerBody, z: { at: Pt; w: number; h: number; deep?: boolean; eyes?: "qb" | "men" }): Intent {
    const home = this.at(z.at);
    const awr = this.q(i, "zcv");
    // He knows where the marker is. On the last downs whatever is caught in front of it is fine with him.
    const need = this.inp.toGo, g = this.inp.game;
    if (g && g.down >= 3 && need >= 5 && need <= 16 && !z.deep && z.at.y > 3 && z.at.y < need) home[0] += (need - z.at.y) * YARD * 0.55 * this.reads(i);
    // Seconds left and only a touchdown beats them: nobody is let behind.
    if (g && z.deep && g.quarter >= 4 && g.clock < 12 && g.lead < -3) home[0] = Math.min(108 * YARD, Math.max(home[0], this.losX + 26 * YARD));
    let best = -1;
    let val = 1e9;
    // Nobody doubles a man another one already has while a third runs free: they sort them out by who is nearest and whose grass it is.
    const mates = this.inp.def.players.flatMap((x, k) => (k + 11 !== i && x.job.do === "zone" && !!x.job.deep === !!z.deep && !this.players[k + 11].down ? [{ man: this.players[k + 11], home: this.at(x.job.at) }] : []));
    const star = this.inp.game?.habits?.favorite;
    for (let r = 6; r < 11; r++) {
      const p = this.seen(i, r, 0.6);
      const v = this.paceOf(i, r);
      const f: V3 = [p[0] + v[0] * 0.5, 0, p[2] + v[2] * 0.5];
      if (f[0] < this.losX - 1.5) continue;
      const dz = Math.abs(f[2] - home[2]) - (z.w / 2) * YARD;
      const dx = z.deep ? 0 : Math.abs(f[0] - home[0]) - (z.h / 2 + 2) * YARD;
      const out = Math.max(0, dz) + Math.max(0, dx);
      if (out > (z.deep ? 4 : 2)) continue;
      // And the one who gets most of the throws is never forgotten.
      const score = out * 2 + (z.deep ? -f[0] : xz(f, me.com)) + 4.5 * awr * takenBy(me, home, f, mates) - (star?.who === r ? 3.2 * star.share * this.reads(i) : 0);
      if (score < val) {
        val = score;
        best = r;
      }
    }
    const qb = this.players[this.inp.plan.passer ?? 0].com;
    const face = atan2(qb[0] - me.com[0], qb[2] - me.com[2]);
    if (best < 0 && !z.deep && this.since > 0.9) {
      // Nobody in his area: sink underneath the nearest route going deep rather than guard grass.
      let under = -1;
      let near = 8;
      for (let r = 6; r < 11; r++) {
        const p = this.seen(i, r, 0.6);
        if (p[0] < home[0] - 1) continue;
        const d = Math.abs(p[2] - home[2]) + 0.25 * Math.abs(p[0] - me.com[0]);
        if (d < near) {
          near = d;
          under = r;
        }
      }
      if (under >= 0) {
        const p = this.seen(i, under, 0.6);
        const v = this.paceOf(i, under);
        const deepest = this.losX + (13 + 5 * awr) * YARD;
        return this.toward(me, [Math.min(deepest, p[0] + v[0] * 0.5 - 0.6), 0, p[2] + v[2] * 0.4 + Math.sign(this.inp.ballY * YARD - p[2]) * 0.6], me.topSpeed * 0.95, { arms: "run" }, 0.25);
      }
    }
    if (best < 0) return this.toward(me, home, me.topSpeed * (z.deep ? 0.62 : 0.72), { face: this.since > 0.7 ? face : undefined, arms: "ready" }, 0.35);
    const r = this.players[best];
    const p = this.seen(i, best, 0.7);
    if (z.deep) {
      // Nothing gets behind him.
      const depth = Math.max(home[0] - 5, p[0] + 2.2 + Math.max(0, r.comVel[0]) * 1.15);
      const w = 0.62 + 0.3 * awr;
      const spot: V3 = [depth, 0, mix(home[2], p[2] + r.comVel[2] * 0.4, w)];
      const gap = me.com[0] - r.com[0];
      const sp = gap < 9 && r.comVel[0] > 4 ? me.topSpeed : me.topSpeed * 0.75;
      return this.toward(me, spot, sp, { face: sp < me.topSpeed ? face : undefined, arms: "ready" }, 0.3);
    }
    const near = z.eyes === "men" ? 0.5 : 1;
    const spot: V3 = [Math.max(home[0] - 2, p[0] + near), 0, p[2] + Math.sign(this.inp.ballY * YARD - p[2]) * 0.7 * near];
    const pull = z.eyes === "men" ? 1 : (z.eyes === "qb" ? 0.42 : 0.84) + 0.15 * awr;
    return this.toward(me, [mix(home[0], spot[0], pull), 0, mix(home[2], spot[2], Math.min(1, pull + 0.08))], me.topSpeed * 0.92, { face, arms: "ready" }, 0.28);
  }

  /** Break on the throw: get to the ball if he can, otherwise be there when it is caught. */
  /** Extra time a receiver steals by keeping his hands down: the man covering him cannot read the ball off him. */
  protected hidden(i: number): number {
    const r = this.tracker;
    return r >= 0 && r < 11 && xz(this.players[r].com, this.players[i].com) < 6 ? this.delay[i] * (this.fx(r, "hideCatch") - 1) : 0;
  }
  protected airDef(i: number, me: PlayerBody): Intent {
    const m = this.meet(me);
    const near = xz(this.ball.pos, me.com);
    const late = this.tracker >= 0 && m ? xz(m.at, me.com) - xz(m.at, this.players[this.tracker].com) : 0;
    if (near < 9 && this.tracker >= 0 && !(this.swatting[i] > this.t) && xz(this.players[this.tracker].com, me.com) < 2.2 && shouldSwat({ cat: this.q(i, "cat"), awr: this.q(i, "awr"), late, fourth: this.inp.game?.down === 4 })) {
      this.swatting[i] = this.t + 1.2;
      this.note("swat", i, this.tracker);
    }
    const leap = m && xz(m.at, me.com) > 4 ? null : this.goUp(i, me, m);
    if (leap) return leap;
    if (m) {
      const run = xz(m.at, me.com);
      const can = run / me.topSpeed < m.t + 0.12;
      if (can && run < 14) return track(me, m.at, m.t, this.w.vel(this.ball.body));
    }
    if (this.tracker >= 0) {
      const t = this.players[this.tracker];
      const g = xz(t.com, me.com);
      if (g < 32) {
        // Be there when he turns: a step to the goal side of the spot, arriving with the ball.
        // The deepest man who cannot get there in time keeps the play in front of him instead of flying past it.
        const left = Math.max(0, this.catchSpot ? xz(this.ball.pos, this.catchSpot) / Math.max(8, len(flat(this.w.vel(this.ball.body)))) : 0);
        if (this.catchSpot && g > 3 && xz(this.catchSpot, me.com) > me.topSpeed * left + 0.8 && this.deepest(i)) {
          return this.around(i, this.toward(me, add(this.catchSpot, [2.6 + 0.14 * g, 0, 0]), me.topSpeed, {}, 0.45), this.tracker);
        }
        const spot = this.catchSpot && this.ball.pos[1] > 1 ? add(this.catchSpot, [g > 5 ? 1.4 : 0.6, 0, 0]) : add(t.com, scale(t.comVel, clamp(g / 9, 0, 0.8)));
        // Under control at the end, so one step does not beat him.
        return this.around(i, this.toward(me, spot, me.topSpeed, {}, g < 6 ? 0.26 : 0), this.tracker);
      }
    }
    return this.toward(me, this.ball.pos, me.topSpeed * 0.8);
  }

  /** Whether this throw has already been weighed by each man: passes are read once. */
  protected weighed = new Map<number, number>();
  protected jumping = new Map<number, { who: number; until: number }>();
  /**
   * He has watched the quarterback's eyes and shoulders all the way: he leaves for the ball before it is thrown. When the throw
   * comes he is in front of the receiver. When the arm is pulled down he is out of the play.
   */
  protected undercut(i: number, me: PlayerBody): Intent | null {
    if (this.facts.thrown || !this.aimAt || this.cockAt < 0) return null;
    const now = this.jumping.get(i);
    const who = this.aimAt.who;
    if (!now) {
      if (this.weighed.get(i) === who) return null;
      const job = this.inp.def.players[i - 11].job, r = this.players[who], gap = xz(r.com, me.com);
      if (job.do === "rush" || job.do === "spy" || gap > 7 || gap < 1 || r.com[0] < this.losX + 1) return null;
      this.weighed.set(i, who);
      // With nobody behind him he does not gamble.
      const covered = this.players.some((o) => o.id >= 11 && o.id !== i && !o.down && o.com[0] > r.com[0] + 3 && Math.abs(o.com[2] - r.com[2]) < 12);
      const read = this.reads(i), chance = covered && !this.jumping.size ? 0.01 + 0.12 * read * read * read : 0;
      if (this.rand() > chance) return null;
      this.jumping.set(i, { who, until: this.t + 0.7 });
      this.note("jumproute", i, who);
    } else if (this.t > now.until || now.who !== who) return null;
    const at = this.ahead(who, 0.6), from = this.players[this.inp.plan.passer ?? 0].com;
    return this.toward(me, add(at, scale(norm(flat(sub(from, at)), [-1, 0, 0]), 0.75)), me.topSpeed, { arms: "run" });
  }
  protected deepest(i: number): boolean {
    for (let d = 11; d < 22; d++) if (d !== i && !this.players[d].down && this.players[d].com[0] > this.players[i].com[0]) return false;
    return true;
  }

  /** Run him down. Bodies latched onto him still reach for the ball carrier as he goes by. */
  protected hunt(i: number, me: PlayerBody, c: number): Intent {
    const him = this.players[c];
    // He has given himself up. Whoever sees it in time throws on the brakes or goes over the top; the rest are already flying.
    if (this.gaveUp && this.t > this.slidAt + 0.1 + 0.24 * (1 - this.q(i, "awr"))) {
      this.after.delete(i);
      const gap = xz(him.com, me.com);
      const go = flat(me.comVel);
      const speed = len(go);
      const to = norm(flat(sub(him.com, me.com)), [1, 0, 0]);
      const on = (go[0] * to[0] + go[2] * to[2]) / Math.max(0.5, speed);
      if (gap < 1.7 && speed > 3.4 && on > 0.7) return { vel: [go[0], go[2]], jump: 2.3, tuck: true, arms: "ready" };
      const side = go[0] * to[2] - go[2] * to[0] > 0 ? -1 : 1;
      return { vel: [-to[2] * side * 1.6 + go[0] * 0.15, to[0] * side * 1.6 + go[2] * 0.15], face: atan2(to[0], to[2]), arms: "ready", crouch: 0.3 };
    }
    const held = this.heldBy(i);
    const sold = this.sold.get(i);
    if (sold && this.t < sold.until && !this.holding(i)) {
      this.after.delete(i);
      return { vel: sold.vel, crouch: 0.35, arms: "ready" };
    }
    this.reach(i, him);
    const gap = xz(him.com, me.com);
    if (held.length) {
      const b = this.players[held[0].by];
      const d = norm(flat(sub(add(him.com, scale(him.comVel, 0.25)), me.com)), [-1, 0, 0]);
      const v = 1.1 + 1.7 * this.q(i, "str");
      const it: Intent = { vel: [d[0] * v, d[2] * v], face: atan2(d[0], d[2]), crouch: 0.4, arms: "ready" };
      if (gap > 1.5) this.handsOn(it, b, b.part(P.chest), norm(flat(sub(b.com, me.com))));
      return it;
    }
    const dir = this.dirOf(c);
    const front = (me.com[0] - him.com[0]) * dir;
    const loaded = this.launch.get(i);
    if (loaded && this.t < loaded.until) return { vel: [loaded.go[0] * me.topSpeed * 1.04, loaded.go[2] * me.topSpeed * 1.04], face: atan2(loaded.go[0], loaded.go[2]), crouch: gap < 1.8 ? 0.62 : 0.35, lean: gap < 2.4 ? 0.5 : 0.2, arms: "ready", handVel: him.comVel };
    // Somebody has to be behind the pile. The deepest man keeps it in front of him, square and sliding along with the ball,
    // until the runner is through the others or there is nobody left to wait for.
    if (i >= 11 && c < 11 && front > 2.5 && gap > 3.2 && (him.com[0] - this.losX) * dir < 9) {
      let nearer = 0;
      let deeper = false;
      for (let k = 11; k < 22; k++) {
        const p = this.players[k];
        if (k === i || p.down) continue;
        const f = (p.com[0] - him.com[0]) * dir;
        if (f > front) deeper = true;
        if (f > -0.8 && xz(p.com, him.com) < gap - 1 && !this.heldBy(k).length) nearer++;
      }
      if (!deeper && nearer > 0) {
        const cushion = 5.5 + 2.5 * this.reads(i);
        return this.toward(me, [him.com[0] + dir * cushion, 0, him.com[2] + him.comVel[2] * 0.35], me.topSpeed * 0.7, { face: atan2(him.com[0] - me.com[0], him.com[2] - me.com[2]), crouch: 0.25, arms: "ready" }, 0.35);
      }
    }
    // Somebody already has him: the next man in finishes it, low and on the other side, and does not stand and watch.
    const mates = this.holds.filter((h) => h.on === him && h.who !== me);
    if (mates.length && gap < 5 && !this.holding(i)) {
      const first = mates[0].who;
      const away = norm(flat(sub(him.com, first.com)), [dir, 0, 0]);
      const to = add(him.com, add(scale(away, 0.35), scale(flat(him.comVel), clamp(gap / 9, 0, 0.35))));
      if (gap < 1.6 && !this.ganged.has(i)) {
        this.ganged.add(i);
        this.note("gangtackle", i, c, true);
      }
      const hips = him.part(P.pelvis);
      const g = norm(flat(sub(hips, me.com)), [1, 0, 0]);
      const it = this.toward(me, to, me.topSpeed, { crouch: gap < 2 ? 0.85 : 0.2, lean: gap < 2 ? 0.4 : 0.1, arms: "ready" });
      if (gap < 1.7) { it.handL = add(hips, [g[2] * 0.2, -0.12, -g[0] * 0.2]); it.handR = add(hips, [-g[2] * 0.2, -0.12, g[0] * 0.2]); it.handVel = him.comVel; }
      return it;
    }
    // The last man between him and the goal line does not gamble: stay square in front, come down under control.
    const alone = front > 1 && this.lastMan(i, c, front);
    if (alone && !this.stood.has(i) && (him.com[0] - this.losX) * dir > 6) this.stood.add(i);
    if (!alone && this.wantsBigHit(i, me, him, gap, front)) return this.hunt(i, me, c);
    if (gap > 2 && alone) {
      const left = clamp((front - 1.6) * 1.1, 0, me.topSpeed * 0.7);
      const side = clamp((him.com[2] + him.comVel[2] * clamp(gap / 9, 0.1, 0.7) - me.com[2]) * 2.6, -me.topSpeed, me.topSpeed);
      const back = clamp(him.comVel[0] * dir - 3.2 - 0.6 * front, 0, me.topSpeed * 0.8);
      return { vel: [-dir * (left - back), side], face: atan2(him.com[0] - me.com[0], him.com[2] - me.com[2]), crouch: 0.25, arms: "ready" };
    }
    if (gap > (Math.abs(him.com[2] - me.com[2]) > 2 ? 3 : 5) && front > -2 && (him.com[0] - this.losX) * dir > 3 && len(flat(him.comVel)) > 3) return this.around(i, this.angle(i, me, him, dir, gap), c);
    const it = this.chaseDown(i, me, c);
    return gap > 2.6 ? this.around(i, it, c) : it;
  }
  /** Men who have made up their minds to run right through him, which way, and until when. */
  protected launch = new Map<number, { until: number; go: V3 }>();
  /** Joined a tackle somebody else had started; and were the last one back at some point. */
  protected ganged = new Set<number>();
  protected stood = new Set<number>();
  protected judged = new Set<number>();
  /**
   * A clean run at a man who is square to him, with help behind: drop the shoulder and go through him instead of breaking
   * down to wrap. It hurts when it lands. When it does not he is past the play, so only some try, and only once each.
   */
  protected wantsBigHit(i: number, me: PlayerBody, him: PlayerBody, gap: number, front: number): boolean {
    if (gap < 1.5 || gap > 3.8 || front < 0.3 || this.judged.has(i) || this.gaveUp || (this.inp.special ? false : i < 11)) return false;
    const lead = clamp(gap / 11, 0.1, 0.35);
    const go = norm(flat(sub(add(him.com, scale(him.comVel, lead)), me.com)), [1, 0, 0]);
    const mine = dot3(flat(me.comVel), go);
    const closing = mine - dot3(flat(him.comVel), go);
    if (mine < 4.2 || closing < 7) return false;
    this.judged.add(i);
    const nerve = 0.3 + 0.3 * this.q(i, "tak") + 1.1 * (this.fx(i, "hitForce") - 1) + 0.2 * clamp((this.pl[i].weightLb - 190) / 60, 0, 1);
    if (this.rand() > nerve) return false;
    this.launch.set(i, { until: this.t + gap / closing + 0.2, go });
    return true;
  }
  /**
   * Eleven men do not run to one spot. The closest goes at him; whoever is outside keeps him inside, and the ones behind and
   * inside take the cutback, so there is always somebody where he wants to go next. Metres to the side of the runner's path.
   */
  protected leverage(i: number, c: number): number {
    const him = this.players[c];
    const [from, to] = i < 11 ? [0, 11] : [11, 22];
    const mine = xz(this.players[i].com, him.com);
    const side = Math.sign(this.players[i].com[2] - him.com[2]) || 1;
    let ahead = 0;
    let outer = true;
    for (let k = from; k < to; k++) {
      const p = this.players[k];
      if (k === i || p.down || this.heldBy(k).length) continue;
      if (xz(p.com, him.com) < mine - 0.4) ahead++;
      if ((p.com[2] - this.players[i].com[2]) * side > 0.5 && xz(p.com, him.com) < mine + 6) outer = false;
    }
    // Out in the open there are no lanes left to keep: everybody just runs.
    if (!ahead || (him.com[0] - this.losX) * this.dirOf(c) > 13) return 0;
    // Discipline comes with awareness: a poor reader runs to where everybody else is running.
    const wise = 0.35 + 0.65 * this.reads(i);
    const wall = side > 0 ? FIELD_W - him.com[2] : him.com[2];
    // When the clock is their friend, the sideline is what they guard.
    const inside = i >= 11 && this.clockNeed(c) === "stop" ? 1.5 : 1;
    return side * wise * (outer ? Math.min(2 * inside, wall * 0.3 * inside) : -0.6) * clamp((mine - 2.5) / 6, 0, 1);
  }
  /** Pursuit angle: run to where he will be once he is at full stride, not to where he is now. Poor readers aim too flat. */
  protected angle(i: number, me: PlayerBody, him: PlayerBody, dir: number, gap: number): Intent {
    const w = clamp(gap / 6, 0.4, 1) * (0.7 + 0.3 * this.q(i, "awr"));
    const v: V3 = [mix(him.comVel[0], dir * him.topSpeed * 0.93, w), 0, him.comVel[2] * (1 - 0.35 * w)];
    const d = add(flat(sub(him.com, me.com)), [0, 0, this.leverage(i, him.id)]);
    const top = me.topSpeed * 0.96;
    // Where two men at these speeds meet. If they never do, the deepest point he can hope for.
    const a = v[0] * v[0] + v[2] * v[2] - top * top;
    const b = d[0] * v[0] + d[2] * v[2];
    const root = b * b - a * (d[0] * d[0] + d[2] * d[2]);
    let t = 4.5;
    if (root >= 0 && Math.abs(a) > 0.01) for (const x of [(-b - Math.sqrt(root)) / a, (-b + Math.sqrt(root)) / a]) if (x > 0 && x < t) t = x;
    const u = norm(add(d, scale(v, t)), [1, 0, 0]);
    return { vel: [u[0] * me.topSpeed, u[2] * me.topSpeed] };
  }
  protected lastMan(i: number, c: number, front: number): boolean {
    const dir = this.dirOf(c);
    const [from, to] = i < 11 ? [0, 11] : [11, 22];
    for (let k = from; k < to; k++) if (k !== i && !this.players[k].down && (this.players[k].com[0] - this.players[c].com[0]) * dir > front) return false;
    return true;
  }
  protected reach(i: number, him: PlayerBody) {
    if (xz(him.com, this.players[i].com) < (this.heldBy(i).length ? 0.95 : 1.5)) this.after.set(i, him.id);
  }
  protected chaseDown(i: number, me: PlayerBody, c: number): Intent {
    const it = chase(c)(this, me);
    it.follow = true;
    const him = this.players[c];
    const gap = xz(him.com, me.com);
    // Last chance: leave his feet rather than watch him go.
    const rel = sub(him.comVel, me.comVel);
    const d = flat(sub(him.com, me.com));
    const opening = d[0] * rel[0] + d[2] * rel[2] > 0.5;
    // The better tackler knows when he will not get another step, and does not leave his feet before that.
    const dir = this.dirOf(c);
    const goal = ((dir > 0 ? 110 * YARD : 10 * YARD) - him.com[0]) * dir;
    const reachable = gap > 0.95 && gap < 1.7 + 0.3 * this.q(i, "tak");
    // Nobody goes low at a man who has been jumping over people all day.
    const wary = this.inp.game?.habits?.tell === "hurdle" ? 0.35 : 1;
    if (reachable && (opening || goal < 1.6) && len(flat(me.comVel)) > 3.5 && !this.holding(i) && this.rand() < (0.1 + 0.12 * this.q(i, "tak")) * wary) {
      // A small man does not meet a big one up high.
      this.note(this.pl[c].weightLb - this.pl[i].weightLb > 34 ? "cutstick" : "divetackle", i, c);
      return { ...it, dive: true };
    }
    return it;
  }

  // ---------- loose ball ----------
  protected scramble(me: PlayerBody, far = false): Intent {
    const b = this.ball.pos;
    const v = this.w.vel(this.ball.body);
    const d = xz(b, me.com);
    if (d > 16 && !far) return this.toward(me, b, 3);
    // Somebody else is about to get it: leave the feet and land on it. With nobody near, stay up, scoop it and go.
    if (!me.down && !me.flying && b[1] < 0.6 && d > 0.7 && d < 1.9 && len(flat(me.comVel)) > 2.4 && this.t > (this.spent[me.id] ?? 0)) {
      const rival = this.nearest(b, me.id < 11 ? 11 : 0, me.id < 11 ? 22 : 11);
      if (rival >= 0 && xz(this.players[rival].com, b) < 2.4 && this.rand() < 0.2 + 0.5 * this.q(me.id, "awr")) {
        this.spent[me.id] = this.t + 1.6;
        this.note("fallon", me.id);
        const to = norm(flat(sub(b, me.com)), [1, 0, 0]);
        return { vel: [to[0] * me.topSpeed, to[2] * me.topSpeed], dive: true, handL: b, handR: b, handVel: v };
      }
    }
    const it = this.toward(me, [b[0] + v[0] * clamp(d / 9, 0.25, 0.8), 0, b[2] + v[2] * clamp(d / 9, 0.25, 0.8)], me.topSpeed, { crouch: d < 1.8 ? 0.95 : 0, lean: d < 1.8 ? 0.6 : 0 });
    if (d < 1.3) {
      it.handL = b;
      it.handR = b;
      it.handVel = v;
    }
    return it;
  }
  /** What a man does with a moment that is his: each his own way, and always the same way. */
  protected party(i: number, me: PlayerBody): Intent | null {
    const gone = this.t - this.whistleAt;
    const f = this.facts;
    const hero = f.end === "touchdown" ? f.carrier : f.sack;
    if (hero < 0 || me.down || gone < 0.45) return null;
    const ours = hero < 11 === i < 11;
    const u = clamp((gone - 0.45) / 0.35, 0, 1);
    const front = qAxis([0, 1, 0], me.yaw);
    const chest = me.part(P.chest);
    const other = this.carrier === i && me.carries === "L" ? -1 : 1;
    const put = (x: number, y: number, z: number) => add(chest, qRot(front, [x * me.k * other, y * me.k, z * me.k]));
    const slow: [number, number] = [me.comVel[0] * 0.55 * (1 - u), me.comVel[2] * 0.55 * (1 - u)];
    const beat = sin(this.t * 9 + i);
    const holds = this.carrier === i;
    if (i === hero) switch ((this.pl[i].id + (f.end === "touchdown" ? 0 : 1)) % 5) {
      case 0: return { vel: slow, handL: put(0.34, 0.62, 0.05), handR: holds ? undefined : put(-0.34, 0.62, 0.05), handVel: me.comVel, arms: holds ? "carry" : "ready", look: add(me.com, [0, 30, 0]) };
      // Both arms bent and squeezed.
      case 1: return { vel: slow, handL: put(0.4, 0.28 + 0.03 * beat, 0.2), handR: holds ? undefined : put(-0.4, 0.28 + 0.03 * beat, 0.2), handVel: me.comVel, crouch: 0.28, arms: holds ? "carry" : "ready" };
      // One finger to the sky.
      case 2: return { vel: slow, handL: put(0.14, 0.72, 0.12), handVel: me.comVel, arms: holds ? "carry" : "stance", look: add(me.com, [0, 30, 0]) };
      // A hop with his arms out.
      case 3: return { vel: slow, jump: gone > 1 && gone < 1.05 ? 2.1 : undefined, handL: put(0.55, 0.2, 0.1), handR: holds ? undefined : put(-0.55, 0.2, 0.1), handVel: me.comVel, arms: holds ? "carry" : "ready" };
      // Turns to the crowd and waves for more.
      default: return { vel: slow, face: atan2(0, me.com[2] < FIELD_W / 2 ? -1 : 1), handL: put(0.3, 0.3 + 0.22 * beat, 0.25), handR: holds ? undefined : put(-0.3, 0.3 + 0.22 * beat, 0.25), handVel: me.comVel, arms: holds ? "carry" : "ready" };
    }
    const him = this.players[hero];
    const gap = xz(him.com, me.com);
    if (ours) {
      if (gap > 22) return gone > 0.9 ? { vel: slow, handL: put(0.26, 0.6, 0.1), handR: put(-0.26, 0.6, 0.1), handVel: me.comVel } : null;
      // Over to him, then hands up around him.
      if (gap > 1.7) return this.around(i, this.toward(me, him.com, Math.min(me.topSpeed * 0.62, 5), { look: him.part(P.head) }, 0.5), hero);
      return { vel: [0, 0], face: atan2(him.com[0] - me.com[0], him.com[2] - me.com[2]), handL: put(0.2, 0.34, 0.34), handR: put(-0.2, 0.34, 0.34), handVel: me.comVel, look: him.part(P.head) };
    }
    // The other side: hands on hips, head down, walking it off.
    return { vel: [slow[0] * 0.5, slow[1] * 0.5], handL: put(0.24, -0.32, 0.06), handR: put(-0.24, -0.32, 0.06), handVel: me.comVel, look: add(me.com, qRot(front, [0, -0.9, 1.6])) };
  }
  protected relax(i: number, me: PlayerBody): Intent {
    const party = this.party(i, me);
    if (party) return party;
    const v = Math.max(0, 1 - (this.t - this.whistleAt) / 1.1);
    // Off whoever is lying at his feet, rather than standing in him.
    if (!me.down) for (const o of this.players) if (o !== me && o.down && xz(o.com, me.com) < 0.85) {
      const off = norm(flat(sub(me.com, o.com)), [1, 0, 0]);
      return { vel: [off[0] * 1.5, off[2] * 1.5], face: atan2(-off[0], -off[2]), arms: "ready" };
    }
    return { vel: [me.comVel[0] * 0.75 * v, me.comVel[2] * 0.75 * v], arms: "stance", rise: this.t > this.whistleAt + 0.9 };
  }

  // ---------- the tick ----------
  tick() {
    if (this.snapDone && this.whistleAt < 0) (this.crew ??= new Crew(this.losX)).run(DT, this.ball.pos);
    if (this.step % 4 === 0) {
      this.players.forEach((p, i) => {
        const h = this.seenPos[i];
        h.push(flat(p.com));
        if (h.length > 24) h.shift();
      });
      const c = this.carrier;
      for (const [who, on] of [...this.after]) if (on !== c) this.after.delete(who);
    }
    // Through the hips, low: a push up high only tips him over.
    let pushed = 0;
    for (const { by, on, newtons, until } of this.behind.values()) { if (this.t > until || on.down || by.down) continue; pushed++; this.w.force(on.parts[P.pelvis], [newtons * 0.7, newtons * 0.1, 0]); this.w.force(on.parts[P.chest], [newtons * 0.3, 0, 0]); this.w.force(by.parts[P.pelvis], [-newtons * 0.35, 0, 0]); }
    if (pushed && !this.events.some((e) => e.kind === "move" && e.move === "tushpush")) this.note("tushpush", this.carrier, undefined, true);
    if (this.shove && this.t < this.shove.until) {
      const { by, on, dir, newtons } = this.shove;
      this.w.force(on.parts[P.chest], scale(dir, newtons));
      this.w.force(by.parts[P.chest], scale(dir, -newtons));
    }
    this.snap();
    this.fight();
    super.tick();
    this.rules();
  }

  protected snap() {
    if (this.whistleAt >= 0 || this.snapDone || this.since < 0) return;
    const qb = this.players[this.inp.plan.snapTo];
    if (this.snapGive === 0) {
      this.snapGive = this.t;
      this.log("snap", this.inp.plan.snapTo, 3);
      this.lined();
      this.tell("snap");
    }
    const from: V3 = [this.losX, 0.12, this.inp.ballY * YARD];
    const hands = scale(add(qb.hand("L"), qb.hand("R")), 0.5);
    const far = xz(from, qb.com);
    const secs = clamp(far / 11.5, 0.12, 0.6);
    const u = clamp((this.t - this.snapGive) / secs, 0, 1);
    const p: V3 = [mix(from[0], hands[0], u), mix(from[1], hands[1], u) + (far > 3 ? 0.35 : 0.1) * 4 * u * (1 - u), mix(from[2], hands[2], u)];
    this.ball.set(p, noseTo([-1, 0.2, 0.001]));
    if (u >= 1) {
      this.ball.give(qb, true);
      this.hands.push({ t: this.t, who: this.inp.plan.snapTo });
      this.snapDone = true;
      this.leg.forEach((_, i) => (this.leg[i] = 0));
    }
  }

  /** How the offense stood as the ball moved: one man may be on his way sideways, nobody may be on his way forward. */
  protected lined() {
    if (this.inp.special) return;
    const moving = this.players.slice(6, 11).filter((p) => len(flat(p.comVel)) > 1.7);
    const early = moving.find((p) => p.comVel[0] > 1.9);
    if (early) this.foul("Illegal motion", early.id, early.comVel[0] / 1.7, early.id);
    else if (moving.length > 1) this.foul("Illegal shift", moving[1].id, 1.2, moving[1].id);
  }
  protected holdOf(p: PlayerBody): number {
    // Reaching for the ball is not wrapping up.
    const loose = (p.id >= 11 && this.inp.def.tackle === "strip" ? 0.78 : 1) * (this.launch.has(p.id) && this.t < this.launch.get(p.id)!.until ? 0.6 : 1);
    return loose * (730 + 1180 * this.q(p.id, "tak") + 500 * this.q(p.id, "str")) * this.fx(p.id, "grip") * (1 - 0.2 * this.inp.weather.wet) * (this.heldBy(p.id).length ? 0.28 : 1) * (this.t < (this.slick.get(p.id) ?? -1) ? 0.5 : 1);
  }
  protected loadOn(runner: PlayerBody, by: PlayerBody): number {
    // Every extra man hanging on makes each of them count for more.
    const men = new Set(this.holds.filter((h) => h.on === runner).map((h) => h.who.id)).size;
    return (1 + 0.45 * Math.max(0, men - 1)) * 0.92 * clamp((1.3 - 0.45 * this.q(runner.id, "bcv") - 0.2 * this.q(runner.id, "str")) * (0.75 + 0.45 * this.q(by.id, "tak")) * clamp(this.pl[by.id].weightLb / this.pl[runner.id].weightLb, 0.7, 1.35), 0.35, 1.8) * (this.heldBy(by.id).length ? 0.35 : 1) * (this.trucking(runner.id) ? 0.6 : 1) * (this.facts.caught?.who === runner.id ? 2 : 1) / this.fx(runner.id, "balance");
  }

  protected trucking(i: number) {
    const a = this.acts[i];
    return !!a && a.move === "truck" && a.ok && this.t < a.until;
  }
  /** Anyone whose hands reach the ball may try to hold on to it. */
  protected catching() {
    const b = this.ball;
    if (b.mode !== "air" || b.scripted || this.whistleAt >= 0) return;
    const v = this.w.vel(b.body);
    for (const p of this.players) {
      const i = p.id;
      const laid = p.stretched(this.t);
      if ((p.down && !laid) || this.t - this.tries[i] < 0.3 || dist(p.com, b.pos) > 2.2) continue;
      if (this.t - this.thrownAt < 0.18 && i === this.facts.passer) continue;
      if (this.forward && i < 6 && this.t - this.thrownAt < 0.5) continue;
      // A toss is for one man. The others in the backfield keep their hands off it unless it gets away.
      if (!this.forward && this.lateralTo >= 0 && i < 11 && i !== this.lateralTo && this.t - this.thrownAt < 0.6) continue;
      const l = p.hand("L");
      const r = p.hand("R");
      const mid = scale(add(l, r), 0.5);
      const rel = sub(v, p.comVel);
      const rr = rel[0] * rel[0] + rel[1] * rel[1] + rel[2] * rel[2];
      const to = sub(b.pos, mid);
      const u = clamp(-(to[0] * rel[0] + to[1] * rel[1] + to[2] * rel[2]) / Math.max(1e-6, rr), 0, DT);
      const near = add(b.pos, scale(rel, u));
      const dl = dist(near, l);
      const dr = dist(near, r);
      const first = Math.min(dl, dr);
      const swat = this.swatting[i] > this.t;
      // Hands that arrive on time cover more of the ball's path. A pitch comes soft, from a man he is watching.
      const soft = !this.forward && this.lateralTo === i;
      const early = (soft ? 1.35 : 1) / this.fx(i, "catchTiming");
      const mitts = dist(near, mid);
      const both = laid ? first < 0.36 * early : (first < 0.3 * early && Math.max(dl, dr) < 0.62 * early) || dist(near, mid) < 0.26 * early;
      const paw = this.t < (this.oneHand[i] ?? 0);
      const one = first < (swat ? 0.27 : paw ? 0.31 + 0.07 * this.gift(i) : 0.23) * early;
      if (!both && !one) continue;
      // One hand is there and the ball is still coming in between the two: he lets the other one close on it.
      if (!both && this.forward && i === this.tracker && !swat && !paw && u >= DT * 0.999 && mitts < 0.7) continue;
      this.tries[i] = this.t;
      if (i >= 1 && i <= 5 && this.forward) continue;
      const speed = Math.sqrt(rr);
      const need = (0.41 * speed * speed) / (2 * 0.28);
      const eyes = soft || this.t - this.thrownAt > this.delay[i] ? 1 : 0.5;
      const cat = this.q(i, "cat");
      const body = (p.shock * (1.1 - 0.5 * cat)) / this.fx(i, "catchContact");
      const crowd = this.players.some((o) => o.id < 11 !== i < 11 && !o.down && xz(o.com, p.com) < 0.95) ? 0.5 + 0.28 * cat * this.fx(i, "catchContact") : 1;
      // With nobody near him he turns to it, watches it all the way in and has both hands ready.
      const alone = i === this.tracker && this.forward && crowd === 1 && !this.players.some((o) => o.id < 11 !== i < 11 && !o.down && xz(o.com, p.com) < 2) ? 1.3 : 1;
      const grip = alone * (soft ? 1.9 : 1) * (both ? 690 : paw ? 410 + 240 * this.gift(i) : 250) * (0.42 + 0.7 * cat) * this.fx(i, "catchGrip") * eyes * crowd * clamp(1 - 0.3 * body, 0.25, 1) * (1 - 0.22 * this.inp.weather.wet - 0.08 * this.inp.weather.snow - 0.07 * (this.inp.weather.cold ?? 0) - 0.08 * (this.inp.weather.murk ?? 0)) * (soft ? 1.1 : clamp(1.5 - 2.4 * (both ? mitts : first), 0.6, 1.45)) * (i >= 11 ? 0.7 : 1) * this.handsOf(i);
      // Defenders arrive to knock it down. Only a few of the balls they touch are ones they can bring in.
      // A ball already knocked up in the air is a gift.
      const popped = speed < 8;
      const plays = swat && !popped ? false : i < 11 || !this.forward || (both && mitts < (0.2 + 0.2 * cat) * (popped ? 1.35 : 1) * this.fx(i, "catchGrip"));
      if (plays && grip >= need) {
        b.pos = near;
        b.give(p, true);
        this.caught(i);
        return;
      }
      // Off the hands, still alive until it hits the ground.
      // It comes off the hand the way it met it: some of its own speed kept, thrown back off the palm, and carried by the swing.
      const palm = p.hand(dist(p.hand("L"), b.pos) < dist(p.hand("R"), b.pos) ? "L" : "R"), away = norm(sub(b.pos, palm), [0, 1, 0]), into = Math.min(0, dot3(sub(v, p.comVel), away));
      const off = add(add(scale(v, 0.3), scale(p.comVel, 0.25)), scale(away, -into * 0.32));
      b.release([off[0] + this.noise() * 1.1, clamp(off[1], -1, 2) + 0.9 + this.rand() * 1.5, off[2] + this.noise() * 1.1], add(scale(this.w.spin(b.body), 0.25), [this.noise() * 8, this.noise() * 6, this.noise() * 8]), "air");
      if (i < 11) {
        if (this.forward && both) this.facts.dropped = true;
        this.log("drop", i, undefined, speed);
      } else {
        this.facts.tippedBy = i;
        this.facts.dropped = false;
        this.log("tip", i, undefined, speed);
        this.cameOff(i, "swat", "leapswat", "batdown", "jumproute");
      }
      return;
    }
  }

  protected caught(i: number) {
    this.pickT = this.t;
    if (!this.forward) {
      this.log(this.lateralTo === i ? "catch" : "recovery", i);
      this.lateralTo = -1;
      this.begin(i);
      if (i < 11) this.readyToThrow(i);
      if (i >= 11) this.turnover(i);
      return;
    }
    this.pendingCatch = { who: i, t: this.t, feet: [], complete: null, at: this.ball.pos };
    this.facts.caught = this.pendingCatch;
    this.log(i < 11 ? "catch" : "interception", i, undefined, 0);
    this.toes = null;
    this.cameOff(i, "onehand", "jumpcatch", "divecatch", "shoestring", "backshoulder");
    this.cameOff(i, "jumproute");
    // The hard throws only count when somebody on his side catches them.
    if (i < 11) for (const e of this.events) if (e.kind === "move" && (e.move === "nolook" || e.move === "sidearm" || e.move === "jumpthrow" || e.move === "divethrow")) e.clean = 1;
    this.facts.dropped = false;
    this.facts.airYards = this.yards(this.ball.pos) - this.inp.los;
    if (i < 11) this.facts.target = i;
  }
  /** Whether this receiver is going to get his feet down. Null until it comes up. */
  protected toes: boolean | null = null;
  protected turnover(i: number) {
    this.tell("turnover");
    for (const l of [...this.latches]) this.unlatch(l, 0.2);
    this.after.clear();
    this.begin(i);
  }

  /** Everything the officials will need, read off the bodies. */
  protected contacts() {
    const ball = this.ball, run = this.carrier >= 0 && this.snapDone ? this.players[this.carrier] : null;
    // Nobody near him, nobody on him: his own cuts do not take a runner off his feet. Wet grass still can.
    if (run && !run.down && this.t - this.felt > 0.45 && !run.burden && this.acts[run.id]?.move !== "slip") run.shock *= 0.86;
    for (const c of this.w.contacts) {
      const a = this.w.owner(c.a);
      const b = this.w.owner(c.b);
      if (a >= 0 && b >= 0 && a !== b && c.speed > 1.5 && a < 11 !== b < 11) this.collide(a, b, c.speed);
      if (c.a === 0 && c.b === ball.body) {
        if (ball.mode === "air") {
          this.landed = ball.pos;
          if (this.forward) this.finish("incomplete", ball.pos);
          else {
            ball.mode = "loose";
            this.fumbled(this.lateralTo >= 0 ? this.lateralTo : this.facts.carrier, -1);
          }
        }
      }
    }
  }
  protected collide(a: number, b: number, speed: number) {
    const [p, q] = [this.players[a], this.players[b]];
    const closing = Math.max(0, -dot3(sub(q.comVel, p.comVel), norm(sub(q.com, p.com))));
    const c = this.carrier;
    if (a === c || b === c) this.felt = this.t;
    const key = `${a}-${b}`;
    if (!this.touched.has(key)) {
      this.touched.add(key);
      this.log("contact", a, b, closing);
    }
    this.meeting(a, b, closing);
    // Interference: arriving early and moving him while the ball is still up.
    if (this.ball.mode === "air" && this.forward && c < 0 && this.tracker >= 0 && (a === this.tracker || b === this.tracker) && this.tracker < 11) {
      const d = a === this.tracker ? b : a;
      const left = xz(this.ball.pos, this.players[this.tracker].com) / Math.max(6, len(this.w.vel(this.ball.body)));
      const playing = this.meet(this.players[d]);
      const onBall = playing !== null && xz(playing.at, this.players[d].com) < 1.3;
      if (closing > 2.6 && left > 0.2 && !onBall && !this.pushed.has(key)) {
        this.pushed.add(key);
        void this.rand();
        this.foul("Defensive pass interference", d, closing * clamp(0.5 + left, 0, 1.6), this.tracker, { spotFoul: Math.max(1, this.yards(this.players[this.tracker].com) - this.inp.los) });
      }
    }
    if (c < 0 || (a !== c && b !== c)) return;
    const by = a === c ? b : a;
    const through = this.launch.get(by);
    const lands = !!through && this.t < through.until && closing > 5;
    const force = closing * (this.pl[by].weightLb / 220) * this.fx(by, "hitForce") * (lands ? 1.18 : 1);
    if (lands) {
      this.launch.delete(by);
      // His whole weight arrives at once, under the pads.
      this.players[c].shock += clamp((force - 5) * 0.3, 0, 2.4);
      // Up through the pads and out the other side: the runner goes back where he came from.
      const go = through!.go;
      if (this.whistleAt < 0) this.shove = { by: this.players[by], on: this.players[c], dir: norm([go[0], 0.2, go[2]]), newtons: clamp(700 + 230 * (force - 5), 700, 2300), until: this.t + 0.075 };
      this.note("bighit", by, c, true).value = force;
      // A clean shot puts him down. Only a strong man keeps his feet, and not often; when he does, it was one to remember for him.
      const him = this.players[c], stands = clamp(0.06 + 0.16 * this.q(c, "str") + 0.1 * this.q(c, "bcv") - 0.045 * (force - 7), 0.02, 0.24);
      if (this.whistleAt < 0 && this.rand() > stands) {
        him.knock(force > DECLEAT ? 1.9 : 1.35);
        // The hardest of them take both feet off the ground.
        if (force > DECLEAT) { this.shove!.newtons = clamp(1900 + 300 * (force - DECLEAT), 1900, 3000); this.shove!.dir = norm([go[0], 0.42, go[2]]); this.note("decleat", by, c, true).value = force; }
      }
    }
    // Bent over, crown of the helmet first, into a man he could have tackled with his shoulder.
    if (c < 11 && by >= 11 && !this.inp.special && this.whistleAt < 0) {
      const him = this.players[by], head = him.part(P.head), low = clamp((him.part(P.chest)[1] + 0.2 * him.k - head[1]) / (0.25 * him.k), 0, 1);
      this.foul("Lowering the head to initiate contact", by, closing * low * clamp(1.6 - dist(head, this.players[c].part(P.chest)) * 1.4, 0, 1.2), c);
    }
    this.hits.push(by);
    if (force > this.facts.hitForce) this.facts.hitForce = force;
    if (this.t - this.tries[c] < 0.12 && this.hits.length > 1) return;
    if (closing < 2.4 || speed < 2.2) return;
    this.tries[c] = this.t;
    // Knocked out before he had it.
    const pc = this.pendingCatch;
    if (pc && pc.complete === null && pc.who === c) {
      const hold = (3.6 + 5.2 * this.q(c, "cat")) * this.fx(c, "catchContact") * (0.62 + clamp(1.5 * this.offBall(by), 0, 0.8));
      if (force > hold) {
        this.ball.release(add(scale(this.players[c].comVel, 0.5), [this.noise() * 2, 1, this.noise() * 2]), [this.noise() * 8, 0, 8], "air");
        this.facts.tippedBy = by;
        this.facts.caught = null;
        this.pendingCatch = null;
        this.log("tip", by, c, force);
        // Hit as it arrives: the ball goes one way and he goes the other.
        if (force > 7.5) { this.note("jarred", by, c, true).value = force; this.players[c].knock(1.5); }
        return;
      }
    }
    const qb = c === this.inp.plan.passer && !this.facts.thrown && this.players[c].com[0] < this.losX && !this.escaping;
    // Nobody told the quarterback: a rusher at full speed from where he was not looking.
    if (qb && by >= 11 && closing > 5.6 && !this.players[c].down && this.players[by].com[0] < this.players[c].com[0] + 0.2) {
      this.note("blindside", by, c, true).value = force;
      this.players[c].knock(1.6);
    }
    const carryHold = (lands ? 0.86 : 1) * (qb ? 11 : 15.5) * (0.8 + 0.45 * this.q(c, "bcv") + 0.15 * this.q(c, "str")) * this.fx(c, "ballSecurity") * this.exposed(c) * (1 - 0.2 * this.inp.weather.wet - 0.05 * this.inp.weather.snow) * (1 - 0.12 * (this.pl[c].tired ?? 0));
    // Where the hat, the shoulder or a fist lands decides it as much as how hard: on the ball, or a foot away from it.
    const r = clamp(0.03 + 1.25 * this.offBall(by), 0, 1);
    // A tackler close enough to the ball may swing at it instead of wrapping up.
    let fist: PlayLogEvent | null = null;
    if (this.strips(by) && r < 0.45) { this.punched.add(by); fist = this.note("punchout", by, c); }
    else if (by >= 11 && r < 0.32 && !this.punched.has(by) && this.hits.length > 1) {
      this.punched.add(by);
      if (this.rand() < 0.06 + 0.14 * this.q(by, "tak") * this.q(by, "awr")) fist = this.note("punchout", by, c);
    }
    if (force * (by >= 11 && this.inp.def.tackle === "strip" ? 1.7 : 1) * (fist ? 1.45 : 1) > carryHold * (lands && !qb ? 0.4 + 5 * r : 0.62 + (qb ? 10 : 22) * r)) { this.knockLoose(c, by, force); if (fist && this.facts.fumble?.by === c) fist.clean = 1; }
  }
  protected punched = new Set<number>();
  /** How far the nearest hard part of this man, helmet or forearm, is from the ball, in metres. */
  protected offBall(by: number): number {
    const him = this.players[by];
    return Math.max(0, Math.min(...[P.head, P.foreL, P.foreR].map((n) => dist(him.part(n), this.ball.pos) - (n === P.head ? 0.16 : 0.09))));
  }
  protected knockLoose(c: number, by: number, force: number) {
    if (this.facts.fumble) return;
    this.fumbled(c, by);
    this.log("fumble", c, by, force);
    // It squirts out on the far side of whoever knocked it loose, and faster the harder he came.
    const him = this.players[c], hit = this.players[by], way = hit ? norm(flat(sub(him.com, hit.com)), [1, 0, 0]) : ([0, 0, 0] as V3);
    const v = add(add(scale(him.comVel, 0.55), scale(way, clamp(force * 0.16, 0, 2.2))), [this.noise() * 1.7, 1.1 + this.rand() * 1.6, this.noise() * 1.7]);
    this.ball.release(v, [this.noise() * 14, this.noise() * 8, this.noise() * 14], "loose");
  }
  protected fumbled(by: number, forcedBy: number) {
    this.facts.fumble ??= { by, forcedBy, recovered: -1, spot: this.yards(this.ball.pos) };
    this.after.clear();
    this.tell("loose");
  }
  protected pickup() {
    const b = this.ball;
    if (b.pos[1] > 0.95 || b.scripted || this.whistleAt >= 0) return;
    for (const p of this.players) {
      const gap = xz(p.com, b.pos);
      if (gap > 0.75 || this.t - this.tries[p.id] < 0.12) continue;
      this.tries[p.id] = this.t;
      const sure = 0.28 + 0.3 * this.q(p.id, "awr") + (p.down ? 0.16 : this.threat(p, 3.2) ? 0 : 0.16) - 0.05 * len(this.w.vel(b.body));
      if (this.rand() > sure) {
        const k = add(scale(this.w.vel(b.body), 0.6), [this.noise() * 1.8, 0.7, this.noise() * 1.8]);
        b.release(k, [this.noise() * 10, 0, this.noise() * 10], "loose");
        continue;
      }
      b.give(p, true);
      this.facts.fumble && (this.facts.fumble.recovered = p.id);
      this.log("recovery", p.id);
      const crowd = this.threat(p, 3.2);
      this.cameOff(p.id, "fallon");
      if (!crowd && !p.down) this.note("scoop", p.id, undefined, true);
      this.pickT = this.t;
      if (p.id >= 11 !== (this.facts.interceptor >= 0)) this.turnover(p.id);
      else this.begin(p.id);
      this.forward = false;
      if (crowd && !p.down) p.fall(this.t);
      return;
    }
  }

  protected rules() {
    if (this.whistleAt >= 0) return;
    const b = this.ball;
    if (b.mode === "loose") this.pickup();
    const sp = b.holder ? len(flat(b.holder.comVel)) : 0;
    if (b.holder && sp > this.facts.maxSpeed) this.facts.maxSpeed = sp;
    // Feet after a catch.
    const pc = this.pendingCatch;
    if (pc && pc.complete === null) {
      const p = this.players[pc.who];
      const dt = this.t - pc.t;
      for (const f of [P.footL, P.footR, P.pelvis, P.chest]) {
        const at = p.part(f);
        const low = f === P.pelvis || f === P.chest ? 0.3 : 0.095;
        if (at[1] > low * p.k || pc.feet.some((x) => (x as { f?: number }).f === f)) continue;
        pc.feet.push({ t: dt, inside: Math.min(at[2], FIELD_W - at[2], 120 * YARD - at[0]), f } as { t: number; inside: number });
      }
      const body = pc.feet.find((x) => ((x as { f?: number }).f ?? 0) < 8);
      const steps = pc.feet.filter((x) => ((x as { f?: number }).f ?? 0) >= 8);
      const out = pc.feet.find((x) => x.inside < 0);
      const down = steps.length >= 2 || body;
      if (out && (!down || pc.feet.indexOf(out) < 2)) {
        pc.complete = false;
        pc.reason = steps.length > 1 || pc.feet.indexOf(out) === 1 ? "The second foot was out of bounds" : "The first foot down was out of bounds";
        this.finish("incomplete", b.pos);
        return;
      }
      if (down && dt > 0.22) {
        pc.complete = true;
        this.pendingCatch = null;
        if (this.toes) this.note("toetap", pc.who, undefined, true);
        if (pc.who >= 11) {
          this.facts.interceptor = pc.who;
          this.facts.intSpot = this.yards(pc.at);
          this.turnover(pc.who);
        } else {
          this.begin(pc.who);
          this.tell("run");
        }
      }
    }
    const h = b.holder;
    if (h) {
      this.facts.carrier = h.id;
      const dir = this.dirOf(h.id);
      const front = b.pos[0] + dir * 0.14;
      const goal = dir > 0 ? 110 * YARD : 10 * YARD;
      const inBounds = b.pos[2] > 0 && b.pos[2] < FIELD_W;
      if (this.snapDone && (front - goal) * dir > 0 && inBounds && (!this.pendingCatch || this.pendingCatch.complete)) {
        this.finish("touchdown", b.pos);
        return;
      }
      if (this.pendingCatch === null) for (const f of [P.footL, P.footR, P.pelvis]) {
        const at = h.part(f);
        const low = f === P.pelvis ? 0.3 : 0.12;
        if (at[1] < low && (at[2] < 0.03 || at[2] > FIELD_W - 0.03 || at[0] < 0 || at[0] > 120 * YARD)) {
          this.finish("out", b.pos);
          return;
        }
      }
      if (h.down && this.snapDone && this.tackled(h) && (h.part(P.pelvis)[1] < (this.gaveUp ? 0.27 * h.k : 0.55) || (!this.gaveUp && Math.min(h.part(P.foreL)[1], h.part(P.foreR)[1], h.part(P.shinL)[1], h.part(P.shinR)[1]) < 0.1))) {
        const pc2 = this.pendingCatch;
        if (pc2 && pc2.complete === null) {
          // Going to the ground with it: he keeps it or it is no catch.
          pc2.complete = true;
          this.pendingCatch = null;
          if (h.id >= 11) {
            this.facts.interceptor = h.id;
            this.facts.intSpot = this.yards(pc2.at);
          }
        }
        this.log("down", h.id);
        this.finish("tackle", b.pos);
        return;
      }
      // Held up and going nowhere: the official blows it dead at his furthest point.
      const prog = b.pos[0] * dir;
      if (prog > this.best || this.carryStart === null) this.best = prog;
      const held = this.holds.filter((x) => x.on === h).length;
      // Three or more on top of him counts as held too, even while the pile is still leaning.
      const foes = this.players.filter((p) => p.id < 11 !== h.id < 11 && !p.down && xz(p.com, h.com) < 1.15).length;
      this.stall = (held >= 2 && sp < 1.1) || (foes >= 3 && sp < 2.8) ? this.stall + DT * (this.jobs.some((j, k) => k < 11 && j.do === "block" && j.shove && !this.players[k].down) ? 0.85 : 1) : Math.max(0, this.stall - 2 * DT);
      if (this.stall > 0.7) {
        this.finish("tackle", [this.best * dir, b.pos[1], b.pos[2]]);
        return;
      }
    } else if (b.mode !== "held" && !b.scripted) {
      const o = b.pos;
      if (o[2] < -0.6 || o[2] > FIELD_W + 0.6 || o[0] < -0.5 || o[0] > 120.5 * YARD) {
        if (this.forward && b.mode === "air") {
          if (o[1] < 1.2 || o[2] < -4 || o[2] > FIELD_W + 4) this.finish("incomplete", o);
        } else this.finish("out", o);
      }
    }
    if (this.since > 14) {
      this.facts.stuck = true;
      this.finish("dead", b.holder ? b.pos : [this.losX, 0, b.pos[2]]);
    }
  }

  protected finish(end: PlayFacts["end"], at: V3) {
    if (this.whistleAt >= 0) return;
    const f = this.facts;
    f.end = end;
    for (const e of this.events) if (e.kind === "move" && (e.move === "divetackle" || e.move === "cutstick")) e.clean = this.events.some((g) => (g.kind === "grip" || g.kind === "contact") && (g.by === e.who || g.who === e.who) && (g.by === e.by || g.who === e.by) && g.t >= e.t && g.t < e.t + 0.6) ? 1 : 0;
    f.seconds = this.since;
    f.spot = this.yards(at);
    f.spotY = clamp(YDS(at[2]), 0, 160 / 3);
    const c = this.carrier;
    f.brokenTackles = new Set(this.events.filter((e) => e.kind === "break" && e.who === c && !this.holds.some((h) => h.who.id === e.by)).map((e) => e.by)).size;
    if (end === "incomplete") {
      f.spot = this.inp.los;
      if (!f.caught || f.caught.complete === false) f.airYards = this.yards(at) - this.inp.los;
      this.log("incomplete", f.target >= 0 ? f.target : undefined, f.tippedBy >= 0 ? f.tippedBy : undefined);
    } else if (c >= 0) {
      const grabs = [...this.holds].filter((h) => h.on.id === c).map((h) => h.who.id);
      const recent = [...new Set([...grabs, ...[...this.hits].reverse()])].filter((x) => x < 11 !== c < 11);
      if (end !== "touchdown") {
        f.tackler = recent[0] ?? this.nearest(this.players[c].com, c < 11 ? 11 : 0, c < 11 ? 22 : 11);
        f.assist = recent[1] ?? -1;
        if (this.gaveUp && !grabs.length) f.tackler = f.assist = -1;
        if (end === "out" && this.clockNeed(c) === "stop" && !grabs.length && !this.pendingCatch) this.note("stepout", c, undefined, true);
        if (end === "out" && !grabs.length && f.tackler >= 0 && xz(this.players[f.tackler].com, this.players[c].com) > 2) f.tackler = -1;
      }
      if (f.caught && f.caught.who === c && c < 11) f.yac = f.spot - this.yards(f.caught.at);
      const passer = this.inp.plan.passer;
      if (c === passer && !f.thrown && end !== "touchdown" && f.spot < this.inp.los && !f.fumble) f.sack = f.tackler;
    }
    // The hardest hit of all can take his hat off with it. The play is over with that, so nobody runs without one.
    const blow = end === "tackle" && c >= 0 ? [...this.events].reverse().find((e) => e.kind === "move" && e.move === "bighit" && e.by === c && this.t - e.t < 1.4) : undefined;
    if (blow && f.hitForce > 9 && this.rand() < 0.045) this.events.splice(this.events.indexOf(blow) + 1, 0, { t: blow.t, kind: "move", move: "helmetoff", who: c, by: blow.who, clean: 1 });
    // One man stood between him and the end zone, and brought him down.
    if (f.tackler >= 0 && end !== "touchdown" && this.stood.has(f.tackler) && c >= 0 && Math.abs(this.players[c].com[0] - this.losX) > 12 * YARD) this.note("laststand", f.tackler, c, true);
    this.log(end === "touchdown" ? "touchdown" : end === "out" ? "out" : "whistle", c >= 0 ? c : undefined, f.tackler >= 0 ? f.tackler : undefined);
    if (end !== "incomplete" && f.sack >= 0) this.log("sack", c, f.sack);
    this.whistleAt = this.t;
    if (this.events[this.events.length - 1].kind !== "whistle") this.log("whistle");
    for (const l of [...this.latches]) this.unlatch(l, 9);
  }

  play(tail = 1.5) {
    // A score or a sack is worth seeing out.
    const log = this.run(26, () => (tail > 1 && (this.facts.end === "touchdown" || this.facts.sack >= 11) ? tail + 1.7 : tail));
    return { log, facts: this.facts };
  }
}

const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clampZ = (me: PlayerBody, v: number) => (me.com[2] < 1.5 && v < 0 ? 0 : me.com[2] > FIELD_W - 1.5 && v > 0 ? 0 : v);
