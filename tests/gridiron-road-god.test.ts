import { describe, expect, it } from "vitest";
import { applyEdits, become, type GodEdit } from "../src/games/gridiron/gmGod";
import { ovr } from "../src/games/gridiron/gmPlayers";
import { rngFor } from "../src/games/gridiron/gmRandom";
import * as G from "../src/games/gridiron/rtg/god";
import * as M from "../src/games/gridiron/rtg/godMore";
import * as L from "../src/games/gridiron/rtg/life";
import { overallOf } from "../src/games/gridiron/rtg/growth";
import { rollSchool } from "../src/games/gridiron/rtg/schools";

const born = (seed = 5) => L.createLife({ seed, first: "Test", last: "Man", num: 7, kind: "Gunslinger", origin: "small", school: rollSchool(rngFor(seed, "s"), 3), heightIn: 75, weightLb: 212, skin: 2 });
const now = () => Promise.resolve();
const overallOfAny = (l: L.Life, id: number) => ovr(l.world!.players[id]);
/** The screen's way of editing the league. */
const league = (l: L.Life, ...edits: GodEdit[]): string | null => {
  const r = applyEdits(l.world!, edits);
  if (!r.ok) return r.reason;
  return G.worldRefuses(l, r.career) ?? G.change(l, r.message, (x) => { become(x.world!, r.career); G.worldChanged(x); });
};
function edited(l: L.Life) {
  const me = l.man, mate = L.myTeam(l).depth.WR![0], c = () => l.world!;
  expect(league(l, { op: "player.overall", id: me, target: 97 })).toBeNull();
  expect(overallOf(L.man(l))).toBe(97);
  expect(league(l, { op: "player.max", id: mate })).toBeNull();
  expect(league(l, { op: "team.set", id: 1, patch: { name: "Changed" } })).toBeNull();
  expect(c().teams[1].name).toBe("Changed");
  expect(league(l, { op: "heal.all" })).toBeNull();
  // He can't be edited out of his own life.
  for (const e of [{ op: "player.delete", id: me }, { op: "player.retire", id: me }, { op: "player.set", id: me, patch: { pos: "WR" } }, { op: "player.move", id: me, to: "fa" }] as GodEdit[]) expect(league(l, e), e.op).not.toBeNull();
  expect(L.man(l).pos).toBe("QB");
}

describe("God Mode in Road to Glory", () => {
  it("changes him, his life and his league in high school, and takes it all back", () => {
    const l = born();
    G.setGod(l, true);
    expect(l.world!.god?.on).toBe(true);
    const was = { cash: l.cash, trust: l.trust, ovr: overallOf(L.man(l)), team: l.world!.teams[1].name };
    edited(l);
    expect(G.change(l, "Cash", G.setGauge("cash", 5e6))).toBeNull();
    expect(G.change(l, "Trust", G.setGauge("trust", 400))).toBeNull();
    expect(l.trust).toBe(100);
    expect(G.change(l, "Pay", G.setPay(20, 4))).toMatch(/pros/);
    expect(l.cash).toBe(5e6);
    while (G.changesOf(l).length) G.undo(l);
    expect({ cash: l.cash, trust: l.trust, ovr: overallOf(L.man(l)), team: l.world!.teams[1].name }).toEqual(was);
    while (G.redo(l));
    expect([l.cash, l.trust, overallOf(L.man(l)), l.world!.teams[1].name]).toEqual([5e6, 100, 97, "Changed"]);
    // The life goes on from there, and the mark stays after it is turned off.
    G.setGod(l, false);
    expect(l.god).toMatchObject({ on: false });
    L.finish(l, null); L.goOn(l);
    expect(["week", "signing"]).toContain(l.step);
  });
  it("keeps its rules week after week", () => {
    const l = born();
    G.setGod(l, true);
    for (const [k] of G.RULES) l.god!.rules[k] = true;
    for (let n = 0; n < 4; n++) {
      L.man(l).injury = { name: "Knee", weeks: 9, ir: false } as never;
      l.study = 0; l.trust = 3; l.energy = 1; l.cash = 0;
      G.holdRules(l);
      expect(L.mayPlay(l)).toMatchObject({ ok: true });
      expect(L.callsOf(l)).toBe("sheet");
      expect(l.energy).toBe(100);
      expect(l.cash).toBeGreaterThanOrEqual(1e6);
      L.finish(l, null); L.goOn(l); G.holdRules(l);
      if (l.step !== "week") break;
    }
  });
  it("sends any school's letter, decides the draft, and works the same in college and in the pros", async () => {
    const l = born(8);
    G.setGod(l, true);
    expect(G.change(l, "Letter", G.offer(0, 1))).toBeNull();
    expect(l.offers.find((o) => o.school === 0)).toMatchObject({ chart: 1 });
    await G.playAhead(l, "college", now);
    expect(l.chapter).toBe("college");
    edited(l);
    expect(G.change(l, "Loved", G.setLike("all", 100, 1))).toBeNull();
    const club = l.clubs[11].id;
    expect(G.change(l, "Draft", G.draftTo(club, 3))).toBeNull();
    await G.playAhead(l, "drafted", now);
    expect(l.step).toBe("drafted");
    expect(l.drafted).toMatchObject({ club, pick: 3, round: 1 });
    L.turnPro(l, null);
    L.endSummer(l, 60);
    G.holdRules(l);
    expect(l.chapter).toBe("pro");
    expect(l.world!.userTeam).toBe(club);
    edited(l);
    expect(G.change(l, "Pay", G.setPay(42, 5))).toBeNull();
    expect([l.salary, l.years, L.man(l).contract.years.length]).toEqual([42, 5, 5]);
    const to = (club + 5) % 32;
    expect(G.change(l, "Move", G.toClub(to))).toBeNull();
    expect([l.world!.userTeam, L.man(l).teamId, L.starts(l), L.togetherOf(l)]).toEqual([to, to, true, 0]);
    const g = L.nextGame(l);
    if (g) { L.finish(l, null); expect(l.last?.played).toBe(true); }
  }, 60000);
});

