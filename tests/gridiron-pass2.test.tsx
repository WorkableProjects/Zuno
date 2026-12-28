import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { bugInfo } from "../src/games/gridiron/broadcast/bugLine";
import { bugState, seenLive } from "../src/games/gridiron/broadcast/bugState";
import { Scorebug } from "../src/games/gridiron/broadcast/Scorebug";
import { matchupColors } from "../src/games/gridiron/broadcast/situation";
import { conditions, getTheme, HOLIDAYS, pickThemeId, THEME_IDS } from "../src/games/gridiron/broadcast/themes";
import { snapView } from "../src/games/gridiron/broadcast/view";
import { traditionAt, walkoutAt, writePose } from "../src/games/gridiron/field3d/ceremonyPlan";
import { traditionFor, TRADITIONS } from "../src/games/gridiron/field3d/traditions";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, step, type GameState } from "../src/games/gridiron/gmEngine";
import { createCustomPlay, newCustomPlayDraft } from "../src/games/gridiron/gmCustomPlays";
import { getOffensivePlays } from "../src/games/gridiron/gmPlaybook";
import { filterPlays, NO_FILTER } from "../src/games/gridiron/plays/pickList";
import { PlayPicker } from "../src/games/gridiron/screens/PlayPicker";
import { applyEdits } from "../src/games/gridiron/gmGod";
import { bothHalftimes } from "../src/games/gridiron/gmHalftime";
import { DEFAULT_TEAMS, generateLeague, teamPlayers } from "../src/games/gridiron/gmLeague";
import { OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { readRoster, writeRoster } from "../src/games/gridiron/gmRosterFile";
import { rulesPreset } from "../src/games/gridiron/gmRules";
import { adviceFor, copyRoute, GROUP_MOTIONS, groupMotion, setMotion, setMotionTiming, setRead } from "../src/games/gridiron/plays/editPlan";
import { planOf, sectionsFor, tabsFor } from "../src/games/gridiron/plays/pickList";
import { readPlan } from "../src/games/gridiron/plays/planData";
import { checkPlan } from "../src/games/gridiron/sim/plan/build";
import { movers, motionTime } from "../src/games/gridiron/sim/plan/motion";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { jolt, snap } from "./gridironSim";

const L = generateLeague(42);
const plan = (id: string) => planOf(OFF_CATALOG.find((p) => p.id === id)!);

describe("college overtime", () => {
  const level = (seed: number): GameState => {
    const g = createGame({ home: L.teams[3], away: L.teams[17], players: L.players, seed, rules: rulesPreset("College") });
    g.quarter = 4; g.clock = 0; g.phase = "play"; g.score = [17, 17];
    return g;
  };
  it("gives each side a turn from the 25 with no clock, and never ends level", () => {
    let rounds = 0;
    for (let s = 1; s <= 60; s++) {
      const g = level(s);
      step(g);
      expect(g.ot?.college).toBeTruthy();
      expect(g.plays[0].ballOn).toBe(75);
      const clock = g.clock;
      let guard = 0;
      while (g.phase !== "final" && guard++ < 400) {
        step(g);
        if ((g.phase as string) !== "final") expect(g.clock).toBe(clock);
      }
      expect(g.phase).toBe("final");
      expect(g.score[0]).not.toBe(g.score[1]);
      expect(g.plays.some((r) => r.spec.special === "kickoff" || r.spec.special === "punt")).toBe(false);
      for (const r of g.plays) if (r.quarter >= 6 && r.spec.special) expect(r.spec.special).not.toBe("pat");
      rounds = Math.max(rounds, g.quarter - 4);
    }
    expect(rounds).toBeGreaterThan(1);
  });
});

describe("halftime in simulated games", () => {
  it("changes the plan for the game and leaves the club alone", () => {
    const g = createGame({ home: { ...L.teams[0], plan: { ...L.teams[0].plan } }, away: { ...L.teams[1], plan: { ...L.teams[1].plan } }, players: L.players, seed: 4 });
    const was = JSON.stringify([L.teams[0].plan, L.teams[1].plan]);
    g.score = [0, 21];
    bothHalftimes(g);
    expect(g.home.plan.passRatio).toBeGreaterThan(L.teams[0].plan.passRatio);
    expect(JSON.stringify([L.teams[0].plan, L.teams[1].plan])).toBe(was);
  });
});

describe("roster files", () => {
  const c = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 });
  it("load back what they save, with changes", () => {
    const file = writeRoster(c);
    file.teams = file.teams.slice(0, 1);
    const p = file.teams[0].players![0];
    p.first = "Dutch"; p.last = "Testman"; p.overall = 91;
    file.teams[0].name = "Bison";
    const r = readRoster(c, JSON.stringify(file));
    if (!r.ok) throw new Error(r.reason);
    const e = applyEdits(c, r.plan.edits);
    if (!e.ok) throw new Error(e.reason);
    expect(e.career.teams[0].name).toBe("Bison");
    expect(teamPlayers(0, e.career.players).some((x) => x.first === "Dutch" && x.last === "Testman")).toBe(true);
    expect(teamPlayers(0, e.career.players)).toHaveLength(teamPlayers(0, c.players).length);
    expect(c.teams[0].name).not.toBe("Bison");
  });
  it("say what is wrong with a bad one", () => {
    for (const bad of ["hello", "{}", '{"teams":[]}', '{"teams":[{}]}', '{"teams":[{"abbr":"ZZZ"}]}', '{"teams":[{"abbr":"BUF","players":[{"first":"A","last":"B","pos":"XX"}]}]}']) {
      const r = readRoster(c, bad);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.reason.length).toBeGreaterThan(15);
    }
  });
});

