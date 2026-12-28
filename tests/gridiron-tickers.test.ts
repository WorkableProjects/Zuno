import { describe, expect, it } from "vitest";
import { leaderAt, leagueGame, otherGames, scoreAt, type LeagueScore } from "../src/games/gridiron/broadcast/league";
import { deal, fits, leagueStats, ownStats, stays, TICKERS } from "../src/games/gridiron/broadcast/tickers";
import { snapView } from "../src/games/gridiron/broadcast/view";
import { newCareer, playOut } from "../src/games/gridiron/gmCareer";
import { bothHalftimes } from "../src/games/gridiron/gmHalftime";

const score = (id: number): LeagueScore => ({ id, away: "A", home: "B", score: [id, 0], state: "Q2", final: false });
const some = (n: number) => Array.from({ length: n }, (_, i) => score(i));
const talk = Array.from({ length: 7 }, (_, i) => ({ key: `${i}`, team: "A", label: "Passing", text: "x" }));

describe("the strip along the bottom", () => {
  it("knows what fits for every package, on a phone and on a wall", () => {
    for (const [id, s] of Object.entries(TICKERS)) for (const width of [280, 640, 1100, 1900, 3200]) {
      const n = fits(width, s.card, s.gap, s.most);
      expect(n, id).toBeGreaterThanOrEqual(1);
      if (s.most) expect(n, id).toBeLessThanOrEqual(s.most);
      if (n > 1) expect(n * s.card + (n - 1) * s.gap, `${id} ${width}`).toBeLessThanOrEqual(width);
      expect(s.away, id).toBeGreaterThan(150);
    }
  });
  it("shows statistics alone when nobody else plays, some of them in a small week, and every game in a full one", () => {
    for (const s of Object.values(TICKERS)) {
      expect(deal(s, 1100, [], talk).every((l) => l.kind === "stats")).toBe(true);
      const few = deal(s, 1100, some(3), talk).map((l) => l.kind);
      expect(few).toContain("stats");
      expect(few.some((k) => k !== "stats")).toBe(true);
      for (const n of [3, 14]) expect(new Set(deal(s, 1100, some(n), talk).flatMap((l) => (l.kind === "stats" ? [] : l.games.map((g) => g.id)))).size).toBe(n);
      const full = deal(s, 1100, some(14), talk);
      expect(full.filter((l) => l.kind === "stats").length / full.length).toBeLessThanOrEqual(0.5);
      for (const l of full) expect(stays(s, l)).toBeGreaterThan(4000);
      expect(deal(s, 1100, [], [])).toEqual([]);
    }
  });
  it("says what the simulation says", () => {
    const c = newCareer({ seed: 5, teamId: 3, coachName: "T", slot: 1 }), g = c.schedule[0], lg = leagueGame(c, g), { state, result } = playOut(c, g, { halftime: bothHalftimes });
    expect(scoreAt(lg, 1e6).score).toEqual(result.score);
    for (const [what, key] of [["pass", "pYds"], ["run", "rYds"], ["catch", "recYds"]] as const) {
      const x = leaderAt(lg, 1e6, what)!;
      expect(x.yards, what).toBe(state.stats[x.id][key]);
      expect(x.yards, what).toBe(Math.max(...Object.values(state.stats).map((s) => s[key])));
    }
    expect(leaderAt(lg, 0, "pass")).toBeNull();
    expect(leagueStats([lg], 1800, c)[0].text).toMatch(/yds/);
    const own = ownStats(snapView(state));
    expect(own.length).toBeGreaterThan(5);
    expect(own.find((x) => x.key === "yards")!.text).toContain(String(state.team[0].totalYds));
    expect(otherGames(c, g).length).toBeGreaterThan(5);
  });
});
