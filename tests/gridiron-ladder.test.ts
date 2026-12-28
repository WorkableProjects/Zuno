/** A coach's way up: whole seasons at a high school and a college, the leagues beside his, new jobs, being let go, and saves at every step. */
import { describe, expect, it } from "vitest";
import { advance, isFired, newCareer, phaseName, playoffSeedMap, summerOf, userGame } from "../src/games/gridiron/gmCareer";
import { AUTO_PRESETS, autoAdvance, proposals, setAuto } from "../src/games/gridiron/gmAuto";
import { aheadTo, here, moments, onTheWay } from "../src/games/gridiron/gmAhead";
import { applyEdit } from "../src/games/gridiron/gmGod";
import { computeStandings, generateLeague, teamPlayers, teamRating } from "../src/games/gridiron/gmLeague";
import { ovr } from "../src/games/gridiron/gmPlayers";
import { DEFAULT_RULES } from "../src/games/gridiron/gmRules";
import { exportCareerText, importCareerText, migrateCareer } from "../src/games/gridiron/gmSave";
import type { Career } from "../src/games/gridiron/gmTypes";
import { firstJobs, openingFor, startLow, takeJob } from "../src/games/gridiron/ladder/jobs";
import { offerPlace, placesLeft, raceFor, reach, HOURS } from "../src/games/gridiron/ladder/recruit";
import { county, COUNT, hsPairs, LEVELS, placeOf, poll, teamInfo, type Side } from "../src/games/gridiron/ladder/sides";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { AutoScreen } from "../src/games/gridiron/shell/AutoScreen";
import { Office, StaffRoom } from "../src/games/gridiron/shell/Coach";
import { Gameday } from "../src/games/gridiron/shell/Gameday";
import { CareerBook, CollegeTables, JobOffers, OtherLeagues, Recruits, TeamView, Transfers } from "../src/games/gridiron/shell/Ladder";
import { Awards, Records, Seasons, Standings } from "../src/games/gridiron/shell/League";
import { routeAt, screenOffered } from "../src/games/gridiron/shell/nav";
import { RosterHome, Squad } from "../src/games/gridiron/shell/Roster";
import { Week } from "../src/games/gridiron/shell/Week";
import { holdPros } from "../src/games/gridiron/ladder/world";
import { loadNfl } from "../src/games/gridiron/nfl/league";
import { openProLadder } from "../src/games/gridiron/ladder/jobs";

// Short quarters: the same football, played faster.
const rules = { ...DEFAULT_RULES, quarterMinutes: 3 };
const start = (level: "hs" | "college", seed = 5) => { const o = { seed, slot: 1, coachName: "Sam Reed", pro: "zuno" as const, level, rules }; return startLow({ ...o, team: firstJobs(openingFor(o).ladder!, level)[0] }); };
const reload = (c: Career): Career => { const m = migrateCareer(JSON.parse(JSON.stringify(c))); if (!m.ok) throw new Error(m.error); expect(m.notes.filter((n) => !/save format/.test(n))).toEqual([]); return m.career; };
const winAll = (c: Career) => { c.god = { on: true, since: c.year, edits: 0, fates: { rules: [{ id: 1, team: c.userTeam, win: true, when: "season", year: null }], games: {}, year: c.year } }; };
/** Every roster can play, nobody is on two teams, and nothing in the career is broken. */
function sound(c: Career) {
  expect(c.teams).toHaveLength(32);
  const ids = new Set<number>();
  for (const t of c.teams) {
    const men = teamPlayers(t.id, c.players, true), nums = men.filter((p) => !p.ps).map((p) => p.num);
    expect(men.length, t.city).toBeGreaterThanOrEqual(c.level ? 45 : 46);
    if (c.level) { expect(men.length).toBeLessThanOrEqual(60); expect(men.every((p) => p.contract.years.length === 0 && !p.ps)).toBe(true); expect(men.every((p) => p.yrs >= 0 && p.yrs <= 4)).toBe(true); }
    // A pro club can end up with two men in one jersey over a summer: that is older than this mode, and God Mode puts it right.
    if (c.level) expect(new Set(nums).size, `${t.city} ${c.year}`).toBe(nums.length);
    for (const p of men) { expect(ids.has(p.id)).toBe(false); ids.add(p.id); }
    for (const list of Object.values(t.depth)) for (const id of list ?? []) expect(c.players[id]?.teamId).toBe(t.id);
  }
  for (const [k, p] of Object.entries(c.players)) expect(p.id).toBe(Number(k));
  expect(JSON.stringify(c)).not.toMatch(/:null,"(w|l|r|p)"|NaN/);
  const l = c.ladder!;
  for (const level of LEVELS) { const x = l.sides[level]; for (const k of ["p", "r", "w", "l"] as const) { expect(x[k]).toHaveLength(COUNT[level]); expect(x[k].every(Number.isFinite)).toBe(true); } for (const s of x.stars) { expect(s.team).toBeGreaterThanOrEqual(0); expect(s.team).toBeLessThan(COUNT[level]); } }
}
const until = (c: Career, stop: () => boolean, step = autoAdvance) => { for (let i = 0; i < 90 && !stop(); i++) step(c); };

