import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { advance, newCareer, TRADE_DEADLINE_WEEK } from "../src/games/gridiron/gmCareer";
import { DEFAULT_TEAMS, teamRating } from "../src/games/gridiron/gmLeague";
import type { Career, DepthSlot } from "../src/games/gridiron/gmTypes";
import { Backdrop, type Spot } from "../src/games/gridiron/shell/Backdrop";
import { FORMATIONS, narrow, swapSpots } from "../src/games/gridiron/shell/Depth";
import { nearest } from "../src/games/gridiron/shell/input";
import * as living from "../src/games/gridiron/shell/living";
import { Director, MS, type SeenStore } from "../src/games/gridiron/shell/motion";
import { parseRoute, SCREENS, SECTIONS, screensIn, stepSection, travel } from "../src/games/gridiron/shell/nav";
import { faceOf, portraitSvg, portraitUrl } from "../src/games/gridiron/shell/portrait";
import { breakingStory, findPeople, headlines, railItems, staffOnOffer, stories, weekCards, whyItMatters, keyMatchup, focusGame } from "../src/games/gridiron/shell/selectors";
import { contrast, INK, mix, teamTones, TEXT, TEXT_DIM } from "../src/games/gridiron/shell/theme";
import { runStaffPlan } from "../src/games/gridiron/shell/Week";
import { sceneFor } from "../src/games/gridiron/shell/Scenes";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { Mark } from "../src/games/gridiron/shell/parts";

const make = (seed = 11) => newCareer({ seed, teamId: 3, coachName: "T", slot: 1 });

describe("contrast for every club", () => {
  it.each(DEFAULT_TEAMS.map((t) => [t.abbr, t] as const))("%s keeps text readable on every tone", (_n, t) => {
    const x = teamTones(t.colors);
    // The slab colours in shell.css are mixes of the deep tone and the ink.
    const slab = mix(INK, x.deep, 0.34), slab2 = mix(INK, x.deep, 0.78);
    for (const ground of [INK, x.deep, x.raise, x.solid, slab, slab2]) expect(contrast(TEXT, ground)).toBeGreaterThanOrEqual(4.5);
    for (const ground of [INK, x.deep, slab, slab2]) expect(contrast(TEXT_DIM, ground)).toBeGreaterThanOrEqual(4.5);
    for (const c of ["#2EE27A", "#FAD63C", "#FF5A52"]) for (const ground of [INK, x.deep, slab]) expect(contrast(c, ground)).toBeGreaterThanOrEqual(4.5);
    for (const ground of [INK, x.raise]) { expect(contrast(x.bright, ground)).toBeGreaterThanOrEqual(4.5); expect(contrast(x.trim, ground)).toBeGreaterThanOrEqual(4.5); expect(contrast(x.line, ground)).toBeGreaterThanOrEqual(3); }
    expect(contrast(x.trim, x.onTrim)).toBeGreaterThanOrEqual(4.5);
  });
  it("news red carries white text and white carries ink", () => {
    expect(contrast("#ffffff", "#D6303F")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(TEXT, INK)).toBeGreaterThanOrEqual(7);
    expect(contrast("#39423d", TEXT)).toBeGreaterThanOrEqual(4.5);
  });
  it("different clubs get different grounds", () => {
    expect(new Set(DEFAULT_TEAMS.map((t) => teamTones(t.colors).deep)).size).toBeGreaterThanOrEqual(28);
  });
  it("draws a mark for every club", () => {
    for (const shape of ["shield", "circle", "diamond", "hex", "star", "bolt"] as const) for (const t of DEFAULT_TEAMS.slice(0, 6))
      expect(renderToString(createElement(Mark, { team: { abbr: t.abbr, colors: t.colors, logo: { shape, glyph: t.name[0] } } }))).toContain(`>${t.name[0]}</text>`);
  });
});

