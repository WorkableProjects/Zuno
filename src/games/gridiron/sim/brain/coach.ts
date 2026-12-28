/**
 * The coaches. One evaluator (coachValue for what a situation is worth, the fast model for what a call does) scores every
 * option, and everybody uses it: both coordinators, fourth downs, tries, timeouts, onside kicks, challenges and the
 * suggestions a player sees.
 *
 * Nobody cheats. The offense scores plays against the coverages it expects; the defense is told the formation and personnel,
 * never the call. Scores are in points, so 0.1 is a small edge and 1 is a big one.
 */
import { bookFor, type TeamBook } from "../../nfl/books";
import type { GameState } from "../../gmEngine";
import { DEF_CATALOG, OFF_CATALOG, type DefPlayDef, type OffPlayDef, type SitTag } from "../../gmPlayCatalog";
import { flip } from "../plan/build";
import type { Situation } from "../../gmPlaybook";
import type { Coverage, DefCallFull, GamePlan, OffCall, OffScheme, Weather } from "../../gmTypes";
import { noteKey } from "../fast/desk";
import { exp, logistic } from "../fast/fastmath";
import { defenseUnit, defRatingsOf, kickRange, offenseUnit, offRatingsOf, other, teamOf } from "../fast/lineups";
import type { ModelCtx } from "../fast/model";
import { clamp } from "../math";
import { bucketOf, caughtOn, CORE_DEF, CORE_OFF, familiarity, knownBy, lookOf, memoryOf, offIndexOf, runThreat, type Notes, type Side } from "./coachMemory";
import { AVERAGE_TEAMS, buildTable, cellValue, mainTarget, matchups, price, successWorth, worthOf, yardWorth, type Matchups, type Pool, type Prices, type Table } from "./coachTable";
import { conceded, DRIVE, firstDown, fieldGoal, fourthValues, scored, stateValue, theirBall, type Stage } from "./coachValue";

export { ep, wp } from "./coachValue";
export { familiarity, memoryOf, runThreat };

/** One choice, kept so the picker, the commentary and the tests can see the reasoning. */
export interface Choice<T = string> {
  options: T[];
  scores: number[];
  choice: T;
  why: string;
}
/** A coordinator's options are the ids of the catalog; plays that make no sense here score below -90. */
export interface OffChoice extends Choice { call: OffCall }
export interface DefChoice extends Choice { call: DefCallFull }

/** A team's habits, when somebody supplies them. All optional; leans run from -1 to 1. */
export interface Tendencies {
  /** Above 0 throws more, below 0 runs more. */
  passLean?: number;
  blitzLean?: number;
  /** Fourth downs and two-point tries. */
  aggression?: number;
  /** Concepts it likes, 0 to 1. */
  favourites?: Record<string, number>;
}

type Roll = () => number;

/** How the staffs behave. Points unless noted. */
export const STAFF = {
  /** Softmax temperature: a perfect and a poor coordinator. */
  offHeat: [0.07, 0.2], defHeat: [0.04, 0.11],
  /** How sharply the public expects teams to choose the better calls. */
  publicHeat: 0.24,
  /** Runs are worth more than their yards: they rest a defense, set up play action and avoid disaster. */
  runBias: -0.04,
  /** How hard a staff steers back to the run and pass mix it planned, in points for a mix that is entirely off. */
  balance: 2.2,
  passLean: 0.5, scheme: 0.07, favourite: 0.2,
  script: 0.14, scriptPlays: 12, playAction: 0.16, results: 0.7, familiar: 0.8,
  /** Largest share of the calls one play may take, and the smallest game it is judged against. */
  maxShare: 0.12, shareOver: 25,
  /** Beliefs: how many snaps of evidence the starting expectation is worth. */
  trustOff: 5, trustDef: 16,
  shell: 0.13, blitz: 0.75,
  /** Win probability: how wrong a poor coordinator can be on fourth down, how far aggression moves him, and the edge an ordinary coach wants before he gambles. */
  fourthNoise: 0.008, fourthAggression: 0.012, fourthCaution: 0.01,
};

// ---------------------------------------------------------------------------
// Pools: the plays a staff can call

const GOAL_LINE_ONLY = "Goal Line";
interface Book extends Pool {
  offDefs: readonly OffPlayDef[];
  defDefs: readonly DefPlayDef[];
  looks: string[]; // distinct formation and personnel
  look: number[]; // per play
  inLook: number[][]; // plays by look
  labels: { off: string[]; def: string[] };
}
function bookOf(offDefs: readonly OffPlayDef[], defDefs: readonly DefPlayDef[]): Book {
  const looks = [...new Set(offDefs.map((p) => lookOf(p.call)))];
  return {
    off: offDefs.map((p) => ({ id: p.id, call: p.call })), def: defDefs.map((p) => ({ id: p.id, call: p.call })), offDefs, defDefs,
    looks, look: offDefs.map((p) => looks.indexOf(lookOf(p.call))), inLook: looks.map((l) => offDefs.flatMap((p, i) => (lookOf(p.call) === l ? [i] : []))), labels: { off: offDefs.map((p) => p.id), def: defDefs.map((p) => p.id) },
  };
}
const BUILT_IN = bookOf(CORE_OFF, CORE_DEF);
const books = new Map<string, Book>();
function withCustom(off: readonly OffPlayDef[] = [], def: readonly DefPlayDef[] = []): Book {
  if (!off.length && !def.length) return BUILT_IN;
  const key = JSON.stringify([off.map((p) => [p.id, p.name, p.call]), def.map((p) => [p.id, p.name, p.call])]);
  let b = books.get(key);
  if (!b) { if (books.size > 20) books.clear(); books.set(key, (b = bookOf([...CORE_OFF, ...off], [...CORE_DEF, ...def]))); }
  return b;
}

// ---------------------------------------------------------------------------
// Which version of a call

const VARIED_OFF = OFF_CATALOG.filter((p) => p.like);
const VARIED_DEF = DEF_CATALOG.filter((p) => p.like);
type Version = OffPlayDef | DefPlayDef;

/** How well a version fits: 0 means not here. */
function fits(p: Version, s: Situation): number {
  const want: SitTag[] = [];
  if (s.ballOn >= 95 && s.ballOn + s.dist >= 100) want.push("goal-line");
  if (s.dist <= 2) want.push("short-yardage");
  if (s.ballOn >= 80) want.push("red-zone");
  if ((s.quarter === 2 || s.quarter >= 4) && s.clock <= 120) want.push("two-minute");
  if (s.dist >= 8 && s.down >= 2) want.push("long-yardage");
  const hits = want.filter((t) => p.tags.includes(t)).length;
  return (p.tags.includes("neutral") ? 1 : 0) + hits * 1.5;
}
/** The variations of each core play, sorted out once: the book holds hundreds. */
const families = new WeakMap<readonly Version[], Map<string, Version[]>>();
function familyOf<T extends Version>(varied: readonly T[], id: string): T[] {
  let m = families.get(varied);
  if (!m) {
    families.set(varied, (m = new Map()));
    for (const p of varied) { const l = m.get(p.like!); if (l) l.push(p); else m.set(p.like!, [p]); }
  }
  return (m.get(id) ?? []) as T[];
}
/** The core play and its variations with their weights. The core play leads and weighs the most. */
function versions<T extends Version>(core: T, varied: readonly T[], s: Situation, team?: Team2): Array<[T, number]> {
  const known = team?.book && ("formation" in core.call ? team.book.off : team.book.def);
  /** A club calls what it is known for far more often. Nobody runs a statue on purpose, and the heave has its own moment. */
  const taste = (p: T): number => {
    const concept = "concept" in p.call ? p.call.concept : "";
    if (concept === "Hail Mary") return 0;
    const legs = concept === "QB Power" || concept === "QB Counter" ? Math.max(0, (team?.legs ?? 0.3) * 1.6 - 0.35) : concept === "Tush Push" ? 1.5 : 1;
    return legs * (known?.includes(p.id) ? 6 : 1);
  };
  return [[core, 2 * (known?.includes(core.id) ? 3 : 1)], ...familyOf(varied, core.id).map((p): [T, number] => [p, fits(p, s) * taste(p)]).filter((x) => x[1] > 0)];
}
/** `u` is 0 to 1. */
function versionAt<T extends Version>(all: Array<[T, number]>, u: number): T {
  let left = u * all.reduce((n, x) => n + x[1], 0);
  for (const [p, w] of all) if ((left -= w) < 0) return p;
  return all[0][0];
}
const bestVersion = <T extends Version>(all: Array<[T, number]>): T => all.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
const optionLists = new WeakMap<string[], { options: string[]; from: number[] }>();
/** Adds every id with its score: variations score as the play they vary. Hardly anybody looks, so it is worked out when they do. */
function listed<T extends object>(out: T, ids: string[], scores: number[], varied: readonly Version[]): T & { options: string[]; scores: number[] } {
  let l = optionLists.get(ids);
  if (!l) optionLists.set(ids, (l = { options: [...ids, ...varied.map((p) => p.id)], from: varied.map((p) => ids.indexOf(p.like!)) }));
  const { options, from } = l;
  let all: number[] | null = null;
  return Object.defineProperties(out, {
    options: { enumerable: true, value: options },
    scores: { enumerable: true, get: () => (all ??= [...scores, ...from.map((i) => scores[i])]) },
  }) as T & { options: string[]; scores: number[] };
}
/** The draw that picked an option, reused to pick its version, so no extra roll is taken. */
function leftover(p: number[], i: number, roll: number): number {
  let before = 0;
  for (let k = 0; k < i; k++) before += p[k];
  return clamp((roll - before) / Math.max(1e-9, p[i]), 0, 0.999999);
}
function offCallTo(play: OffPlayDef, side: -1 | 1): OffCall {
  const c = play.call;
  if (!c.plan || c.plan.side === side) return { ...c, side: c.plan ? side : c.side ?? side };
  return { ...c, side, plan: flip(c.plan) } as OffCall;
}

