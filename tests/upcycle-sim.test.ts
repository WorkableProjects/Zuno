import { writeFileSync, mkdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIM_SEEDS, pacingReport, runSim } from "./upcycleSim";

/**
 * Phase 0 gate [AUTO]: the bot sim completes Act 1 → 10 (through Universal Liquidation) on all five seeds,
 * and pacing is reported against §5. Pacing bands are asserted from Phase 2 on, not here.
 */
describe("UPCYCLE bot sim", () => {
  it("completes the climb on all five seeds and reports pacing", () => {
    const results = SIM_SEEDS.map((seed) => runSim(seed));
    for (const r of results) {
      expect(r.finished, `seed ${r.seed}`).toBe(true);
      expect(r.firstBotS, `seed ${r.seed} first bot before minute 15`).toBeLessThan(15 * 60);
      for (let a = 1; a <= 10; a++) expect(r.actReachedS[String(a)], `seed ${r.seed} Act ${a}`).toBeDefined();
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
  }, 300_000);
});
