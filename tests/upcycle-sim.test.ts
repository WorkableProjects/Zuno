import { writeFileSync, mkdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIM_SEEDS, pacingReport, runSim } from "./upcycleSim";
import { ACTS } from "../src/games/upcycle/upData";

/**
 * Bot sim gates [AUTO]: the climb completes on all five seeds (Phase 0), every Act's time sits in its §5
 * pacing band on every seed with 10% slack for seed noise (Phases 2 and 5), the first bot arrives before
 * minute 15 (§18) and no micro-milestone gap exceeds 15 minutes (§9.3).
 */
describe("UPCYCLE bot sim", () => {
  it("completes the climb on all five seeds and reports pacing", () => {
    const results = SIM_SEEDS.map((seed) => runSim(seed));
    for (const r of results) {
      expect(r.finished, `seed ${r.seed}`).toBe(true);
      expect(r.firstBotS, `seed ${r.seed} first bot before minute 15`).toBeLessThan(15 * 60);
      for (let a = 1; a <= 10; a++) expect(r.actReachedS[String(a)], `seed ${r.seed} Act ${a}`).toBeDefined();
    }
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "finale"];
    for (const r of results) {
      expect(r.maxMilestoneGapS, `seed ${r.seed} milestone gap (${r.maxGapAt})`).toBeLessThanOrEqual(15 * 60);
      ACTS.forEach((a, k) => {
        const min = ((r.actReachedS[keys[k + 1]] ?? NaN) - r.actReachedS[keys[k]]) / 60;
        expect(min, `seed ${r.seed} Act ${a.n} minutes`).toBeGreaterThanOrEqual(a.pacingMin[0] * 0.9);
        expect(min, `seed ${r.seed} Act ${a.n} minutes`).toBeLessThanOrEqual(a.pacingMin[1] * 1.1);
      });
    }
    const report = [
      "UPCYCLE bot sim pacing (seeds " + SIM_SEEDS.join(", ") + ")",
      pacingReport(results),
      "",
      "seed | finished (min) | first bot (s) | longest milestone gap (s) | equity | liquidations | crashes",
      ...results.map((r) => `${r.seed} | ${(r.seconds / 60).toFixed(1)} | ${r.firstBotS} | ${r.maxMilestoneGapS} (${r.maxGapAt}) | ${r.equity} | ${r.liquidations} | ${r.crashes}`),
    ].join("\n");
    mkdirSync("tests/.out", { recursive: true });
    writeFileSync("tests/.out/upcycle-pacing.txt", report + "\n");
  }, 900_000);
});
