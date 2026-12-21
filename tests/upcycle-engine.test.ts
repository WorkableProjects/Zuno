import { describe, expect, it } from "vitest";
import { ACTS, ARCHETYPES, CONSTELLATION, FEEDBACK_EDGES, FINALE_ID, FLOORS, INDUSTRIES, INDUSTRY_BY_ID, LEGACY_TOOLS, MILESTONES, RESOURCES, TOOLS } from "../src/games/upcycle/upData";
import { COMMAND_TYPES, type UpCommand } from "../src/games/upcycle/upCommands";
import {
  COST_SECONDS, GENERATOR, GROWTH, MANUAL_SHARE, baseCost, baseRate, bulkCost, floorTerms, formatNumber, formatSpoken, manualPayout, maxAffordable, target, validateGenerator,
} from "../src/games/upcycle/upEconomy";
import { applyOffline, newSave, step } from "../src/games/upcycle/upEngine";
import { newMarket, stepMarket, equityFor } from "../src/games/upcycle/upMarket";
import { Rng, mulberry32 } from "../src/games/upcycle/upRng";
import type { UpSave } from "../src/games/upcycle/upTypes";

const T0 = "2026-01-01T00:00:00.000Z";
const fresh = (seed = 7) => newSave(1, T0, seed);
const id = (g: number) => INDUSTRIES[g - 1].id;
/** Give a save enough cash, apply commands with no time passing. */
const run = (s: UpSave, cmds: UpCommand[], dt = 0) => step(s, cmds, dt);

describe("UPCYCLE content integrity", () => {
  it("has 10 Acts, 50 unique industries, 8 tools, 60 constellation slots", () => {
    expect(ACTS).toHaveLength(10);
    expect(INDUSTRIES).toHaveLength(50);
    expect(new Set(INDUSTRIES.map((d) => d.id)).size).toBe(50);
    expect(TOOLS).toHaveLength(8);
    expect(LEGACY_TOOLS).toHaveLength(8);
    expect(new Set(CONSTELLATION.map((n) => n.id)).size).toBe(CONSTELLATION.length);
    // 6 nodes per Act; node 6 is a two-option choice, so 7 rows per Act.
    for (let a = 1; a <= 10; a++) expect(CONSTELLATION.filter((n) => n.act === a)).toHaveLength(7);
    expect(RESOURCES.map((r) => r.id)).toContain("equity");
  });
  it("gives every industry one archetype, one tier and a sequential place", () => {
    for (const d of INDUSTRIES) {
      expect(ARCHETYPES[d.archetype]).toBeDefined();
      expect([1, 2, 3, 4]).toContain(d.tier);
      expect(d.act).toBe(Math.ceil(d.g / 5));
      expect(d.i).toBe(d.g - 5 * (d.act - 1));
    }
    expect(INDUSTRY_BY_ID.get(FINALE_ID)!.archetype).toBe("special");
    expect(INDUSTRIES.filter((d) => d.archetype === "special")).toHaveLength(1);
    expect(id(28)).toBe("ind_28_algorithm_slop");
    expect(id(16)).toBe("ind_16_rubber_duck");
  });
  it("feedback edges and milestones point at real ids", () => {
    for (const e of FEEDBACK_EDGES) {
      expect(INDUSTRY_BY_ID.has(e.fromIndustry)).toBe(true);
      expect(INDUSTRY_BY_ID.has(e.toIndustry)).toBe(true);
      if (e.requiresNode) expect(CONSTELLATION.some((n) => n.id === e.requiresNode)).toBe(true);
    }
    expect(FEEDBACK_EDGES.find((e) => e.id === "algorithm_to_duck")).toMatchObject({ fromIndustry: id(28), toIndustry: id(16), mode: "multiply", formulaId: "retro_x12" });
    expect(new Set(MILESTONES.map((m) => m.id)).size).toBe(MILESTONES.length);
  });
});

