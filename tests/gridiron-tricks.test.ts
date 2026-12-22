import { beforeAll, describe, expect, it } from "vitest";
import { DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { flip } from "../src/games/gridiron/sim/plan/build";
import { TRICKS } from "../src/games/gridiron/sim/plan/tricks";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { auditLog, jolt, kick, snap } from "./gridironSim";

let J: JoltModule;
beforeAll(async () => {
  J = await jolt();
});

describe("trick plays and kicks", () => {
  it("every exchange follows the ball rules", () => {
    TRICKS.forEach((t, i) => {
      for (const n of [0, 1]) {
        const { log, result } = runPlay(J, snap(n ? flip(t.plan) : t.plan, DEF_CATALOG[(i * 3 + n * 7) % DEF_CATALOG.length].call, i + 3 + n * 20), 0.2);
        expect(auditLog(log), t.id).toEqual([]);
        expect(result.facts.stuck, t.id).toBe(false);
      }
    });
  }, 400_000);
  it("kicks end properly: punts and kickoffs change hands, short field goals go in, long ones fall short", () => {
    for (const seed of [1, 2, 3]) {
      for (const [kind, los] of [["punt", 30], ["kickoff", 35], ["onside", 35], ["pat", 85]] as const) {
        const { log, result } = runPlay(J, kick(kind, seed, los), 0.2);
        expect(auditLog(log), `${kind} ${seed}`).toEqual([]);
        expect(result.facts.stuck, `${kind} ${seed}`).toBe(false);
      }
    }
    const good = [1, 2, 3, 4, 5, 6].map((s) => runPlay(J, kick("fg", s, 80), 0.1).result.facts.kick!.good);
    expect(good.filter(Boolean).length).toBeGreaterThanOrEqual(4);
    const far = [1, 2, 3].map((s) => runPlay(J, kick("fg", s, 35), 0.1).result.facts.kick!.good);
    expect(far.some(Boolean)).toBe(false);
  }, 400_000);
});
