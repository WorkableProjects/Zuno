/** The show around the games: award races, power rankings, players of the week and the hunt. */
import { beforeAll, describe, expect, it } from "vitest";
import { advance, awardRace, findPick, newCareer, pickValue, playerTradeValue } from "../src/games/gridiron/gmCareer";
import { gameLine, inTheHunt, powerRankings, starsOf } from "../src/games/gridiron/shell/races";
import type { Career } from "../src/games/gridiron/gmTypes";

let c: Career;
beforeAll(() => { c = newCareer({ seed: 21, teamId: 3, coachName: "T", slot: 1 }); for (let i = 0; i < 60 && !(c.phase === "regular" && c.week === 5); i++) advance(c); }, 120000);

describe("the races", () => {
  it("lists real candidates in order, and nobody twice at the top", () => {
    const r = awardRace(c);
    for (const k of ["MVP", "OPOY", "DPOY", "ROTY"] as const) { expect(r[k].length, k).toBeGreaterThan(4); expect(new Set(r[k].map((p) => p.id)).size).toBe(r[k].length); }
    expect(r.OPOY[0]).not.toBe(r.MVP[0]);
    expect(r.ROTY.every((p) => p.yrs === 0)).toBe(true);
    expect(gameLine(r.MVP[0], c.seasonStats[r.MVP[0].id])).toMatch(/\d/);
  });
  it("ranks all 32 clubs, and the moves since last week add up to nothing", () => {
    const p = powerRankings(c);
    expect(new Set(p.map((x) => x.id)).size).toBe(32);
    expect(p.reduce((n, x) => n + (x.up ?? 0), 0)).toBe(0);
  });
  it("names a player of the week from the whole league", () => {
    const week = c.schedule.filter((g) => g.week === c.week - 1), s = starsOf(c, week);
    expect(["QB", "RB", "FB", "WR", "TE"]).toContain(s.offense!.p.pos);
    expect(["DE", "DT", "OLB", "MLB", "CB", "FS", "SS"]).toContain(s.defense!.p.pos);
    expect(week).toContain(s.offense!.g);
    expect(starsOf(c, [{ ...week[0], result: { ...week[0].result!, stars: undefined } }]).offense).toBeNull();
  });
  it("shows who is outside looking in", () => {
    for (const conf of [0, 1]) { const h = inTheHunt(c, conf, 7); expect(h.length).toBe(9); expect(h.every((x) => c.teams[x.id].conf === conf && x.behind >= 0)).toBe(true); }
  });
  it("an offer is a deal, not a bag of late picks", () => {
    let seen = 0;
    for (let seed = 1; seed < 4; seed++) {
      const x = newCareer({ seed, teamId: 3, coachName: "T", slot: 1 });
      for (let i = 0; i < 14; i++) {
        advance(x);
        for (const o of x.offers) { if (o.get.players.length && !o.get.picks.length) continue; seen++; expect(o.get.picks.length).toBeLessThanOrEqual(3); expect(o.get.picks.reduce((n, k) => n + pickValue(x, findPick(x, k)!), 0)).toBeLessThan(playerTradeValue(x.players[o.give.players[0]]) * 1.3); }
      }
    }
    expect(seen).toBeGreaterThan(0);
  }, 120000);
});
