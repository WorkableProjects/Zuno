import { describe, expect, it } from "vitest";
import { ALL_JOBS, approve, AUTO_PRESETS, autoAdvance, autoOf, autoPresetOf, callsNote, callsPlays, CLUB_JOBS, coachJobs, computerHalftime, decline, GAME_JOBS, proposals, setAuto, setCalls, settle, STAFF_FROM, staffOwns, validateAuto, type AutoJobs } from "../src/games/gridiron/gmAuto";
import { advance, capSpace, newCareer, PS_MAX, rosterCounts, rosterLimit } from "../src/games/gridiron/gmCareer";
import { createGame } from "../src/games/gridiron/gmEngine";
import { generateLeague, teamPlayers, teamRating } from "../src/games/gridiron/gmLeague";
import { exportCareerText, importCareerText, migrateCareer } from "../src/games/gridiron/gmSave";
import { weekCards } from "../src/games/gridiron/shell/selectors";
import type { Career } from "../src/games/gridiron/gmTypes";

const start = (seed = 71, teamId = 3) => newCareer({ seed, teamId, coachName: "Auto", slot: 1 });
const preset = (id: string): AutoJobs => ({ ...AUTO_PRESETS.find((p) => p.id === id)!.jobs });
const plain = (c: Career) => JSON.stringify({ ...c, updatedAt: 0, auto: undefined });
const legal = (c: Career) => {
  const k = rosterCounts(c, c.userTeam);
  expect(k.active, `${c.year} ${c.phase} ${c.week} active`).toBeLessThanOrEqual(rosterLimit(c));
  expect(k.active).toBeGreaterThanOrEqual(40);
  expect(k.ps).toBeLessThanOrEqual(PS_MAX);
  expect(capSpace(c, c.userTeam), `${c.year} ${c.phase} ${c.week} cap`).toBeGreaterThanOrEqual(0);
  const depth = c.teams[c.userTeam].depth;
  for (const id of [depth.QB![0], depth.LT![0], depth.CB![0], depth.K![0]]) expect(c.players[id].teamId).toBe(c.userTeam);
};

