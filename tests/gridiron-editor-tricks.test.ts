import { describe, expect, it } from "vitest";
import { OFF_CATALOG, TRICK_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { holderOf } from "../src/games/gridiron/plays/editPlan";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { readPlan } from "../src/games/gridiron/plays/planData";
import { LOOKS, MOVES, TRICK_KIT, addTrick, lineUp, setMove } from "../src/games/gridiron/plays/tricks";
import { checkPlan, flip } from "../src/games/gridiron/sim/plan/build";

const ALL = [...OFF_CATALOG, ...TRICK_CATALOG];
const start = (id: string) => planOf(ALL.find((p) => p.id === id)!);

describe("the play editor's trick kit", () => {
  it("puts every trick into every play in the book and leaves it legal, saved and flipped", () => {
    for (const p of ALL) for (const t of TRICK_KIT) {
      const plan = addTrick(planOf(p), t.id);
      expect(checkPlan(plan), `${p.id} + ${t.id}`).toEqual([]);
      expect(checkPlan(flip(plan)), `${p.id} + ${t.id} flipped`).toEqual([]);
      expect(readPlan(JSON.parse(JSON.stringify(plan))), `${p.id} + ${t.id}`).not.toBeNull();
    }
  });
  it("makes the trick it names", () => {
    const base = start("dig");
    const kinds = (id: string) => addTrick(base, id).exchanges.map((e) => e.kind);
    expect(kinds("flea")).toEqual(["handoff", "pitch"]);
    expect(addTrick(base, "flea").passer).toBe(0);
    expect(kinds("double-reverse")).toHaveLength(3);
    const rp = addTrick(base, "reverse-pass");
    expect(rp.passer).toBe(holderOf(rp));
    expect(rp.players[rp.passer!].role).toBe("WR");
    expect(addTrick(base, "back-pass").passer).toBe(6);
    expect(addTrick(base, "qb-catch").reads[0]).toBe(0);
    expect(addTrick(base, "wildcat").snapTo).toBe(6);
    expect(addTrick(base, "laterals").exchanges.filter((e) => e.afterCatch)).toHaveLength(3);
  });
  it("lines every play up in every look, legally", () => {
    for (const p of ALL) for (const l of LOOKS) expect(checkPlan(lineUp(planOf(p), l.id)), `${p.id} as ${l.id}`).toEqual([]);
    const trips = lineUp(start("dig"), "trips").players.slice(7).filter((m) => m.at.x > 5);
    expect(trips).toHaveLength(3);
  });
  it("draws double moves from either side", () => {
    for (const m of MOVES) for (const i of [6, 7, 8]) expect(checkPlan(setMove(start("dig"), i, m.id)), m.id).toEqual([]);
  });
});
