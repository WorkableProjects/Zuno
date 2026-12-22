/**
 * Every play against every defense, for one pair of teams. The fast model is solved once for average players and shifted for
 * the men on the field; a snap then only needs the value of each possible gain (about forty numbers) to score all of them.
 */
import type { DefCallFull, DefPackage, OffCall, Personnel } from "../../gmTypes";
import { clamp } from "../math";
import { ln } from "../fast/fastmath";
import { averageMatchup, breakGain, COEF, geometry, pressuredCatch, scratch, solve, type DefRatings, type ModelCtx, type OffRatings } from "../fast/model";
import { conceded, firstDown, scored, stateValue, theirBall, type Stage } from "./coachValue";

/** Gains the tables know: every yard up to 15, then wider steps. */
const KNOTS = [-12, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 19, 22, 26, 31, 38, 47, 60, 80];
const NK = KNOTS.length;
const YARD_MIN = -12;
/** For each whole yard: lower knot and share of the upper one. */
const lowKnot: number[] = [];
const upShare: number[] = [];
for (let y = YARD_MIN; y <= 80; y++) {
  let i = 0;
  while (i < NK - 2 && y >= KNOTS[i + 1]) i++;
  lowKnot.push(i);
  upShare.push((y - KNOTS[i]) / (KNOTS[i + 1] - KNOTS[i]));
}
const spread = (into: Float64Array, base: number, yards: number, p: number) => {
  const y = clamp(Math.round(yards), YARD_MIN, 80) - YARD_MIN;
  into[base + lowKnot[y]] += p * (1 - upShare[y]);
  into[base + lowKnot[y] + 1] += p * upShare[y];
};
const valueAt = (v: number[], yards: number) => {
  const y = clamp(Math.round(yards), YARD_MIN, 80) - YARD_MIN;
  return v[lowKnot[y]] * (1 - upShare[y]) + v[lowKnot[y] + 1] * upShare[y];
};

// Shapes of a catch (depth -2..24, mean yards after catch 1..8) and of a run (mean -2..9 by halves, five widths).
const DEPTHS = 27, YACS = 8, MEANS = 23, SDS = [1.2, 2.2, 3, 3.8, 4.8];
let catchShape: Float64Array | null = null;
let runShape: Float64Array | null = null;
/** First and last useful knot of each shape. */
let catchSpan: Uint8Array | null = null;
let runSpan: Uint8Array | null = null;
function spans(shape: Float64Array, n: number): Uint8Array {
  const out = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    let lo = 0;
    let hi = NK - 1;
    while (lo < hi && shape[i * NK + lo] < 1e-5) lo++;
    while (hi > lo && shape[i * NK + hi] < 1e-5) hi--;
    out[i * 2] = lo;
    out[i * 2 + 1] = hi;
  }
  return out;
}
function buildShapes() {
  catchShape = new Float64Array(DEPTHS * YACS * NK);
  runShape = new Float64Array(MEANS * SDS.length * NK);
  for (let d = 0; d < DEPTHS; d++) for (let y = 0; y < YACS; y++) {
    const depth = d - 2;
    const half = depth < 0 ? 1.5 : depth < 6 ? 2.2 : 3;
    for (let a = 0; a < 5; a++) for (let q = 0; q < 12; q++) spread(catchShape, (d * YACS + y) * NK, depth + half * (a - 2) * 0.4 - (y + 1) * ln(1 - (q + 0.5) / 12), 1 / 60);
  }
  // Normal curve by its density at evenly spaced points; exact enough for whole yards.
  for (let m = 0; m < MEANS; m++) for (let s = 0; s < SDS.length; s++) {
    let total = 0;
    const w: number[] = [];
    for (let k = -12; k <= 12; k++) { const z = k / 4; let p = 1; const q = 1 - (z * z) / 32; for (let i = 0; i < 16; i++) p *= q > 0 ? q : 0; w.push(p); total += p; }
    w.forEach((p, i) => spread(runShape!, (m * SDS.length + s) * NK, m / 2 - 2 + ((i - 12) / 4) * SDS[s], p / total));
  }
  catchSpan = spans(catchShape, DEPTHS * YACS);
  runSpan = spans(runShape, MEANS * SDS.length);
}

export interface Pool { off: Array<{ id: string; call: OffCall }>; def: Array<{ id: string; call: DefCallFull }> }