describe("UPCYCLE economy generator (§7.1)", () => {
  it("passes the Phase 0 validation rules", () => {
    expect(validateGenerator()).toEqual([]);
    expect(GENERATOR).toHaveLength(50);
  });
  it("follows the derivation formulas", () => {
    expect(target(1)).toBeCloseTo(0.01 / 5, 12);
    expect(target(5)).toBeCloseTo(250 / 5, 9);
    expect(baseRate(1)).toBeCloseTo(target(1) / 25, 12);
    expect(baseRate(30)).toBeCloseTo(target(30) / 40, 6);
    expect(baseCost(1)).toBeCloseTo((target(1) * COST_SECONDS[0]) / 1.07 ** 25, 12);
    expect(baseCost(48)).toBeCloseTo((target(48) * COST_SECONDS[9]) / 1.13 ** 40, 0);
    expect(GROWTH(4)).toBe(1.1);
    expect(GROWTH(9)).toBe(1.13);
  });
});

describe("UPCYCLE bulk buy (§7.3)", () => {
  it("closed forms agree with iterative buying for n ≤ 100, o ≤ 200", () => {
    for (const r of [1.07, 1.1, 1.13]) {
      for (const o of [0, 1, 17, 64, 120, 200]) {
        for (const n of [1, 2, 10, 37, 100]) {
          let iter = 0;
          for (let k = 0; k < n; k++) iter += 1.5 * r ** (o + k);
          expect(bulkCost(1.5, r, o, n) / iter).toBeCloseTo(1, 9);
        }
        for (const cash of [0, 1, 1e3, 1e9, 1e15]) {
          const m = maxAffordable(1.5, r, o, cash);
          expect(bulkCost(1.5, r, o, m)).toBeLessThanOrEqual(cash * (1 + 1e-12));
          expect(bulkCost(1.5, r, o, m + 1)).toBeGreaterThan(cash);
        }
      }
    }
  });
  it("×10 that can't be afforded does nothing; Max buys what it can", () => {
    let s = fresh();
    s.currency = baseCost(1) * 3;
    const before = s.currency;
    let r = run(s, [{ type: "buyFloor", industryId: id(1), mode: 10 }]);
    expect(r.save.industries[id(1)].owned).toBe(0);
    expect(r.save.currency).toBe(before);
    expect(r.events.some((e) => e.type === "warning")).toBe(true);
    r = run(s, [{ type: "buyFloor", industryId: id(1), mode: "max" }]);
    expect(r.save.industries[id(1)].owned).toBe(maxAffordable(baseCost(1), 1.07, 0, before));
    s = r.save;
    expect(s.currency).toBeGreaterThanOrEqual(0);
  });
});

describe("UPCYCLE number formatting (§7.6)", () => {
  it("covers every suffix boundary", () => {
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(0.002)).toBe("0.002");
    expect(formatNumber(0.0184)).toBe("0.02");
    expect(formatNumber(0.000015)).toBe("0.000015");
    expect(formatNumber(1e-9)).toBe("0");
    expect(formatNumber(0.5)).toBe("0.5");
    expect(formatNumber(999)).toBe("999");
    expect(formatNumber(12.345)).toBe("12.35");
    expect(formatNumber(1000)).toBe("1K");
    expect(formatNumber(1500)).toBe("1.5K");
    expect(formatNumber(12_340)).toBe("12.3K");
    expect(formatNumber(100_000)).toBe("100K");
    expect(formatNumber(999_999)).toBe("1M");
    expect(formatNumber(10e6)).toBe("10M");
    expect(formatNumber(100e6)).toBe("100M");
    expect(formatNumber(1e9)).toBe("1B");
    expect(formatNumber(1e21)).toBe("1Sx");
    expect(formatNumber(1e23)).toBe("100Sx");
    expect(formatNumber(1e24)).toBe("1Sp");
    expect(formatNumber(1e26)).toBe("100Sp");
    expect(formatNumber(1e33)).toBe("1Dc");
    expect(formatNumber(1e36)).toBe("1.00e36");
    expect(formatNumber(Number.MAX_VALUE)).toBe("1.80e308");
    expect(formatNumber(Infinity)).toBe("1.80e308");
    expect(formatNumber(NaN)).toBe("0");
    for (let e = -6; e < 36; e += 0.37) expect(formatNumber(10 ** e)).not.toMatch(/e-|e\+/);
    expect(formatSpoken(1.2e9, "dollars", true)).toBe("1.2 billion dollars per second");
  });
});