describe("motion", () => {
  afterEach(() => vi.useRealTimers());
  const store = (): SeenStore & { ids: Set<string> } => { const ids = new Set<string>(); return { ids, has: (i) => ids.has(i), add: (i) => void ids.add(i) }; };
  it("has the four speeds of the spec", () => expect(MS).toEqual({ instant: 80, quick: 180, move: 320, stage: 700 }));
  it("runs one scene at a time, in order", async () => {
    vi.useFakeTimers();
    const d = new Director(store(), () => false), log: string[] = [];
    void d.play({ id: "a", full: 1500, summary: "" }).then(() => log.push("a"));
    void d.play({ id: "b", full: 2000, summary: "" }).then(() => log.push("b"));
    expect(d.current?.id).toBe("a");
    expect(d.waiting).toBe(1);
    await vi.advanceTimersByTimeAsync(1500);
    expect([d.current?.id, log]).toEqual(["b", ["a"]]);
    await vi.advanceTimersByTimeAsync(2000);
    expect([d.current, log]).toEqual([null, ["a", "b"]]);
  });
  it("skips at once and settles everything when cleared", async () => {
    const d = new Director(store(), () => false), log: string[] = [];
    for (const id of ["a", "b", "c"]) void d.play({ id, full: 9000, summary: "" }).then(() => log.push(id));
    d.skip();
    expect(d.current?.id).toBe("b");
    d.clear();
    await Promise.resolve();
    await Promise.resolve();
    expect(d.current).toBeNull();
    expect(log.sort()).toEqual(["a", "b", "c"]);
    d.skip(); // nothing running: harmless
  });
  it("plays a long scene in full once, then short; moments always run full", () => {
    const seen = store(), d = new Director(seen, () => false);
    void d.play({ id: "title", full: 11000, short: 4000, summary: "" });
    expect([d.current!.ms, d.current!.brief]).toEqual([11000, false]);
    d.skip();
    void d.play({ id: "title", full: 11000, short: 4000, summary: "" });
    expect([d.current!.ms, d.current!.brief]).toEqual([4000, true]);
    d.skip();
    for (let i = 0; i < 2; i++) { void d.play({ id: "trade", full: 2800, summary: "" }); expect(d.current!.ms).toBe(2800); d.skip(); }
    expect(seen.ids.has("trade")).toBe(false);
  });
  it("reduced motion keeps the scene but makes it a short still", () => {
    const d = new Director(store(), () => true);
    void d.play({ id: "title", full: 11000, summary: "x" });
    expect([d.current!.still, d.current!.ms]).toEqual([true, 2200]);
    d.clear();
  });
  it("a newer moment of the same kind replaces the ones still waiting", async () => {
    const d = new Director(store(), () => false);
    void d.play({ id: "z", full: 1500, summary: "" });
    let dropped = false;
    void d.play({ id: "pick", full: 1500, summary: "1", replaces: true }).then(() => (dropped = true));
    void d.play({ id: "pick", full: 1500, summary: "2", replaces: true });
    await Promise.resolve();
    expect([dropped, d.waiting]).toEqual([true, 1]);
    d.clear();
  });
  it("moments last 1.5 to 3 seconds, scenes 5 to 20, and every one has words for a screen reader", () => {
    const p = { playerId: 1, line: "" }, all = [
      sceneFor.trade({ give: [], get: [], givePlayers: [], getPlayers: [], other: 1, giveValue: 1, getValue: 1 }, "Hounds"), sceneFor.signing(p, "A"), sceneFor.pick(p, "x", true), sceneFor.pick(p, "x", false), sceneFor.title(2026, "T"), sceneFor.award(p, "x"),
      sceneFor.hired("A", "B"), sceneFor.fired("A", "B"), sceneFor.season(2027), sceneFor.hall(p, "x"), sceneFor.kickoff(1, 2, "x"), sceneFor.upgrade({ playerId: 1, label: "", from: 1, to: 2 }, "x"), sceneFor.ability(p, "x"),
    ];
    for (const s of all) { expect(s.summary).not.toBe(""); expect((s.full >= 1500 && s.full <= 3000) || (s.full >= 5000 && s.full <= 20000), s.id).toBe(true); }
  });
  it("style sheets animate and transition nothing but transform, opacity and flat colour", () => {
    for (const f of ["shell", "screens", "scenes"]) {
      const css = readFileSync(new URL(`../src/games/gridiron/shell/${f}.css`, import.meta.url), "utf8");
      for (const m of css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})+)[^{}]*\}/g)) for (const d of m[1].matchAll(/([\w-]+)\s*:/g)) expect(["transform", "opacity"], `${f}: ${m[0].slice(0, 60)}`).toContain(d[1]);
      for (const m of css.matchAll(/transition:\s*([^;}]+)/g)) for (const part of m[1].split(/,(?![^(]*\))/)) expect(["transform", "translate", "opacity", "color", "background-color", "border-color", "none"], part).toContain(part.trim().split(/\s/)[0]);
      expect(css).not.toMatch(/letter-spacing:\s*0?\.(0[4-9]|[1-9])/); // no tracked labels
      expect(css).not.toMatch(/blur\(/);
    }
  });
});