const PER = 5;
/** The exact model solved for average players: one per pool, field zone and weather, kept for good. */
interface Basis {
  pool: Pool;
  ctx: ModelCtx;
  ready: Uint8Array; // plays solved so far
  np: number;
  nd: number;
  run: Uint8Array;
  n: Uint8Array; // receivers per cell
  slot: Uint8Array; // per cell and receiver
  cover: Uint8Array;
  man: Uint8Array;
  band: Uint8Array; // 0 short, 1 medium, 2 deep
  weight: Float64Array;
  got: Float64Array; // completion chance, pressure included
  picked: Float64Array;
  shape: Int16Array;
  /** Per cell. Passes: pressure, sack share of it, scramble share. Runs: mean, loss, breakaway. */
  a: Float64Array;
  width: Uint8Array;
  sneak: Uint8Array;
  speed: Float64Array;
  power: Float64Array;
}
const average = { off: new Map<string, OffRatings>(), def: new Map<string, DefRatings>() };
export function averageOff(per: Personnel): OffRatings {
  let r = average.off.get(per);
  if (!r) average.off.set(per, (r = averageMatchup(per, "Base").off));
  return r;
}
export function averageDef(pkg: DefPackage): DefRatings {
  let r = average.def.get(pkg);
  if (!r) average.def.set(pkg, (r = averageMatchup("11", pkg).def));
  return r;
}

function emptyBasis(pool: Pool, ctx: ModelCtx): Basis {
  if (!catchShape) buildShapes();
  const np = pool.off.length;
  const nd = pool.def.length;
  const n = np * nd;
  return {
    pool, ctx, np, nd, ready: new Uint8Array(np), run: Uint8Array.from(pool.off, (p) => (p.call.type === "run" ? 1 : 0)), n: new Uint8Array(n), slot: new Uint8Array(n * PER), cover: new Uint8Array(n * PER), man: new Uint8Array(n), band: new Uint8Array(n * PER),
    weight: new Float64Array(n * PER), got: new Float64Array(n * PER), picked: new Float64Array(n * PER), shape: new Int16Array(n * PER), a: new Float64Array(n * 3),
    width: new Uint8Array(n), sneak: new Uint8Array(np), speed: new Float64Array(np), power: new Float64Array(np),
  };
}
const work = scratch();
/** Solves one play against every defense, the first time anybody considers it. */
function solveRow(b: Basis, p: number): void {
  b.ready[p] = 1;
  const { nd, pool, ctx } = b;
  const s = work;
  const call = pool.off[p].call;
  for (let d = 0; d < nd; d++) {
    const def = pool.def[d].call;
    const g = geometry(call, def);
    const c = p * nd + d;
    solve(g, { off: averageOff(call.personnel), def: averageDef(def.pkg) }, ctx, s);
    if (g.kind === "run") {
      b.a[c * 3] = s.mean;
      b.a[c * 3 + 1] = s.lossP;
      b.a[c * 3 + 2] = s.breakP;
      let w = 0;
      while (w < SDS.length - 1 && s.sd > (SDS[w] + SDS[w + 1]) / 2) w++;
      b.width[c] = w;
      b.sneak[p] = g.sneak ? 1 : 0;
      b.speed[p] = g.speed;
      b.power[p] = g.power;
      continue;
    }
    const hot = Math.max(0, s.pressure - s.sackP - s.scrambleP) / (1 - s.sackP - s.scrambleP);
    b.n[c] = s.n;
    b.man[c] = g.man ? 1 : 0;
    b.a[c * 3] = s.pressure;
    b.a[c * 3 + 1] = s.sackP / s.pressure;
    b.a[c * 3 + 2] = s.scrambleP / s.pressure;
    for (let i = 0; i < s.n; i++) {
      const t = g.targets[i];
      const k = c * PER + i;
      b.slot[k] = t.slot;
      b.cover[k] = t.cover;
      b.band[k] = t.depth >= 15 ? 2 : t.depth >= 7 ? 1 : 0;
      b.weight[k] = s.weight[i];
      b.got[k] = (1 - hot) * s.catchP[i] + hot * pressuredCatch(s.catchP[i]);
      b.picked[k] = s.intP[i] * (1 + hot * (COEF.int.pressured - 1));
      b.shape[k] = clamp(Math.round(t.depth) + 2, 0, DEPTHS - 1) * YACS + clamp(Math.round(s.yac[i]) - 1, 0, YACS - 1);
    }
  }
}
const bases = new WeakMap<Pool, Map<number, Basis>>();
function basisOf(pool: Pool, toGoal: number, mustGain: number): Basis {
  let m = bases.get(pool);
  if (!m) bases.set(pool, (m = new Map()));
  const key = toGoal * 100 + mustGain;
  let b = m.get(key);
  if (!b) m.set(key, (b = emptyBasis(pool, { toGoal, mustGain })));
  return b;
}

