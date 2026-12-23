import { describe, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { mulberry32 } from "../src/games/gridiron/gmRandom";
import type { DefCallFull, OffCall, PlayOutcome } from "../src/games/gridiron/gmTypes";
import { exp, ln, logistic, logit } from "../src/games/gridiron/sim/fast/fastmath";
import { fit, misfit, type Observed } from "../src/games/gridiron/sim/fast/fit";
import { averageMatchup, COEF, expected, noFit, pressuredCatch, type Coef, type Matchup } from "../src/games/gridiron/sim/fast/model";
import { chooseQuarterback, quarterbackWeights, type QuarterbackOption } from "../src/games/gridiron/sim/brain/quarterback";

const off = (id: string): OffCall => OFF_CATALOG.find((p) => p.id === id)!.call;
const def = (id: string): DefCallFull => DEF_CATALOG.find((p) => p.id === id)!.call;
const at = (o: OffCall, d: DefCallFull, m: Matchup = averageMatchup(o.personnel, d.pkg)) => expected(o, d, m);
const yards = (o: string, d: string) => at(off(o), def(d)).yards;

describe("fast math", () => {
  it("matches the built-in functions closely", () => {
    for (let x = -30; x < 30; x += 0.137) expect(exp(x) / Math.exp(x)).toBeCloseTo(1, 7);
    for (let x = 0.0001; x < 5000; x *= 1.31) expect(ln(x)).toBeCloseTo(Math.log(x), 7);
    expect(logistic(logit(0.37))).toBeCloseTo(0.37, 9);
  });
});

describe("fast model", () => {
  it("no two concepts have the same expectations", () => {
    const seen = new Map<string, string>();
    const one = new Map<string, OffCall>();
    for (const p of OFF_CATALOG) if (!one.has(p.call.concept)) one.set(p.call.concept, p.call);
    for (const [concept, call] of one) {
      const row = DEF_CATALOG.map((d) => at({ ...call }, d.call).yards.toFixed(3)).join();
      expect(seen.get(row), `${concept} equals ${seen.get(row)}`).toBeUndefined();
      seen.set(row, concept);
    }
    // The three the plan names: they used to be one play.
    const same = (d: string) => ["slant-flat", "mesh", "stick"].map((o) => at({ ...off(o), formation: "Shotgun", personnel: "11" }, def(d)).yards);
    const [slant, mesh, stick] = [0, 1, 2].map((k) => ["cover-1-man", "cover-2-zone", "nickel-cover-3"].map((d) => same(d)[k]));
    const apart = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    for (const [a, b] of [[slant, mesh], [mesh, stick], [slant, stick]]) expect(apart(a, b)).toBeGreaterThan(0.4);
  });

  it("every built-in play differs from every other", () => {
    const rows = OFF_CATALOG.map((p) => DEF_CATALOG.map((d) => { const e = at(p.call, d.call); return `${e.yards.toFixed(4)}/${e.sackP.toFixed(4)}`; }).join());
    const twin = rows.map((r, i) => [OFF_CATALOG[i].id, OFF_CATALOG[rows.indexOf(r)].id]).filter(([a, b]) => a !== b);
    expect(twin).toEqual([]);
  });

  it("gives sane numbers for every call against every other", () => {
    for (const p of OFF_CATALOG) for (const d of DEF_CATALOG) {
      const e = at(p.call, d.call);
      const ctx = `${p.id} v ${d.id}`;
      expect(e.yards, ctx).toBeGreaterThan(0.3);
      // The most: a deep fake against eleven men on the goal line.
      expect(e.yards, ctx).toBeLessThan(14.5);
      if (e.run) { expect(e.targets).toHaveLength(0); expect(e.run.lossP).toBeLessThan(0.4); continue; }
      expect(e.targets.reduce((s, t) => s + t.weight, 0), ctx).toBeCloseTo(1, 9);
      expect(e.sackP + e.scrambleP, ctx).toBeLessThanOrEqual(e.pressure + 1e-9);
      for (const t of e.targets) {
        expect(t.player, ctx).toBeGreaterThanOrEqual(6);
        expect(t.cover, ctx).toBeLessThanOrEqual(10);
        expect(t.catchP + t.intP, ctx).toBeLessThan(1);
      }
    }
  }, 60000);

  it("concepts beat the coverages they are drawn up for", () => {
    expect(yards("mesh", "cover-1-man")).toBeGreaterThan(yards("curl-flat", "cover-1-man") + 0.5);
    expect(yards("curl-flat", "nickel-cover-3")).toBeGreaterThan(yards("curl-flat", "cover-1-man") + 1);
    expect(yards("flood", "nickel-cover-3")).toBeGreaterThan(yards("flood", "cover-1-man") + 1);
    expect(yards("draw", "zero-blitz") - yards("inside-zone", "zero-blitz")).toBeGreaterThan(yards("draw", "run-stack") - yards("inside-zone", "run-stack"));
    expect(yards("inside-zone", "dime-man")).toBeGreaterThan(yards("inside-zone", "run-stack") + 1.5);
    expect(yards("pa-boot", "run-stack")).toBeGreaterThan(yards("pa-boot", "base-cover-3"));
  });

  it("players matter: a better corner, line or passer moves the right number", () => {
    const o = off("dig");
    const d = def("cover-1-man");
    const base = averageMatchup(o.personnel, d.pkg);
    const lock = structuredClone(base);
    for (let i = 0; i < 11; i++) lock.def.man[i] += 15;
    expect(at(o, d, lock).catchP).toBeLessThan(at(o, d, base).catchP - 0.03);
    const wall = structuredClone(base);
    wall.off.pass += 12;
    expect(at(o, d, wall).pressure).toBeLessThan(at(o, d, base).pressure - 0.05);
    const wise = structuredClone(base);
    wise.off.qb.awr += 15;
    expect(at(o, d, wise).intP).toBeLessThan(at(o, d, base).intP);
    // One star receiver sees more of the ball.
    const star = structuredClone(base);
    star.off.recv[0].score += 12;
    const share = (m: Matchup) => at(o, d, m).targets.find((t) => t.player === 7)!.weight;
    expect(share(star)).toBeGreaterThan(share(base) + 0.03);
  });

  it("long yardage, a working run game and familiarity all count", () => {
    const m = averageMatchup("11", "Nickel");
    const go = (o: string, ctx: Parameters<typeof expected>[3]) => expected(off(o), def("cover-2-zone"), { ...m, off: averageMatchup(off(o).personnel, "Nickel").off }, ctx).yards;
    expect(go("dig", { mustGain: 10 })).toBeLessThan(go("dig", {}) - 0.5);
    expect(go("pa-shot", { runThreat: 1 })).toBeGreaterThan(go("pa-shot", {}));
    expect(go("dig", { runThreat: 1 })).toBe(go("dig", {}));
    for (const o of ["dig", "power-o", "rb-screen"]) expect(go(o, { seen: 1 }), o).toBeLessThan(go(o, {}) * 0.85);
  });
});

describe("quarterback brain", () => {
  const option = (id: number, readIndex: number, sep: number, catchChance = 0.8): QuarterbackOption => ({
    id, separation: sep, lane: 0.8, catchChance, yardsAfterCatch: 5, depth: 8, toGo: 10, toGoal: 60,
    receiver: 80, defender: 70, arm: 0.8, moving: 0.1, pressure: 0.2, routeTiming: 0.6,
    sideline: 0.1, interception: 0.03, help: 0.1, readIndex, screen: false, trick: false, eligible: true,
  });

  it("changes the winner as coverage changes and an elite QB finds the best last read", () => {
    const elite = { awareness: 0.95, clock: 300, score: 0, fourth: false, sidelineBias: 0.1, focusNoise: 0.08 };
    const first = [option(7, 0, 0.8), option(8, 1, 2.5), option(9, 2, 4.2)];
    expect(chooseQuarterback(first, elite)?.id).toBe(9);
    const covered = [option(7, 0, 4.2), option(8, 1, 2.5), option(9, 2, 0.8)];
    expect(chooseQuarterback(covered, elite)?.id).toBe(7);
  });

  it("elite awareness sharpens value and poor awareness misjudges a normal concept less consistently", () => {
    const options = [option(7, 0, 3.2), option(8, 1, 2.9), option(9, 2, 3.4)];
    const elite = { awareness: 0.95, clock: 300, score: 0, fourth: false, sidelineBias: 0.1, focusNoise: 0.01 };
    const poor = { ...elite, awareness: 0.35, focusNoise: 0.22 };
    expect(chooseQuarterback(options, elite)?.id).toBe(9);
    expect(chooseQuarterback(options, poor)?.id).not.toBe(9);
  });

  it("keeps screens and tricks with their designed target bias", () => {
    const elite = { awareness: 0.95, clock: 300, score: 0, fourth: false, sidelineBias: 0.1, focusNoise: 0.02 };
    const screen = [{ ...option(6, 0, 1.2), screen: true }, option(7, 1, 1.4)];
    expect(chooseQuarterback(screen, elite)?.id).toBe(6);
    const trick = [{ ...option(8, 2, 1.5), trick: true }, option(9, 0, 3.2)];
    expect(chooseQuarterback(trick, elite)?.id).toBe(9);
  });

  it("is deterministic for the same evidence and weights distribute rather than dominate", () => {
    const ctx = { awareness: 0.8, clock: 300, score: 0, fourth: false, sidelineBias: 0.1, focusNoise: 0.05 };
    const options = [option(7, 0, 2), option(8, 1, 2.1), option(9, 2, 1.9)];
    expect(chooseQuarterback(options, ctx)?.id).toBe(chooseQuarterback(options, ctx)?.id);
    const w = quarterbackWeights(options, ctx);
    expect(w.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(1, 9);
    expect(Math.max(...w.map((x) => x.weight))).toBeLessThan(0.8);
  });
});

/** Rolls plays from a model, the way the physics engine will hand them over. */
function observe(truth: Coef, n: number, seed: number): Observed[] {
  const r = mulberry32(seed);
  const out: Observed[] = [];
  const offs = ["mesh", "dig", "flood", "inside-zone", "power-o", "outside-zone"].map(off);
  const defs = ["cover-1-man", "cover-2-zone", "nickel-cover-3", "base-cover-3"].map(def);
  const bell = () => (r() + r() + r() + r() + r() + r() - 3) * 1.414;
  for (let i = 0; i < n; i++) {
    const o = offs[Math.floor(r() * offs.length)];
    const d = defs[Math.floor(r() * defs.length)];
    const matchup = averageMatchup(o.personnel, d.pkg);
    const e = expected(o, d, matchup, {}, truth);
    let outcome: PlayOutcome;
    let pressured: boolean | undefined;
    if (e.run) outcome = { kind: "run", yards: Math.round(r() < e.run.lossP ? -2 : e.run.mean + bell() * e.run.sd + (r() < e.run.breakaway ? 8 - ln(1 - r()) * 15 : 0)) };
    else {
      pressured = r() < e.pressure;
      if (pressured && r() < e.sackP / e.pressure) outcome = { kind: "sack", yards: -7 };
      else {
        let t = e.targets[e.targets.length - 1];
        for (const x of e.targets) if (r() < x.take) { t = x; break; }
        const airYards = Math.round(t.depth);
        const roll = r();
        const ip = t.intP * (pressured ? truth.int.pressured : 1);
        const p = pressured ? pressuredCatch(t.catchP, truth) : t.catchP;
        outcome = roll < ip ? { kind: "interception", yards: 0, airYards, targetIdx: t.player } : roll < ip + p ? { kind: "complete", yards: Math.round(airYards - ln(1 - r()) * t.yac), airYards, targetIdx: t.player } : { kind: "incomplete", yards: 0, airYards, targetIdx: t.player };
      }
    }
    out.push({ off: o, def: d, matchup, outcome, pressured });
  }
  return out;
}

describe("fitting", () => {
  // A world where Mesh is worse than we think, power runs better, and Dig falls apart against Cover 2.
  const truth: Coef = { ...COEF, fit: { all: { ...noFit(), pressure: 0.05 }, concept: { Mesh: { ...noFit(), catch: -0.7 }, Power: { ...noFit(), yards: 1.4 } }, cell: { "Dig|Cover 2": { ...noFit(), catch: -0.9 } } } };

  it("recovers what is really there and predicts new plays better", () => {
    const learned = fit(observe(truth, 9000, 11));
    const total = (concept: string, shell: string, k: "catch" | "yards" | "pressure") => learned.fit.all[k] + (learned.fit.concept[concept]?.[k] ?? 0) + (learned.fit.cell[`${concept}|${shell}`]?.[k] ?? 0);
    expect(total("Mesh", "Cover 1", "catch")).toBeLessThan(-0.4);
    expect(total("Power", "Cover 2", "yards")).toBeGreaterThan(0.8);
    expect(total("Inside Zone", "Cover 2", "yards")).toBeLessThan(0.6);
    expect(total("Dig", "Cover 2", "catch")).toBeLessThan(total("Dig", "Cover 3", "catch") - 0.3);
    expect(total("Flood", "Cover 3", "pressure")).toBeGreaterThan(0.02);
    const fresh = observe(truth, 9000, 12);
    expect(misfit(fresh, learned).yards).toBeLessThan(misfit(fresh, COEF).yards * 0.75);
    expect(misfit(fresh, learned).catch).toBeLessThan(misfit(fresh, COEF).catch * 0.75);
  });

  it("leaves the model alone when it is already right, or when there is little to go on", () => {
    const right = fit(observe(COEF, 6000, 21));
    expect(Math.abs(right.fit.all.yards)).toBeLessThan(0.35);
    expect(Math.abs(right.fit.all.catch)).toBeLessThan(0.15);
    // Three freak plays move nothing much.
    const freak: Observed[] = [0, 1, 2].map(() => ({ off: off("power-o"), def: def("run-stack"), matchup: averageMatchup("21", "Base"), outcome: { kind: "run", yards: 80 } }));
    const c = fit(freak);
    expect(c.fit.all.yards + c.fit.concept.Power.yards + c.fit.cell["Power|Cover 3"].yards).toBeLessThan(1.6);
    expect(fit([]).fit.all).toEqual(noFit());
  });

  it("does not change the coefficients it was given, and is repeatable", () => {
    const before = JSON.stringify(COEF);
    const plays = observe(truth, 600, 5);
    expect(fit(plays).fit).toEqual(fit(plays).fit);
    expect(JSON.stringify(COEF)).toBe(before);
  });
});

describe("named defenses and newer runs", () => {
  const run = (id: string) => at(off(id), def("base-cover-3")).run!;

  it("price every named front, coverage, pressure and stunt apart from the others", () => {
    const base = def("base-cover-3");
    const row = (d: DefCallFull) => ["inside-zone", "toss-sweep", "stick", "four-verticals"].map((o) => { const e = at(off(o), d); return `${e.yards.toFixed(4)}/${e.sackP.toFixed(4)}/${e.intP.toFixed(5)}`; }).join();
    for (const [field, values] of Object.entries({ front: Object.keys(COEF.named.front), cover: Object.keys(COEF.named.cover), blitz: Object.keys(COEF.named.blitz), stunt: Object.keys(COEF.named.stunt) })) {
      const rows = values.map((v) => row({ ...base, [field]: v }));
      expect(new Set(rows).size, field).toBe(rows.length);
    }
    expect(row({ ...base, spy: true })).not.toBe(row(base));
    expect(row({ ...base, press: true })).not.toBe(row(base));
  });

  it("make trades", () => {
    expect(yards("inside-zone", "tite-cover-3")).toBeLessThan(yards("inside-zone", "34-cover-3"));
    expect(yards("toss-sweep", "tite-cover-3")).toBeGreaterThan(yards("toss-sweep", "34-cover-3"));
    expect(yards("four-verticals", "quarter-prevent")).toBeLessThan(yards("four-verticals", "cover-0-double-a"));
    expect(run("speed-option").sd).toBeGreaterThan(run("duo").sd);
    expect(run("speed-option").breakaway).toBeGreaterThan(run("duo").breakaway);
  });
});