describe("navigation", () => {
  it("five tabs, and Q and E stop at both ends", () => {
    expect(SECTIONS.map(([, l]) => l)).toEqual(["Gameday", "Week", "Roster", "League", "Coach"]);
    expect([stepSection("gameday", -1), stepSection("gameday", 1), stepSection("coach", 1)]).toEqual(["gameday", "week", "coach"]);
  });
  it("every tab opens on its own screen and every screen belongs to one", () => {
    for (const [s] of SECTIONS) { expect(SCREENS[s].section).toBe(s); expect(screensIn(s).length).toBeGreaterThan(0); }
  });
  it("reads arguments, old names and nonsense", () => {
    expect(parseRoute("recap:2027")).toEqual({ id: "recap", arg: "2027" });
    expect([parseRoute("hub").id, parseRoute("cap").id, parseRoute("standings").id, parseRoute("nowhere").id]).toEqual(["gameday", "contracts", "league", "gameday"]);
  });
  it("panels travel the way you moved", () => {
    expect([travel("gameday", "coach"), travel("coach", "week"), travel("squad", "depth"), travel("depth", "squad"), travel("fa", "fa")]).toEqual([1, -1, 1, -1, 0]);
  });
  it("arrow keys pick the control ahead, not the nearest one behind", () => {
    const box = (x: number, y: number) => ({ left: x, top: y, right: x + 10, bottom: y + 10 });
    const here = box(50, 50), all = [box(50, 0), box(90, 50), box(50, 90), box(0, 50), box(90, 95)];
    expect((["up", "right", "down", "left"] as const).map((d) => nearest(here, all, d))).toEqual([0, 1, 2, 3]);
    expect(nearest(box(0, 0), [box(0, 50)], "up")).toBe(-1);
  });
});

describe("portraits", () => {
  const p = (id: number, age = 25) => ({ id, pos: "WR" as const, age });
  it("one player, one face, and it is cached", () => {
    expect(portraitSvg(p(7), ["#112233", "#ffffff"])).toBe(portraitSvg(p(7), ["#112233", "#ffffff"]));
    expect(portraitUrl(p(7), null)).toBe(portraitUrl(p(7), null));
    expect(portraitSvg(p(7), null)).not.toBe(portraitSvg(p(8), null));
  });
  it("wears the club's colours, ages, and answers to a mood without becoming someone else", () => {
    expect(portraitSvg(p(7), ["#123456", "#abcdef"])).toContain("#123456");
    expect(portraitSvg(p(7, 36), null)).not.toBe(portraitSvg(p(7, 22), null));
    expect(portraitSvg(p(7), null, "annoyed")).not.toBe(portraitSvg(p(7), null, "pleased"));
    expect(faceOf(p(7, 22))).toEqual(faceOf(p(7, 36)));
  });
  it("draws a varied squad and no broken numbers", () => {
    const seen = new Set<string>(), skins = new Set<number>();
    for (let i = 0; i < 400; i++) { const f = faceOf(p(i)); seen.add(`${f.skin}${f.hair}${f.beard}`); skins.add(f.skin); expect(portraitSvg(p(i, 21 + (i % 18)), null)).not.toMatch(/NaN|undefined|Infinity/); }
    expect(skins.size).toBe(8);
    expect(seen.size).toBeGreaterThan(220);
  });
});

describe("depth chart swaps", () => {
  const c = make();
  const t = c.teams[3];
  it("swaps inside a position without touching the career", () => {
    const before = JSON.stringify(t.depth), [a, b] = t.depth.QB!;
    const r = swapSpots(t.depth, c.players, { slot: "QB", i: 0 }, { slot: "QB", i: 1 });
    expect(r.ok && r.depth.QB!.slice(0, 2)).toEqual([b, a]);
    expect(JSON.stringify(t.depth)).toBe(before);
    if (r.ok) expect(teamRating({ ...t, depth: r.depth }, c.players).off).toBeLessThanOrEqual(teamRating(t, c.players).off);
  });
  it("swaps across positions a player can fill and explains the ones he can't", () => {
    const l = t.depth.LT![0], r = t.depth.RT![0];
    const x = swapSpots(t.depth, c.players, { slot: "LT", i: 0 }, { slot: "RT", i: 0 });
    expect(x.ok && [x.depth.LT![0], x.depth.RT![0]]).toEqual([r, l]);
    if (x.ok) for (const s of ["LT", "RT"] as DepthSlot[]) expect(new Set(x.depth[s]).size).toBe(x.depth[s]!.length);
    const bad = swapSpots(t.depth, c.players, { slot: "QB", i: 0 }, { slot: "C", i: 0 });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.why).toContain("can't play C");
  });
  it("every formation has eleven different spots and fits a phone", () => {
    for (const unit of ["offense", "defense"] as const) for (const places of Object.values(FORMATIONS[unit])) {
      expect(places).toHaveLength(11);
      expect(new Set(places.map((p) => `${p.slot}${p.i}`)).size).toBe(11);
      const small = [...narrow(unit, places).values()];
      expect(small).toHaveLength(11);
      for (let y = 0; y < 5; y++) expect(small.filter((p) => p.y === y).length).toBeLessThanOrEqual(5);
    }
  });
});