describe("UPCYCLE RNG", () => {
  it("is Mulberry32 and deterministic", () => {
    const a = mulberry32(1);
    const b = mulberry32(1);
    expect(a).toEqual(b);
    expect(a.value).toBeGreaterThanOrEqual(0);
    expect(a.value).toBeLessThan(1);
    const r = new Rng(42);
    const xs = Array.from({ length: 1000 }, () => r.next());
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
  });
});

describe("UPCYCLE engine contracts", () => {
  const everyCommand = (s: UpSave): UpCommand[] => [
    { type: "manualAction", tick: s.tick, industryId: id(1), quality: 0.5 },
    { type: "buyFloor", industryId: id(1), mode: 1 },
    { type: "assignBot", industryId: id(1), bot: "haul" },
    { type: "buyLegacyTool", toolId: "legacy_golden_tongs" },
    { type: "buyConstellation", nodeId: "node_a01_1" },
    { type: "liquidateMarket" },
    { type: "triggerUniversalLiquidation" },
    { type: "claimAnomaly", anomalyId: "none" },
    { type: "startNgPlus" },
    { type: "compressAct", act: 1 },
    { type: "selectAct", act: 1 },
    { type: "retuneFloor", industryId: id(1) },
    { type: "buyFloorUpgrade", industryId: id(1), track: "drive" },
    { type: "setTimeScale", scale: 1 },
  ];
  it("every command variant round-trips through step", () => {
    const s = fresh();
    const cmds = everyCommand(s);
    expect(new Set(cmds.map((c) => c.type))).toEqual(new Set(COMMAND_TYPES));
    for (const c of cmds) {
      const r = step(s, [c], 1);
      expect(r.save.tick).toBe(1);
      expect(JSON.parse(JSON.stringify(r.save))).toEqual(r.save);
    }
  });
  it("rejects unknown command types (with a warning), not silently", () => {
    const r = step(fresh(), [{ type: "hack" } as unknown as UpCommand], 0);
    expect(r.events).toEqual([{ type: "warning", message: expect.stringContaining("Rejected unknown command") }]);
  });
  it("is pure: the input save is not mutated", () => {
    const s = fresh();
    const snap = JSON.stringify(s);
    step(s, [{ type: "manualAction", tick: 0, industryId: id(1), quality: 1 }], 10);
    expect(JSON.stringify(s)).toBe(snap);
  });
  it("pays on owned-zero floors and rate-limits manual play to 5/s per floor", () => {
    const s = fresh();
    const cmds: UpCommand[] = Array.from({ length: 8 }, () => ({ type: "manualAction", tick: 0, industryId: id(1), quality: 0.6 }));
    const r = step(s, cmds, 0);
    expect(r.save.currency).toBeGreaterThan(0);
    expect(r.events.filter((e) => e.type === "rateLimited")).toHaveLength(3);
    expect(r.save.stats.manualActions).toBe(5);
  });
  it("manual payout follows §7.3", () => {
    const s = fresh();
    s.industries[id(1)].owned = 10;
    const d = INDUSTRIES[0];
    const t = floorTerms(s, d);
    expect(t.floorRate).toBeCloseTo(10 * baseRate(1), 12);
    expect(manualPayout(s, d, 0.6, 0)).toBeCloseTo(t.effectiveRate * MANUAL_SHARE * 1.6, 12);
    // Streak multiplier caps at 2.0.
    expect(manualPayout(s, d, 0, 1000)).toBeCloseTo(t.effectiveRate * MANUAL_SHARE * 2, 12);
  });
  it("haul bots automate, unlock the next floor and clearing an Act unlocks the next", () => {
    let s = fresh();
    for (const k of Object.keys(s.industries)) s.industries[k].level = 3; // Phase 6: Haul bots need floor level 3
    s.currency = 1e12;
    for (let g = 1; g <= 5; g++) {
      s = step(s, [{ type: "buyFloor", industryId: id(g), mode: 1 }, { type: "assignBot", industryId: id(g), bot: "haul" }], 0).save;
      expect(s.industries[id(g)].automated).toBe(true);
    }
    expect(s.clearedActs).toEqual([1]);
    expect(s.unlockedActs).toBe(2);
    expect(s.industries[id(6)].unlocked).toBe(true);
    expect(s.constellationPoints).toBe(5 + 5);
    // Cleared Acts earn the ledger dividend.
    expect(floorTerms(s, INDUSTRIES[0]).M).toBeCloseTo(2, 12);
  });
  it("Feeder/Sorter bots share slots 2 + floor(owned industries / 10)", () => {
    let s = fresh();
    for (const k of Object.keys(s.industries)) s.industries[k].level = 3; // Phase 6: Haul bots need floor level 3
    s.currency = 1e15;
    for (let g = 1; g <= 3; g++) s = step(s, [{ type: "buyFloor", industryId: id(g), mode: 1 }, { type: "assignBot", industryId: id(g), bot: "haul" }], 0).save;
    s = step(s, [
      { type: "assignBot", industryId: id(1), bot: "feeder" },
      { type: "assignBot", industryId: id(2), bot: "sorter" },
      { type: "assignBot", industryId: id(3), bot: "feeder" },
    ], 0).save;
    expect(s.industries[id(3)].bots.feeder).toBe(false);
  });
  it("is deterministic: same seed and commands give the same save", () => {
    const go = () => {
      let s = fresh(99);
      for (let t = 0; t < 3000; t++) s = step(s, t % 7 === 0 ? [{ type: "manualAction", tick: s.tick, industryId: id(1), quality: 0.6 }, { type: "buyFloor", industryId: id(1), mode: "max" }] : [], 1).save;
      return s;
    };
    expect(JSON.stringify(go())).toBe(JSON.stringify(go()));
  });
  it("spawns anomalies in 90–180 s and they expire after 12 s", () => {
    let s = fresh(3);
    s.industries[id(1)].owned = 5;
    const first = s.anomalies.nextSpawnTick;
    expect(first).toBeGreaterThanOrEqual(900);
    expect(first).toBeLessThanOrEqual(1800);
    let spawned = "";
    for (let t = 0; t < first + 1; t++) {
      const r = step(s, [], 1);
      s = r.save;
      const ev = r.events.find((e) => e.type === "anomalySpawned");
      if (ev && ev.type === "anomalySpawned") spawned = ev.id;
    }
    expect(spawned).not.toBe("");
    const claimed = step(s, [{ type: "claimAnomaly", anomalyId: spawned }], 0);
    expect(claimed.save.anomalies.active).toHaveLength(0);
    expect(claimed.save.currency).toBeGreaterThan(s.currency);
    for (let t = 0; t < 121; t++) s = step(s, [], 1).save;
    expect(s.anomalies.active.find((a) => a.id === spawned)).toBeUndefined();
  });
  it("keeps every value finite", () => {
    const s = fresh();
    s.currency = Number.MAX_VALUE;
    s.industries[id(1)].owned = 1e300;
    s.industries[id(1)].level = 5000; // a ceiling past any count
    const r = step(s, [{ type: "manualAction", tick: 0, industryId: id(1), quality: 1 }], 10);
    expect(Number.isFinite(r.save.currency)).toBe(true);
    expect(Number.isFinite(r.save.prevTickRates[id(1)])).toBe(true);
    expect(r.events.some((e) => e.type === "warning")).toBe(true);
  });
});