/** How a defense differs from an average one, in the model's own units. */
interface DefShift { rush: number; run: number; man: number[]; zone: number[]; hands: number[] }
function defShift(d: DefRatings, avg: DefRatings): DefShift {
  const out: DefShift = { rush: COEF.pressure.rating * (d.rush - avg.rush), run: COEF.run.line * (d.stop - avg.stop) + COEF.run.runner * (d.backers - avg.backers), man: [], zone: [], hands: [] };
  for (let k = 0; k < 11; k++) {
    out.man.push((d.man[k] - avg.man[k]) / COEF.open.rating);
    out.zone.push((d.zone[k] - avg.zone[k]) / COEF.open.rating);
    out.hands.push((d.hands[k] - avg.hands[k]) / (COEF.int.hands + 10));
  }
  return out;
}
/** The same for an offense. `acc` is by depth: short, medium, deep. */
interface OffShift { rush: number; line: number; sneak: number; spd: number; str: number; share: number; acc: number[]; recv: number[]; hands: number[]; awr: number }
function offShift(o: OffRatings, avg: OffRatings): OffShift {
  const aw = o.qb.awr - avg.qb.awr;
  const line = COEF.run.line * (o.run - avg.run);
  return {
    rush: COEF.pressure.rating * (avg.pass - o.pass) + COEF.pressure.awareness * aw,
    line: line + COEF.run.runner * (o.runner.overall - avg.runner.overall), sneak: line + (COEF.run.runner * (o.qb.str + o.qb.agi - avg.qb.str - avg.qb.agi)) / 2,
    spd: o.runner.spd - avg.runner.spd, str: o.runner.str - avg.runner.str, share: COEF.sack.awareness * aw + COEF.sack.agility * (o.qb.agi - avg.qb.agi), awr: aw / COEF.int.awareness,
    acc: [COEF.catch.acc * (o.qb.short - avg.qb.short), COEF.catch.acc * (o.qb.medium - avg.qb.medium), COEF.catch.acc * (o.qb.deep - avg.qb.deep)],
    recv: o.recv.map((r, i) => (r.score - avg.recv[i].score) / COEF.open.rating), hands: o.recv.map((r, i) => COEF.catch.hands * (r.hands - avg.recv[i].hands)),
  };
}

/** One pair of teams: how each grouping differs from average. The basis moved by that, to first order, is good enough to compare calls; plays themselves always use the full model. */
export interface Matchups { off: (p: Personnel) => OffShift; def: (p: DefPackage) => DefShift; /** The same, laid out per play and per defense of the last pool asked about. */ laid?: { pool: Pool; off: OffShift[]; def: DefShift[] } }
export function matchups(offOf: (p: Personnel) => OffRatings, defOf: (p: DefPackage) => DefRatings): Matchups {
  const off = new Map<string, OffShift>();
  const def = new Map<string, DefShift>();
  return {
    off: (p) => { let q = off.get(p); if (!q) off.set(p, (q = offShift(offOf(p), averageOff(p)))); return q; },
    def: (p) => { let q = def.get(p); if (!q) def.set(p, (q = defShift(defOf(p), averageDef(p)))); return q; },
  };
}
export const AVERAGE_TEAMS = matchups(averageOff, averageDef);

export interface Table {
  basis: Basis;
  pool: Pool;
  np: number;
  nd: number;
  off: OffShift[]; // per play
  def: DefShift[]; // per defense
  /** Weather: completions, deep completions and runs. */
  wet: number;
  gusts: number;
  mud: number;
  fumble: number;
}
export function buildTable(pool: Pool, m: Matchups, ctx: ModelCtx): Table {
  const w = COEF.weather[ctx.weather ?? "Clear"];
  if (m.laid?.pool !== pool) m.laid = { pool, off: pool.off.map((p) => m.off(p.call.personnel)), def: pool.def.map((d) => m.def(d.call.pkg)) };
  return {
    basis: basisOf(pool, ctx.toGoal ?? 60, ctx.mustGain ?? 0), pool, np: pool.off.length, nd: pool.def.length, off: m.laid.off, def: m.laid.def,
    wet: w.catch, gusts: w.deep, mud: w.run, fumble: COEF.run.fumbleLost * COEF.run.fumble * w.fumble,
  };
}

