/** Wear in a game: hits by how hard they were, what they do to a man, and the bench. */
import { beforeAll, describe, expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { afterSnap, bodyOf, cost, setDuty, spent } from "../src/games/gridiron/gmBody";
import { createGame, step, type GameState } from "../src/games/gridiron/gmEngine";
import { offenseUnit, rate } from "../src/games/gridiron/sim/fast/lineups";
import type { Career } from "../src/games/gridiron/gmTypes";

let c: Career;
beforeAll(() => { c = newCareer({ seed: 4, teamId: 0, coachName: "T", slot: 1 }); });
const start = (seed = 3): GameState => createGame({ home: c.teams[0], away: c.teams[1], players: c.players, seed, week: 3 });

describe("hits", () => {
  it("one heavy hit costs more than several light ones, and a light man pays more", () => {
    const back = Object.values(c.players).find((p) => p.pos === "RB")!;
    expect(cost(back, 9)).toBeGreaterThan(4 * cost(back, 4));
    expect(cost({ ...back, weightLb: 180 }, 8)).toBeGreaterThan(cost({ ...back, weightLb: 250 }, 8));
  });
  it("a man who is put on his back again and again gets worse and comes off, unless he is told to stay", () => {
    for (const stay of [false, true]) {
      const g = start(); while (g.phase !== "play") step(g, {});
      const back = offenseUnit(g, g.poss, "11").players[6], fresh = rate(g, back, "spd", g.poss);
      if (stay) setDuty(g, back.id, "keep");
      const rec = { n: 1, spec: { offPlayers: offenseUnit(g, g.poss, "11").players, defPlayers: [], outcome: {} } } as never;
      for (let i = 0; i < 9; i++) afterSnap(g, rec, [{ id: back.id, force: 9, kind: "pancake" }]);
      expect(bodyOf(g, back.id)).toBeGreaterThan(50);
      expect(rate(g, back, "spd", g.poss)).toBeLessThan(fresh - 3);
      expect(offenseUnit(g, g.poss, "11").players[6].id === back.id).toBe(stay);
    }
  });
  it("the coach can sit a man and send him back in", () => {
    const g = start(), qb = offenseUnit(g, 0, "11").players[0];
    setDuty(g, qb.id, "sit");
    expect(offenseUnit(g, 0, "11").players[0].id).not.toBe(qb.id);
    setDuty(g, qb.id, "auto");
    expect(offenseUnit(g, 0, "11").players[0].id).toBe(qb.id);
  });
  it("both benches are used in a game, quarterbacks stay in, and season wear is carried onto the field", () => {
    const g = start(8), out = new Set<number>();
    for (let n = 0; g.phase !== "final" && n < 900; n++) { step(g, {}); for (const id of g.rest ?? []) out.add(id); }
    expect(out.size).toBeGreaterThan(1);
    expect([...out].some((id) => g.players[id].pos === "QB")).toBe(false);
    const worn = Object.values(c.players).find((p) => p.teamId === 0 && p.pos === "RB" && !p.ps)!, had = worn.wear;
    worn.wear = 80;
    const h = start(9);
    expect(spent(h, worn.id)).toBeGreaterThan(15);
    worn.wear = had;
  });
});
