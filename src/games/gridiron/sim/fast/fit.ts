/**
 * Fits the fast model to plays that really happened, from the physics engine. It never touches geometry or the main
 * coefficients: it learns small corrections (COEF.fit) for everything, for each concept, and for each concept against each
 * coverage. Every correction is pulled toward zero by the amount of evidence missing, so a handful of odd plays changes
 * nothing and a concept seen a thousand times is trusted.
 */
import type { DefCallFull, OffCall, PlayOutcome } from "../../gmTypes";
import { COEF, expected, FIT_KEYS, noFit, pressuredCatch, type Coef, type Expected, type Fitted, type Matchup, type ModelCtx } from "./model";
import { clamp } from "../math";

export interface Observed {
  off: OffCall;
  def: DefCallFull;
  matchup: Matchup;
  ctx?: ModelCtx;
  outcome: Pick<PlayOutcome, "kind" | "yards" | "airYards" | "targetIdx" | "recoveredByDefense">;
  /** Whether the passer was pressured, when the log says so. Without it only sacks teach the model about pressure. */
  pressured?: boolean;
}

export interface FitOptions {
  /** Plays of evidence that a starting value of "no correction" is worth: overall, per concept, per concept and coverage. */
  trust?: [all: number, concept: number, cell: number];
  /** Times to go over the plays. The corrections settle after four or five. */
  rounds?: number;
}

/** Largest correction allowed, so bad data cannot break the model. Units as in the model: yards, logits, or shares. */
const LIMIT: Fitted = { yards: 2.5, catch: 1.2, pressure: 0.2, sack: 0.2, int: 1.5, yac: 2.5 };

/** Residual and weight for one play and one number: `sum / weight` is the correction those plays ask for. */
interface Tally { sum: Fitted; weight: Fitted }
const tally = (): Tally => ({ sum: noFit(), weight: noFit() });
const add = (t: Tally, k: keyof Fitted, sum: number, weight: number) => { t.sum[k] += sum; t.weight[k] += weight; };

/** What one play says about each number, given what the model expected. Weights are 1 for a play that measures the number directly. */
function learn(t: Tally, o: Observed, e: Expected, c: Coef): void {
  const { kind, yards } = o.outcome;
  if (kind === "penalty" || kind === "kneel" || kind === "spike") return;
  if (e.run) {
    // Long runs are capped, so one of them cannot pass for a better play.
    const gain = clamp(yards, -5, 20);
    const usual = (1 - e.run.lossP) * e.run.mean - 2 * e.run.lossP + e.run.breakaway * 11;
    add(t, "yards", gain - usual, 1);
    return;
  }
  const sacked = kind === "sack" || (kind === "fumble" && o.outcome.targetIdx === undefined);
  if (o.pressured !== undefined) {
    add(t, "pressure", (o.pressured ? 1 : 0) - e.pressure, 1);
    if (o.pressured && e.sackP > 0) add(t, "sack", (sacked ? 1 : 0) - e.sackP / e.pressure, 1);
  } else if (e.sackP > 0) add(t, "sack", ((sacked ? 1 : 0) - e.sackP) / e.pressure, e.pressure);
  if (sacked || kind === "scramble") return;
  const target = e.targets.find((x) => x.player === o.outcome.targetIdx);
  if (!target) return;
  const caught = kind === "complete" || kind === "fumble";
  const p = o.pressured === undefined ? target.catchP * 0.92 : o.pressured ? pressuredCatch(target.catchP, c) : target.catchP;
  // A logistic step: how surprising the result was, over how much one play can tell.
  add(t, "catch", (caught ? 1 : 0) - p, p * (1 - p));
  const ip = target.intP * (o.pressured ? c.int.pressured : 1);
  add(t, "int", (kind === "interception" ? 1 : 0) - ip, ip);
  if (caught && o.outcome.airYards !== undefined) add(t, "yac", clamp(yards - o.outcome.airYards, -4, 20) - target.yac - target.breakaway * 11, 1);
}

/** Scale that turns "plays of trust" into each number's own weight. */
const PER_PLAY: Fitted = { yards: 1, catch: 0.22, pressure: 1, sack: 0.3, int: 0.03, yac: 1 };

function step(now: Fitted, t: Tally, trust: number): Fitted {
  const out = noFit();
  // Pulled toward zero: with no plays the correction decays to nothing, with many it goes where they point.
  for (const k of FIT_KEYS) {
    const hold = trust * PER_PLAY[k];
    out[k] = clamp(now[k] + (t.sum[k] - hold * now[k]) / (t.weight[k] + hold), -LIMIT[k], LIMIT[k]);
  }
  return out;
}

/** Learns corrections from observed plays and returns new coefficients. The ones passed in are not changed. */
export function fit(plays: readonly Observed[], from: Coef = COEF, options: FitOptions = {}): Coef {
  const [ta, tc, td] = options.trust ?? [60, 120, 160];
  let c: Coef = { ...from, fit: { all: noFit(), concept: {}, cell: {} } };
  for (let round = 0; round < (options.rounds ?? 5); round++) {
    // Broad corrections first; each finer one only explains what the broader ones left over.
    for (const level of ["all", "concept", "cell"] as const) {
      const groups = new Map<string, Tally>();
      for (const o of plays) {
        const key = level === "all" ? "" : level === "concept" ? o.off.concept : `${o.off.concept}|${o.def.shell}`;
        let t = groups.get(key);
        if (!t) groups.set(key, (t = tally()));
        learn(t, o, expected(o.off, o.def, o.matchup, o.ctx, c), c);
      }
      // A fresh object each time, so the model works its geometry out again.
      const next: Coef = { ...c, fit: { all: c.fit.all, concept: { ...c.fit.concept }, cell: { ...c.fit.cell } } };
      for (const [key, t] of groups) {
        if (level === "all") next.fit.all = step(c.fit.all, t, ta);
        else next.fit[level][key] = step(c.fit[level][key] ?? noFit(), t, level === "concept" ? tc : td);
      }
      c = next;
    }
  }
  return c;
}

/** Average miss of the model on a set of plays: yards per play and points of completion. For checking a fit on plays it has not seen. */
export function misfit(plays: readonly Observed[], c: Coef = COEF): { yards: number; catch: number } {
  const groups = new Map<string, { n: number; yards: number; thrown: number; caught: number }>();
  for (const o of plays) {
    if (o.outcome.kind === "penalty") continue;
    const key = `${o.off.concept}|${o.def.shell}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { n: 0, yards: 0, thrown: 0, caught: 0 }));
    const e = expected(o.off, o.def, o.matchup, o.ctx, c);
    g.n++;
    g.yards += o.outcome.yards - e.yards;
    if (!e.run && o.outcome.targetIdx !== undefined) {
      g.thrown++;
      g.caught += (o.outcome.kind === "complete" || o.outcome.kind === "fumble" ? 1 : 0) - e.catchP;
    }
  }
  let n = 0, yards = 0, thrown = 0, caught = 0;
  for (const g of groups.values()) { n += g.n; yards += Math.abs(g.yards); thrown += g.thrown; caught += Math.abs(g.caught); }
  return { yards: n ? yards / n : 0, catch: thrown ? caught / thrown : 0 };
}
