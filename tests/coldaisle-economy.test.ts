import { describe, expect, it } from "vitest";
import { LIMIT, cap, costOf } from "../src/games/coldaisle/sim/math";
import { canRelease, weightsFor, weightsGain } from "../src/games/coldaisle/economy/progress";
import { GATE_II, GATE_PM } from "../src/games/coldaisle/economy/eras";
import { hardwareCost, hardwareCompute, milestoneMult } from "../src/games/coldaisle/economy/hardware";
import { intelligence } from "../src/games/coldaisle/economy/model";
import { LIMIT_IDS, tightest, type Limits } from "../src/games/coldaisle/economy/limits";
import { play } from "../src/games/coldaisle/economy/player";

describe("Cold Aisle economy", () => {
  it("keeps unit and rank costs increasing", () => {
    expect(costOf(10, 1.15, 0, 2)).toBeGreaterThan(costOf(10, 1.15, 0, 1));
    expect(hardwareCost(2, 0, 1)).toBeGreaterThan(hardwareCost(1, 0, 1));
    expect(hardwareCost(1, 1, 1)).toBeGreaterThan(hardwareCost(1, 0, 1));
  });

  it("matches gate II examples and milestone doubles", () => {
    expect(GATE_II).toEqual([0, 3, 15, 28, 40, 55, 70, 90, 110, 140]);
    expect(GATE_PM[7]).toBe(2_000_000);
    expect(intelligence(100, 1, 1, 0)).toBeCloseTo(20.043, 2);
    expect(milestoneMult(24)).toBe(1);
    expect(milestoneMult(25)).toBe(2);
    expect(hardwareCompute(1, 25)).toBeGreaterThan(hardwareCompute(1, 24));
  });

  it("lets each named limit be selected as the tightest", () => {
    for (const selected of LIMIT_IDS) {
      const limits = Object.fromEntries(LIMIT_IDS.map((id) => [id, { used: id === selected ? 2 : 0.1, cap: 1 }])) as Limits;
      expect(tightest(limits)).toBe(selected);
    }
  });

  it("clamps numbers and pays only unbanked release rewards", () => {
    expect(cap(1e301)).toBe(LIMIT);
    expect(cap(Number.NaN)).toBe(0);
    const earned = weightsFor(1e15);
    expect(weightsGain(1e15, 0)).toBe(earned);
    expect(weightsGain(1e15, earned)).toBe(0);
    expect(canRelease(1, 0)).toBe(true);
    expect(canRelease(1, 1_000)).toBe(false);
  });

  it("keeps the first hour active and reaches Garage inside its target window", () => {
    const report = play({ seed: 2, maxHours: 2, step: 5 });
    expect(report.firstPurchaseS).toBeGreaterThan(0);
    expect(report.firstPurchaseS).toBeLessThan(20);
    expect(report.firstBootS).toBeLessThan(5 * 60);
    expect(report.eraActiveS[2]).toBeGreaterThan(12 * 60);
    expect(report.eraActiveS[2]).toBeLessThan(30 * 60);
    expect(report.longestGapFirstHour.seconds).toBeLessThan(5 * 60);
  });
});
