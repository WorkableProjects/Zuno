/** Owner mode, camp battles, the call-in show and the coin toss. */
import { describe, expect, it } from "vitest";
import { advance, gameSeed, newCareer, simWeek } from "../src/games/gridiron/gmCareer";
import { campOf, edge, runSession, testsFor, validateCamp } from "../src/games/gridiron/gmCamp";
import { coinCall, coinFace, createGame, settleToss } from "../src/games/gridiron/gmEngine";
import { clubOf, fairPrice, gate, setPrice, startUpgrade, upgradeCost, validateClub } from "../src/games/gridiron/gmOwner";
import { radioShow } from "../src/games/gridiron/gmRadio";
import { ovr } from "../src/games/gridiron/gmPlayers";
import { teamPlayers } from "../src/games/gridiron/gmLeague";
import type { Career } from "../src/games/gridiron/gmTypes";

const start = (teamId: number, seed = 5) => newCareer({ seed, teamId, coachName: "T", slot: 1 });
const weeks = (c: Career, n: number) => { for (let i = 0; i < n; i++) advance(c); };

describe("the club's money", () => {
  it.each(["Small", "Medium", "Large"] as const)("stays afloat at fair prices in a %s market", (market) => {
    const id = start(0).teams.find((t) => t.market === market)!.id;
    const c = start(id), from = clubOf(c).cash;
    weeks(c, 17);
    const { cash, books } = clubOf(c);
    expect(cash).toBeGreaterThan(from - 10);
    expect(cash).toBeLessThan(from + 110);
    expect(books).toHaveLength(17);
  }, 60000);
  it("earns most near the fair price, not at either end", () => {
    const c = start(2), club = clubOf(c), fair = fairPrice(c.teams[2], club.fans, "ticket");
    const at = (v: number) => { setPrice(c, "ticket", v); return gate(c); };
    const usual = at(fair), dear = at(400), cheap = at(20);
    expect(usual.total).toBeGreaterThan(dear.total);
    expect(usual.total).toBeGreaterThan(cheap.total);
    expect(dear.crowd).toBeLessThan(usual.crowd);
    expect(cheap.crowd).toBeGreaterThanOrEqual(usual.crowd);
  });
  it("builds one thing at a time, takes the money and finishes the work", () => {
    const c = start(2), club = clubOf(c);
    club.cash = 100;
    expect(startUpgrade(c, "medical").ok).toBe(true);
    expect(club.cash).toBe(100 - upgradeCost("medical", 0));
    expect(startUpgrade(c, "training").ok).toBe(false);
    weeks(c, 3);
    expect(club.built.medical).toBe(1);
    expect(club.building).toBeNull();
    club.cash = 0;
    expect(startUpgrade(c, "training").ok).toBe(false);
  }, 30000);
  it("trusts nothing in a save", () => {
    const t = { market: "Large" as const };
    const bad = validateClub({ cash: "lots", fans: 900, prices: { ticket: -5 }, built: { seats: 40 }, building: { what: "moat", weeks: 2 }, books: [1, null, { year: 1, week: 1, in: NaN }] }, t);
    expect(bad.fans).toBe(100);
    expect(bad.prices.ticket).toBe(20);
    expect(bad.built.seats).toBe(5);
    expect(bad.building).toBeNull();
    expect(bad.books).toEqual([{ year: 1, week: 1, in: 0, out: 0, what: "" }]);
    expect(validateCamp({ year: 1, battles: [{ pos: "XX" }] })).toEqual({ year: 1, battles: [] });
  });
});

describe("camp battles", () => {
  it("settles close jobs over three sessions and starts the winner", () => {
    const c = start(3);
    c.phase = "camp";
    const camp = campOf(c)!;
    expect(camp.battles.length).toBeGreaterThan(0);
    const b = camp.battles[0];
    const before = [ovr(c.players[b.a]), ovr(c.players[b.b])];
    const best = testsFor(b.pos).sort((x, y) => edge(c, b, y) - edge(c, b, x))[0];
    for (let i = 0; i < 3 && b.winner === undefined; i++) runSession(c, 0, best);
    expect(b.winner).toBeDefined();
    const w = b.winner === 0 ? b.a : b.b, l = b.winner === 0 ? b.b : b.a;
    expect(ovr(c.players[w])).toBeGreaterThanOrEqual(before[b.winner!]);
    for (const [k, list] of Object.entries(c.teams[3].depth)) if (k !== "KR" && k !== "PR" && list!.includes(w) && list!.includes(l)) expect(list!.indexOf(w), k).toBeLessThan(list!.indexOf(l));
    advance(c);
    expect(camp.battles.every((x) => x.winner !== undefined)).toBe(true);
    expect(teamPlayers(3, c.players).length).toBeGreaterThan(40);
  });
});

it("talks about the week that happened", () => {
  const c = start(4);
  expect(radioShow(c, c.schedule.filter((g) => g.week === 1))).toEqual([]);
  simWeek(c);
  const games = c.schedule.filter((g) => g.week === 1);
  const show = radioShow(c, games);
  if (process.env.SHOW) console.log(show.map((l) => `R ${l.name}: ${l.text}`).join("\n"));
  expect(show.length).toBeGreaterThan(4);
  expect(radioShow(c, games)).toEqual(show);
  const g = games.find((x) => x.home === 4 || x.away === 4)!;
  expect(show.some((l) => l.text.includes(String(g.result!.score[0])) && l.text.includes(String(g.result!.score[1])))).toBe(true);
  expect(show.some((l) => l.who === "caller")).toBe(true);
});

it("lets the winner of the toss take the ball or defer, and only before kickoff", () => {
  const c = start(1), game = c.schedule.find((g) => g.week === 1)!;
  const make = (seed = gameSeed(c, game)) => createGame({ home: c.teams[game.home], away: c.teams[game.away], players: c.players, seed, playoff: false, neutral: false, week: 1, rules: c.rules });
  const g = make();
  settleToss(g, 0, true);
  expect([g.openingKick, g.poss]).toEqual([1, 1]);
  settleToss(g, 0, false);
  expect([g.openingKick, g.poss]).toEqual([0, 0]);
  g.quarter = 2;
  settleToss(g, 1, false);
  expect(g.openingKick).toBe(0);
  const faces = Array.from({ length: 200 }, (_, i) => make(i)), heads = faces.filter((x) => coinFace(x) === "heads").length;
  expect(heads).toBeGreaterThan(70);
  expect(heads).toBeLessThan(130);
  expect(faces.filter((x) => coinCall(x) === coinFace(x)).length).toBeGreaterThan(70);
});