// ---------------------------------------------------------------------------
// The moment, as numbers

interface Team2 { plan: GamePlan; scheme: OffScheme; coverage: Coverage; rating: number; tendencies?: Tendencies; /** NFL mode: the club's own playbook. */ book?: TeamBook; club?: string; /** How much of a runner the quarterback is, 0 to 1. */ legs?: number }
/** Chance of each defense against one look, and the ones likely enough to plan for. */
interface LookView { p: number[]; likely: number[] }
/**
 * What anyone who watches film expects of a team in this kind of situation. It depends on the team's habits and the
 * situation only, so it is kept from game to game.
 */
interface OffPublic {
  style: number[]; // per play: what the team likes, and NEVER for what makes no sense
  prior: number[]; // chance of each play
  /** First look at every legal play, in points, and the ones worth a closer look, best first. */
  first: number[];
  short: number[];
  runShare: number; // the mix it plans for
  hold: number; // how firmly it goes back to that mix
}
interface DefPublic {
  style: number[];
  /** What each play is worth against the defenses this team should bring, average players on both sides. NaN until asked. */
  versus: number[];
  /** Chance of each defense against each look, worked out when a look first comes up. */
  against: Array<LookView | undefined>;
  common: Common;
}
interface Scene {
  sit: Situation;
  book: Book;
  table: Table;
  /** Null when the shared values are close enough: ordinary downs, before the clock takes over. */
  exact: { scale: number; prices: Prices } | null; // scale turns the stage's values into points
  common: Common;
  edge: Edge | null;
  /** How the opponent answers looks on an ordinary first and ten: the game plan the edges are judged by. */
  weekly?: DefPublic;
  shown?: { shown: number[]; base: number; notes: Notes };
  off: OffPublic;
  def: DefPublic;
}
/** Points to the offense when play p meets defense d. */
function cell(sc: Scene, p: number, d: number): number {
  const c = p * sc.table.nd + d;
  const x = sc.exact;
  if (!x) {
    const e = sc.edge!;
    const v = e.v[c];
    return known(sc.common, p, d) + (v === v ? v : (e.v[c] = cellValue(e.table, e.prices, p, d) - plainCell(c, p, d)));
  }
  return cellValue(sc.table, x.prices, p, d) * x.scale;
}

/** What these players add to each play against each defense, in points, on an ordinary down. Added to the shared values. */
interface Edge { v: number[]; table: Table; prices: Prices; /** Per play, against what this defense should bring on first and ten. */ mean: number[] }
const ORDINARY = { mode: "points", lead: 0, secs: 1500 } as const;
const plain: { table: Table | null; prices: Prices | null; v: number[] } = { table: null, prices: null, v: [] };
function plainCell(c: number, p: number, d: number): number {
  const v = plain.v[c];
  return v === v ? v : (plain.v[c] = cellValue(plain.table!, plain.prices!, p, d));
}
function edgeOf(table: Table): Edge {
  const prices = price(worthOf(ORDINARY, 1, 10, 42, 38));
  if (!plain.table) { plain.table = averageTable(BUILT_IN, 0); plain.prices = prices; plain.v = new Array<number>(table.np * table.nd).fill(NaN); }
  return { v: new Array<number>(table.np * table.nd).fill(NaN), table, prices, mean: new Array<number>(table.np).fill(NaN) };
}

const secondsInHalf = (s: Situation) => (s.quarter === 1 || s.quarter === 3 ? 900 : 0) + s.clock;
export function stageOf(s: Situation, win: boolean, extra: Partial<Stage> = {}): Stage {
  if (!win) return { mode: "points", lead: 0, secs: secondsInHalf(s), ...extra };
  return { mode: "win", lead: s.scoreDiff, secs: s.quarter >= 5 ? s.clock : (4 - s.quarter) * 900 + s.clock, ...extra };
}
const isWinTime = (s: Situation) => s.quarter >= 4 || s.down >= 4;

/** How fast an offense goes between snaps. */
export type Pace = "hurry" | "normal" | "chew";
/** What a coach does with the clock when nobody tells him otherwise. */
export function paceFor(s: Situation): Pace {
  const half = s.quarter === 2 || s.quarter >= 4;
  if (half && s.clock < 120 && (s.quarter === 2 || s.scoreDiff <= 0)) return "hurry";
  // Behind in the fourth: the further behind, the sooner it starts.
  if (s.quarter >= 4 && s.scoreDiff < 0 && (s.scoreDiff <= -9 || s.clock < 330)) return "hurry";
  if (s.quarter === 3 && s.scoreDiff <= -20) return "hurry";
  if (s.quarter >= 4 && s.scoreDiff > 0 && s.clock < (s.scoreDiff >= 9 ? 900 : 420)) return "chew";
  return "normal";
}
/** Clock that runs off before the next snap. The play clock is 40 seconds, so it is never more than that. */
export function runoffFor(s: Situation, tempo = 50, pace: Pace = paceFor(s)): number {
  if (pace === "hurry") return s.scoreDiff < 0 || s.clock < 60 ? 13 : 16;
  if (pace === "chew") return 40;
  const usual = 37 - (tempo - 50) / 5;
  // Behind, but with time: up to the line a little sooner.
  return Math.round(Math.min(39, Math.max(27, s.quarter >= 4 && s.scoreDiff < 0 ? usual - 7 : usual)));
}

function schemeWeight(p: OffPlayDef, scheme: OffScheme): number {
  const f = p.call.formation;
  const g = p.group;
  switch (scheme) {
    case "Power Run": return (g === "Gap Run" || g === "Inside Run" ? 0.6 : 0) + (f === "I-Form" || f === "Goal Line" ? 0.5 : 0) + (g === "Play Action" ? 0.4 : 0) - (g === "Deep Shots" ? 0.5 : 0);
    case "Air Raid": return (g === "Deep Shots" ? 3 : g === "Intermediate" ? 0.3 : 0) + (f === "Empty" ? 0.4 : f === "Shotgun" ? 0.3 : 0) - (f === "I-Form" ? 0.7 : 0);
    case "West Coast": return (g === "Quick Game" ? 0.6 : g === "Intermediate" ? 0.4 : g === "Screens" ? 0.4 : 0) - (g === "Deep Shots" ? 0.8 : 0);
    case "Spread": return (f === "Shotgun" || f === "Pistol" || f === "Empty" ? 0.6 : 0) + (g === "Draw" ? 0.3 : 0) - (f === "I-Form" ? 0.7 : 0);
    default: return (f === "Singleback" || f === "I-Form" ? 0.3 : 0) + (g === "Play Action" ? 0.4 : 0);
  }
}
const SCHEME_PASS: Record<OffScheme, number> = { "West Coast": 0.04, "Air Raid": 0.12, "Power Run": -0.12, Spread: 0.04, "Pro-Style": 0 };

const NEVER = -99;
/** Twice as often is +1, half as often is -1, straight lines between. */
const log2ish = (x: number) => (x >= 1 ? Math.min(1.2, x - 1) : Math.max(-1.2, (x - 1) * 2));
/** What a team likes and what makes no sense right now. Known to anyone who watches film. */
function offStyle(b: Book, s: Situation, t: Team2): number[] {
  const out = new Array<number>(b.off.length).fill(0);
  const weather = s.weather;
  const bad = isBad(weather);
  const goal = s.ballOn >= 97 && s.dist <= 2;
  const short = s.dist <= 1 && s.down >= 2;
  const longNeed = s.dist >= 8 && s.down >= 3;
  const late = s.quarter === 4 && s.clock < 300;
  const hurry = s.clock < 120 && ((s.quarter === 4 && s.scoreDiff <= 0) || s.quarter === 2);
  const lean = STAFF.passLean * ((t.plan.passRatio - 57) / 100 + (t.book ? 0 : SCHEME_PASS[t.scheme]) + (t.tendencies?.passLean ?? 0) * 0.15);
  for (let i = 0; i < out.length; i++) {
    const p = b.offDefs[i];
    const c = p.call;
    const run = c.type === "run";
    let v = STAFF.scheme * schemeWeight(p, t.scheme) + (run ? STAFF.runBias - lean : lean) + STAFF.favourite * (t.tendencies?.favourites?.[c.concept] ?? 0);
    if (t.book) v += 0.09 * log2ish(t.book.lean[p.group] ?? 1) + 0.05 * log2ish(t.book.form[c.formation] ?? 1) + (t.book.off.includes(p.id) ? 0.06 : 0);
    if (c.formation === GOAL_LINE_ONLY) v += goal ? 0 : s.ballOn >= 94 ? -0.2 : short ? -0.25 : NEVER;
    else if (goal) v += NEVER;
    if ((c.concept === "Sneak" || c.concept === "Tush Push") && s.dist > 1) v += NEVER;
    if (c.personnel === "22" && !short && s.ballOn < 90) v -= 0.12;
    if (c.type === "deep" && s.ballOn > 80) v += NEVER; // the routes need more field than there is
    if (longNeed) v += run ? -0.35 : c.type === "medium" || c.type === "deep" ? 0.22 : c.type === "screen" ? -0.15 : 0;
    if (s.dist <= 2 && s.down >= 3 && run) v += 0.36;
    if (late && s.scoreDiff > 0) v += run ? 0.35 : -0.2;
    if (late && s.scoreDiff < 0) v += run ? (s.clock < 180 || s.scoreDiff < -8 ? -0.8 : -0.4) : 0;
    if (hurry && s.scoreDiff < 0) v += run ? -0.25 : c.type === "screen" || c.type === "playaction" ? -0.15 : 0;
    if (bad && c.type === "deep") v -= 0.12;
    if (s.ballOn < 8 && (c.type === "deep" || c.type === "screen")) v -= 0.15;
    out[i] = v;
  }
  return out;
}