describe("draft night", () => {
  it("knows every club's logo and uniform, in either league, so that the film can paint them", async () => {
    const { crestOf } = await import("../src/games/gridiron/gmCrests"), { kitOf } = await import("../src/games/gridiron/field3d/kit");
    const l = born(9);
    for (const nfl of [false, true]) for (const c of l.clubs) {
      const t = L.clubLook({ clubs: l.clubs, nfl }, c.id);
      expect(t.logo, c.name).toBeDefined();
      expect(crestOf(t) !== null || t.logo.glyph.length > 0, c.name).toBe(true);
      expect(kitOf(t, false).colors, c.name).toBeDefined();
    }
  });
});

describe("the all-star game", () => {
  it("is the best of his league, East against West, with him in it, and leaves the save alone", async () => {
    const { autoSim } = await import("../src/games/gridiron/gmCareer").then((m) => ({ autoSim: m.playOut }));
    const l = born(9);
    await G.playAhead(l, "draft", now);
    expect(L.stopNow(l)?.id).toBe("allstar");
    const before = JSON.stringify(l.world), { c, game } = L.starDay(l), mine = Object.values(c.players).filter((p) => p.teamId === 0), theirs = Object.values(c.players).filter((p) => p.teamId === 1);
    expect(JSON.stringify(l.world)).toBe(before);
    expect(mine.length).toBeGreaterThan(40); expect(theirs.length).toBeGreaterThan(40);
    expect(c.teams[0].depth.QB![0]).toBe(l.man);
    for (const side of [mine, theirs]) expect(new Set(side.map((p) => p.num)).size).toBe(side.length);
    const out = autoSim(c, game, { mine: 0 });
    l.star = { night: 70 };
    L.endStars(l, out.state);
    expect(l.star).toBeUndefined();
    expect(l.stops.at(-1)).toMatchObject({ id: "allstar" });
    expect(L.stopNow(l)?.id).toBe("combine");
  }, 60000);
});

