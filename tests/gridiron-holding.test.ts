import { beforeAll, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { buildPlan } from "../src/games/gridiron/sim/plan/build";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { Football } from "../src/games/gridiron/sim/play/football";
import { jolt, snap } from "./gridironSim";

let J: JoltModule;
beforeAll(async () => { J = await jolt(); });
const runs = OFF_CATALOG.filter((p) => ["run", "short", "medium", "deep"].includes(p.call.type) && !p.call.plan), nickel = DEF_CATALOG.filter((d) => d.call.pkg === "Nickel");
/** Holding calls in so many snaps, with everybody `less` than the pros in every rating. */
function holds(n: number, less: number, warned?: number[], from = 0) {
  let flags = 0;
  for (let s = from; s < from + n; s++) {
    const inp = snap(buildPlan(runs[(s * 13) % runs.length].call), nickel[s % nickel.length].call, s + 1, { warned });
    for (const p of [...inp.off, ...inp.dfn]) for (const k of Object.keys(p.r) as Array<keyof typeof p.r>) p.r[k] = Math.max(25, p.r[k] - less);
    const g = new Football(J, inp);
    if (g.play(0.2).facts.flags.some((f) => f.name === "Offensive holding")) flags++;
    g.destroy();
  }
  return flags;
}
it("is called about as often in a school game as in the pros, and hardly ever on a man who has had two", () => {
  const n = 14, school = holds(n, 24);
  expect(school).toBeLessThanOrEqual(3);
  expect(holds(n, 24, Array(22).fill(0.64))).toBeLessThanOrEqual(1);
}, 110_000);
