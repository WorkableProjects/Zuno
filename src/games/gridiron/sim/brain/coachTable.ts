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
  catchUsed: number[];
  runUsed: Uint8Array; // every run shape a matchup could reach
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

function solveBasis(pool: Pool, ctx: ModelCtx): Basis {
  if (!catchShape) buildShapes();
  const np = pool.off.length;
  const nd = pool.def.length;
  const n = np * nd;
  const b: Basis = {
    np, nd, run: new Uint8Array(np), n: new Uint8Array(n), slot: new Uint8Array(n * PER), cover: new Uint8Array(n * PER), man: new Uint8Array(n), band: new Uint8Array(n * PER),
    weight: new Float64Array(n * PER), got: new Float64Array(n * PER), picked: new Float64Array(n * PER), shape: new Int16Array(n * PER), a: new Float64Array(n * 3),
    width: new Uint8Array(n), sneak: new Uint8Array(np), speed: new Float64Array(np), power: new Float64Array(np), catchUsed: [], runUsed: new Uint8Array(MEANS * SDS.length),
  };
  const used = new Uint8Array(DEPTHS * YACS);
  const s = scratch();
  for (let p = 0; p < np; p++) {
    const call = pool.off[p].call;
    b.run[p] = call.type === "run" ? 1 : 0;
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
        // Players move a run's average by at most a couple of yards.
        const mid = Math.round((s.mean + 2) * 2);
        for (let m = Math.max(0, mid - 5); m <= Math.min(MEANS - 1, mid + 5); m++) b.runUsed[m * SDS.length + w] = 1;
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
        used[b.shape[k]] = 1;
      }
    }
  }
  used.forEach((u, i) => { if (u) b.catchUsed.push(i); });
  return b;
}
const bases = new WeakMap<Pool, Map<string, Basis>>();
function basisOf(pool: Pool, ctx: ModelCtx): Basis {
  let m = bases.get(pool);
  if (!m) bases.set(pool, (m = new Map()));
  const key = `${ctx.toGoal}${ctx.weather ?? ""}${ctx.mustGain ?? ""}`;
  let b = m.get(key);
  if (!b) m.set(key, (b = solveBasis(pool, ctx)));
  return b;
}

/** The basis moved, to first order, by how these players differ from average ones. Good enough to compare calls; plays themselves always use the full model. */
export interface Table {
  basis: Basis;
  pool: Pool;
  np: number;
  nd: number;
  /**
   * One row per play, filled in when it is first considered; nine numbers per defense. Passes: sack, scramble, interception,
   * incompletion, then completions to each receiver. Runs: mean (as a place in the shapes), loss, breakaway.
   */
  rows: Array<number[] | undefined>;
  fumble: Float64Array; // per play
  offOf: (p: Personnel) => OffRatings;
  shifts: Shift[];
}

interface Shift { rush: number; run: number; man: number[]; zone: number[]; hands: number[] }
function shiftOf(d: DefRatings, avg: DefRatings): Shift {
  const out: Shift = { rush: COEF.pressure.rating * (d.rush - avg.rush), run: COEF.run.line * (d.stop - avg.stop) + COEF.run.runner * (d.backers - avg.backers), man: [], zone: [], hands: [] };
  for (let k = 0; k < 11; k++) {
    out.man.push((d.man[k] - avg.man[k]) / COEF.open.rating);
    out.zone.push((d.zone[k] - avg.zone[k]) / COEF.open.rating);
    out.hands.push((d.hands[k] - avg.hands[k]) / (COEF.int.hands + 10));
  }
  return out;
}

export function buildTable(pool: Pool, offOf: (p: Personnel) => OffRatings, defOf: (p: DefPackage) => DefRatings, ctx: ModelCtx): Table {
  const b = basisOf(pool, ctx);
  const { np, nd } = b;
  const byPkg = new Map<string, Shift>();
  const shifts: Shift[] = [];
  for (const { call } of pool.def) {
    let q = byPkg.get(call.pkg);
    if (!q) byPkg.set(call.pkg, (q = shiftOf(defOf(call.pkg), averageDef(call.pkg))));
    shifts.push(q);
  }
  const t: Table = { basis: b, pool, np, nd, rows: new Array(np), offOf, shifts, fumble: new Float64Array(np) };
  const fumble = COEF.run.fumbleLost * COEF.run.fumble * COEF.weather[ctx.weather ?? "Clear"].fumble;
  for (let p = 0; p < np; p++) if (b.run[p]) t.fumble[p] = fumble;
  return t;
}

