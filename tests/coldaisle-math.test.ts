import { describe, expect, it } from "vitest";
import {
  LIMIT,
  cap,
  clamp,
  costOf,
  floorSafe,
  int,
  log10,
  maxAffordable,
  next,
  pick,
  powInt,
  rngState,
  sqrt,
} from "../src/games/coldaisle/sim/math";

describe("coldaisle sim math", () => {
  it("clamp keeps values inside the bounds", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
    expect(clamp(0, 0, 10)).toBe(0);
    expect(clamp(10, 0, 10)).toBe(10);
    expect(clamp(2.5, -1, 1)).toBe(1);
  });

  it("cap turns NaN into 0 and stops at the limit either way", () => {
    expect(cap(NaN)).toBe(0);
    expect(cap(Infinity)).toBe(LIMIT);
    expect(cap(-Infinity)).toBe(-LIMIT);
    expect(cap(1e301)).toBe(LIMIT);
    expect(cap(-1e301)).toBe(-LIMIT);
    expect(cap(12.5)).toBe(12.5);
    expect(cap(LIMIT)).toBe(LIMIT);
    expect(cap(-LIMIT)).toBe(-LIMIT);
  });

  it("floorSafe forgives the last-digit error", () => {
    expect(floorSafe(2.9999999999)).toBe(3);
    expect(floorSafe(3)).toBe(3);
    expect(floorSafe(0.5)).toBe(0);
    expect(floorSafe(-0.5)).toBe(-1);
  });

  it("sqrt gives 0 for negatives and NaN", () => {
    expect(sqrt(-1)).toBe(0);
    expect(sqrt(NaN)).toBe(0);
    expect(sqrt(0)).toBe(0);
    expect(sqrt(9)).toBe(3);
    expect(sqrt(2)).toBe(Math.sqrt(2));
  });

  it("powInt handles 0, negative and large powers", () => {
    expect(powInt(7, 0)).toBe(1);
    expect(powInt(1.15, 0)).toBe(1);
    expect(powInt(0, 0)).toBe(1);
    expect(powInt(2, 10)).toBe(1024);
    expect(powInt(2, -3)).toBe(0.125);
    expect(powInt(1.15, -2)).toBeCloseTo(1 / (1.15 * 1.15), 12);
    // 1.15^300 against 300 plain multiplications.
    let loop = 1;
    for (let i = 0; i < 300; i++) loop *= 1.15;
    const fast = powInt(1.15, 300);
    expect(Math.abs(fast - loop) / loop).toBeLessThan(1e-9);
  });

  it("log10 matches Math.log10 from 1e-6 to 1e300", () => {
    const samples = 2000;
    const lo = -6;
    const hi = 300;
    for (let i = 0; i < samples; i++) {
      const e = lo + ((hi - lo) * i) / (samples - 1);
      const x = Math.pow(10, e);
      expect(Math.abs(log10(x) - Math.log10(x))).toBeLessThan(1e-9);
    }
    expect(log10(1e300)).toBeCloseTo(300, 9);
    expect(log10(Infinity)).toBeCloseTo(300, 9);
    expect(log10(0)).toBe(0);
    expect(log10(-5)).toBe(0);
    expect(log10(NaN)).toBe(0);
  });

  it("log10 never goes down over 10,000 rising values", () => {
    const n = 10000;
    const lo = -6;
    const hi = 300;
    let prevX = 0;
    let prevY = -Infinity;
    for (let i = 0; i < n; i++) {
      const e = lo + ((hi - lo) * i) / (n - 1);
      let x = Math.pow(10, e);
      if (x <= prevX) x = prevX + Number.MIN_VALUE * Math.max(1, prevX);
      const y = log10(x);
      expect(y).toBeGreaterThanOrEqual(prevY);
      prevX = x;
      prevY = y;
    }
  });

  it("the seeded generator repeats for the same seed", () => {
    const a = rngState(42);
    const b = rngState(42);
    const rowA: number[] = [];
    const rowB: number[] = [];
    for (let i = 0; i < 50; i++) {
      rowA.push(next(a));
      rowB.push(next(b));
    }
    expect(rowA).toEqual(rowB);
    const c = rngState(43);
    expect(next(c)).not.toBe(rowA[0]);
  });

  it("next stays in 0..1", () => {
    const r = rngState(7);
    for (let i = 0; i < 5000; i++) {
      const v = next(r);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("int reaches both ends and stays in range", () => {
    const r = rngState(99);
    let sawLo = false;
    let sawHi = false;
    for (let i = 0; i < 2000; i++) {
      const v = int(r, 0, 1);
      expect(v === 0 || v === 1).toBe(true);
      if (v === 0) sawLo = true;
      if (v === 1) sawHi = true;
    }
    expect(sawLo).toBe(true);
    expect(sawHi).toBe(true);
    const r2 = rngState(5);
    for (let i = 0; i < 1000; i++) {
      const v = int(r2, -3, 4);
      expect(v).toBeGreaterThanOrEqual(-3);
      expect(v).toBeLessThanOrEqual(4);
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  it("pick from an empty list throws", () => {
    const r = rngState(1);
    expect(() => pick(r, [])).toThrow();
  });

  it("costOf matches a unit by unit loop", () => {
    const count = [1, 64, 65, 200];
    for (const n of count) {
      for (const [base, growth, owned] of [
        [10, 1.15, 0],
        [10, 1.15, 5],
        [1.5, 1.5, 12],
        [7, 1, 4],
      ] as const) {
        let unit = base * Math.pow(growth, owned);
        let loop = 0;
        for (let i = 0; i < n; i++) {
          loop += unit;
          unit *= growth;
        }
        const got = costOf(base, growth, owned, n);
        if (growth === 1) {
          // exact formula path
          expect(Math.abs(got - loop) / loop).toBeLessThan(1e-12);
        } else {
          expect(Math.abs(got - loop) / loop).toBeLessThan(1e-9);
        }
      }
    }
    expect(costOf(10, 1.15, 0, 0)).toBe(0);
    expect(costOf(10, 1.15, 0, -3)).toBe(0);
  });

  it("maxAffordable: that many fit and one more does not, 200 seeded cases", () => {
    const r = rngState(20261228);
    for (let i = 0; i < 200; i++) {
      const base = 1 + next(r) * 49;
      let growth = 1 + next(r) * (1.5 - 1);
      if (i % 20 === 0) growth = 1;
      const owned = int(r, 0, 30);
      const target = int(r, 1, 80);
      const cTarget = costOf(base, growth, owned, target);
      const cNext = costOf(base, growth, owned, target + 1);
      // Keep numbers clear of the ceiling so the next unit has a real price.
      expect(cNext).toBeLessThan(LIMIT);
      const money = cTarget + (cNext - cTarget) * next(r) * 0.9 + 1e-12;
      expect(costOf(base, growth, owned, target)).toBeLessThanOrEqual(money);
      expect(costOf(base, growth, owned, target + 1)).toBeGreaterThan(money);

      const n = maxAffordable(base, growth, owned, money);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1e9);
      if (n > 0) {
        const cN = costOf(base, growth, owned, n);
        expect(cN).toBeLessThan(LIMIT);
        expect(cN).toBeLessThanOrEqual(money);
      }
      if (n < 1e9) {
        const cNextN = costOf(base, growth, owned, n + 1);
        expect(cNextN >= LIMIT || cNextN > money).toBe(true);
      }
    }
  });

  it("maxAffordable never goes past most", () => {
    expect(maxAffordable(0, 2, 0, 1e9, 5)).toBe(5);
  });
});
