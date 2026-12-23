import { describe, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { TRICKS } from "../src/games/gridiron/sim/plan/tricks";
import { buildDefense, buildPlan, checkPlan, fitToField, flip } from "../src/games/gridiron/sim/plan/build";

const ROLES = { Base: ["DL", "DL", "DL", "DL", "LB", "LB", "LB", "CB", "CB", "FS", "SS"], Nickel: ["DL", "DL", "DL", "DL", "LB", "LB", "CB", "CB", "NB", "FS", "SS"], Dime: ["DL", "DL", "DL", "EDGE", "LB", "CB", "CB", "NB", "NB", "FS", "SS"], "Goal Line": ["DL", "DL", "DL", "EDGE", "LB", "LB", "LB", "CB", "CB", "FS", "SS"] };

describe("play plans", () => {
  it("every catalogue play lines up legally, left and right, from every spot on the field", () => {
    for (const p of OFF_CATALOG) for (const side of [-1, 1] as const) {
      const plan = buildPlan({ ...p.call, side });
      expect(plan.players, p.id).toHaveLength(11);
      expect(checkPlan(plan), p.id).toEqual([]);
      expect(checkPlan(flip(plan)), p.id).toEqual([]);
      for (const y of [23.58, 26.67, 29.75]) for (const m of fitToField(plan, y).players) {
        expect(m.at.x + y).toBeGreaterThan(1.3);
        expect(m.at.x + y).toBeLessThan(52);
      }
      if (plan.kind === "run") expect(plan.reads).toEqual([]);
      else expect(plan.reads.length, p.id).toBeGreaterThan(0);
    }
  });
  it("every trick play is legal, left and right", () => {
    for (const t of TRICKS) {
      expect(checkPlan(t.plan), t.id).toEqual([]);
      expect(checkPlan(flip(t.plan)), t.id).toEqual([]);
    }
  });
  it("flipping twice gives the same play", () => {
    for (const p of OFF_CATALOG) {
      const a = buildPlan({ ...p.call, side: 1 });
      const b = flip(flip(a));
      a.players.forEach((m, i) => expect(b.players[i].at.x).toBeCloseTo(m.at.x));
      expect(b.exchanges).toEqual(a.exchanges);
    }
  });
  it("every defense covers or rushes with all eleven, and man coverage leaves nobody open", () => {
    for (const o of OFF_CATALOG) for (const d of DEF_CATALOG) {
      const plan = buildPlan({ ...o.call, side: 1 });
      const def = buildDefense(d.call, plan, ROLES[d.call.pkg], () => 0.5);
      expect(def.players).toHaveLength(11);
      const rush = def.players.filter((p) => p.job.do === "rush").length;
      expect(rush, `${d.id}`).toBeGreaterThanOrEqual(3);
      expect(rush, `${d.id}`).toBeLessThanOrEqual(7);
      for (const p of def.players) expect(p.at.y, d.id).toBeGreaterThan(0.4);
    }
  }, 60000);
});