describe("God Mode, the one-of-a-kind options", () => {
  const god = (seed = 11) => { const l = born(seed); G.setGod(l, true); return l; };
  const does = (l: L.Life, how: (x: L.Life) => string | void) => expect(G.change(l, "x", how)).toBeNull();
  const sound = (l: L.Life) => { expect(applyEdits(l.world!, [{ op: "heal.all" }]).ok).toBe(true); expect(JSON.parse(JSON.stringify(l))).toMatchObject({ v: 1, man: l.man }); };
  /** Makes one change, looks at it, takes it back, finds everything as it was, and does it again. */
  const both = (l: L.Life, how: (x: L.Life) => string | void, look: (x: L.Life) => unknown, want: unknown) => {
    const was = structuredClone(look(l));
    does(l, how);
    expect(look(l)).toEqual(want);
    G.undo(l);
    expect(look(l)).toEqual(was);
    G.redo(l);
    expect(look(l)).toEqual(want);
    sound(l);
  };

  it("sets his own ratings and his age, and can stop the years", () => {
    const l = god();
    both(l, M.setRating("thp", 120), (x) => [L.man(x).attrs.thp, x.open.thp?.length], [120, expect.any(Number)]);
    both(l, M.setAge(30), (x) => L.man(x).age, 30);
    l.god!.rules.ageless = true;
    G.holdRules(l);
    L.man(l).age++;
    G.holdRules(l);
    expect(L.man(l).age).toBe(30);
  });
  it("goes on the air: the whole broadcast before it, at every level, without a playoff race it is not part of", async () => {
    const { makeShow, pregame, playoffRace } = await import("../src/games/gridiron/broadcast/director");
    const { conditions, getTheme } = await import("../src/games/gridiron/broadcast/themes");
    const { DEFAULT_SETTINGS } = await import("../src/games/gridiron/broadcast/settings");
    const l = born(9);
    await G.playAhead(l, "draft", now);
    const { c, game } = L.starDay(l), show = makeShow(c, game, getTheme("regular"), conditions("Clear", 1, 15), 0);
    const view = { players: c.players, team: [{}, {}], stats: {}, drives: [], teams: show.teams, openingKick: 0 } as never;
    expect(DEFAULT_SETTINGS.level).toBeDefined();
    for (const level of ["full", "short"] as const) expect(pregame(show, view, level).length, level).toBeGreaterThan(0);
    expect(playoffRace(show)).toBeNull();
  });
  it("decides this week's game before it is simmed: the winner, the score and his line", () => {
    const l = god();
    expect(G.change(l, "x", M.rigGame({ score: [3, 3] }))).toMatch(/win/);
    expect(G.change(l, "x", M.rigGame({ score: [6, 3], line: { pYds: 100, pTd: 3, pInt: 0 } }))).toMatch(/touchdowns/);
    both(l, M.rigGame({ score: [38, 37], line: { pYds: 444, pTd: 5, pInt: 1 } }), (x) => M.riggedNow(x)?.score ?? null, [38, 37]);
    L.finish(l, null);
    expect(l.last!.score).toEqual([38, 37]);
    expect(l.last!.grade.line).toMatchObject({ pYds: 444, pTd: 5, pInt: 1 });
    expect(l.world!.seasonStats[l.man]).toMatchObject({ pYds: 444, pTd: 5 });
    const g = l.world!.schedule.find((x) => x.week === l.week && (x.home === 0 || x.away === 0))!;
    expect(g.result!.quarters[0].reduce((a, b) => a + b, 0)).toBe(g.result!.score[0]);
    expect(l.rigged).toBeUndefined();
  });
  it("makes him win or lose on request", () => {
    for (const win of [true, false]) {
      const l = god(12);
      does(l, M.rigGame({ win }));
      L.finish(l, null);
      expect(l.last!.score[0] > l.last!.score[1]).toBe(win);
    }
  });
  it("sets the weather for the next game only", () => {
    const l = god();
    both(l, M.setSky("snow"), (x) => L.matchDay(x).rules?.weatherMode, "snow");
    L.finish(l, null); L.goOn(l);
    expect(L.matchDay(l).rules?.weatherMode).not.toBe("snow");
  });
  it("makes a teammate a star, and brings one in", () => {
    const l = god(), mate = M.mates(l).find((p) => p.pos === "WR")!;
    both(l, M.starMate(mate.id), (x) => overallOfAny(x, mate.id), 95);
    const count = M.mates(l).length;
    both(l, M.bringStar("TE"), (x) => M.mates(x).length, count + 1);
    expect(L.myTeam(l).depth.QB![0]).toBe(l.man);
  });
  it("chooses a rival and how fierce it is", () => {
    const l = god(), foe = l.world!.teams[L.nextGame(l)!.home || L.nextGame(l)!.away], name = L.teamWord(foe);
    both(l, M.setRival(name, 3), (x) => [x.rival?.heat ?? 0, L.rivalNow(x), L.isBig(x)], [3, 3, true]);
    expect(L.seenNow(l).rivalWeek).toBe(true);
    expect(G.change(l, "x", M.setRival("Nobody At All"))).toMatch(/not in your league/);
  });
  it("starts an injury and a comeback on purpose", () => {
    const l = god();
    both(l, M.hurt("Broken thumb", 7), (x) => L.man(x).injury?.weeks ?? 0, 7);
    expect(L.mayPlay(l).ok).toBe(false);
    both(l, M.comeback, (x) => [L.man(x).injury, L.starts(x)], [null, true]);
    l.god!.rules.plays = true;
    expect(G.change(l, "x", M.hurt("Broken thumb", 7))).toMatch(/Always plays/);
  });
  it("hands out awards and a statue", () => {
    const l = god();
    both(l, M.hand("Most Valuable Player"), (x) => x.awards, [`Most Valuable Player, ${l.year}`]);
    expect(G.change(l, "x", M.hand("Most Valuable Player"))).toMatch(/already|has that/);
    both(l, M.statue(true), (x) => x.statue?.where ?? null, l.school.name);
    does(l, M.statue(false));
    expect(l.statue).toBeUndefined();
  });
  it("renames his school and changes its colors, in high school and in college", async () => {
    const l = god();
    both(l, M.rename("Lakeside", "Otters", ["#102030", "#e0e0e0"]), (x) => [x.school.name, L.myTeam(x).city, L.myTeam(x).colors[0]], ["Lakeside", "Lakeside", "#102030"]);
    await G.playAhead(l, "college", now);
    const id = l.college!.id;
    does(l, M.rename("Harbor State", "Gulls", ["#000000", "#ffffff"]));
    expect(L.schoolOf(l, 0)).toBe(id);
    await G.playAhead(l, "step", now);
    if (l.step === "transfer") L.secondYear(l, null);
    expect(L.myTeam(l).city).toBe("Harbor State");
    expect(L.schoolOf(l, 0)).toBe(id);
    sound(l);
  }, 60000);
  it("says how the combine and pro day go, before and after", async () => {
    const l = god(8);
    both(l, M.setTesting("combine", { forty: 4.31, bench: 30 }), (x) => x.booked?.combine?.list.slice(0, 2).map((d) => d.value) ?? null, [4.31, 30]);
    await G.playAhead(l, "draft", now);
    L.doStop(l, 10, "x");
    L.doStop(l, 1, "bad day");
    expect(l.drills!.combine![0]).toMatchObject({ id: "forty", value: 4.31 });
    expect(l.stops[1].score).toBeGreaterThan(1);
    expect(l.booked?.combine).toBeUndefined();
    const like = l.stock[0].like, score = l.stops[1].score;
    does(l, M.setTesting("combine", { forty: 6.4, bench: 0, jump: 80, shuttle: 5.5, cone: 9, passing: 0 }));
    expect(l.stops[1].score).toBeLessThan(score);
    expect(l.stock[0].like).toBeLessThan(like);
    G.undo(l);
    expect([l.stops[1].score, l.stock[0].like]).toEqual([score, like]);
    sound(l);
  }, 60000);
  it("rewrites a school's offer", () => {
    const l = god();
    does(l, G.offer(0, 3));
    both(l, M.setOffer(0, { chart: 1, pays: 900, promise: "title" }), (x) => { const o = x.offers.find((y) => y.school === 0)!; return [o.chart, o.pays, o.promise?.kind]; }, [1, 900, "title"]);
    expect(G.change(l, "x", M.setOffer(1, { chart: 1 }))).toMatch(/not on the table/);
  });
  it("rolls something valid every time it is asked what if", () => {
    const l = god();
    const names = new Set<string>();
    for (let n = 0; n < 14; n++) {
      const x = M.whatIf(l)!;
      expect(G.change(l, x.name, x.how), x.name).toBeNull();
      names.add(x.name);
      sound(l);
    }
    expect(names.size).toBeGreaterThan(3);
    while (G.changesOf(l).length) G.undo(l);
  });
});