function defStyle(b: Book, s: Situation, t: Team2): number[] {
  const out = new Array<number>(b.def.length).fill(0);
  const goal = s.ballOn >= 94;
  const long = s.dist >= 8;
  const lateLead = s.quarter === 4 && s.clock < 180 && s.scoreDiff < 0 && s.scoreDiff >= -16;
  const prevent = (lateLead && s.dist > 5 && (s.clock < 120 || s.ballOn < 55)) || (s.quarter === 2 && s.clock < 30 && s.ballOn < 60);
  const blitz = STAFF.blitz * ((t.plan.blitz - 45) / 100 + (t.tendencies?.blitzLean ?? 0) * 0.2);
  for (let i = 0; i < out.length; i++) {
    const c = b.def[i].call;
    let v = 0;
    if (t.book) v += STAFF.shell * 2.2 * ((t.book.shell[c.shell] ?? 0.1) - 0.25) + (t.book.def.includes(b.defDefs[i].id) ? 0.05 : 0);
    else if (c.shell === t.coverage) v += STAFF.shell;
    if (c.call === "Blitz") v += blitz + (t.coverage === "Man Blitz" ? STAFF.shell : 0) - (s.down === 1 ? 0.05 : 0);
    if (c.pkg === "Goal Line") v += goal ? 0.55 : s.dist <= 1 && s.down >= 3 && s.ballOn >= 88 ? -0.1 : NEVER;
    if (c.call === "Run D") v += long && s.down >= 2 ? -0.3 : s.dist <= 2 ? 0.2 : s.quarter === 4 && s.clock < 300 && s.scoreDiff > 0 ? 0.12 : 0;
    if (c.pkg === "Dime") v += s.down === 3 && s.dist >= 7 ? 0.14 : long && s.down >= 2 ? 0 : prevent ? 0 : -0.3;
    if (prevent) v += c.pkg === "Dime" && c.call === "Zone" ? 2 : c.call === "Blitz" ? -0.2 : 0;
    out[i] = v;
  }
  return out;
}

/** Turns scores into chances, in place. */
function soften(v: number[], heat: number): number[] {
  let top = -1e9;
  for (let i = 0; i < v.length; i++) if (v[i] > top) top = v[i];
  let total = 0;
  for (let i = 0; i < v.length; i++) { const x = (v[i] - top) / heat; total += v[i] = x < -9 ? 0 : exp(x); }
  for (let i = 0; i < v.length; i++) v[i] /= total;
  return v;
}

const fieldZone = (ballOn: number) => { let z = 0; for (const b of ZONES) if (ballOn >= b) z++; return z; };
const ZONES = [8, 25, 60, 80, 88, 94, 97];
const ZONE_MID = [4, 16, 42, 70, 84, 91, 95, 98];
/** Late in a game every play is valued from scratch, so fewer get that far. */
const CLOSE_LIST = 9;
/** Plays that get a full look each snap. */
const SHORT_LIST = 13;
/** Distances that call for the same plays. */
const chart = (dist: number) => (dist <= 3 ? dist : dist <= 5 ? 5 : dist <= 7 ? 7 : dist <= 9 ? 8 : dist <= 11 ? 10 : dist <= 14 ? 12 : 16);
/** Everything the styles look at, squeezed into a number: same key, same expectations. */
function sceneKey(s: Situation): number {
  const late = s.quarter === 4 ? (s.clock < 120 ? 3 : s.clock < 180 ? 2 : s.clock < 300 ? 1 : 0) : s.quarter === 2 ? (s.clock < 30 ? 5 : s.clock < 120 ? 4 : 0) : 0;
  const lead = !late ? 0 : s.scoreDiff > 0 ? 3 : s.scoreDiff === 0 ? 2 : s.scoreDiff >= -16 ? 1 : 0;
  return (((Math.min(4, s.down) * 17 + chart(s.dist)) * 16 + fieldZone(s.ballOn)) * 6 + late) * 4 + lead;
}
const ORDINARY_KEY = sceneKey({ down: 1, dist: 10, ballOn: 42, quarter: 1, clock: 500, scoreDiff: 0 });
/** The one situation that stands for every situation with the same key, so what is kept never depends on which came first. */
function typical(key: number, weather?: Weather): Situation {
  const lead = key % 4;
  const late = Math.floor(key / 4) % 6;
  const spot = Math.floor(key / 24);
  const yards = Math.floor(spot / 16);
  return {
    down: Math.floor(yards / 17), dist: yards % 17, ballOn: ZONE_MID[spot % 16], quarter: late === 0 ? 1 : late <= 3 ? 4 : 2, clock: [500, 240, 150, 60, 75, 15][late],
    scoreDiff: late ? [-20, -7, 0, 7][lead] : 0, weather,
  };
}
/** Plays against defenses for average players on an ordinary day, summed up: what each play is worth against a usual mix, and what each defense gives up to each look. */
interface Common { cells: Float32Array; table: Table; prices: Prices; play: number[]; look: Float32Array }
/** One of them; worked out when somebody first asks. */
function known(c: Common, p: number, d: number): number {
  const i = p * c.table.nd + d;
  const v = c.cells[i];
  if (v === v) return v;
  c.cells[i] = cellValue(c.table, c.prices, p, d);
  return c.cells[i]; // as it was stored, so the first reader sees what everybody after him sees
}
const commons = new WeakMap<Book, Map<number, Common>>();
/** The values depend on the down, the distance and the spot only, so late and early snaps share them. */
type Ground = Pick<Common, "cells" | "table" | "prices">;
const grounds = new WeakMap<Book, Map<number, Ground>>();
function groundOf(b: Book, key: number, s: Situation): Ground {
  let m = grounds.get(b);
  if (!m) grounds.set(b, (m = new Map()));
  const spot = Math.floor(key / 24);
  let q = m.get(spot);
  if (!q) {
    const x = s.ballOn;
    const table = averageTable(b, zoneOf(x), undefined, mustGain(s.down, s.dist));
    m.set(spot, (q = { cells: new Float32Array(table.np * table.nd).fill(NaN), table, prices: price(worthOf(ORDINARY, s.down, Math.min(s.dist, 100 - x), x, 38)) }));
  }
  return q;
}
function commonOf(b: Book, key: number): Common {
  const s = typical(key);
  let m = commons.get(b);
  if (!m) commons.set(b, (m = new Map()));
  let c = m.get(key);
  if (c) return c;
  const ground = groundOf(b, key, s);
  const { np, nd } = ground.table;
  const os = offStyle(b, s, PLAIN);
  const mix = soften(defStyle(b, s, PLAIN), 0.3);
  c = { ...ground, play: os.map(() => 0), look: new Float32Array(b.looks.length * nd) };
  // Likely defenses and likely plays are enough to know what the usual matchups are worth.
  for (let p = 0; p < np; p++) if (os[p] > NEVER / 2) {
    let sum = 0;
    for (let d = 0; d < nd; d++) if (mix[d] > 0.03) { c.play[p] += mix[d] * known(c, p, d); sum += mix[d]; }
    c.play[p] /= sum;
  }
  const prior = soften(os.map((v, p) => v + c!.play[p]), STAFF.publicHeat);
  b.inLook.forEach((plays, l) => {
    let list = plays.filter((p) => prior[p] > 0.01);
    if (!list.length) list = plays.filter((p) => os[p] > NEVER / 2).slice(0, 1);
    let share = 0;
    for (const p of list) { share += prior[p]; for (let d = 0; d < nd; d++) c!.look[l * nd + d] += prior[p] * known(c!, p, d); }
    if (share > 0) for (let d = 0; d < nd; d++) c!.look[l * nd + d] /= share;
  });
  m.set(key, c);
  return c;
}

