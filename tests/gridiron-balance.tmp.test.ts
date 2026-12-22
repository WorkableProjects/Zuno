import { beforeAll, describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { buildPlan } from "../src/games/gridiron/sim/plan/build";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { jolt, snap } from "./gridironSim";

let J: JoltModule;
beforeAll(async () => { J = await jolt(); });

describe("temporary balance sample", () => {
  it("measures catalog plays", () => {
    const passes = OFF_CATALOG.filter((p) => p.call.type !== "run");
    const runs = OFF_CATALOG.filter((p) => p.call.type === "run");
    const passStats = { n: 0, cmp: 0, inc: 0, ints: 0, sacks: 0, yards: 0, first: 0 };
    const runStats = { n: 0, yards: 0 };
    for (let i = 0; i < 270; i++) {
      const p = passes[i % passes.length];
      const down = 1 + (i % 4);
      const toGo = down === 1 ? 10 : 3 + (i % 8);
      const los = 20 + (i * 17) % 61;
      const quarter = 1 + (i % 4);
      const clock = 30 + (i * 137) % (quarter === 2 || quarter === 4 ? 750 : 900);
      const lead = ((i % 7) - 3) * 3;
      const plan = buildPlan({ ...p.call, side: i % 2 ? 1 : -1 });
      const inp = snap(plan, DEF_CATALOG[(i * 7 + (i % 11)) % DEF_CATALOG.length].call, i + 101, {
        los, toGo, ballY: [23.58, 26.67, 29.75][i % 3],
        game: { down, quarter, clock, lead },
      });
      const { log, result } = runPlay(J, inp, 0.15);
      const o = result.outcome;
      passStats.n++;
      passStats.yards += o.kind === "sack" ? o.yards : o.kind === "interception" ? 0 : o.yards;
      if (o.kind === "complete") passStats.cmp++;
      if (o.kind === "incomplete") passStats.inc++;
      if (o.kind === "interception") passStats.ints++;
      if (o.kind === "sack") passStats.sacks++;
      if (o.targetIdx !== undefined && inp.plan.reads[0] === o.targetIdx) passStats.first++;
      passStats.first += log.events.some((e) => e.kind === "throw" && e.who === inp.plan.reads[0]) ? 0 : 0;
    }
    for (let i = 0; i < 180; i++) {
      const p = runs[i % runs.length];
      const down = 1 + (i % 4);
      const toGo = down === 1 ? 10 : 2 + (i % 9);
      const los = 15 + (i * 19) % 66;
      const inp = snap(buildPlan({ ...p.call, side: i % 2 ? 1 : -1 }), DEF_CATALOG[(i * 5 + 3) % DEF_CATALOG.length].call, i + 701, {
        los, toGo, ballY: [23.58, 26.67, 29.75][i % 3],
        game: { down, quarter: 1 + (i % 4), clock: 60 + (i * 113) % 780, lead: ((i % 9) - 4) * 3 },
      });
      const { result } = runPlay(J, inp, 0.15);
      runStats.n++;
      runStats.yards += result.outcome.yards;
    }
    const moves = new Map<string, number>();
    writeFileSync("/tmp/gridiron-balance.json", JSON.stringify({
      pass: {
        n: passStats.n,
        sacks: passStats.sacks,
        sackPct: passStats.sacks / passStats.n,
        completions: passStats.cmp,
        completionPct: passStats.cmp / (passStats.cmp + passStats.inc + passStats.ints),
        interceptions: passStats.ints,
        intPct: passStats.ints / passStats.n,
        ypa: passStats.yards / passStats.n,
        firstPct: passStats.first / passStats.n,
      },
      run: { n: runStats.n, ypc: runStats.yards / runStats.n },
      moves: Object.fromEntries(moves),
    }, null, 2));
  }, 900_000);
});
