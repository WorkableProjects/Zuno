/** God Mode's big levers: many players at once, the league rewritten, one man made like another, and a game changed while it is on. */
import { describe, expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, step } from "../src/games/gridiron/gmEngine";
import { applyEdits, crowdOf, SCENARIOS, TEAM_MIN, type GodEdit } from "../src/games/gridiron/gmGod";
import { gameLocked, setGame } from "../src/games/gridiron/gmGodGame";
import { teamPlayers, teamRating } from "../src/games/gridiron/gmLeague";
import { ovr } from "../src/games/gridiron/gmPlayers";
import { POSITIONS, type Career } from "../src/games/gridiron/gmTypes";

const career = () => newCareer({ seed: 11, teamId: 3, coachName: "Test", slot: 1 });
const done = (c: Career, e: GodEdit) => { const r = applyEdits(c, [e]); if (!r.ok) throw new Error(r.reason); return r.career; };

describe("many players at once", () => {
  it("changes exactly the players it says it will", () => {
    const c = career(), who = { team: 5, group: "WR" as const }, list = crowdOf(c, who).map((p) => p.id);
    expect(list.length).toBeGreaterThan(2);
    const n = done(c, { op: "players.bulk", who, change: { add: 6, age: -1, dev: "Star" } });
    for (const p of Object.values(c.players)) {
      const q = n.players[p.id];
      if (!list.includes(p.id)) { expect(q.age).toBe(p.age); expect(ovr(q)).toBe(ovr(p)); continue; }
      expect(q.dev).toBe("Star");
      expect(Math.abs(ovr(q) - Math.min(999, ovr(p) + 6))).toBeLessThanOrEqual(1);
    }
    expect(applyEdits(c, [{ op: "players.bulk", who: { min: 900 }, change: { add: 1 } }]).ok).toBe(false);
  });
  it("makes one man play like another and leaves his name alone", () => {
    const c = career(), [a, b] = [crowdOf(c, { team: 3, group: "QB" })[0], crowdOf(c, { team: 9, group: "CB" })[0]], n = done(c, { op: "player.like", id: a.id, from: b.id });
    expect([n.players[a.id].last, n.players[a.id].pos, ovr(n.players[a.id])]).toEqual([a.last, "CB", ovr(b)]);
  });
});
describe("rewriting the league", () => {
  it.each(SCENARIOS.map(([id]) => id))("%s leaves a league that can play", (id) => {
    const c = career(), n = done(c, { op: "league.scenario", id, team: 7 });
    for (const t of n.teams) {
      const [was, now] = [teamPlayers(t.id, c.players, true), teamPlayers(t.id, n.players, true)];
      expect(now.length).toBeGreaterThanOrEqual(TEAM_MIN);
      for (const pos of POSITIONS) expect(now.filter((p) => p.pos === pos).length, `${t.name} ${pos}`).toBe(was.filter((p) => p.pos === pos).length);
      expect(new Set(now.filter((p) => !p.ps).map((p) => p.num)).size).toBe(now.filter((p) => !p.ps).length);
    }
    const r = n.teams.map((t) => teamRating(t, n.players).ovr);
    if (id === "level") expect(Math.max(...r) - Math.min(...r)).toBeLessThan(6);
    if (id === "super") expect(r[7]).toBe(Math.max(...r));
    if (id === "young") expect(Math.max(...n.teams.flatMap((t) => teamPlayers(t.id, n.players, true).filter((p) => !p.ps).map((p) => p.age)))).toBeLessThanOrEqual(24);
  });
});
describe("two clubs", () => {
  it("change every man between them and nothing else", () => {
    const c = career(), n = done(c, { op: "team.swap", a: 3, b: 9 }), men = (x: typeof c, t: number) => Object.values(x.players).filter((p) => p.teamId === t).map((p) => p.id).sort((a, b) => a - b);
    expect(men(n, 3)).toEqual(men(c, 9));
    expect(men(n, 9)).toEqual(men(c, 3));
    expect(n.teams[3].name).toBe(c.teams[3].name);
    for (const t of [3, 9]) { const ids = new Set(men(n, t)); for (const list of Object.values(n.teams[t].depth)) for (const id of list ?? []) expect(ids.has(id)).toBe(true); expect(n.teams[t].depth.QB!.length).toBeGreaterThan(0); }
    expect(applyEdits(c, [{ op: "team.swap", a: 3, b: 3 }]).ok).toBe(false);
  });
});
describe("a game that is on", () => {
  it("takes a new score, clock, spot and side, and plays on", () => {
    const c = career(), g = createGame({ home: c.teams[3], away: c.teams[4], players: c.players, seed: 5 });
    expect(gameLocked(g)).toBeTruthy();
    while (g.phase !== "play") step(g, {});
    const poss = g.poss;
    expect(setGame(g, { score: [21, 24], quarter: 4, clock: 65, poss: poss ? 0 : 1, ballOn: 60, down: 3, dist: 7, timeouts: [1, 9], weather: "Snow" })).toBe(null);
    expect([g.score, g.quarter, g.clock, g.poss, g.ballOn, g.down, g.dist, g.timeouts, g.weather]).toEqual([[21, 24], 4, 65, poss ? 0 : 1, 60, 3, 7, [1, 3], "Snow"]);
    for (const s of [0, 1] as const) expect(g.qScores[s].reduce((a, b) => a + b, 0)).toBe(g.score[s]);
    expect(setGame(g, { ballOn: 98, dist: 10 })).toBe(null);
    expect(g.dist).toBe(2);
    for (let k = 0; k < 200 && g.phase !== "final"; k++) step(g, {});
    expect(g.phase).toBe("final");
  });
});