const offPublics = new WeakMap<Book, Map<string, Map<number, OffPublic>>>();
const defPublics = new WeakMap<Book, Map<string, Map<number, DefPublic>>>();
function shelf<T>(all: WeakMap<Book, Map<string, Map<number, T>>>, book: Book, habits: string): Map<number, T> {
  let m = all.get(book);
  if (!m) all.set(book, (m = new Map()));
  let q = m.get(habits);
  if (!q) { if (m.size > 600) m.clear(); m.set(habits, (q = new Map())); }
  return q;
}
/** Teams with nearly the same habits share what is known about them, which keeps this small: about forty kinds of offense and twenty of defense. */
const roughly = (t: Team2): Team2 => ({ ...t, plan: { ...t.plan, passRatio: Math.round(t.plan.passRatio / 5) * 5, blitz: Math.round(t.plan.blitz / 10) * 10 } });
const isBad = (w?: Weather) => w === "Rain" || w === "Snow" || w === "Wind";
const wear = (t: Team2) => `${t.club ?? ""}${t.tendencies ? JSON.stringify(t.tendencies) : ""}`;
const offShelf = (book: Book, t: Team2, weather?: Weather) => shelf(offPublics, book, `${Math.round(t.plan.passRatio / 5)}|${t.scheme}|${isBad(weather)}|${wear(t)}`);
const defShelf = (book: Book, t: Team2) => shelf(defPublics, book, `${Math.round(t.plan.blitz / 10)}|${t.coverage}|${wear(t)}`);
/** Entries kept per kind of team before starting over. */
const SHELF = 400;

function offPublic(book: Book, t: Team2, key: number, weather: Weather | undefined, kept: Map<number, OffPublic>): OffPublic {
  let q = kept.get(key);
  if (q) return q;
  const sit = typical(key, weather);
  const common = commonOf(book, key);
  t = roughly(t);
  const style = offStyle(book, sit, t);
  const first = style.map((v, p) => v + common.play[p]);
  const prior = soften(first.slice(), STAFF.publicHeat);
  const short = book.off.map((_, p) => p).filter((p) => style[p] > NEVER / 2).sort((a, b) => first[b] - first[a] || a - b).slice(0, SHORT_LIST);
  for (let p = CORE_OFF.length; p < book.off.length; p++) if (style[p] > NEVER / 2 && !short.includes(p)) short.push(p); // plays the owner drew up and wants called
  if (kept.size > SHELF) kept.clear();
  kept.set(key, (q = { style, first, prior, short, hold: t.book ? 2.6 : 1, runShare: clamp(1 - t.plan.passRatio / 100 - (t.book ? 0 : SCHEME_PASS[t.scheme] * 0.6) - (t.tendencies?.passLean ?? 0) * 0.1, 0.2, 0.62) }));
  return q;
}
function defPublic(book: Book, t: Team2, key: number, kept: Map<number, DefPublic>): DefPublic {
  let q = kept.get(key);
  if (q) return q;
  const style = defStyle(book, typical(key), roughly(t));
  if (kept.size > SHELF) kept.clear();
  kept.set(key, (q = { style, against: [], versus: book.off.map(() => NaN), common: commonOf(book, key) }));
  return q;
}
function againstLook(q: DefPublic, l: number): LookView {
  const hit = q.against[l];
  if (hit) return hit;
  const nd = q.style.length;
  const p = soften(q.style.map((v, d) => v - q.common.look[l * nd + d]), STAFF.publicHeat);
  const likely: number[] = [];
  for (let d = 0; d < nd; d++) if (p[d] > REMOTE) likely.push(d);
  return (q.against[l] = { p, likely });
}
/** Defenses less likely than this are not worth a coach's time, unless they keep turning up. */
const REMOTE = 0.065;

function exactly(sit: Situation, tempo: number, stage: Stage): Scene["exact"] {
  let scale = 1;
  if (stage.mode === "win") {
    // One point's worth of win probability here, so scores read the same all game long.
    const a = firstDown({ ...stage, lead: stage.lead + 1 }, sit.ballOn);
    const c = firstDown({ ...stage, lead: stage.lead - 1 }, sit.ballOn);
    scale = clamp(2 / Math.max(1e-6, a - c), 8, 45);
  }
  return { scale, prices: price(worthOf(stage, sit.down, sit.dist, sit.ballOn, runoffFor(sit, tempo))) };
}

const heatOf = (range: number[], rating: number) => range[1] + (range[0] - range[1]) * clamp((rating - 40) / 55, 0, 1);
function draw(p: number[], roll: number): number {
  let left = roll;
  for (let i = 0; i < p.length; i++) { left -= p[i]; if (left < 0) return i; }
  let best = 0;
  for (let i = 1; i < p.length; i++) if (p[i] > p[best]) best = i;
  return best;
}

// ---------------------------------------------------------------------------
// Offensive coordinator

const downText = (s: Situation) => `${["1st", "2nd", "3rd", "4th"][s.down - 1] ?? "1st"} and ${s.ballOn + s.dist >= 100 ? "goal" : s.dist}`;

interface OffView { list: number[]; scores: number[]; /** Shared between calls: read it before scoring again. */ reason: number[]; notes: Notes | null }
const enum R { none, script, pa, results }

/** Defenses this opponent has used at least twice on this down and distance today. */
function shownBy(sc: Scene, notes: Notes): NonNullable<Scene["shown"]> {
  if (sc.shown?.notes === notes) return sc.shown;
  const nd = sc.table.nd;
  const base = bucketOf(sc.sit.down, sc.sit.dist) * nd;
  const shown: number[] = [];
  for (let d = 0; d < nd; d++) if (notes.defAt[base + d] > 1) shown.push(d);
  return (sc.shown = { notes, shown, base });
}
/** The defenses worth planning for against one look, with their chances: the outsider's guess, moved by what this defense has shown today. */
interface Plan { ds: number[]; ws: number[]; top: number }
/** Exact value of a play against the defenses worth planning for. */
function against(sc: Scene, p: number, plan: Plan): number {
  let v = 0;
  for (let j = 0; j < plan.ds.length; j++) v += plan.ws[j] * cell(sc, p, plan.ds[j]);
  return v;
}
/** The same from what is already known: this defense's usual answer, these players' edge, then a correction for what it has shown today. */
function quickly(sc: Scene, p: number, notes: Notes | null): number {
  const { def, common, book } = sc;
  const edge = sc.edge!;
  let v = def.versus[p];
  if (v !== v) {
    const { p: chance, likely } = againstLook(def, book.look[p]);
    let sum = 0;
    v = 0;
    for (const d of likely) { v += chance[d] * known(common, p, d); sum += chance[d]; }
    def.versus[p] = v /= sum;
  }
  let e = edge.mean[p];
  if (e !== e) {
    const view = againstLook(sc.weekly!, book.look[p]);
    let sum = 0;
    e = 0;
    for (const d of view.likely) { e += view.p[d] * (cell(sc, p, d) - known(common, p, d)); sum += view.p[d]; }
    edge.mean[p] = e /= sum;
  }
  const usual = v + e;
  if (!notes) return usual;
  const { shown, base } = shownBy(sc, notes);
  let more = 0;
  for (let j = 0; j < shown.length; j++) more += notes.defAt[base + shown[j]] * (cell(sc, p, shown[j]) - usual);
  return usual + (0.8 * more) / (STAFF.trustDef + notes.calls.length * 0.3);
}
function planFor(sc: Scene, look: number, notes: Notes | null): Plan {
  const { p, likely } = againstLook(sc.def, look);
  const learn = notes !== null && notes.calls.length > 0 && sc.book === BUILT_IN;
  if (!learn) {
    let sum = 0;
    let top = likely[0];
    for (const d of likely) { sum += p[d]; if (p[d] > p[top]) top = d; }
    return { ds: likely, ws: likely.map((d) => p[d] / sum), top };
  }
  const { shown, base } = shownBy(sc, notes);
  const ds = likely.slice();
  for (const d of shown) if (p[d] <= REMOTE) ds.push(d); // something they keep doing here counts even if nobody saw it coming
  const ws: number[] = [];
  let sum = 0;
  let top = 0;
  for (let j = 0; j < ds.length; j++) {
    const d = ds[j];
    const w = p[d] * STAFF.trustDef + notes.defAt[base + d] * 0.8 + notes.defAll[d] * 0.2;
    if (j > 0 && w > ws[top]) top = j;
    ws.push(w);
    sum += w;
  }
  for (let j = 0; j < ws.length; j++) ws[j] /= sum;
  return { ds, ws, top: ds[top] };
}

/** The first choice of `planFor`, without the rest of the plan. */
function likeliest(sc: Scene, look: number, notes: Notes | null): number {
  const { p, likely } = againstLook(sc.def, look);
  let top = likely[0];
  if (!(notes !== null && notes.calls.length > 0 && sc.book === BUILT_IN)) {
    for (const d of likely) if (p[d] > p[top]) top = d;
    return top;
  }
  const { shown, base } = shownBy(sc, notes);
  const { defAt, defAll } = notes;
  let most = -1;
  const weigh = (d: number) => { const w = p[d] * STAFF.trustDef + defAt[base + d] * 0.8 + defAll[d] * 0.2; if (w > most) { most = w; top = d; } };
  for (const d of likely) weigh(d);
  for (const d of shown) if (p[d] <= REMOTE) weigh(d);
  return top;
}

