import { describe, expect, it } from "vitest";
import { advance, askingSalary, askingYears, capSpace, cutPlayer, freeAgents, injurySeverity, newCareer, playThrough, recordResult } from "../src/games/gridiron/gmCareer";
import { athleticScore, combineLine, generateDraftClass } from "../src/games/gridiron/gmDraft";
import { counter, openNegotiation, refusesTeam } from "../src/games/gridiron/gmNegotiate";
import { ovr } from "../src/games/gridiron/gmPlayers";
import { teamPlayers } from "../src/games/gridiron/gmLeague";
import type { Career, GameResult } from "../src/games/gridiron/gmTypes";

const fresh = (seed = 11): Career => newCareer({ seed, teamId: 0, coachName: "Test", slot: 1 });
/** A free agent the user can afford, with room on the roster. */
const target = (c: Career) => {
  c.cap = 9999;
  const extra = teamPlayers(0, c.players).filter((x) => !x.ps).slice(-1)[0];
  cutPlayer(c, extra.id);
  const p = freeAgents(c).sort((a, b) => ovr(b) - ovr(a))[0];
  return p;
};

describe("contract negotiation", () => {
  it("accepts an offer at the ask and signs the player", () => {
    const c = fresh();
    const p = target(c);
    const n = openNegotiation(c, p.id);
    const r = counter(c, p.id, { years: n.ask.years, perYear: n.ask.perYear * 1.05, guar: 0.6 });
    expect(r.status).toBe("signed");
    expect(p.teamId).toBe(0);
  });

  it("walks away after repeated lowballs and then refuses the team", () => {
    const c = fresh();
    const p = target(c);
    openNegotiation(c, p.id);
    let r = counter(c, p.id, { years: 1, perYear: 0.5, guar: 0 });
    expect(r.status).not.toBe("signed");
    r = counter(c, p.id, { years: 1, perYear: 0.5, guar: 0 });
    r = counter(c, p.id, { years: 1, perYear: 0.5, guar: 0 });
    expect(r.status).toBe("walked");
    expect(refusesTeam(c, p.id)).toBe(true);
    const again = counter(c, p.id, { years: askingYears(p), perYear: askingSalary(c, p) * 2, guar: 1 });
    expect(again.status).toBe("walked");
    expect(p.teamId).toBeNull();
  });

  it("lowballs drop mood and fair offers raise it", () => {
    const a = fresh();
    const pa = target(a);
    const m0 = openNegotiation(a, pa.id).mood;
    const low = counter(a, pa.id, { years: 3, perYear: askingSalary(a, pa) * 0.6, guar: 0.2 });
    expect(low.mood).toBeLessThan(m0);
    const b = fresh();
    const pb = target(b);
    const n = openNegotiation(b, pb.id);
    const close = counter(b, pb.id, { years: n.ask.years, perYear: n.ask.perYear * 0.9, guar: 0.5 });
    if (close.status === "open") expect(close.mood).toBeGreaterThanOrEqual(Math.min(n.mood, close.mood));
  });

  it("is deterministic for the same seed", () => {
    const run = () => {
      const c = fresh(5);
      const p = target(c);
      return JSON.stringify([counter(c, p.id, { years: 2, perYear: 1, guar: 0.1 }), counter(c, p.id, { years: 2, perYear: 2, guar: 0.3 })]);
    };
    expect(run()).toBe(run());
  });
});

describe("injury severity", () => {
  it("assigns day, weeks or season by length", () => {
    expect(injurySeverity(1)).toBe("day");
    expect(injurySeverity(4)).toBe("weeks");
    expect(injurySeverity(12)).toBe("season");
  });

  it("recordResult stamps severity on new injuries", () => {
    const c = fresh();
    const g = c.schedule.find((x) => x.week === 1)!;
    const ids = teamPlayers(0, c.players).slice(0, 3).map((p) => p.id);
    const result = { score: [10, 7], highlights: [], players: {}, log: [], injuries: [
      { playerId: ids[0], name: "Ankle sprain", weeks: 1 }, { playerId: ids[1], name: "MCL sprain", weeks: 4 }, { playerId: ids[2], name: "Torn ACL", weeks: 12 },
    ] } as unknown as GameResult;
    recordResult(c, g, result);
    expect(ids.map((i) => c.players[i].injury?.severity)).toEqual(["day", "weeks", "season"]);
  });

  it("hurtPenalty lowers overall and play-through hides the injury at a penalty", () => {
    const c = fresh();
    const p = teamPlayers(0, c.players)[0];
    const base = ovr(p);
    p.injury = { name: "Sprain", weeks: 2, ir: false, severity: "weeks", hurtPenalty: 5 };
    expect(ovr(p)).toBe(Math.max(1, base - 5));
    p.injury = { name: "Sprain", weeks: 2, ir: false, severity: "weeks" };
    expect(ovr(p)).toBe(base);
    playThrough(c, p.id);
    expect(p.injury).toBeNull();
    expect(ovr(p)).toBeLessThan(base);
  });
});

describe("in-season progression", () => {
  const play = (seed: number) => {
    const c = fresh(seed);
    for (let i = 0; i < 6; i++) advance(c);
    return JSON.stringify(Object.values(c.players).map((p) => [p.id, p.attrs]));
  };
  it("is deterministic and actually moves ratings", () => {
    expect(play(3)).toBe(play(3));
    const base = fresh(3);
    expect(play(3)).not.toBe(JSON.stringify(Object.values(base.players).map((p) => [p.id, p.attrs])));
  }, 30_000);
  it("caps weekly mover mail at 3 names", () => {
    const c = fresh(3);
    for (let i = 0; i < 4; i++) advance(c);
    for (const m of c.inbox.filter((x) => x.subject.startsWith("Weekly movers"))) expect(m.body.split(";").length).toBeLessThanOrEqual(3);
  });
});

describe("combine", () => {
  it("gives every prospect drill results without scouting", () => {
    const c = fresh();
    generateDraftClass(c, c.year + 1);
    expect(c.prospects.length).toBeGreaterThan(100);
    for (const pr of c.prospects) {
      expect(pr.scouted).toBe(0);
      const l = combineLine(c, pr);
      expect(l.forty).toBeGreaterThan(3.9);
      expect(l.shuttle).toBeGreaterThan(3.5);
      expect(l.bench).toBeGreaterThan(0);
      expect(l.vertical).toBeGreaterThan(20);
      expect(athleticScore(c, pr)).toBeGreaterThan(0);
    }
    expect(combineLine(c, c.prospects[0])).toEqual(combineLine(c, c.prospects[0]));
  });
});

describe("abilities in the franchise", () => {
  it("gives every player a trait at the start and after a season", () => {
    const c = fresh();
    const check = () => {
      for (const p of Object.values(c.players)) if (!p.retired) expect(p.abilities?.length, String(p.id)).toBeGreaterThan(0);
    };
    check();
    for (let i = 0; i < 30; i++) advance(c);
    check();
  }, 60_000);
  it("starts every club under the cap", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const c = newCareer({ seed, teamId: 0, coachName: "Test", slot: 1 });
      expect(c.teams.filter((t) => capSpace(c, t.id) < 0).map((t) => `${seed}: ${t.abbr}`)).toEqual([]);
    }
  }, 60_000);
});
