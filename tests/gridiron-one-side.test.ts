import { describe, expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, step } from "../src/games/gridiron/gmEngine";
import { onHalf } from "../src/games/gridiron/gmPhysics";
import { parseSettings } from "../src/games/gridiron/broadcast/settings";

describe("one side of the ball", () => {
  it("splits a whole game: every snap is one side's or the other's, kickoffs are nobody's, and a try belongs to the offense", () => {
    const c = newCareer({ seed: 4, teamId: 2, coachName: "T", slot: 1 }), g = createGame({ home: c.teams[2], away: c.teams[9], players: c.players, seed: 11, rules: c.rules }), n = { offense: 0, defense: 0, none: 0 };
    for (let i = 0; i < 400 && g.phase !== "final"; i++) {
      const off = onHalf(g, 0, "offense"), def = onHalf(g, 0, "defense");
      expect(off && def).toBe(false);
      if (g.phase === "play") expect(off || def).toBe(true);
      if (g.phase === "kickoff") expect(off || def).toBe(false);
      if (g.phase === "pat") expect([off, def]).toEqual([g.poss === 0, false]);
      n[off ? "offense" : def ? "defense" : "none"]++;
      step(g, {});
    }
    expect(g.phase).toBe("final");
    expect(n.offense).toBeGreaterThan(35);
    expect(n.defense).toBeGreaterThan(35);
    expect(onHalf(g, 0, "offense") || onHalf(g, 0, "defense")).toBe(false);
  });
  it("is remembered, and is both sides unless somebody chose", () => {
    expect(parseSettings(null)).toMatchObject({ part: "both", rest: "ahead" });
    expect(parseSettings('{"part":"defense","rest":"watch"}')).toMatchObject({ part: "defense", rest: "watch" });
    expect(parseSettings('{"part":"kicker","rest":1}')).toMatchObject({ part: "both", rest: "ahead" });
  });
});