const lean = COEF.read.slope * 0.55; // how strongly a more open man pulls throws from the others
const move = [0, 0, 0, 0, 0];
const WIDTH = 4 + PER;
function fillRow(t: Table, p: number): number[] {
  const row = new Array<number>(t.nd * WIDTH).fill(0.5); // a fraction, so the engine stores plain doubles from the start
  t.rows[p] = row;
  const b = t.basis;
  const { nd, shifts, offOf, pool } = t;
  const per = 1 / COEF.open.rating;
  {
    const o = offOf(pool.off[p].call.personnel);
    const o0 = averageOff(pool.off[p].call.personnel);
    if (b.run[p]) {
      const sneak = b.sneak[p] === 1;
      const k = sneak ? 0.35 : 1;
      const line = COEF.run.line * (o.run - o0.run) + COEF.run.runner * (sneak ? (o.qb.str + o.qb.agi - o0.qb.str - o0.qb.agi) / 2 : o.runner.overall - o0.runner.overall);
      const own = b.speed[p] * (o.runner.spd - o0.runner.spd) + b.power[p] * (o.runner.str - o0.runner.str);
      const fast = sneak ? 0 : (o.runner.spd - o0.runner.spd) * 0.0012;
      for (let d = 0; d < nd; d++) {
        const c = p * nd + d;
        const edge = line - shifts[d].run;
        const mean = b.a[c * 3] + k * edge + own;
        const mid = Math.round((b.a[c * 3] + 2) * 2);
        const place = clamp((mean + 2) * 2, Math.max(0, mid - 5), Math.min(MEANS - 1, mid + 5) - 0.001);
        row[d * WIDTH] = place;
        row[d * WIDTH + 1] = clamp(b.a[c * 3 + 1] - 0.004 * edge, 0.005, 0.35);
        row[d * WIDTH + 2] = Math.max(0.0005, b.a[c * 3 + 2] + fast);
      }
      return row;
    }
    const aw = o.qb.awr - o0.qb.awr;
    const ag = o.qb.agi - o0.qb.agi;
    const acc = [COEF.catch.acc * (o.qb.short - o0.qb.short), COEF.catch.acc * (o.qb.medium - o0.qb.medium), COEF.catch.acc * (o.qb.deep - o0.qb.deep)];
    const recv = o.recv.map((r, i) => (r.score - (o0.recv[i]?.score ?? r.score)) * per);
    const hands = o.recv.map((r, i) => COEF.catch.hands * (r.hands - (o0.recv[i]?.hands ?? r.hands)));
    const line = COEF.pressure.rating * (o0.pass - o.pass) + COEF.pressure.awareness * aw;
    for (let d = 0; d < nd; d++) {
      const c = p * nd + d;
      const n = b.n[c];
      const pressure = clamp(b.a[c * 3] + line + shifts[d].rush, COEF.pressure.min, COEF.pressure.max);
      const share = b.a[c * 3 + 1];
      const sack = share > 0 ? pressure * clamp(share + COEF.sack.awareness * aw + COEF.sack.agility * ag, 0.03, 0.6) : 0;
      const scr = pressure * b.a[c * 3 + 2];
      const thrown = 1 - sack - scr;
      const guard = b.man[c] ? shifts[d].man : shifts[d].zone;
      let pull = 0;
      for (let i = 0, k = c * PER; i < n; i++, k++) { const m = recv[b.slot[k]] - guard[b.cover[k]]; move[i] = m; pull += b.weight[k] * m; }
      let got = 0;
      let ints = 0;
      let total = 0;
      for (let i = 0, k = c * PER; i < n; i++, k++) {
        const w = b.weight[k] * Math.max(0.1, 1 + lean * (move[i] - pull));
        total += w;
        const g = b.got[k];
        const q = clamp(g + g * (1 - g) * (COEF.catch.open * move[i] + acc[b.band[k]] + hands[b.slot[k]]) - 0.1 * (pressure - b.a[c * 3]), 0.04, 0.95);
        row[d * WIDTH + 4 + i] = w * q;
        got += w * q;
        ints += w * b.picked[k] * Math.max(0.3, 1 + COEF.int.open * move[i] - aw / COEF.int.awareness + shifts[d].hands[b.cover[k]]);
      }
      const norm = thrown / total;
      for (let i = 0; i < n; i++) row[d * WIDTH + 4 + i] *= norm;
      row[d * WIDTH] = sack;
      row[d * WIDTH + 1] = scr;
      row[d * WIDTH + 2] = ints * norm;
      row[d * WIDTH + 3] = Math.max(0, thrown - (ints + got) * norm);
    }
  }
  return row;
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

/** The value of every shape a table uses, ready to price cells with. */
export interface Prices { vc: Float64Array; vr: Float64Array; vl: Float64Array; sack: number; scramble: number; lost: number; pick: number; inc: number; fumble: number }
export const newPrices = (): Prices => ({ vc: new Float64Array(DEPTHS * YACS), vr: new Float64Array(MEANS * SDS.length), vl: new Float64Array(MEANS), sack: 0, scramble: 0, lost: 0, pick: 0, inc: 0, fumble: 0 });
const BROKEN = 0.02; // completions that turn into something long

export function price(t: Table, w: Worth, into: Prices): Prices {
  const v = w.gain;
  const cs = catchShape!;
  const rs = runShape!;
  const cp = catchSpan!;
  const rp = runSpan!;
  const { catchUsed, runUsed: ru } = t.basis;
  const NS = SDS.length;
  const long = breakGain(COEF, "catch") + 3;
  for (let j = 0; j < catchUsed.length; j++) {
    const i = catchUsed[j];
    const hi = cp[i * 2 + 1];
    let q = 0;
    for (let k = cp[i * 2], b = i * NK + k; k <= hi; k++, b++) q += cs[b] * v[k];
    into.vc[i] = q * (1 - BROKEN) + BROKEN * valueAt(v, ((i / YACS) | 0) - 2 + long);
  }
  for (let i = 0; i < MEANS * NS; i++) {
    if (!ru[i]) continue;
    const hi = rp[i * 2 + 1];
    let q = 0;
    for (let k = rp[i * 2], b = i * NK + k; k <= hi; k++, b++) q += rs[b] * v[k];
    into.vr[i] = q;
  }
  const runLong = breakGain(COEF, "run") - 2;
  for (let m = 0; m < MEANS; m++) into.vl[m] = valueAt(v, m / 2 + runLong);
  into.sack = valueAt(v, -7);
  into.scramble = (valueAt(v, 1) + valueAt(v, 4) + valueAt(v, 8)) / 3;
  into.lost = valueAt(v, -2);
  into.pick = w.interception;
  into.inc = w.incomplete;
  into.fumble = w.fumble;
  return into;
}

/** The receiver a pass is most likely to be completed to, and how much better than an ordinary matchup he has it. */
export function mainTarget(t: Table, p: number, d: number): { cover: number; edge: number; deep: boolean } {
  const row = t.rows[p] ?? fillRow(t, p);
  const c = p * t.nd + d;
  const b = t.basis;
  let i = 0;
  for (let k = 1; k < b.n[c]; k++) if (row[d * WIDTH + 4 + k] > row[d * WIDTH + 4 + i]) i = k;
  const best = c * PER + i;
  const o = t.offOf(t.pool.off[p].call.personnel);
  const slot = b.slot[best];
  const cover = b.cover[best];
  const edge = (o.recv[slot].score - averageOff(o.personnel).recv[slot].score) / COEF.open.rating - (b.man[c] ? t.shifts[d].man : t.shifts[d].zone)[cover];
  return { cover, edge, deep: b.band[best] > 0 };
}

/** What one play is worth against one defense. */
export function cellValue(t: Table, w: Prices, p: number, d: number): number {
  const a = t.rows[p] ?? fillRow(t, p);
  const c = p * t.nd + d;
  const f = d * WIDTH;
  const b = t.basis;
  if (b.run[p] === 1) {
    const lo = a[f] | 0;
    const m = a[f] - lo;
    const i = lo * SDS.length + b.width[c];
    const loss = a[f + 1];
    const br = a[f + 2];
    const fum = t.fumble[p];
    return (1 - fum) * (loss * w.lost + (1 - loss) * ((1 - br) * (w.vr[i] * (1 - m) + w.vr[i + SDS.length] * m) + br * w.vl[lo])) + fum * w.fumble;
  }
  let q = a[f] * w.sack + a[f + 1] * w.scramble + a[f + 2] * w.pick + a[f + 3] * w.inc;
  for (let i = 0, k = c * PER, n = b.n[c]; i < n; i++, k++) q += a[f + 4 + i] * w.vc[b.shape[k]];
  return q;
}