const reasons: number[] = [];
function scoreOffense(sc: Scene, notes: Notes | null, script: number[] | null, every = false): OffView {
  const { table: { np }, book, off } = sc;
  const scores = off.first.slice();
  for (let p = 0; p < np; p++) reasons[p] = R.none;
  const list = every ? book.off.map((_, p) => p).filter((p) => off.style[p] > NEVER / 2) : sc.exact && book === BUILT_IN ? off.short.slice(0, CLOSE_LIST) : off.short;
  const learn = notes !== null && notes.calls.length > 0 && book === BUILT_IN;
  const threat = notes ? runThreat(notes) : 0;
  const total = notes ? notes.calls.length : 0;
  const cap = Math.max(1, Math.floor(STAFF.maxShare * Math.max((notes?.total ?? 0) + 1, STAFF.shareOver)));
  // Predictable teams get stopped, so a staff that has drifted from its plan leans back toward it.
  const s = sc.sit;
  const steer = learn && s.quarter <= 3 && s.down <= 2 ? STAFF.balance * off.hold * clamp((notes.runs + 6 * off.runShare) / (total + 6) - off.runShare, -0.3, 0.3) : 0;
  const plans: Array<Plan | undefined> = [];
  for (let k = 0; k < list.length; k++) {
    const p = list[k];
    let v = off.style[p] + (sc.exact ? against(sc, p, (plans[book.look[p]] ??= planFor(sc, book.look[p], notes))) : quickly(sc, p, learn ? notes : null));
    const call = book.off[p].call;
    if (steer !== 0) v += call.type === "run" ? -steer : steer;
    if (threat > 0 && call.type === "playaction") { v += STAFF.playAction * threat; if (threat > 0.35) reasons[p] = R.pa; }
    if (learn) {
      const n = notes.count[p];
      if (n > 0) {
        const r = (STAFF.results * notes.result[p]) / (n + 5);
        v += r - STAFF.familiar * knownBy(n, total);
        if (r > 0.08) reasons[p] = R.results;
      }
      if (notes.used[p] + 1 > cap) v += NEVER / 2;
    }
    if (script !== null && script.includes(p)) { v += STAFF.script; reasons[p] = R.script; }
    scores[p] = v;
  }
  return { list, scores, reason: reasons, notes };
}

/** The opening script: strong first-down calls against this defense, no concept twice, with runs, play action and a screen in it. */
function writeScript(g: GameState): number[] {
  // Planned during the week, so it only knows the matchup: first and ten from an ordinary spot.
  const office = officeOf(g);
  const sit: Situation = { down: 1, dist: 10, ballOn: 42, quarter: 1, clock: 500, scoreDiff: 0, weather: g.weather };
  const k = sceneKey(sit);
  const table = tableOf(g, 0);
  const o = g.poss;
  const d = other(o);
  const sc: Scene = {
    sit, book: BUILT_IN, table, exact: null, common: commonOf(BUILT_IN, k), edge: (office.edges[o] ??= edgeOf(table)), weekly: defPublic(BUILT_IN, office.teams[d].def, ORDINARY_KEY, office.shelves[d].def),
    off: offPublic(BUILT_IN, office.teams[o].off, k, g.weather, office.shelves[o].off), def: defPublic(BUILT_IN, office.teams[d].def, k, office.shelves[d].def),
  };
  const { list, scores } = scoreOffense(sc, null, null);
  const order = list.map((p) => ({ p, v: scores[p] })).sort((a, b) => b.v - a.v || a.p - b.p);
  const out: number[] = [];
  const concepts = new Set<string>();
  const want = { run: 5, screen: 1, playaction: 2, short: 2, medium: 2, deep: 1 } as Record<string, number>;
  for (const { p, v } of order) {
    const c = sc.book.off[p].call;
    if (v < NEVER / 2 || concepts.has(c.concept) || !want[c.type]) continue;
    want[c.type]--;
    concepts.add(c.concept);
    out.push(p);
    if (out.length >= STAFF.scriptPlays) break;
  }
  return out;
}

type NameDef = (pkg: DefCallFull["pkg"], i: number) => string;

function offWhy(sc: Scene, v: OffView, p: number, nameDef?: NameDef): string {
  const { book, sit } = sc;
  const play = book.offDefs[p];
  const call = play.call;
  const run = call.type === "run";
  if (sit.quarter === 4 && sit.clock < 300 && sit.scoreDiff > 0 && run) return "Running the ball keeps the clock moving with the lead.";
  if (sit.ballOn >= 97 && sit.dist <= 2) return `${downText(sit)} from the ${100 - sit.ballOn}: heavy set to finish the drive.`;
  if (sit.quarter === 4 && sit.clock < 120 && sit.scoreDiff < 0 && !run) return "Behind late: needs yards and a way to stop the clock.";
  if (v.reason[p] === R.script) return "From the opening script, picked for this defense.";
  if (v.reason[p] === R.pa) return "The run has been working, so the linebackers should bite on the fake.";
  if (v.reason[p] === R.results) return `${play.name} has been working today.`;
  // The coverage they are most likely to be in, and what the call does to it.
  const d = likeliest(sc, book.look[p], v.notes);
  const def = book.def[d].call;
  if (run) {
    if (def.pkg === "Dime" || def.pkg === "Nickel") return `They are likely in ${def.pkg.toLowerCase()} personnel, which leaves a light box to run at.`;
    return sit.dist <= 2 ? `${downText(sit)}: the surest way to get it.` : `Best run for ${downText(sit)} against a ${def.call === "Blitz" ? "blitz" : def.shell} look.`;
  }
  const main = mainTarget(sc.table, p, d);
  if (main.edge > 0.3) {
    const who = nameDef?.(def.pkg, main.cover);
    if (who) return `Goes after ${who}, the weak spot against this call.`;
  }
  if (sit.down >= 3 && main.deep) return `${downText(sit)}: the main route gets to the sticks.`;
  return def.call === "Blitz" ? "Expecting pressure, and this gets the ball out against it." : `Expecting ${def.shell}, and this finds the space in it.`;
}

function pickOffense(sc: Scene, notes: Notes | null, script: number[] | null, team: Team2, roll: Roll, nameDef?: NameDef): OffChoice {
  const v = scoreOffense(sc, notes, script);
  const chance = soften(v.list.map((p) => v.scores[p]), heatOf(STAFF.offHeat, team.rating));
  const r = roll();
  const k = draw(chance, r);
  const p = v.list[k];
  const side: -1 | 1 = roll() < 0.5 ? -1 : 1;
  const core = sc.book.offDefs[p];
  const play = versionAt(versions(core, VARIED_OFF, sc.sit, team), leftover(chance, k, r));
  return listed({ choice: play.id, why: play === core ? offWhy(sc, v, p, nameDef) : play.tagline, call: offCallTo(play, side) }, sc.book.labels.off, v.scores, VARIED_OFF);
}

// ---------------------------------------------------------------------------
// Defensive coordinator

/** Chance of each play given what the defense can see and what this offense has done today. `list` holds the plays it could be. */
function expectOffense(sc: Scene, look: string | null, notes: Notes | null): { list: number[]; p: number[]; run: number; repeat: number } {
  const { book, off, table: { np } } = sc;
  const l = look === null ? -1 : book.looks.indexOf(look);
  const list = l < 0 ? book.off.map((_, i) => i) : book.inLook[l];
  const n = list.length;
  const p: number[] = [];
  let total = 0;
  let runs = 0;
  for (let k = 0; k < n; k++) {
    const i = list[k];
    p.push(off.style[i] < NEVER / 2 ? 1e-6 : off.prior[i] + 1e-5);
    total += p[k];
    if (sc.table.basis.run[i]) runs += p[k];
  }
  let repeat = -1;
  if (notes && notes.calls.length && book === BUILT_IN) {
    const b = bucketOf(sc.sit.down, sc.sit.dist);
    // Run or pass here, whatever the formation.
    const was = runs / total;
    const now = (was * 8 + notes.runsAt[b]) / (8 + notes.at[b]);
    const kr = was > 0 ? now / was : 1;
    const kp = was < 1 ? (1 - now) / (1 - was) : 1;
    let sum = 0;
    for (let k = 0; k < n; k++) sum += p[k] *= sc.table.basis.run[list[k]] ? kr : kp;
    // The plays they run from this look, more so on this down and distance.
    let w = STAFF.trustOff;
    let most = 3;
    for (let k = 0; k < n; k++) {
      const i = list[k];
      const seen = 0.8 * (notes.count[i] + notes.offAt[b * np + i]);
      p[k] = (p[k] / sum) * STAFF.trustOff + seen;
      w += seen;
      if (seen >= most) { most = seen; repeat = i; }
    }
    total = w;
  }
  let run = 0;
  for (let k = 0; k < n; k++) { p[k] /= total; if (sc.table.basis.run[list[k]]) run += p[k]; }
  return { list, p, run, repeat };
}

function scoreDefense(sc: Scene, look: string | null, notes: Notes | null): { scores: number[]; seen: ReturnType<typeof expectOffense> } {
  const { table: { nd }, def } = sc;
  const seen = expectOffense(sc, look, notes);
  const scores = def.style.slice();
  const e = sc.exact ? null : sc.edge;
  const { cells } = sc.common;
  // Calls that would surprise everybody are left out, unless the offense has become predictable enough to go hunting.
  const usual = look !== null && seen.repeat < 0 ? againstLook(def, sc.book.looks.indexOf(look)).p : null;
  if (usual) for (let d = 0; d < nd; d++) if (usual[d] < 0.015) scores[d] += NEVER;
  for (let k = 0; k < seen.list.length; k++) {
    const w = seen.p[k];
    if (w < 0.05) continue;
    const p = seen.list[k];
    if (!e) { for (let d = 0; d < nd; d++) if (scores[d] > NEVER / 2) scores[d] -= w * cell(sc, p, d); continue; }
    // The same as asking `cell` each time, reading straight along the row.
    for (let d = 0, c = p * nd; d < nd; d++, c++) if (scores[d] > NEVER / 2) {
      const v = cells[c] + e.v[c];
      scores[d] -= w * (v === v ? v : cell(sc, p, d));
    }
  }
  return { scores, seen };
}