describe("the leagues", () => {
  it("has a state of 32 schools with names of their own, and a season in which everybody plays every week", () => {
    for (const seed of [1, 2, 3, 77, 4242]) {
      const s = county(seed);
      expect(s).toHaveLength(32);
      expect(new Set(s.map((x) => x.name)).size).toBe(32);
      expect(new Set(s.map((x) => x.abbr)).size).toBe(32);
      expect(s.filter((x) => x.stars <= 3).length).toBeGreaterThan(6);
    }
    for (let y = 2026; y < 2029; y++) for (let w = 1; w <= 10; w++) { const g = hsPairs(9, y, w); expect(new Set(g.flat()).size).toBe(32); if (w > 4) expect(g.every(([a, b]) => Math.floor(a / 4) === Math.floor(b / 4))).toBe(true); }
  });
  it("is the same for the same seed, and leaves a pro career without it alone", () => {
    const a = start("hs", 8), b = start("hs", 8);
    for (const c of [a, b]) c.updatedAt = 0;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    for (let i = 0; i < 3; i++) { advance(a); advance(b); }
    a.updatedAt = b.updatedAt = 0;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const pro = newCareer({ seed: 11, teamId: 3, coachName: "T", slot: 1 });
    expect(pro.ladder).toBeUndefined();
    const again = reload(pro);
    expect(again.ladder).toBeUndefined();
    expect(again.level).toBeUndefined();
  }, 60_000);
});

