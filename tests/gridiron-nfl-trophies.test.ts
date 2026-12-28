import { describe, expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { clubsBeaten, gmEarned } from "../src/games/gridiron/gmTrophies";
import type { Career } from "../src/games/gridiron/gmTypes";
import { NFL_CLUBS } from "../src/games/gridiron/nfl/clubs";
import { loadNfl, nflLeague } from "../src/games/gridiron/nfl/league";
import { ACHIEVEMENTS } from "../src/lib/achievements";

describe("a trophy for every club", () => {
  it("there is one for each of the 32, and it says which", () => {
    for (const n of NFL_CLUBS) expect(ACHIEVEMENTS.find((a) => a.id === `nfl-${n.abbr.toLowerCase()}`)?.description, n.abbr).toBe(`Beat the ${n.city} ${n.name}.`);
    expect(ACHIEVEMENTS.filter((a) => a.id.startsWith("nfl-")).length).toBe(32);
  });
  it("comes from beating that club, home or away, and not from losing, a tie, another league or God Mode", async () => {
    const c: Career = newCareer({ seed: 5, teamId: 0, coachName: "T", slot: 1, league: nflLeague(await loadNfl(), 5) });
    expect(c.mode).toBe("nfl");
    const games = c.schedule.filter((g) => g.home === c.userTeam || g.away === c.userTeam), home = games.find((g) => g.home === c.userTeam)!, away = games.find((g) => g.away === c.userTeam && g.home !== home.away)!, rest = games.filter((g) => g !== home && g !== away && ![home.away, away.home].includes(g.home === c.userTeam ? g.away : g.home));
    const end = (g: typeof home, score: [number, number]) => { g.result = { score, ot: false, players: {}, team: [{ sacks: 0 }, { sacks: 0 }] } as never; };
    expect(clubsBeaten(c)).toEqual([]);
    end(home, [20, 17]); end(away, [10, 24]); end(rest[0], [7, 7]); end(rest[1], rest[1].home === c.userTeam ? [3, 9] : [9, 3]);
    const want = [home.away, away.home].map((t) => `nfl-${c.teams[t].abbr.toLowerCase()}`).sort();
    expect(clubsBeaten(c).sort()).toEqual(want);
    expect(gmEarned(c)).toEqual(expect.arrayContaining(want));
    expect(clubsBeaten({ ...c, mode: undefined })).toEqual([]);
    expect(clubsBeaten({ ...c, level: "college" })).toEqual([]);
    expect(clubsBeaten({ ...c, god: { on: false } as never })).toEqual([]);
  });
});