describe("motion", () => {
  it("moves several men in every play in the book and keeps it legal", () => {
    for (const p of OFF_CATALOG) for (const g of GROUP_MOTIONS) {
      const x = groupMotion(planOf(p), g.id);
      expect(checkPlan(x), `${p.id} ${g.id}`).toEqual([]);
      expect(adviceFor(x).filter((i) => i.code === "reset"), `${p.id} ${g.id}`).toEqual([]);
      expect(x.players.filter((m) => m.motion?.live).length).toBeLessThanOrEqual(1);
      expect(readPlan(JSON.parse(JSON.stringify(x)))?.players.map((m) => m.motion ?? null)).toEqual(x.players.map((m) => (m.motion ? JSON.parse(JSON.stringify(m.motion)) : null)));
    }
    expect(movers(groupMotion(plan("dig"), "swap")).length).toBeGreaterThan(1);
  });
  it("has times that follow pace and order", () => {
    const one = setMotion(plan("dig"), 9, "across");
    const slow = setMotionTiming(one, 9, { pace: "easy" }), fast = setMotionTiming(one, 9, { pace: "fast" });
    const t = (p: typeof one) => motionTime(p.players[9].motion!, p.players[9].at);
    expect(t(slow).start).toBeGreaterThan(t(one).start);
    expect(t(fast).start).toBeLessThan(t(one).start);
    const two = setMotion(setMotion(plan("dig"), 7, "shift"), 9, "jet");
    const [a, b] = [two.players[7], two.players[9]];
    expect(motionTime(a.motion!, a.at).end).toBeGreaterThanOrEqual(motionTime(b.motion!, b.at).start + 0.95);
  });
  it("puts everybody where he was sent by the snap", async () => {
    const J = await jolt();
    const p = groupMotion(plan("dig"), "swap");
    const { log, snap: at } = runPlay(J, snap(p, { pkg: "Nickel", call: "Zone", shell: "Cover 3" }, 11));
    const f = Math.round(at * log.hz) * (22 * PART_COUNT * 7 + 7);
    for (const m of movers(p)) {
      const end = p.players[m.who].motion!.path.at(-1)!;
      expect(Math.abs(log.data[f + m.who * PART_COUNT * 7 + 2] / 0.9144 - 26.67 - end.x), `man ${m.who}`).toBeLessThan(1.2);
    }
  }, 30_000);
});

describe("the play maker", () => {
  it("copies a route to the other side turned around, and keeps reads and orders in the save", () => {
    const p = copyRoute(plan("dig"), 7, 8);
    const [a, b] = [p.players[7], p.players[8]];
    if (a.job.do !== "route" || b.job.do !== "route") throw new Error("no route");
    expect(Math.sign(a.at.x)).not.toBe(Math.sign(b.at.x));
    const aj = a.job.pts; b.job.pts.forEach((q, i) => expect(q.y).toBeCloseTo(aj[i].y, 0));
    const live = { ...setRead(plan("read-keep"), 0, false), qb: { pump: true, slide: "early" as const } };
    expect(live.exchanges[0].read).toBeUndefined();
    expect(setRead(live, 0, true).exchanges[0].read).toBe("end");
    expect(readPlan(JSON.parse(JSON.stringify(setRead(live, 0, true))))).toMatchObject({ qb: { pump: true, slide: "early" }, exchanges: [{ read: "end" }] });
  });
  it("lists your own plays under their own tab", () => {
    for (const unit of ["offense", "defense"] as const) expect(tabsFor(unit)[1][0]).toBe("mine");
    const own = { ...OFF_CATALOG[0], id: "custom-1", origin: "custom" as const };
    expect(sectionsFor("mine", [...OFF_CATALOG, own], [], []).flatMap((s) => s.plays)).toEqual([own]);
    expect(sectionsFor("mine", OFF_CATALOG, [], [])).toEqual([]);
  });
});