function defWhy(sc: Scene, d: number, run: number, repeat: number, knowsLook: boolean): string {
  const c = sc.book.def[d].call;
  const s = sc.sit;
  if (repeat >= 0 && knowsLook) return `They keep calling ${sc.book.offDefs[repeat].name} from this look.`;
  if (c.pkg === "Goal Line") return "Backed up to the goal line: everyone close to the ball.";
  if (s.quarter === 4 && s.clock < 180 && s.scoreDiff < 0 && c.pkg === "Dime") return "Protecting the lead: keep everything in front.";
  if (run >= 0.6) return `Expecting a run (${Math.round(run * 100)}%)${c.call === "Run D" ? ", so the box is loaded" : ""}.`;
  if (run <= 0.4) return `Expecting a pass (${Math.round((1 - run) * 100)}%)${c.call === "Blitz" ? ", so bring pressure" : c.pkg === "Dime" ? ", so add defensive backs" : ""}.`;
  return c.call === "Blitz" ? `${downText(s)}: heat him up before he can read it.` : `${c.shell} holds up best against run and pass from here.`;
}

function pickDefense(sc: Scene, look: string | null, notes: Notes | null, team: Team2, roll: Roll): DefChoice {
  const v = scoreDefense(sc, look, notes);
  const chance = soften(v.scores.slice(), heatOf(STAFF.defHeat, team.rating));
  const r = roll();
  const d = draw(chance, r);
  const core = sc.book.defDefs[d];
  const play = versionAt(versions(core, VARIED_DEF, sc.sit, team), leftover(chance, d, r));
  return listed({ choice: play.id, why: play === core ? defWhy(sc, d, v.seen.run, v.seen.repeat, look !== null) : play.tagline, call: { ...play.call } }, sc.book.labels.def, v.scores, VARIED_DEF);
}

// ---------------------------------------------------------------------------
// Without a game: average players. gmPlaybook's aiOffCall and aiDefCall are these.

const zoneOf = (ballOn: number) => (ballOn >= 94 ? 2 : ballOn >= 84 ? 1 : 0);
const ZONE_YARDS = [60, 11, 3];
const averageTables = new WeakMap<Book, Map<string, Table>>();
/** Yards needed on a down that has to get them, in the steps coaches plan by. */
const mustGain = (down: number, dist: number) => (down < 3 ? 0 : dist < 4 ? dist : Math.max(5, chart(dist)));
function averageTable(b: Book, zone: number, weather?: Weather, must = 0): Table {
  let m = averageTables.get(b);
  if (!m) averageTables.set(b, (m = new Map()));
  const key = `${zone}${weather ?? ""}${must}`;
  let t = m.get(key);
  if (!t) m.set(key, (t = buildTable(b, AVERAGE_TEAMS, { toGoal: ZONE_YARDS[zone], weather, mustGain: must })));
  return t;
}
const PLAIN_PLAN: GamePlan = { passRatio: 57, aggression: 50, blitz: 45, tempo: 50, twoPoint: "Situational" };
const PLAIN: Team2 = { plan: PLAIN_PLAN, scheme: "Pro-Style", coverage: "Cover 3", rating: 60 };

export interface LooseOptions { offCustom?: readonly OffPlayDef[]; defCustom?: readonly DefPlayDef[]; oppPlan?: GamePlan; tendencies?: Tendencies }
let lastLoose: { key: string; scene: Scene } | null = null;
function looseScene(s: Situation, off: Team2, def: Team2, o: LooseOptions): Scene {
  const book = withCustom(o.offCustom, o.defCustom);
  const key = JSON.stringify([s, off, def]);
  const k = sceneKey(s);
  if (lastLoose && lastLoose.key === key && lastLoose.scene.book === book) return lastLoose.scene;
  const table = averageTable(book, zoneOf(s.ballOn), s.weather, mustGain(s.down, s.dist));
  const stage = stageOf(s, isWinTime(s));
  const scene: Scene = { sit: s, book, table, exact: exactly(s, off.plan.tempo, stage), common: commonOf(book, k), edge: null, off: offPublic(book, off, k, s.weather, offShelf(book, off, s.weather)), def: defPublic(book, def, k, defShelf(book, def)) };
  lastLoose = { key, scene };
  return scene;
}
export const callOffense = (roll: Roll, s: Situation, plan: GamePlan, scheme: OffScheme, o: LooseOptions = {}): OffChoice => {
  const team = { ...PLAIN, plan, scheme, tendencies: o.tendencies };
  return pickOffense(looseScene(s, team, PLAIN, o), null, null, team, roll);
};
export const callDefense = (roll: Roll, s: Situation, plan: GamePlan, coverage: Coverage, look: Pick<OffCall, "formation" | "personnel"> | null = null, o: LooseOptions = {}): DefChoice => {
  const team = { ...PLAIN, plan, coverage, tendencies: o.tendencies };
  return pickDefense(looseScene(s, { ...PLAIN, plan: o.oppPlan ?? PLAIN_PLAN }, team, o), look && lookOf(look), null, team, roll);
};

// ---------------------------------------------------------------------------
// In a game

interface Office {
  tables: Map<string, Table>;
  edges: [Edge | null, Edge | null];
  men: [Matchups | null, Matchups | null];
  script: [number[] | null, number[] | null];
  scene: { at: number[]; scene: Scene } | null;
  teams: { off: Team2; def: Team2 }[];
  shelves: { off: Map<number, OffPublic>; def: Map<number, DefPublic> }[];
  habits: Array<number | string>;
  last: Decisions;
}
/** The latest choice of each kind in a game. */
export interface Decisions { off?: OffChoice; def?: DefChoice; fourth?: Choice<"go" | "punt" | "fg">; pat?: Choice<"kick" | "two">; timeout?: Choice<"timeout" | "play on">; onside?: Choice<"onside" | "deep">; challenge?: Choice<"challenge" | "accept">; spike?: Choice<"spike" | "play on"> }
const offices = noteKey<Office>();
function officeOf(g: GameState): Office {
  let o = offices.get(g);
  if (!o) offices.set(g, (o = { tables: new Map(), edges: [null, null], men: [null, null], script: [null, null], scene: null, shelves: [], teams: [], habits: [], last: {} }));
  return o;
}
/** A copy of a game is coached by the same men with the same notes. Reading everything anew, they could settle a close call the other way. */
export function sameStaff(from: GameState, to: GameState) {
  const o = offices.get(from);
  if (o) offices.set(to, { ...o, tables: new Map(o.tables), edges: [...o.edges], men: [...o.men], script: [...o.script], teams: [...o.teams], shelves: [...o.shelves], habits: [...o.habits], last: { ...o.last } });
}
export const lastDecisions = (g: GameState): Decisions => officeOf(g).last;

const namesOf = (g: GameState, def: Side): NameDef => (pkg, i) => defenseUnit(g, def, pkg).players[i]?.last ?? "";

function teamView(g: GameState, side: Side, role: "OC" | "DC"): Team2 {
  const t = teamOf(g, side);
  const book = bookFor(t), qb = g.players[t.depth.QB?.[0] ?? -1];
  return { plan: t.plan, scheme: t.offScheme, coverage: t.coverage, rating: t.staff[role]?.rating ?? 60, tendencies: g.tendencies?.[side], ...(book ? { book, club: t.abbr } : {}), legs: qb ? clamp((qb.attrs.spd - 68) / 26, 0, 1) : 0.3 };
}

export function situationOf(g: GameState): Situation {
  return {
    down: downOf(g), dist: g.dist, ballOn: g.ballOn, quarter: g.quarter, clock: g.clock, scoreDiff: g.score[g.poss] - g.score[other(g.poss)],
    timeouts: g.timeouts[g.poss], defTimeouts: g.timeouts[other(g.poss)], weather: g.weather,
  };
}
/** The down as a four-down coach would feel it: the last one is always fourth, however many this league gives. */
const downOf = (g: GameState) => Math.max(1, 4 - (g.rules.downs - g.down));
const suddenDeath = (g: GameState) => !!g.ot && g.ot.possessions[0] >= 1 && g.ot.possessions[1] >= 1;
function winStage(g: GameState, side: Side, clock = g.clock): Stage {
  const o = other(side);
  return { mode: "win", lead: g.score[side] - g.score[o], secs: g.quarter >= 5 ? clock : (4 - g.quarter) * g.rules.quarterMinutes * 60 + clock, timeouts: [g.timeouts[side], g.timeouts[o]], sudden: suddenDeath(g), fgMid: kickRange(g, side) };
}

/** Rosters as the staff sees them, read again when somebody important gets hurt. */
function tableOf(g: GameState, zone: number, must = 0): Table {
  const { tables } = officeOf(g);
  const key = `${g.poss}${zone}${must}`;
  let t = tables.get(key);
  if (t) return t;
  const o = g.poss;
  t = buildTable(BUILT_IN, (officeOf(g).men[o] ??= matchups((p) => offRatingsOf(g, o, p, true), (p) => defRatingsOf(g, other(o), p, true))), { weather: g.weather, toGoal: ZONE_YARDS[zone], mustGain: must });
  tables.set(key, t);
  return t;
}
/** When the score and the clock matter more than the usual value of a yard. */
const clockRules = (s: Situation) => s.down >= 4 || s.quarter >= 5 || (s.quarter === 4 && s.clock <= 300 && Math.abs(s.scoreDiff) <= 16) || (s.quarter === 2 && s.clock <= 40);