describe("what the menus say comes from the career", () => {
  it("a quiet week has few cards and all of them have a plan or a place to go", () => {
    const c = make();
    const cards = weekCards(c);
    expect(cards.length).toBeLessThanOrEqual(2);
    for (const x of cards) expect(x.staff ?? x.go).toBeTruthy();
  });
  it("cards appear for real events and staff do exactly what they said", () => {
    const c = make();
    advance(c);
    c.pressPending = true;
    const mine = Object.values(c.players).find((p) => p.teamId === 3 && !p.ps)!, theirs = Object.values(c.players).find((p) => p.teamId === 9 && !p.ps)!;
    c.offers = [{ id: 77, fromTeam: 9, give: { players: [mine.id], picks: [] }, get: { players: [theirs.id], picks: [] } }];
    const hurt = Object.values(c.players).find((p) => p.teamId === 3 && !p.ps && p.id !== mine.id)!;
    hurt.injury = { name: "Knee sprain", weeks: 6, ir: false };
    const cards = weekCards(c), by = (k: string) => cards.find((x) => x.kind === k)!;
    expect(cards.map((x) => x.kind)).toEqual(expect.arrayContaining(["press", "trade", "injury", "practice"]));
    const moraleBefore = c.players[hurt.id].morale;
    expect(by("press").staff).toContain("+3");
    runStaffPlan(c, by("press"));
    expect(c.pressPending).toBe(false);
    expect(c.players[hurt.id].morale).toBe(Math.min(100, moraleBefore + 3));
    runStaffPlan(c, cards.find((x) => x.playerId === hurt.id)!);
    expect(hurt.injury!.ir).toBe(true);
    const v = staffOnOffer(c, c.offers[0]);
    expect(by("trade").staff).toContain(v.accept ? "accept" : "decline");
    runStaffPlan(c, by("trade"));
    expect(c.offers).toHaveLength(0);
    expect(mine.teamId).toBe(v.accept ? 9 : 3);
  });
  it("the living-league adapter answers empty until it is plugged in", () => {
    const c = make(), p = Object.values(c.players)[0];
    expect([living.decisionsForWeek(c), living.moodOf(c, p), living.abilitiesOf(c, p), living.growthOf(c, p), living.playerActions(c, p), living.goalsOf(c)]).toEqual([[], undefined, [], undefined, [], []]);
  });
  it("closed desks say why", () => {
    const c = make(), at = (x: Career, id: string) => railItems(x).find((r) => r.id === id)!;
    expect(at(c, "trades").locked).toBeUndefined();
    c.week = TRADE_DEADLINE_WEEK + 1;
    expect(at(c, "trades").locked).toContain(`week ${TRADE_DEADLINE_WEEK}`);
    c.phase = "playoffs";
    expect(at(c, "trades").locked).toContain("playoffs");
  });
  it("headlines and stories exist from day one and grow with results", () => {
    const c = make(), first = stories(c).length;
    expect(headlines(c).length).toBeGreaterThan(0);
    const top = Math.max(0, ...c.inbox.map((m) => m.id));
    expect(breakingStory(c, top)).toBeNull();
    advance(c);
    expect(stories(c).length).toBeGreaterThan(first);
    expect(stories(c).filter((s) => s.game).length).toBe(16);
    expect(whyItMatters(c, focusGame(c)!)).toMatch(/\.$/);
    expect(keyMatchup(c, focusGame(c)!)!.mine.teamId).toBe(3);
  });
  it("the finder reaches players everywhere but never gives away an unscouted prospect", () => {
    const c = make();
    const own = Object.values(c.players).find((p) => p.teamId === 3)!, pr = c.players[c.prospects[0].playerId];
    expect(findPeople(c, `${own.first} ${own.last}`)[0].run.player).toBe(own.id);
    const hit = findPeople(c, `${pr.first} ${pr.last}`, 200).find((f) => f.id === `p${pr.id}`)!;
    expect(hit.run).toEqual({ go: `draft:${pr.id}` });
    expect(hit.note).not.toMatch(/\d\d/);
  });
});

describe("backdrop", () => {
  it("draws all five places in the club's name and keeps title banners up", () => {
    const c = make();
    for (const spot of ["midfield", "tunnel", "locker", "high", "press"] as Spot[]) {
      const html = renderToString(createElement(Ctx.Provider, { value: null }, createElement(Backdrop, { spot, team: c.teams[3], banners: [2027] })));
      expect(html).toContain(`data-spot="${spot}"`);
      expect(html).not.toMatch(/NaN|undefined/);
      if (spot === "midfield" || spot === "high") expect(html).toContain("2027");
    }
  });
});