describe("UPCYCLE market (§8.4)", () => {
  it("cycles through phases, crashes by the peak limit, and simulates 100 cycles", () => {
    const rng = new Rng(5);
    let m = newMarket(rng, false, 0);
    let tick = 0;
    let crashes = 0;
    let cycles = 0;
    const seen = new Set<string>();
    while (cycles < 100 && tick < 1e7) {
      tick += 10;
      const r = stepMarket(m, 1, tick, rng, false);
      m = r.market;
      r.entered.forEach((p) => seen.add(p));
      if (r.crashed) crashes++;
      if (r.entered.includes("accumulate")) cycles++;
      expect(m.index).toBeGreaterThanOrEqual(1);
      expect(m.peakTarget).toBeGreaterThanOrEqual(2.5);
      expect(m.peakTarget).toBeLessThanOrEqual(4);
    }
    expect(cycles).toBe(100);
    expect(crashes).toBe(100);
    for (const p of ["accumulate", "hype", "peak", "crash", "cooldown"]) expect(seen.has(p)).toBe(true);
  });
  it("liquidation earns Equity every cycle above the threshold, and crashes keep 75%", () => {
    let s = fresh();
    s.unlockedActs = 7;
    let equityCycles = 0;
    for (let c = 0; c < 100; c++) {
      s.market = { ...s.market, phase: "hype", index: 2, position: 1e13 + c, phaseStartedTick: s.tick };
      const before = s.equity;
      s = step(s, [{ type: "liquidateMarket" }], 0).save;
      if (s.equity > before) equityCycles++;
      expect(s.market.phase).toBe("cooldown");
      expect(s.market.position).toBe(0);
      for (let t = 0; t < 11; t++) s = step(s, [], 10).save;
    }
    expect(equityCycles).toBe(100);
    expect(equityFor(1e12, 1e12)).toBe(1);
    expect(equityFor(1e15, 1e12)).toBe(31);
    expect(equityFor(1e18, 1e12)).toBe(1000);
    // Crash: position settles at 75%, cash never falls.
    s = fresh();
    s.unlockedActs = 7;
    s.market = { ...s.market, phase: "peak", index: 3.99, peakTarget: 4, position: 1000, phaseStartedTick: s.tick };
    const cash = s.currency;
    s = step(s, [], 20).save;
    expect(s.currency - cash).toBeCloseTo(750, 6);
    expect(s.market.position).toBe(0);
  });
});