function gameScene(g: GameState, full = false): Scene {
  const office = officeOf(g);
  const s = situationOf(g);
  const exact = full || clockRules(s);
  const h = g.home;
  const a = g.away;
  const w = office.habits;
  if (w[0] !== h.plan.passRatio || w[1] !== h.plan.blitz || w[2] !== h.coverage || w[3] !== a.plan.passRatio || w[4] !== a.plan.blitz || w[5] !== a.coverage) {
    // First snap, or somebody changed the game plan.
    office.habits = [h.plan.passRatio, h.plan.blitz, h.coverage, a.plan.passRatio, a.plan.blitz, a.coverage];
    office.teams = ([0, 1] as const).map((side) => ({ off: teamView(g, side, "OC"), def: teamView(g, side, "DC") }));
    office.shelves = ([0, 1] as const).map((side) => ({ off: offShelf(BUILT_IN, office.teams[side].off, g.weather), def: defShelf(BUILT_IN, office.teams[side].def) }));
    office.scene = null;
  }
  const at = [g.poss, s.down, s.dist, s.ballOn, s.quarter, s.clock, g.score[0], g.score[1], g.timeouts[0], g.timeouts[1]];
  if (!full && office.scene && office.scene.at.every((v, i) => v === at[i])) return office.scene.scene;
  const o = g.poss;
  const d = other(o);
  const k = sceneKey(s);
  const zone = exact ? zoneOf(g.ballOn) : 0;
  const table = tableOf(g, zone, exact ? mustGain(s.down, s.dist) : 0);
  const stage = !exact ? null : isWinTime(s) ? winStage(g, o) : stageOf(s, false, { fgMid: kickRange(g, o) });
  const scene: Scene = {
    sit: s, book: BUILT_IN, table, common: commonOf(BUILT_IN, k),
    exact: stage && exactly(s, teamOf(g, o).plan.tempo, stage),
    edge: exact ? null : (office.edges[o] ??= edgeOf(table)), weekly: exact ? undefined : defPublic(BUILT_IN, office.teams[d].def, ORDINARY_KEY, office.shelves[d].def),
    off: offPublic(BUILT_IN, office.teams[o].off, k, g.weather, office.shelves[o].off), def: defPublic(BUILT_IN, office.teams[d].def, k, office.shelves[d].def),
  };
  if (!full) office.scene = { at, scene };
  return scene;
}

const SEEN_FROM_THE_BOOTH = ["QB", "RB", "WR", "TE", "CB", "FS", "SS"];
/** Somebody left the game: judge the matchups again if he was part of them. */
export function rostersChanged(g: GameState, pos: string) {
  if (!SEEN_FROM_THE_BOOTH.includes(pos)) return;
  officeOf(g).tables.clear();
  officeOf(g).edges = [null, null];
  officeOf(g).men = [null, null];
  officeOf(g).scene = null;
}

/** The script, while the game is young and the down is normal. */
function scriptFor(g: GameState, sc: Scene): number[] | null {
  const n = memoryOf(g).side[g.poss];
  if (g.quarter > 2 || n.calls.length >= STAFF.scriptPlays) return null;
  const o = officeOf(g);
  if (!o.script[g.poss]) o.script[g.poss] = writeScript(g);
  const list = o.script[g.poss];
  return list && sc.sit.down <= 2 && sc.sit.dist > 2 ? list.filter((p) => n.count[p] === 0) : null;
}

/** The offensive coordinator's call for the snap at hand. */
export function chooseOffense(g: GameState, roll: Roll): OffChoice {
  const sc = gameScene(g);
  const c = pickOffense(sc, memoryOf(g).side[g.poss], scriptFor(g, sc), officeOf(g).teams[g.poss].off, roll, namesOf(g, other(g.poss)));
  return (officeOf(g).last.off = c);
}
/** The defensive coordinator's call. He is shown the formation and the personnel, nothing else. */
export function chooseDefense(g: GameState, look: Pick<OffCall, "formation" | "personnel">, roll: Roll): DefChoice {
  const c = pickDefense(gameScene(g), lookOf(look), memoryOf(g).side[g.poss], officeOf(g).teams[other(g.poss)].def, roll);
  return (officeOf(g).last.def = c);
}

/** What the fast model needs to know about this snap besides the players. */
export function modelCtx(g: GameState, call: OffCall): ModelCtx {
  const n = memoryOf(g).side[g.poss];
  const diff = g.score[g.poss] - g.score[other(g.poss)];
  return {
    weather: g.weather, toGoal: 100 - g.ballOn, runThreat: call.type === "playaction" ? runThreat(n) : 0, seen: Math.max(familiarity(n, call), 0.6 * caughtOn(n, call)),
    mustGain: downOf(g) >= 3 ? g.dist : 0,
    clutch: g.quarter >= 4 && Math.abs(diff) <= 8, desperate: g.quarter >= 4 && diff < 0 && g.clock < 120,
  };
}

// ---------------------------------------------------------------------------
// Suggestions for the play picker

export interface Suggestion<C = OffCall | DefCallFull> {
  id: string;
  name: string;
  call: C;
  /** Points better or worse than the average sensible call. */
  score: number;
  /** Estimated chance the call does its job: stays on schedule or converts for the offense, prevents that for the defense. */
  success: number;
  /** Average yards expected. */
  yards: number;
  why: string;
}

/** The best calls for one side right now, best first, with what they should do and why. Never uses the opponent's actual call. */
export function suggest(g: GameState, side: Side, n = 5): Suggestion[] {
  if (g.phase !== "play") return [];
  const sc = gameScene(g, true);
  const { nd } = sc.table;
  const { down, dist } = sc.sit;
  const ok = price(successWorth(down, dist));
  const yd = price(yardWorth());
  const notes = memoryOf(g).side[g.poss];
  const rank = (scores: number[]) => {
    const order = Array.from(scores, (v, i) => ({ v, i })).filter((q) => q.v > NEVER / 4).sort((a, b) => b.v - a.v || a.i - b.i);
    let mean = 0;
    for (const q of order) mean += q.v / order.length;
    return { top: order.slice(0, n), mean };
  };
  if (side === g.poss) {
    const v = scoreOffense(sc, notes, scriptFor(g, sc), true);
    const { top, mean } = rank(v.scores);
    const names = namesOf(g, other(side));
    return top.map(({ v: score, i }) => {
      let s = 0;
      let y = 0;
      const view = againstLook(sc.def, sc.book.look[i]);
      for (let d = 0; d < nd; d++) { const q = view.p[d]; s += q * cellValue(sc.table, ok, i, d); y += q * cellValue(sc.table, yd, i, d); }
      const core = sc.book.offDefs[i];
      const play = bestVersion(versions(core, VARIED_OFF, sc.sit, teamView(g, side, "OC")));
      return { id: play.id, name: play.name, call: { ...play.call }, score: score - mean, success: s, yards: y, why: play === core ? offWhy(sc, v, i, names) : play.tagline };
    });
  }
  const v = scoreDefense(sc, null, notes);
  const e = v.seen;
  const { top, mean } = rank(v.scores);
  return top.map(({ v: score, i }) => {
    let s = 0;
    let y = 0;
    e.list.forEach((p, k) => { s += e.p[k] * cellValue(sc.table, ok, p, i); y += e.p[k] * cellValue(sc.table, yd, p, i); });
    const core = sc.book.defDefs[i];
    const play = bestVersion(versions(core, VARIED_DEF, sc.sit, teamView(g, side, "DC")));
    return { id: play.id, name: play.name, call: { ...play.call }, score: score - mean, success: 1 - s, yards: y, why: play === core ? defWhy(sc, i, e.run, -1, false) : play.tagline };
  });
}

// ---------------------------------------------------------------------------
// Game management, by win probability

const pct = (v: number) => `${Math.max(1, Math.round(Math.abs(v) * 100))}%`;
function best<T>(options: T[], scores: number[]): number {
  let b = 0;
  for (let i = 1; i < options.length; i++) if (scores[i] > scores[b]) b = i;
  return b;
}
const aggressionOf = (g: GameState, side: Side) => (teamOf(g, side).plan.aggression - 50) / 50 + (g.tendencies?.[side]?.aggression ?? 0);

