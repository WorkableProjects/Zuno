import { describe, expect, it } from "vitest";
import { DEF_CATALOG, defKey, OFF_CATALOG, TRICK_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { checkPlan } from "../src/games/gridiron/sim/plan/build";
import { checkSpecial, flipSpecial, SPECIAL_BOOK } from "../src/games/gridiron/sim/plan/special";

const same = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);

describe("the size of the playbook", () => {
  it("has more than 200 plays on every side of the ball", () => {
    expect(OFF_CATALOG.length + TRICK_CATALOG.length).toBeGreaterThan(200);
    expect(DEF_CATALOG.length).toBeGreaterThan(200);
    expect(SPECIAL_BOOK.length).toBeGreaterThan(200);
  });
  it("gives every new play its own name and its own drawing", () => {
    const book = OFF_CATALOG.filter((p) => p.id.startsWith("bk-"));
    expect(same(OFF_CATALOG.map((p) => p.name.toLowerCase()))).toEqual([]);
    expect(same(book.map((p) => { const x = planOf(p); return JSON.stringify([x.players, x.exchanges, x.reads]); }))).toEqual([]);
    expect(same(DEF_CATALOG.map((p) => p.name.toLowerCase()))).toEqual([]);
    expect(same(DEF_CATALOG.map((p) => defKey(p.call)))).toEqual([]);
    expect(same(SPECIAL_BOOK.map((d) => d.plan.use + d.plan.name))).toEqual([]);
    expect(same(SPECIAL_BOOK.map((d) => JSON.stringify({ ...d.plan, id: "", name: "" })))).toEqual([]);
  });
  it("breaks no rules, called either way", () => {
    for (const p of OFF_CATALOG) for (const flipped of [false, true]) expect(checkPlan(planOf(p, flipped)), p.id).toEqual([]);
    for (const d of SPECIAL_BOOK) for (const p of [d.plan, flipSpecial(d.plan)]) expect(checkSpecial(p), p.id).toEqual([]);
  });
});