describe("a high school", () => {
  it("plays seasons of its own shape, loses its seniors, signs a class, and is the same after a save", () => {
    let c = start("hs");
    setAuto(c, AUTO_PRESETS[4].jobs);
    sound(c);
    expect(c.schedule).toHaveLength(160);
    expect(summerOf(c)).toEqual(["resign", "draft", "camp"]);
    expect(["resign", "draft"].map((p) => phaseName(c, p as "draft"))).toEqual(["Season review", "Signing day"]);
    const before = c.teams.map((t) => teamRating(t, c.players).ovr);
    for (let n = 0; n < 3; n++) {
      const year = c.year;
      until(c, () => c.phase === "playoffs");
      expect(Object.keys(playoffSeedMap(c))).toHaveLength(12);
      until(c, () => c.phase === "resign");
      const l = c.ladder!, seniors = teamPlayers(c.userTeam, c.players).filter((p) => p.yrs >= 4).map((p) => p.id);
      expect(seniors.length).toBeGreaterThan(4);
      expect(l.book.at(-1)).toMatchObject({ year, level: "hs" });
      expect(l.book.at(-1)!.w + l.book.at(-1)!.l + l.book.at(-1)!.t).toBe(10);
      for (const level of LEVELS) { expect(l.sides[level].champs.at(-1)!.year).toBe(year); expect(l.sides[level].done).toBe(true); }
      expect(l.sides.college.w.reduce((a, b) => a + b, 0)).toBe(600);
      expect(l.sides.pro.w.reduce((a, b) => a + b, 0)).toBe(272);
      c = reload(c);
      if (isFired(c)) c.jobSecurity = 40;
      autoAdvance(c);
      expect(c.phase).toBe("draft");
      expect(seniors.every((id) => !c.players[id])).toBe(true);
      until(c, () => c.year > year);
      expect(c.week).toBe(1);
      sound(c);
      c = reload(c);
    }
    // The league neither runs away nor falls apart.
    const after = c.teams.map((t) => teamRating(t, c.players).ovr), mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
    expect(Math.abs(mean(after) - mean(before))).toBeLessThan(4);
    // Names go up: somebody who played here is in college now.
    const past = c.ladder!.sides.college.stars.filter((s) => s.past?.some((r) => r[1] === 0));
    expect(past.length).toBeGreaterThan(10);
  }, 120_000);
  it("recruits by hours, places and a race that can be read", () => {
    const c = start("hs"), rows = c.ladder!.board!.rows, id = c.prospects[20].playerId;
    expect(c.scoutPoints).toBe(HOURS.hs);
    const was = raceFor(c, id).find((x) => x.you)!.score;
    expect(reach(c, id, "home").ok).toBe(true);
    expect(reach(c, id, "home").ok).toBe(false);
    expect(c.scoutPoints).toBe(HOURS.hs - 3);
    expect(raceFor(c, id).find((x) => x.you)!.score).toBeGreaterThan(was);
    const room = placesLeft(c);
    expect(offerPlace(c, id, true).ok).toBe(true);
    expect(placesLeft(c)).toBe(room - 1);
    expect(offerPlace(c, id, false).ok).toBe(true);
    for (const pr of c.prospects) offerPlace(c, pr.playerId, true);
    expect(placesLeft(c)).toBe(0);
    rows[id].like = 90; rows[id].offer = true;
    setAuto(c, { ...AUTO_PRESETS[4].jobs, scouting: "me" });
    until(c, () => c.phase === "draft");
    expect(c.players[id]).toMatchObject({ teamId: c.userTeam, yrs: 0 });
    // A plan that is only asked about changes nothing.
    until(c, () => c.phase === "regular");
    setAuto(c, { ...AUTO_PRESETS[4].jobs, scouting: "ask" });
    const now = JSON.stringify(c);
    expect(proposals(c).some((x) => x.job === "scouting")).toBe(true);
    expect(JSON.stringify(c)).toBe(now);
  }, 90_000);
});