describe("Gridiron GM jobs", () => {
  it("repairs whatever a save holds", () => {
    const a = validateAuto({ jobs: { depth: "computer", draft: "robot", offense: "ask", nope: "me" }, skip: { key: 4 }, sought: 9 }).jobs;
    expect(a.depth).toBe("computer");
    expect(a.draft).toBe("me");
    expect(a.offense).toBe("me");
    expect(Object.keys(a).sort()).toEqual([...ALL_JOBS].sort());
    for (const bad of [undefined, null, 3, [], "x"]) expect(autoPresetOf(validateAuto(bad).jobs)).toBe("all");
  });

  it("round-trips through a save, and an old save has no jobs handed over", () => {
    const c = start();
    const old = migrateCareer(JSON.parse(JSON.stringify(c)));
    expect(old.ok && autoPresetOf(autoOf(old.career))).toBe("all");
    setAuto(c, preset("gm"));
    const back = importCareerText(exportCareerText(c));
    expect(back.ok && autoPresetOf(autoOf(back.career))).toBe("gm");
    c.auto = { jobs: { depth: "nonsense" } } as never;
    const fixed = migrateCareer(JSON.parse(JSON.stringify(c)));
    expect(fixed.ok && fixed.career.auto!.jobs.depth).toBe("me");
  });

  it("leaves a career alone when every job is yours", () => {
    const a = start(9, 12), b = start(9, 12);
    setAuto(b, preset("all"));
    for (let i = 0; i < 30; i++) {
      expect(settle(b)).toBe(0);
      expect(autoAdvance(b)).toBe(advance(a));
      expect(plain(b), `step ${i}`).toBe(plain(a));
    }
    expect(b.year).toBeGreaterThan(a.history[0].year);
  }, 120000);

  it("plays two full seasons and offseasons alone with a legal roster", () => {
    const c = start();
    setAuto(c, preset("watch"));
    const from = teamRating(c.teams[c.userTeam], c.players).ovr;
    const said: string[] = [];
    let steps = 0;
    settle(c);
    while (c.year < 2028 && steps++ < 70) {
      // Being fired ends a career whoever runs it; this is about the jobs.
      c.jobSecurity = 60;
      autoAdvance(c);
      if (c.phase === "regular" || c.phase === "playoffs") legal(c);
      said.push(...c.inbox.filter((m) => m.from === STAFF_FROM).map((m) => m.body));
      expect(c.pressPending).toBe(false);
      expect(c.offers).toHaveLength(0);
      if (c.phase === "regular") expect(weekCards(c)).toHaveLength(0);
    }
    expect(c.year).toBe(2028);
    const text = said.join("\n");
    for (const word of ["Depth chart:", "Contracts:", "Cuts and roster:", "Free agency:", "Draft picks:", "Scouting:", "Upgrades:", "Injuries:", "Game plan:", "Press and locker room:"]) expect(text).toContain(word);
    expect(teamRating(c.teams[c.userTeam], c.players).ovr).toBeGreaterThan(from - 12);
  }, 240000);

  it("asks first, changes nothing until you say yes, and forgets a no when the week ends", () => {
    const c = start(5, 8);
    setAuto(c, preset("ask"));
    autoAdvance(c);
    const before = plain(c);
    const list = proposals(c);
    expect(plain(c)).toBe(before);
    expect(list.length).toBeGreaterThan(0);
    const [first, second] = list;
    expect(approve(c, first.job)).toEqual(first.lines);
    expect(plain(c)).not.toBe(before);
    expect(proposals(c).some((p) => p.job === first.job)).toBe(false);
    if (second) { decline(c, second.job); expect(proposals(c).some((p) => p.job === second.job)).toBe(false); }
    expect(autoAdvance(c)).toMatch(/^Week 3/);
    // Unanswered plans never happen by themselves.
    expect(c.inbox.some((m) => m.from === STAFF_FROM)).toBe(false);
  }, 60000);

  it("only touches the jobs it was given", () => {
    const c = start(33, 20);
    setAuto(c, { ...preset("all"), depth: "computer" });
    const ids = () => teamPlayers(c.userTeam, c.players, true).map((p) => p.id).join();
    const plan = JSON.stringify(c.teams[c.userTeam].plan), roster = ids();
    const best = c.teams[c.userTeam].depth.LT![0];
    c.teams[c.userTeam].depth.LT!.reverse();
    settle(c);
    expect(c.teams[c.userTeam].depth.LT![0]).toBe(best);
    expect(c.inbox[0].body).toMatch(/^Depth chart: .*New starters: .*LT/s);
    expect(JSON.stringify(c.teams[c.userTeam].plan)).toBe(plan);
    expect(ids()).toBe(roster);
    expect(staffOwns(c, { kind: "press" })).toBe(false);
  });

  it("keeps the coordinator switch and the game jobs in step", () => {
    const c = start();
    setAuto(c, preset("gm"));
    expect(c.coachMode).toBe(false);
    setCalls(c, true);
    expect(GAME_JOBS.every((j) => autoOf(c)[j] === "me")).toBe(true);
    c.coachMode = false;
    expect(GAME_JOBS.every((j) => autoOf(c)[j] === "computer")).toBe(true);
    expect(CLUB_JOBS.length + GAME_JOBS.length).toBe(ALL_JOBS.length);
  });

  it("gives you the plays when you coach a game your coordinators normally call", () => {
    for (const id of ["gm", "watch"]) {
      const c = start();
      setAuto(c, preset(id));
      expect(GAME_JOBS.every((j) => coachJobs(c)[j] === "me")).toBe(true);
      expect(callsNote(c)).toBe("You call every play");
      // Only for that game: the job list is as you left it.
      expect(callsPlays(c)).toBe(false);
      expect(autoOf(c)).toEqual(preset(id));
    }
  });

  it("hands over the plays with the switch even when another game job was already yours", () => {
    const c = start();
    setAuto(c, { ...preset("watch"), halftime: "me" });
    expect(callsPlays(c)).toBe(false);
    setCalls(c, true);
    expect([autoOf(c).offense, autoOf(c).defense, autoOf(c).halftime, autoOf(c).fourth]).toEqual(["me", "me", "me", "computer"]);
    // A side you gave away on purpose stays given away.
    setAuto(c, { ...preset("all"), defense: "computer" });
    setCalls(c, false);
    setCalls(c, true);
    expect([autoOf(c).offense, autoOf(c).defense]).toEqual(["me", "computer"]);
  });
});

describe("computer halftime", () => {
  it("answers the first half with the settings the halftime screen offers", () => {
    const L = generateLeague(42);
    const g = createGame({ home: structuredClone(L.teams[0]), away: structuredClone(L.teams[1]), players: L.players, seed: 7 });
    expect(computerHalftime(g, 0)).toEqual([]);
    const qb = Object.values(L.players).find((p) => p.teamId === L.teams[1].id)!;
    g.stats[qb.id] = { pAtt: 20, pCmp: 15, pYds: 220, pInt: 0, sacked: 0, rAtt: 0, rYds: 0 } as never;
    g.score = [3, 17];
    const before = { ...g.home.plan };
    const changes = computerHalftime(g, 0);
    expect(g.home.coverage).toBe("Cover 2");
    expect(g.home.plan.passRatio).toBeGreaterThan(before.passRatio);
    expect(g.home.plan.tempo).toBeGreaterThan(before.tempo);
    expect(changes.join()).toContain("Pass ratio");
  });
});