describe("UPCYCLE offline (§15)", () => {
  it("caps at 8 h, pays 50%, freezes the market and reports the best floor", () => {
    let s = fresh();
    for (const k of Object.keys(s.industries)) s.industries[k].level = 3; // Phase 6: Haul bots need floor level 3
    s.currency = 1e6;
    s = step(s, [{ type: "buyFloor", industryId: id(1), mode: 10 }, { type: "assignBot", industryId: id(1), bot: "haul" }, { type: "buyFloor", industryId: id(2), mode: 1 }], 1).save;
    s.lastSavedAt = T0;
    s.market = { ...s.market, index: 2.2, phase: "hype" };
    const r = applyOffline(s, Date.parse(T0) + 24 * 3600 * 1000);
    expect(r.report.secondsCounted).toBe(8 * 3600);
    expect(r.report.earned).toBeGreaterThan(0);
    const online = (s.prevTickRates[id(1)] + (s.prevTickRates[id(2)] ?? 0)) * 8 * 3600;
    expect(r.report.earned).toBeLessThan(online * 0.51 + 1e-9);
    expect(r.save.market.index).toBe(2.2);
    expect(r.report.bestFloor).toBe(id(1));
    expect(r.save.anomalies.active).toHaveLength(0);
  });
  it("ignores a clock that moved backwards", () => {
    const s = fresh();
    const r = applyOffline(s, Date.parse(T0) - 1000);
    expect(r.report.clockSkew).toBe(true);
    expect(r.save.currency).toBe(0);
  });
});

