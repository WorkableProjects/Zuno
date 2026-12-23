import { describe, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { overall } from "../src/games/gridiron/gmPlayers";
import type { Attrs } from "../src/games/gridiron/gmTypes";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { beyond, felt, past99 } from "../src/games/gridiron/sim/abilities/beyond";
import { effectsFor } from "../src/games/gridiron/sim/abilities/effects";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { jolt, snap } from "./gridironSim";

const all = (v: number) => Object.fromEntries(["spd", "str", "agi", "awr", "cat", "rte", "thp", "tas", "tam", "tad", "rbk", "pbk", "prs", "tak", "mcv", "zcv", "bcv", "kpw", "kac"].map((k) => [k, v])) as unknown as Attrs;

describe("ratings past 99", () => {
  it("have no ceiling, and every point still helps", () => {
    expect(overall("QB", all(140))).toBe(140);
    let last = 0;
    for (let r = 100; r < 5000; r += 7) { expect(past99(r)).toBeGreaterThan(last); last = past99(r); }
    expect(felt(100) - felt(99)).toBe(3);
  });
  it("change nothing at 99 and below", () => {
    expect(beyond(all(99), effectsFor([]))).toEqual(effectsFor([]));
    expect(beyond(all(120), effectsFor([])).topSpeed).toBeGreaterThan(1.2);
    expect(beyond(all(120), effectsFor([])).aimDeep).toBeLessThan(0.6);
  });
  it("win on the field, and even absurd ones play a clean snap", async () => {
    const J = await jolt();
    const play = planOf(OFF_CATALOG.find((p) => p.id === "inside-zone")!);
    const run = (v: number, seed: number) => {
      const inp = snap(play, DEF_CATALOG[seed % 20].call, seed);
      inp.off = inp.off.map((p) => ({ ...p, fx: beyond(all(v), effectsFor([])) }));
      const { result, log } = runPlay(J, inp);
      expect(result.facts.stuck).toBeFalsy();
      for (const x of log.data.slice(-200)) expect(Number.isFinite(x)).toBe(true);
      return result.outcome.yards;
    };
    let [plain, great] = [0, 0];
    for (let s = 1; s <= 6; s++) { plain += run(99, s * 11); great += run(125, s * 11); }
    expect(great).toBeGreaterThan(plain);
    run(600, 3);
  }, 120000);
});