/** What each result of a snap is worth. */
export interface Worth { gain: number[]; incomplete: number; interception: number; fumble: number }
const PLAY_SECS = 6;

/** Gains short of the sticks that are worked out in full. */
const EXACT = KNOTS.map((y) => y === -12 || y === -7 || y === -2 || (y >= 0 && y % 3 === 0));
/** `runoff` is how long the clock runs before the next snap after a play that ends in bounds. */
export function worthOf(s: Stage, down: number, dist: number, x: number, runoff: number): Worth {
  const gain = new Array<number>(NK).fill(0.5);
  const used = PLAY_SECS + runoff;
  const td = scored(s, 6, PLAY_SECS);
  for (let k = 0; k < NK; k++) {
    const to = x + KNOTS[k];
    if (to >= 100) gain[k] = td;
    else if (to <= 0) gain[k] = conceded(s, 2, PLAY_SECS);
    else if (KNOTS[k] >= dist) gain[k] = firstDown(s, to, 0, used);
    else if (EXACT[k] || KNOTS[k + 1] >= dist || to < 2) gain[k] = stateValue(s, down + 1, dist - KNOTS[k], to, used);
    else gain[k] = NaN; // filled in between its neighbours
  }
  for (let k = 1; k < NK; k++) if (gain[k] !== gain[k]) { let hi = k + 1; while (gain[hi] !== gain[hi]) hi++; const f = (KNOTS[k] - KNOTS[k - 1]) / (KNOTS[hi] - KNOTS[k - 1]); gain[k] = gain[k - 1] + (gain[hi] - gain[k - 1]) * f; }
  return { gain, incomplete: stateValue(s, down + 1, dist, x, PLAY_SECS), interception: theirBall(s, clamp(100 - x - 6, 5, 95), 0, PLAY_SECS), fumble: theirBall(s, clamp(98 - x, 2, 98), 0, PLAY_SECS) };
}

/** 1 for gains that keep the drive on schedule: 40% of the distance on first down, 60% on second, all of it after that. */
export function successWorth(down: number, dist: number): Worth {
  const need = down === 1 ? dist * 0.4 : down === 2 ? dist * 0.6 : dist;
  return { gain: KNOTS.map((k) => (k >= need ? 1 : 0)), incomplete: 0, interception: 0, fumble: 0 };
}
export const yardWorth = (): Worth => ({ gain: KNOTS.slice(), incomplete: 0, interception: 0, fumble: 0 });

/** What a snap's results are worth, with the value of each shape worked out when it is first needed (NaN until then). */
export interface Prices { gain: number[]; vc: number[]; vr: number[]; vl: number[]; sack: number; scramble: number; lost: number; pick: number; inc: number; fumble: number }
const BROKEN = 0.02; // completions that turn into something long
const LONG_CATCH = breakGain(COEF, "catch") + 3;
const LONG_RUN = breakGain(COEF, "run") - 2;

export function price(w: Worth): Prices {
  const v = w.gain;
  return {
    gain: v, vc: new Array<number>(DEPTHS * YACS).fill(NaN), vr: new Array<number>(MEANS * SDS.length).fill(NaN), vl: KNOTLESS.map((m) => valueAt(v, m / 2 + LONG_RUN)),
    sack: valueAt(v, -7), scramble: (valueAt(v, 1) + valueAt(v, 4) + valueAt(v, 8)) / 3, lost: valueAt(v, -2), pick: w.interception, inc: w.incomplete, fumble: w.fumble,
  };
}
const KNOTLESS = Array.from({ length: MEANS }, (_, m) => m);
function catchWorth(w: Prices, i: number): number {
  const hi = catchSpan![i * 2 + 1];
  let q = 0;
  for (let k = catchSpan![i * 2], b = i * NK + k; k <= hi; k++, b++) q += catchShape![b] * w.gain[k];
  return (w.vc[i] = q * (1 - BROKEN) + BROKEN * valueAt(w.gain, ((i / YACS) | 0) - 2 + LONG_CATCH));
}
function runWorth(w: Prices, i: number): number {
  const hi = runSpan![i * 2 + 1];
  let q = 0;
  for (let k = runSpan![i * 2], b = i * NK + k; k <= hi; k++, b++) q += runShape![b] * w.gain[k];
  return (w.vr[i] = q);
}

