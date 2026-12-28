import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { newCareer, simWeek } from "../src/games/gridiron/gmCareer";
import { fateOf } from "../src/games/gridiron/gmFate";
import { computeStandings } from "../src/games/gridiron/gmLeague";
import type { Career } from "../src/games/gridiron/gmTypes";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { parseRoute } from "../src/games/gridiron/shell/nav";
import { changesHere, editGame, Schedules, seasonOf, undoGame } from "../src/games/gridiron/shell/Schedules";

const made = () => { const c = newCareer({ seed: 7, teamId: 3, coachName: "Test", slot: 0 }); simWeek(c); c.week = 2; return c; };
const view = (c: Career) => renderToString(<Ctx.Provider value={{ c, update: () => undefined, openPlayer: () => undefined, go: () => undefined }}><Schedules /></Ctx.Provider>);
const god = (c: Career) => { c.god = { on: true, since: c.year, edits: 0 }; return c; };

describe("the schedules page", () => {
  it("has a route and shows your own team first, with every week of it", () => {
    const c = made(), rows = seasonOf(c, c.userTeam), html = view(c);
    expect(parseRoute("schedules").id).toBe("schedules");
    expect(html).toContain(`${c.teams[c.userTeam].city}`);
    expect(html).toContain("your team");
    expect(rows.filter((r) => !r.round).length).toBe(new Set(c.schedule.filter((g) => !g.round).map((g) => g.week)).size);
    expect(rows[0].record).toMatch(/^\d-\d/);
    for (const t of c.teams) {
      const mine = seasonOf(c, t.id);
      expect(mine.filter((r) => r.game).length).toBe(c.schedule.filter((g) => g.home === t.id || g.away === t.id).length);
      expect(mine.length).toBe(rows.length);
    }
  });
  it("offers editing only with God Mode on", () => {
    const c = made();
    expect(view(c)).not.toContain("Edit the score");
    expect(view(god(c))).toContain("Edit the score");
  });
  it("rewrites a final, moves the standings with it, and takes it back", () => {
    const c = god(made()), g = seasonOf(c, c.userTeam)[0].game!, home = g.home === c.userTeam, was = computeStandings(c.teams, c.schedule)[c.userTeam], score = [...g.result!.score];
    const flip = was.w ? { us: 0, them: 40 } : { us: 40, them: 0 };
    expect(editGame(c, { op: "game.score", id: g.id, home: home ? flip.us : flip.them, away: home ? flip.them : flip.us }).ok).toBe(true);
    const st = computeStandings(c.teams, c.schedule)[c.userTeam];
    expect([st.w, st.l, st.streak]).toEqual(flip.us ? [1, 0, 1] : [0, 1, -1]);
    expect(seasonOf(c, c.userTeam)[0].record).toBe(flip.us ? "1-0" : "0-1");
    expect(changesHere(c)).toHaveLength(1);
    expect(undoGame(c)).toMatch(/^Undone/);
    expect(computeStandings(c.teams, c.schedule)[c.userTeam]).toEqual(was);
    expect(c.schedule.find((x) => x.id === g.id)!.result!.score).toEqual(score);
    expect(undoGame(c)).toBeNull();
  });
  it("names the winner of a game still to come, and takes that back", () => {
    const c = god(made()), g = seasonOf(c, c.userTeam).find((r) => r.game && !r.game.result)!.game!;
    expect(editGame(c, { op: "fate.game", id: g.id, winner: g.away }).ok).toBe(true);
    expect(fateOf(c, g)).toBe(1);
    expect(view(c)).toContain("will win");
    undoGame(c);
    expect(fateOf(c, g)).toBeNull();
  });
  it("says why a final is locked once the playoffs are drawn from it", () => {
    const c = god(made()), g = seasonOf(c, c.userTeam)[0].game!;
    c.phase = "playoffs";
    expect(editGame(c, { op: "game.score", id: g.id, home: 1, away: 0 })).toMatchObject({ ok: false, text: expect.stringContaining("playoffs were drawn") });
  });
  it("works with a shorter season", () => {
    const c = made();
    c.schedule = c.schedule.filter((g) => g.week <= 6);
    expect(seasonOf(c, c.userTeam)).toHaveLength(6);
  });
});