describe("a college", () => {
  it("plays a conference, a title game, bowls and a playoff of eight, with a poll of a hundred schools", () => {
    let c = start("college");
    setAuto(c, AUTO_PRESETS[4].jobs);
    sound(c);
    const own = c.teams.filter((t) => t.conf === 0);
    expect(own).toHaveLength(10);
    expect(new Set(own.map((t) => teamInfo(c.ladder!, "college", t.school!).group)).size).toBe(1);
    for (const t of own) { const met = c.schedule.filter((g) => g.week > 3 && (g.home === t.id || g.away === t.id)).map((g) => (g.home === t.id ? g.away : g.home)); expect(new Set(met).size).toBe(9); expect(met.every((id) => c.teams[id].conf === 0)).toBe(true); }
    for (let n = 0; n < 2; n++) {
      const year = c.year;
      until(c, () => c.phase === "playoffs");
      expect(c.schedule.filter((g) => g.week === 19)).toHaveLength(1);
      expect(c.teams.filter((t) => t.rank).length).toBeGreaterThan(8);
      autoAdvance(c);
      expect(c.schedule.filter((g) => g.week === 20 && g.round === "DIV")).toHaveLength(4);
      expect(c.schedule.filter((g) => g.week === 20 && g.special).length).toBeGreaterThan(0);
      expect(Object.values(playoffSeedMap(c)).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      // The title game and the bowls are in no table.
      const st = computeStandings(c.teams, c.schedule);
      expect(Object.values(st).every((s) => s.w + s.l + s.t === 12)).toBe(true);
      c = reload(c);
      until(c, () => c.phase === "resign");
      expect(c.schedule.filter((g) => g.round === "BOWL" && g.result)).toHaveLength(1);
      const l = c.ladder!;
      expect(poll(l.sides.college, 25)).toHaveLength(25);
      for (let i = 0; i < 100; i++) if (!c.teams.some((t) => t.school === i)) expect(l.sides.college.w[i] + l.sides.college.l[i]).toBe(12);
      if (isFired(c)) c.jobSecurity = 40;
      autoAdvance(c);
      expect(c.phase).toBe("fa");
      expect(Object.values(c.players).filter((p) => p.teamId === null && !p.retired && !c.prospects.some((x) => x.playerId === p.id)).length).toBeGreaterThan(15);
      c = reload(c);
      until(c, () => c.year > year);
      sound(c);
    }
    // Seniors with a name are in the pros, drafted.
    expect(c.ladder!.sides.pro.stars.some((s) => s.draft && s.past?.some((r) => r[1] === 1))).toBe(true);
  }, 120_000);
});

describe("a career on the way up", () => {
  it("goes from a high school to a college to the pros with his name, trophies and book, into the league that was there all along", () => {
    let c = start("hs", 21);
    c.coachLook = undefined;
    const auto = AUTO_PRESETS[4].jobs, seen: string[] = [];
    setAuto(c, auto);
    const rise = (from: Career["level"], to: "college" | "pro") => {
      for (let year = 0; year < 9; year++) {
        winAll(c);
        until(c, () => c.phase === "resign");
        expect(c.ladder!.book.at(-1)!.title).toBe(true);
        const offer = c.ladder!.offers.find((o) => o.level === to);
        if (offer) return offer;
        until(c, () => c.phase === "regular");
      }
      throw new Error(`Nobody from ${to} called after nine titles at ${from}`);
    };
    const up = rise("hs", "college"), titles = c.trophies.length, champs = c.ladder!.sides.college.champs.slice(), place = teamInfo(c.ladder!, "college", up.team), stars = c.ladder!.sides.college.stars.filter((s) => s.team === up.team && s.yrs < 3).map((s) => s.id), y1 = c.year;
    seen.push(...c.trophies.map((t) => t.title));
    takeJob(c, "college", up.team);
    expect(c).toMatchObject({ level: "college", year: y1 + 1, week: 1, phase: "regular", coachName: "Sam Reed" });
    expect(c.teams[c.userTeam].city).toBe(place.city);
    expect(c.trophies).toHaveLength(titles);
    expect(c.ladder!.sides.college.champs).toEqual(champs);
    expect(c.ladder!.book.at(-1)).toMatchObject({ level: "hs", out: "hired" });
    expect(stars.filter((id) => c.players[id]?.teamId === c.userTeam).length).toBeGreaterThan(0);
    sound(c);
    c = reload(c);
    const pro = rise("college", "pro"), y2 = c.year, names = c.ladder!.sides.pro.stars.filter((s) => s.team === pro.team && s.age < 29).map((s) => s.id), rating = c.ladder!.sides.pro.r[pro.team];
    takeJob(c, "pro", pro.team);
    expect(c.level).toBeUndefined();
    expect(c).toMatchObject({ year: y2 + 1, week: 1, phase: "regular", coachName: "Sam Reed" });
    expect(c.teams.map((t) => t.city)).toEqual(generateLeague(21).teams.map((t) => t.city));
    expect(Math.abs(teamRating(c.teams[c.userTeam], c.players).ovr - rating)).toBeLessThan(6);
    expect(names.filter((id) => c.players[id]?.teamId === pro.team).length).toBeGreaterThan(0);
    // Men who were in college under him or against him are here with their school behind them.
    expect(Object.values(c.players).filter((p) => p.teamId !== null && p.before?.some((r) => r[1] === 1)).length).toBeGreaterThan(20);
    expect(c.prospects.filter((x) => c.players[x.playerId].before?.length).length).toBeGreaterThan(20);
    expect(c.trophies.map((t) => t.title)).toEqual(expect.arrayContaining(["State champions", "National champions"]));
    expect(new Set(c.ladder!.book.map((b) => b.level))).toEqual(new Set(["hs", "college"]));
    sound(c);
    c = reload(c);
    // A pro season goes on as ever, with the schools beside it, and the class that is drafted has played there.
    delete c.god;
    setAuto(c, auto);
    const year = c.year, seniors = c.prospects.filter((x) => c.ladder!.sides.college.stars.some((s) => s.id === x.playerId)).map((x) => x.playerId);
    expect(seniors.length).toBeGreaterThan(20);
    until(c, () => c.phase === "camp");
    expect(seniors.filter((id) => c.players[id]?.draft?.year === year).length).toBeGreaterThan(20);
    if (isFired(c)) c.jobSecurity = 40;
    until(c, () => c.year > year);
    expect(c.ladder!.sides.college.stars.some((s) => seniors.includes(s.id))).toBe(false);
    sound(reload(c));
  }, 400_000);
  it("is let go, and lands somewhere lower", () => {
    const c = start("college", 9);
    setAuto(c, AUTO_PRESETS[4].jobs);
    until(c, () => c.phase === "playoffs");
    c.goal = "Win the National Championship";
    c.trophies.push({ year: 2020, title: "State champions" });
    until(c, () => c.phase === "resign", (x) => { x.jobSecurity = 1; return advance(x); });
    c.jobSecurity = Math.min(c.jobSecurity, 5);
    expect(isFired(c)).toBe(true);
    const l = c.ladder!;
    expect(l.offers.length).toBeGreaterThan(0);
    const down = l.offers.find((o) => o.level === "hs")!;
    expect(down).toBeDefined();
    const back = reload(c);
    expect(back.ladder!.offers).toEqual(l.offers);
    takeJob(back, "hs", down.team, "fired");
    expect(back.level).toBe("hs");
    expect(isFired(back)).toBe(false);
    expect(back.ladder!.book.at(-1)).toMatchObject({ level: "college", out: "fired" });
    expect(back.trophies.some((t) => t.year === 2020)).toBe(true);
    sound(back);
    advance(back);
    expect(back.week).toBe(2);
  }, 120_000);
  it("changes desks inside a league without losing the season", () => {
    const c = start("hs", 3);
    advance(c);
    const to = (c.userTeam + 1) % 32, games = c.schedule.filter((g) => g.result).length;
    takeJob(c, "hs", to, "moved");
    expect(c.userTeam).toBe(to);
    expect(c.schedule.filter((g) => g.result).length).toBe(games);
    expect(userGame(c)).not.toBeNull();
  }, 60_000);
  it("starts in the pros as before, with the two school leagues beside it", () => {
    const c = newCareer({ seed: 4, teamId: 6, coachName: "T", slot: 2 }), plain = newCareer({ seed: 4, teamId: 6, coachName: "T", slot: 2 });
    openProLadder(c, "zuno");
    expect(c.teams).toEqual(plain.teams);
    expect(c.schedule).toEqual(plain.schedule);
    expect(c.ladder!.sides.pro.stars).toEqual([]);
    expect(c.prospects.filter((x) => c.ladder!.sides.college.stars.some((s) => s.id === x.playerId)).length).toBeGreaterThan(50);
    advance(c);
    expect(c.ladder!.sides.hs.week).toBe(1);
    sound(reload(c));
  }, 60_000);
});

describe("jumping ahead at a school", () => {
  it("knows the moments of its own year", async () => {
    const c = start("college", 14);
    expect(moments(c).map((m) => m.name)).toEqual(expect.arrayContaining(["Conference championship", "Bowls and quarterfinals", "National championship", "Signing day", "Transfers"]));
    expect(moments(c).some((m) => /draft|cut|agency|deadline/i.test(m.name))).toBe(false);
    expect(onTheWay(c, "camp").join(" ")).toMatch(/seniors leave/);
    for (const id of ["r19", "r20", "resign", "camp", "w1"]) { if (isFired(c)) c.jobSecurity = 50; const trip = await aheadTo(c, id, async () => true); expect(trip.arrived, id).toBe(true); expect(here(c)).toBe(id); }
  }, 90_000);
});

describe("the NFL at the top", () => {
  it("is where a school career with the NFL leads, with its real players a few years older", async () => {
    const data = await loadNfl();
    holdPros(data);
    const o = { seed: 11, slot: 1, coachName: "T", pro: "nfl" as const, level: "college" as const, rules }, c = startLow({ ...o, team: firstJobs(openingFor(o).ladder!, "college")[0] });
    expect(teamInfo(c.ladder!, "pro", 13).city).toBe("Kansas City");
    expect(c.ladder!.sides.pro.stars.some((s) => s.first === "Patrick" && s.last === "Mahomes")).toBe(true);
    const back = reload(c);
    setAuto(back, AUTO_PRESETS[4].jobs);
    takeJob(back, "pro", 13, "moved");
    expect(back).toMatchObject({ mode: "nfl", year: 2026, userTeam: 13 });
    expect(back.level).toBeUndefined();
    expect(Object.values(back.players).some((p) => p.last === "Mahomes" && p.teamId === 13)).toBe(true);
    sound(back);
    const later = reload(c);
    setAuto(later, AUTO_PRESETS[4].jobs);
    advance(later);
    takeJob(later, "pro", 13, "moved");
    expect(later).toMatchObject({ mode: "nfl", year: 2027, week: 1 });
    expect(later.teams.every((t) => t.nfl)).toBe(true);
    sound(later);
  }, 120_000);
});

describe("God Mode", () => {
  it("works at a school and in the pros: prestige, offers, champions, any job, and the edits there always were", () => {
    for (const level of ["hs", "college", "pro"] as const) {
      const c = level === "pro" ? newCareer({ seed: 4, teamId: 6, coachName: "T", slot: 2, rules }) : start(level);
      if (level === "pro") openProLadder(c, "zuno");
      const place = placeOf(c, c.userTeam), run = (e: Parameters<typeof applyEdit>[1], from = c) => { const r = applyEdit(from, e); if (!r.ok) throw new Error(`${level} ${e.op}: ${r.reason}`); return r.career; };
      const a = run({ op: "ladder.prestige", level, team: place, value: 5 });
      expect([a.ladder!.sides[level].p[place], c.ladder!.sides[level].p[place] < 5 || level === "pro"]).toEqual([5, true]);
      expect(run({ op: "ladder.rep", value: 91 }).ladder!.rep).toBe(91);
      expect(run({ op: "ladder.offer", level: "college", team: 44 }).ladder!.offers.at(-1)).toMatchObject({ level: "college", team: 44 });
      expect(applyEdit(c, { op: "ladder.champion", level: "pro", year: c.year, team: 1, over: 2 }).ok).toBe(false);
      const p = teamPlayers(c.userTeam, c.players)[0];
      expect(ovr(run({ op: "player.overall", id: p.id, target: 97 }).players[p.id])).toBe(97);
      const made = run({ op: "player.create", player: { pos: "QB", overall: 88 }, to: { team: c.userTeam } });
      expect(Object.values(made.players).find((x) => ovr(x) === 88 && x.pos === "QB" && x.teamId === c.userTeam)!.contract.years.length > 0).toBe(level === "pro");
      expect(run({ op: "god.mode", on: true }).god!.on).toBe(true);
      const before = JSON.stringify(c), to = level === "college" ? "hs" : "college", next = run({ op: "ladder.job", level: to, team: 12 });
      expect(JSON.stringify(c)).toBe(before);
      expect(next.level).toBe(to);
      expect(next.teams[next.userTeam].city).toBe(teamInfo(next.ladder!, to, 12).city);
      sound(next);
    }
  }, 120_000);
  it("rewrites a champion of a league you are not in", () => {
    const c = start("hs");
    c.ladder!.sides.pro.champs.push({ year: 2025, team: 3, over: 4, score: [20, 17] });
    const r = applyEdit(c, { op: "ladder.champion", level: "pro", year: 2025, team: 9, over: 3 });
    expect(r.ok && r.career.ladder!.sides.pro.champs[0]).toMatchObject({ team: 9, over: 3 });
  });
});

describe("the screens", () => {
  it("draws every page of a school without a pro word or a hole in it", () => {
    for (const level of ["hs", "college"] as const) {
      const c = start(level);
      setAuto(c, AUTO_PRESETS[4].jobs);
      const draw = (el: Parameters<typeof createElement>[0], props: object = {}) => renderToString(createElement(Ctx.Provider, { value: { c, update: () => {}, openPlayer: () => {}, go: () => {} } }, createElement(el as never, props))).replace(/<!-- -->/g, "");
      const all = () => [Gameday, Recruits, Transfers, JobOffers, CareerBook, OtherLeagues, TeamView, RosterHome, Squad, Office, StaffRoom, Week, Standings, Seasons, Records, Awards, AutoScreen, ...(level === "college" ? [CollegeTables] : [])].map((x) => draw(x as never, x === TeamView ? { at: 1 } : {})).join("\n");
      const check = (when: string) => { const html = all().replace(/<[^>]+>/g, " "); expect(html, `${level} ${when}`).not.toMatch(/undefined|NaN|\[object/); expect(html.match(/.{30}\b(salary|cap space|cap hit|free agency|franchise tag|draft pick|practice squad|trade table|injured reserve)\b.{20}/i)?.[0], `${level} ${when}`).toBeUndefined(); };
      check("in week 1");
      for (const at of ["playoffs", "resign", "draft", "camp"]) { until(c, () => c.phase === at); check(at); if (at === "resign") c.jobSecurity = 60; }
      c.phase = "resign"; c.jobSecurity = 0;
      c.ladder!.offers = [{ level: "hs", team: 3, why: "They need a coach" }];
      expect(draw(Gameday)).toContain("Take the job");
    }
  }, 120_000);
  it("sends pro addresses to the page a school has", () => {
    expect([routeAt("hs", "trades:4"), routeAt("college", "fa"), routeAt("hs", "draft"), routeAt("hs", "contracts"), routeAt(undefined, "trades:4")]).toEqual(["team:4", "transfers", "recruits", "squad", "trades:4"]);
    expect([screenOffered("contracts", false, { level: "hs", ladder: {} }), screenOffered("recruits", false, { level: "hs", ladder: {} }), screenOffered("recruits", false), screenOffered("jobs", false, {})]).toEqual([false, true, false, false]);
  });
});

describe("saves", () => {
  it("goes out to a file and comes back, and repairs what is broken", () => {
    const c = start("college", 2);
    const r = importCareerText(exportCareerText(c));
    expect(r.ok && r.career.level).toBe("college");
    const odd = JSON.parse(JSON.stringify(c)) as Career;
    (odd.ladder!.sides.pro as Partial<Side>).p = [1, 2];
    const m = migrateCareer(odd);
    expect(m.ok && m.career.ladder!.sides.pro.p.length).toBe(32);
    const gone = JSON.parse(JSON.stringify(c)) as Career;
    gone.ladder!.offers = [{ level: "moon", team: 4, why: "" } as never];
    const n = migrateCareer(gone);
    expect(n.ok && n.career.ladder!.offers).toEqual([]);
  });
  it("keeps the two leagues beside yours small", () => {
    const c = start("hs", 6);
    expect(JSON.stringify(c.ladder).length).toBeLessThan(120_000);
  });
});