/** The receiver a pass is most likely to be completed to, and how much better than an ordinary matchup he has it. */
export function mainTarget(t: Table, p: number, d: number): { cover: number; edge: number; deep: boolean } {
  const b = t.basis;
  if (!b.ready[p]) solveRow(b, p);
  const c = p * t.nd + d;
  let best = c * PER;
  let top = -1;
  for (let k = best, e = k + b.n[c]; k < e; k++) { const q = b.weight[k] * b.got[k]; if (q > top) { top = q; best = k; } }
  const cover = b.cover[best];
  return { cover, edge: t.off[p].recv[b.slot[best]] - (b.man[c] ? t.def[d].man : t.def[d].zone)[cover], deep: b.band[best] > 0 };
}

const LEAN = COEF.read.slope * 0.55; // how strongly a more open man pulls throws from the others
const move = [0.5, 0.5, 0.5, 0.5, 0.5];
/** What one play is worth against one defense. */
export function cellValue(t: Table, w: Prices, p: number, d: number): number {
  const b = t.basis;
  if (!b.ready[p]) solveRow(b, p);
  const c = p * t.nd + d;
  const o = t.off[p];
  const s = t.def[d];
  const base = b.a[c * 3];
  if (b.run[p] === 1) {
    const sneak = b.sneak[p] === 1;
    const edge = (sneak ? o.sneak : o.line) - s.run;
    const place = clamp((base + (sneak ? 0.35 : 1) * edge + b.speed[p] * o.spd + b.power[p] * o.str + t.mud + 2) * 2, 0, MEANS - 1.001);
    const loss = clamp(b.a[c * 3 + 1] - 0.004 * edge, 0.005, 0.35);
    const br = Math.max(0.0005, b.a[c * 3 + 2] + (sneak ? 0 : o.spd * 0.0012));
    const lo = place | 0;
    const m = place - lo;
    const i = lo * SDS.length + b.width[c];
    let v0 = w.vr[i];
    if (v0 !== v0) v0 = runWorth(w, i);
    let v1 = w.vr[i + SDS.length];
    if (v1 !== v1) v1 = runWorth(w, i + SDS.length);
    return (1 - t.fumble) * (loss * w.lost + (1 - loss) * ((1 - br) * (v0 * (1 - m) + v1 * m) + br * w.vl[lo])) + t.fumble * w.fumble;
  }
  const n = b.n[c];
  const first = c * PER;
  const pressure = clamp(base + o.rush + s.rush, COEF.pressure.min, COEF.pressure.max);
  const share = b.a[c * 3 + 1];
  const sack = share > 0 ? pressure * clamp(share + o.share, 0.03, 0.6) : 0;
  const scr = pressure * b.a[c * 3 + 2];
  const thrown = 1 - sack - scr;
  const guard = b.man[c] === 1 ? s.man : s.zone;
  const { recv, hands, acc } = o;
  let pull = 0;
  for (let i = 0; i < n; i++) { const k = first + i; const m = recv[b.slot[k]] - guard[b.cover[k]]; move[i] = m; pull += b.weight[k] * m; }
  let got = 0;
  let ints = 0;
  let total = 0;
  let value = 0;
  const hurry = 0.1 * (pressure - base) - t.wet * 0.22;
  for (let i = 0; i < n; i++) {
    const k = first + i;
    const more = LEAN * (move[i] - pull);
    const q = b.weight[k] * (more > -0.9 ? 1 + more : 0.1);
    total += q;
    const g = b.got[k];
    const band = b.band[k];
    const hit = clamp(g + g * (1 - g) * (COEF.catch.open * move[i] + acc[band] + hands[b.slot[k]] + (band === 2 ? t.gusts : 0)) - hurry, 0.04, 0.95);
    got += q * hit;
    ints += q * b.picked[k] * Math.max(0.3, 1 + COEF.int.open * move[i] - o.awr + s.hands[b.cover[k]]);
    let v = w.vc[b.shape[k]];
    if (v !== v) v = catchWorth(w, b.shape[k]);
    value += q * hit * v;
  }
  const norm = thrown / total;
  return sack * w.sack + scr * w.scramble + ints * norm * w.pick + Math.max(0, thrown - (ints + got) * norm) * w.inc + value * norm;
}