describe("UPCYCLE Act 10 and NG+", () => {
  function clearedRun(): UpSave {
    let s = fresh();
    for (const k of Object.keys(s.industries)) s.industries[k].level = 3; // Phase 6: Haul bots need floor level 3
    s.currency = Number.MAX_VALUE / 10;
    for (const d of FLOORS) {
      s = step(s, [{ type: "selectAct", act: d.act }, { type: "buyFloor", industryId: d.id, mode: 1 }, { type: "assignBot", industryId: d.id, bot: "haul" }], 0).save;
      s.currency = Number.MAX_VALUE / 10;
    }
    return s;
  }
  it("holds the frame budget at Industry 50 (proxy for 60 fps: one 10 Hz tick well under a frame)", () => {
    let s = clearedRun();
    const t0 = performance.now();
    for (let k = 0; k < 600; k++) s = step(s, [], 1).save;
    const msPerTick = (performance.now() - t0) / 600;
    expect(msPerTick).toBeLessThan(4);
  });
  it("compresses Acts into Mass and finishes with Universal Liquidation", () => {
    let s = clearedRun();
    expect(FLOORS.every((d) => s.industries[d.id].automated)).toBe(true);
    expect(step(s, [{ type: "triggerUniversalLiquidation" }], 0).save.finished).toBe(false);
    s = step(s, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((act) => ({ type: "compressAct", act }) as UpCommand), 0).save;
    expect(s.resources.mass).toBe(450);
    const r = step(s, [{ type: "triggerUniversalLiquidation" }], 0);
    expect(r.save.finished).toBe(true);
    expect(r.save.equity).toBe(1000);
    expect(r.events.some((e) => e.type === "milestone" && e.id === "universal_liquidation")).toBe(true);
    // NG+ keeps Equity, legacy and constellation; resets coins and floors.
    const ng = step(r.save, [{ type: "buyLegacyTool", toolId: "legacy_golden_tongs" }, { type: "startNgPlus" }], 0).save;
    expect(ng.ngPlus.count).toBe(1);
    expect(ng.equity).toBe(997);
    expect(ng.legacyTools.legacy_golden_tongs).toBe(1);
    expect(ng.currency).toBe(0);
    expect(ng.industries[id(1)].owned).toBe(0);
    expect(ng.unlockedActs).toBe(1);
    expect(ng.finished).toBe(false);
    expect(ng.market.peakTarget).toBeGreaterThanOrEqual(3.5);
  });
});

