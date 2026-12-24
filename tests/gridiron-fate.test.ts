/** God Mode's forced wins: rules, which one counts, and games that really come out that way. */
import { beforeAll, describe, expect, it } from "vitest";
import { advance, newCareer, playOut } from "../src/games/gridiron/gmCareer";
import { createGame, step } from "../src/games/gridiron/gmEngine";
import { cleanFates, fateOf } from "../src/games/gridiron/gmFate";
import { applyEdits } from "../src/games/gridiron/gmGod";
import { computeStandings } from "../src/games/gridiron/gmLeague";
import type { Career } from "../src/games/gridiron/gmTypes";

let base: Career;
const edit = (c: Career, ...e: Parameters<typeof applyEdits>[1]) => { const r = applyEdits(c, e); if (!r.ok) throw new Error(r.reason); return r.career; };
beforeAll(() => { base = newCareer({ seed: 4, teamId: 0, coachName: "T", slot: 1 }); });

describe("which rule counts", () => {
  it("one game beats weeks, weeks beat a part, a part beats a season, and newer beats older", () => {
    const g = base.schedule.find((x) => x.week === 3)!, side = (c: Career) => fateOf(c, g);
    expect(side(base)).toBeNull();
    let c = edit(base, { op: "fate.add", team: g.home, win: true, when: "season" });
    expect(side(c)).toBe(0);
    c = edit(c, { op: "fate.add", team: g.home, win: false, when: "regular" });
    expect(side(c)).toBe(1);
    c = edit(c, { op: "fate.add", team: g.home, win: true, when: "weeks", from: 2, to: 4 });
    expect(side(c)).toBe(0);
    expect(fateOf(c, base.schedule.find((x) => x.week > 4 && (x.home === g.home || x.away === g.home))!)).not.toBeNull();
    c = edit(c, { op: "fate.game", id: g.id, winner: g.away });
    expect(side(c)).toBe(1);
    c = edit(c, { op: "fate.game", id: g.id, winner: null });
    expect(side(c)).toBe(0);
    c = edit(c, { op: "fate.clear" });
    expect(side(c)).toBeNull();
  });
  it("keeps to its season unless it is for every one, and only sound rules survive a save", () => {
    const g = base.schedule[0], c = edit(base, { op: "fate.add", team: g.home, win: true, when: "season" });
    expect(fateOf({ ...c, year: c.year + 1 }, g)).toBeNull();
    expect(fateOf({ ...edit(base, { op: "fate.add", team: g.home, win: true, when: "season", every: true }), year: c.year + 1 }, g)).toBe(0);
    expect(cleanFates({ rules: [{ id: 1, team: 99, win: true, when: "season", year: null }, { id: 2, team: 1, win: true, when: "never", year: null }], games: { 4: 200 }, year: c.year }, 32, c.year)).toBeUndefined();
  });
});

describe("the games", () => {
  it("the worst team in the league can win them all, and the season books agree", () => {
    let c = edit(base, { op: "fate.add", team: 5, win: true, when: "regular" }, { op: "fate.add", team: 9, win: false, when: "regular" });
    c = structuredClone(c);
    for (const p of Object.values(c.players)) if (p.teamId === 5) for (const k in p.attrs) p.attrs[k as "spd"] = Math.max(20, p.attrs[k as "spd"] - 14);
    for (let i = 0; i < 6; i++) advance(c);
    const st = computeStandings(c.teams, c.schedule);
    expect(st[5].l + st[5].t).toBe(0);
    expect(st[9].w + st[9].t).toBe(0);
    expect(st[5].w).toBeGreaterThan(4);
  }, 100000);
  it("a game under way ends the right way however bad it looks, with a score somebody could believe", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const fate = (seed % 2) as 0 | 1, g = createGame({ home: base.teams[3], away: base.teams[8], players: base.players, seed, week: 2, fate, playoff: seed % 5 === 0 });
      // The other side starts three scores up.
      g.score[fate ? 0 : 1] = 21; g.qScores[fate ? 0 : 1][0] = 21;
      for (let n = 0; g.phase !== "final" && n < 900; n++) step(g, {});
      expect(g.phase, `seed ${seed}`).toBe("final");
      expect(g.score[fate], `seed ${seed}`).toBeGreaterThan(g.score[fate ? 0 : 1]);
      expect(Math.max(...g.score)).toBeLessThan(90);
    }
  }, 60000);
  it("leaves every other game exactly as it was", () => {
    const g = base.schedule[2], c = edit(base, { op: "fate.game", id: base.schedule[7].id, winner: base.schedule[7].home });
    expect(playOut(c, g).result.score).toEqual(playOut(base, g).result.score);
  });
});