/** Field goals longer than this are not attempted, yards. */
const LONGEST_TRY = 68;
/** Go, kick or punt. Scores are win probabilities; the coach's nerve and a little human error only matter when it is close. */
export function chooseFourth(g: GameState, roll: Roll | null = null): Choice<"go" | "punt" | "fg"> {
  const side = g.poss;
  const stage = winStage(g, side);
  const v = fourthValues(stage, g.dist, g.ballOn);
  // Going for it is worth what the best few calls are worth against the defense we expect.
  let go = v.go;
  if (go > Math.max(v.fg, v.punt) - 0.04) {
    const sc = gameScene(g);
    const view = scoreOffense(sc, null, null);
    const top = [0, 0, 0];
    for (const p of view.list) {
      let q = (view.scores[p] - sc.off.style[p]) / sc.exact!.scale;
      for (let i = 0; i < 3; i++) if (q > top[i]) { const t = top[i]; top[i] = q; q = t; }
    }
    go = (top[0] + top[1] + top[2]) / 3;
  }
  const options: Array<"go" | "punt" | "fg"> = ["go", "fg", "punt"];
  if (117 - g.ballOn > LONGEST_TRY) v.fg = -1; // nobody has the leg
  if (g.ballOn > 68) v.punt = -1; // nothing left to gain by kicking it away
  const scores = [go, v.fg, v.punt];
  const rating = teamOf(g, side).staff.OC?.rating ?? 60;
  const slip = roll ? STAFF.fourthNoise * clamp((95 - rating) / 55, 0, 1) : 0;
  const felt = [go - STAFF.fourthCaution + STAFF.fourthAggression * clamp(aggressionOf(g, side), -1.5, 1.5) + (roll ? (roll() - 0.5) * 2 * slip : 0), v.fg + (roll ? (roll() - 0.5) * 2 * slip : 0), v.punt];
  const i = best(options, felt);
  const next = Math.max(...scores.filter((_, k) => k !== i));
  const gap = scores[i] - next;
  const kick = fieldGoal(g.ballOn, stage.fgMid);
  const why = options[i] === "go"
    ? gap > 0.01 ? `Going for it adds ${pct(gap)} to our chance to win.` : "Close call, and this staff trusts its offense."
    : options[i] === "fg" ? `A ${117 - g.ballOn}-yard kick goes in about ${pct(kick)} of the time; the points are worth more than the down.`
    : gap > 0.01 ? `Not worth the risk: punting is worth ${pct(gap)} more in win chance.` : "Close call: field position over the gamble.";
  const c = { options, scores, choice: options[i], why };
  if (roll) officeOf(g).last.fourth = c;
  return c;
}

/** Kick or go for two, after a touchdown. */
export function chooseTry(g: GameState, kickP: number, twoP = DRIVE.twoPoint): Choice<"kick" | "two"> {
  const s = winStage(g, g.poss);
  const kick = kickP * theirBall(s, DRIVE.kickoff, 1) + (1 - kickP) * theirBall(s, DRIVE.kickoff);
  const two = twoP * theirBall(s, DRIVE.kickoff, 2) + (1 - twoP) * theirBall(s, DRIVE.kickoff);
  const habit = teamOf(g, g.poss).plan.twoPoint;
  const choice = habit === "Always" ? "two" : habit === "Never" ? "kick" : two + 0.004 * clamp(aggressionOf(g, g.poss), -1.5, 1.5) > kick + 0.015 ? "two" : "kick";
  const why = habit !== "Situational" ? "House rule." : choice === "two" ? `Two points here lifts our chance to win by ${pct(two - kick)}.` : "The extra point is the better bet.";
  return (officeOf(g).last.pat = { options: ["kick", "two"], scores: [kick, two], choice, why });
}

/** Onside or deep. The kicking team is g.poss. */
export function chooseKickoff(g: GameState, onsideP = 0.1): Choice<"onside" | "deep"> {
  const s = winStage(g, g.poss);
  const deep = theirBall(s, DRIVE.kickoff, 0, 3);
  const onside = onsideP * firstDown(s, 46, 0, 3) + (1 - onsideP) * theirBall(s, 54, 0, 3);
  const choice = !g.safetyKick && g.quarter === 4 && s.lead < 0 && onside > deep ? "onside" : "deep";
  return (officeOf(g).last.onside = { options: ["onside", "deep"], scores: [onside, deep], choice, why: choice === "onside" ? "Not enough time to wait for the ball back." : "Kick it deep and play defense." });
}

/** Who should stop a running clock, if anyone. Scores are for the team named. */
export function chooseTimeout(g: GameState): { side: Side; decision: Choice<"timeout" | "play on"> } | null {
  if (!g.running || (g.quarter !== 2 && g.quarter < 4)) return null;
  const half = g.quarter === 2;
  if (g.clock > (half ? 110 : 200)) return null;
  const o = g.poss;
  const d = other(o);
  for (const side of [o, d]) {
    if (g.timeouts[side] <= 0 || g.userTeam === side) continue;
    let stay: number;
    let stop: number;
    if (half) {
      if (side === d) continue; // giving the offense more time before halftime rarely helps the defense
      const mk = (clock: number): Stage => ({ mode: "points", lead: 0, secs: clock, fgMid: kickRange(g, o) });
      stay = stateValue(mk(g.clock), downOf(g), g.dist, g.ballOn, Math.min(g.clock, g.runoff));
      stop = stateValue(mk(g.clock), downOf(g), g.dist, g.ballOn) - 0.12;
    } else {
      const base = winStage(g, o);
      const spent: [number, number] = side === o ? [g.timeouts[o] - 1, g.timeouts[d]] : [g.timeouts[o], g.timeouts[d] - 1];
      stay = stateValue(base, downOf(g), g.dist, g.ballOn, Math.min(g.clock, g.runoff));
      stop = stateValue({ ...base, timeouts: spent }, downOf(g), g.dist, g.ballOn);
      if (side === d) { stay = 1 - stay; stop = 1 - stop; }
      stop -= 0.004;
    }
    if (stop <= stay) continue;
    const decision = { options: ["timeout" as const, "play on" as const], scores: [stop, stay], choice: "timeout" as const, why: side === o ? `Saves ${g.runoff} seconds the offense needs.` : "Stops the clock to get the ball back in time." };
    officeOf(g).last.timeout = decision;
    return { side, decision };
  }
  return null;
}

/** With the lead, and few enough opposing timeouts, kneeling ends the game with no risk at all. */
export function canKneelOut(g: GameState): boolean {
  if (g.quarter < 4 || g.ot || g.down >= g.rules.downs || g.score[g.poss] <= g.score[other(g.poss)]) return false;
  const snaps = g.rules.downs - g.down;
  return g.clock <= (snaps + 1) * 40 - g.timeouts[other(g.poss)] * 40 + 2 && g.clock < 125;
}

/** Give up a down to stop the clock. A spike needs about `rush` seconds to get off. */
export function chooseSpike(g: GameState, rush: number): Choice<"spike" | "play on"> | null {
  const half = g.quarter === 2;
  if (!g.running || g.down >= g.rules.downs || g.timeouts[g.poss] > 0 || (!half && g.quarter !== 4) || g.clock > 40 || g.clock <= rush + 1 || g.runoff <= rush) return null;
  const s: Stage = half ? { mode: "points", lead: 0, secs: g.clock, fgMid: kickRange(g, g.poss) } : winStage(g, g.poss);
  if (!half && s.lead > 0) return null;
  const spike = stateValue(s, downOf(g) + 1, g.dist, g.ballOn, rush + 2);
  const on = stateValue(s, downOf(g), g.dist, g.ballOn, g.runoff);
  const c = { options: ["spike" as const, "play on" as const], scores: [spike, on], choice: spike > on ? ("spike" as const) : ("play on" as const), why: spike > on ? "No timeouts left: a down is cheaper than the clock." : "There is time to run a play." };
  officeOf(g).last.spike = c;
  return c;
}

export interface CloseCall {
  team: Side;
  /** 0-1 from the booth: how likely the replay is to reverse it. */
  overturn: number;
  /** The snap as it was, and where the play would leave the offense if reversed. */
  before: { down: number; dist: number; ballOn: number; clock: number; offense: Side };
  altYards: number;
  altComplete: boolean;
}
/** Challenge when the chance of a reversal, times what it is worth, beats the timeout it risks. */
export function chooseChallenge(g: GameState, r: CloseCall): Choice<"challenge" | "accept"> {
  const { offense: o, down, dist, ballOn, clock } = r.before;
  const now = winStage(g, r.team);
  const stands = r.team === g.poss ? stateValue(now, downOf(g), g.dist, g.ballOn) : 1 - stateValue(winStage(g, g.poss), downOf(g), g.dist, g.ballOn);
  const then = winStage(g, o, clock);
  let alt: number;
  if (r.altComplete && r.altYards >= dist && ballOn + r.altYards < 100) alt = firstDown(then, ballOn + r.altYards, 0, 6);
  else if (r.altComplete) alt = stateValue(then, down + 1, dist - r.altYards, ballOn + r.altYards, 6);
  else alt = stateValue(then, down + 1, dist, ballOn, 6);
  if (o !== r.team) alt = 1 - alt;
  // A timeout is worth more late and in close games. The second challenge is worth keeping too.
  const secs = now.secs;
  const cost = secs < 900 ? 0.012 : 0.006;
  const go = stands + r.overturn * (alt - stands) - (1 - r.overturn) * cost - 0.0015;
  const allowed = g.challenges[r.team] > 0 && g.timeouts[r.team] > 0;
  const choice = allowed && go > stands ? "challenge" : "accept";
  const why = choice === "challenge" ? `The replay looks ${r.overturn > 0.6 ? "clear" : "close"}, and a reversal is worth ${pct(alt - stands)} in win chance.` : r.overturn < 0.35 ? "The ruling looks right." : "Not worth risking a timeout.";
  return (officeOf(g).last.challenge = { options: ["challenge", "accept"], scores: [go, stands], choice, why });
}

export { offenseUnit, offIndexOf, scored, conceded, logistic };