describe("your plays in the picker", () => {
  const add = (list: ReturnType<typeof JSON.parse>, name: string, enabled: boolean, p = setMotionTiming(setMotion(plan("dig"), 9, "across"), 9, { pace: "fast" })) => {
    const r = createCustomPlay(list, { ...newCustomPlayDraft("offense"), name, enabled, plan: { ...p, qb: { pump: true } } });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    return r.plays;
  };
  const customs = add(add(add([], "Alpha", true), "Bravo", false), "Runner", true, plan("inside-zone") ?? plan("dig"));
  const career = JSON.parse(JSON.stringify({ customPlays: customs }));
  it("finds every one, switched off or not, by name and by whose they are", () => {
    const all = getOffensivePlays(career, { includeDisabled: true }), own = all.filter((p) => p.origin === "custom");
    expect(own.map((p) => p.name)).toEqual(["Alpha", "Bravo", "Runner"]);
    expect(sectionsFor("mine", all, [], []).flatMap((s) => s.plays)).toHaveLength(3);
    for (const q of ["my plays", "custom", "mine", "your own"]) expect(filterPlays(all, { ...NO_FILTER, query: q }).filter((p) => p.origin === "custom"), q).toHaveLength(3);
    expect(own[0].call.plan!.qb).toEqual({ pump: true });
    expect(own[0].call.plan!.players[9].motion?.pace).toBe("fast");
    const html = renderToString(createElement(PlayPicker as never, { unit: "offense", plays: getOffensivePlays(career), own, sit: { down: 1, dist: 10, ballOn: 30, quarter: 1, clock: 800, diff: 0 }, storageKey: "t", onPick: () => {}, onCoordinator: () => {}, coordinatorLabel: "x" }));
    expect(html).toMatch(/Your plays<small[^>]*>3</);
  });
});

describe("traditions", () => {
  it("every club has its own", () => {
    expect(DEFAULT_TEAMS.every((t) => TRADITIONS[t.abbr])).toBe(true);
    expect(new Set(Object.values(TRADITIONS).map((t) => t.name)).size).toBe(32);
    for (const t of DEFAULT_TEAMS) expect(traditionFor(t)).toBe(TRADITIONS[t.abbr]);
    expect(traditionFor({ ...DEFAULT_TEAMS[0], name: "Knights" })).toBe(TRADITIONS.NYK);
    expect(traditionFor({ ...DEFAULT_TEAMS[0], name: "Zebras" }).name).toBeTruthy();
  });
  it("no entrance sends anybody underground or on top of the man being introduced", () => {
    const mouth: [number, number, number] = [-13, 0, 14.2];
    const out = new Float32Array(PART_COUNT * 7);
    for (const e of ["lines", "wedge", "circle", "march", "storm"] as const) for (let t = 0; t < 9; t += 0.25) for (let i = 0; i < 22; i++) {
      const s = walkoutAt(mouth, i, 1, t, e);
      writePose(out, s, 1);
      for (let p = 0; p < PART_COUNT; p++) expect(Number.isFinite(out[p * 7]) && out[p * 7 + 1] > -0.02).toBe(true);
      if (i > 0 && t > 3.6 && t < 5.8 && s.pose !== "run") {
        const star = walkoutAt(mouth, 0, 1, t, e);
        expect(Math.hypot(star.x - s.x, star.z - s.z), `${e} ${t} ${i}`).toBeGreaterThan(0.7);
      }
    }
    expect(traditionAt(mouth, [1.6, 2, -5], 3, 1).pose).toMatch(/cheer|clap/);
  });
});

describe("the scorebug", () => {
  const g = createGame({ home: L.teams[3], away: L.teams[17], players: L.players, seed: 9 });
  while (g.plays.length < 40) step(g);
  const teams: [typeof g.home, typeof g.away] = [g.home, g.away];
  it("renders in every package, with its line, a flag and a score", () => {
    const seen = seenLive(g), v = snapView(g), info = bugInfo(v, seen, { label: "+12 yds", tone: "neutral" });
    expect(info.lines.length).toBeGreaterThan(2);
    for (const id of THEME_IDS) {
      const html = renderToString(createElement(Scorebug, { bug: bugState({ seen, teams, records: ["1-0", "0-1"] }), teams, colors: matchupColors(...teams), theme: getTheme(id), cond: conditions("Clear", 1, 1), event: null, reduced: false, info, flag: true }));
      expect(html).toContain("+12 yds");
      expect(html).toContain("Flag");
      expect(html).not.toMatch(/undefined|NaN|\[object/);
      expect(html.includes('class="day-badge"')).toBe(HOLIDAYS.has(id));
    }
  });
  it("dresses for the Fourth by the calendar", () => {
    expect(pickThemeId({ year: 2026, week: 3, today: new Date(2026, 6, 4) })).toBe("july4");
    expect(pickThemeId({ year: 2026, week: 3, today: new Date(2026, 6, 5) })).toBe("regular");
  });
});