describe("UPCYCLE Phase 6 manual progression", () => {
  it("levels floors only by hand, with no maximum and a rising ceiling", async () => {
    const { ceiling, xpNeed } = await import("../src/games/upcycle/upEconomy");
    let s = fresh();
    for (let t = 0; t < 400; t++) s = step(s, [{ type: "manualAction", tick: s.tick, industryId: id(1), quality: 1 }], 10).save;
    const st = s.industries[id(1)];
    expect(st.level).toBeGreaterThan(5);
    for (let l = 0; l < 60; l++) expect(ceiling(l + 1)).toBeGreaterThan(ceiling(l));
    expect(xpNeed(200)).toBeGreaterThan(xpNeed(100));
    // Passive time gives no XP.
    const before = s.industries[id(1)].xp;
    s = step(s, [], 600).save;
    expect(s.industries[id(1)].xp).toBe(before);
  });
  it("gates the Haul bot on level, runs only the tuned ceiling, and re-tunes after a level up", async () => {
    const { AUTO_LEVEL, ceiling, runningUnits, needsRetune } = await import("../src/games/upcycle/upEconomy");
    let s = fresh();
    s.currency = 1e12;
    s = step(s, [{ type: "buyFloor", industryId: id(1), mode: 100 }, { type: "assignBot", industryId: id(1), bot: "haul" }], 0).save;
    expect(s.industries[id(1)].automated).toBe(false);
    s.industries[id(1)].level = AUTO_LEVEL;
    s = step(s, [{ type: "assignBot", industryId: id(1), bot: "haul" }], 0).save;
    const st = s.industries[id(1)];
    expect(st.automated).toBe(true);
    expect(st.tunedCeiling).toBe(ceiling(AUTO_LEVEL));
    expect(runningUnits(st)).toBe(ceiling(AUTO_LEVEL));
    s.industries[id(1)].level = AUTO_LEVEL + 4;
    expect(needsRetune(s.industries[id(1)])).toBe(true);
    s = step(s, [{ type: "retuneFloor", industryId: id(1) }], 0).save;
    expect(s.industries[id(1)].tunedCeiling).toBe(ceiling(AUTO_LEVEL + 4));
    expect(step(s, [{ type: "retuneFloor", industryId: id(1) }], 0).events.some((e) => e.type === "warning")).toBe(true);
  });
  it("spends one level point per upgrade and pays QTE bursts", async () => {
    let s = fresh();
    s.industries[id(1)].level = 2;
    s = step(s, [{ type: "buyFloorUpgrade", industryId: id(1), track: "yield" }, { type: "buyFloorUpgrade", industryId: id(1), track: "drive" }, { type: "buyFloorUpgrade", industryId: id(1), track: "precision" }], 0).save;
    expect(s.industries[id(1)].upgrades).toEqual({ precision: 0, yield: 1, drive: 1 });
    const base = fresh();
    const ok = step(base, [{ type: "manualAction", tick: 0, industryId: id(1), quality: 1, meta: { qte: "success" } }], 0).save;
    const plain = step(base, [{ type: "manualAction", tick: 0, industryId: id(1), quality: 1 }], 0).save;
    const miss = step(base, [{ type: "manualAction", tick: 0, industryId: id(1), quality: 0, meta: { qte: "fail" } }], 0).save;
    expect(ok.currency).toBeCloseTo(plain.currency * 3, 9);
    expect(ok.industries[id(1)].xp + ok.industries[id(1)].level * 100).toBeGreaterThan(plain.industries[id(1)].xp + plain.industries[id(1)].level * 100);
    expect(miss.currency).toBe(0);
    expect(miss.industries[id(1)].xp).toBe(0);
  });
});

describe("UPCYCLE time speed", () => {
  it("runs faster but every profit pays the speed penalty", async () => {
    const { speedPenalty, TIME_SCALES } = await import("../src/games/upcycle/upEconomy");
    expect(TIME_SCALES).toEqual([1, 2, 5, 10, 100]);
    expect([2, 5, 10, 100].map(speedPenalty)).toEqual([0.8, 0.6, 0.45, 0.2]);
    let s = fresh();
    for (const k of Object.keys(s.industries)) s.industries[k].level = 3;
    s.currency = 1e6;
    s = step(s, [{ type: "buyFloor", industryId: id(1), mode: 10 }], 1).save;
    const base = { ...s, currency: 0 };
    const normal = step(base, [], 100).save.currency;
    const fast = step(step(base, [{ type: "setTimeScale", scale: 5 }], 0).save, [], 100).save.currency;
    expect(fast).toBeCloseTo(normal * 0.6, 9);
    const tap = (scale: number) => step(step(base, [{ type: "setTimeScale", scale }], 0).save, [{ type: "manualAction", tick: 1, industryId: id(1), quality: 1 }], 0).save.currency;
    expect(tap(100)).toBeCloseTo(tap(1) * 0.2, 9);
    expect(step(base, [{ type: "setTimeScale", scale: 3 }], 0).events.some((e) => e.type === "warning")).toBe(true);
  });
});
