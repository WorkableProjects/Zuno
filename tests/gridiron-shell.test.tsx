import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { advance, newCareer, TRADE_DEADLINE_WEEK } from "../src/games/gridiron/gmCareer";
import { DEFAULT_TEAMS, teamRating } from "../src/games/gridiron/gmLeague";
import type { Career, DepthSlot } from "../src/games/gridiron/gmTypes";
import { Backdrop, type Spot } from "../src/games/gridiron/shell/Backdrop";
import { FORMATIONS, narrow, swapSpots } from "../src/games/gridiron/shell/Depth";
import { nearest } from "../src/games/gridiron/shell/input";
import { moodOf as moodNow, weeklyDecisions } from "../src/games/gridiron/gmLiving";
import * as living from "../src/games/gridiron/shell/living";
import { Director, MS, type SeenStore } from "../src/games/gridiron/shell/motion";
import { parseRoute, SCREENS, SECTIONS, screensIn, stepSection, travel } from "../src/games/gridiron/shell/nav";
import { faceOf, portraitSvg, portraitUrl } from "../src/games/gridiron/shell/portrait";
import { breakingStory, findPeople, headlines, railItems, staffOnOffer, stories, weekCards, whyItMatters, keyMatchup, focusGame } from "../src/games/gridiron/shell/selectors";
import { liveAllowed } from "../src/games/gridiron/shell/stillness";
import { contrast, INK, mix, teamTones, TEXT, TEXT_DIM } from "../src/games/gridiron/shell/theme";
import { runStaffPlan } from "../src/games/gridiron/shell/Week";
import { sceneFor } from "../src/games/gridiron/shell/Scenes";
import { CrownScene, RoundScene } from "../src/games/gridiron/shell/RoundScene";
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
  it("covers playoff round and championship scene styles", () => {
    const css = readFileSync(new URL("../src/games/gridiron/shell/playoffs.css", import.meta.url), "utf8");
    expect(css).toContain(".rs.is-BOWL");
    expect(css).toContain(".rs.is-crown");
    expect(css).toContain("html[data-motion=\"reduced\"]");
    expect(css).toContain("@media (max-width: 390px)");
    const c = make();
    const html = renderToString(createElement(CrownScene, { d: { champion: 3, year: c.year, score: "31-24", over: 4 }, c, at: (n: number) => n, still: true }));
    expect(html).not.toMatch(/undefined|NaN|\[object/);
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
    for (const f of ["shell", "screens", "scenes", "playoffs"]) {
      const css = readFileSync(new URL(`../src/games/gridiron/shell/${f}.css`, import.meta.url), "utf8");
      for (const m of css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})+)[^{}]*\}/g)) for (const d of m[1].matchAll(/([\w-]+)\s*:/g)) expect(["transform", "opacity"], `${f}: ${m[0].slice(0, 60)}`).toContain(d[1]);
      for (const m of css.matchAll(/transition:\s*([^;}]+)/g)) for (const part of m[1].split(/,(?![^(]*\))/)) expect(["transform", "translate", "opacity", "color", "background-color", "border-color", "none"], part).toContain(part.trim().split(/\s/)[0]);
      expect(css).not.toMatch(/letter-spacing:\s*0?\.(0[4-9]|[1-9])/); // no tracked labels
      expect(css).not.toMatch(/blur\(/);
    }
  });
});

describe("navigation", () => {
  it("tabs stop at both ends, with God Mode conditional", () => {
    expect(SECTIONS.map(([, l]) => l)).toEqual(["Gameday", "Playoffs", "Week", "Roster", "League", "Coach", "God"]);
    expect([stepSection("gameday", -1), stepSection("gameday", 1), stepSection("coach", 1)]).toEqual(["gameday", "week", "coach"]);
    expect([stepSection("coach", 1, true), stepSection("god", 1, true), stepSection("god", -1, true)]).toEqual(["god", "god", "coach"]);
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
  it("a week asks two to four things, each with stakes, and never the same thing twice", () => {
    const c = make();
    for (let i = 0; i < 6; i++) {
      const cards = weekCards(c), asked = cards.filter((x) => x.kind === "decision");
      expect(asked.length).toBeGreaterThanOrEqual(2);
      expect(asked.length).toBeLessThanOrEqual(4);
      for (const x of asked) { expect(x.staff).toContain("They will choose"); expect(x.decision!.choices.length).toBeGreaterThanOrEqual(2); for (const k of x.decision!.choices) expect((k.blocked ?? k.stakes).length).toBeGreaterThan(5); }
      // No older card repeats a decision about the same man, the practice week or a losing streak.
      const men = new Set(asked.map((x) => x.playerId).filter((x) => x !== undefined));
      expect(cards.filter((x) => (x.kind === "contract" || x.kind === "injury") && men.has(x.playerId))).toEqual([]);
      expect(cards.some((x) => x.kind === "practice")).toBe(false);
      if (asked.some((x) => x.decision!.kind === "losses")) expect(cards.some((x) => x.kind === "press")).toBe(false);
      advance(c);
    }
  }, 60_000);
  it("cards appear for real events and staff do exactly what they said", () => {
    const c = make();
    advance(c);
    c.pressPending = true;
    const mine = Object.values(c.players).find((p) => p.teamId === 3 && !p.ps)!, theirs = Object.values(c.players).find((p) => p.teamId === 9 && !p.ps)!;
    c.offers = [{ id: 77, fromTeam: 9, give: { players: [mine.id], picks: [] }, get: { players: [theirs.id], picks: [] } }];
    const hurt = Object.values(c.players).find((p) => p.teamId === 3 && !p.ps && p.id !== mine.id)!;
    living.decisionsForWeek(c); // asked before he got hurt, so his injury has a card of its own
    hurt.injury = { name: "Knee sprain", weeks: 6, ir: false };
    const cards = weekCards(c), by = (k: string) => cards.find((x) => x.kind === k)!;
    expect(cards.map((x) => x.kind)).toEqual(expect.arrayContaining(["press", "trade", "injury", "decision"]));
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
  it("a decision made here is made in the league, and a blocked one stays open and says why", () => {
    const c = make(), [d] = living.decisionsForWeek(c), open = d.choices.find((x) => !x.blocked)!;
    const r = living.resolveDecision(c, d.id, open.id);
    expect(r.ok).toBe(true);
    expect(living.decisionsForWeek(c).some((x) => x.id === d.id)).toBe(false);
    expect(living.askedThisWeek(c).some((x) => x.kind === d.kind)).toBe(true);
    expect(weekCards(c).some((x) => x.id === `d-${d.id}`)).toBe(false);
    expect(stories(c).some((s) => s.from === "Your call" && s.body === r.message)).toBe(true);
    const [next] = living.decisionsForWeek(c);
    expect(living.resolveDecision(c, next.id, "no such choice").ok).toBe(false);
    expect(living.decisionsForWeek(c)[0].id).toBe(next.id);
  });
  it("staff do what their plan said", () => {
    const a = make(), [d] = living.decisionsForWeek(a), label = /They will choose "(.+?)":/.exec(d.staffPlan)![1];
    expect(living.handDecisionToStaff(a, d.id).ok).toBe(true);
    const made = weeklyDecisions(a).find((x) => x.id === d.id)!;
    expect(made.choices.find((x) => x.id === made.resolved)!.label).toBe(label);
  });
  it("moods, talks, goals and captains reach the player", () => {
    const c = make(), p = Object.values(c.players).find((x) => x.teamId === 3 && !x.ps)!;
    const m = living.moodOf(c, p);
    expect([m.value, m.label, m.reason]).toEqual([moodNow(c, p).score, moodNow(c, p).label, moodNow(c, p).reason]);
    const ids = () => living.playerActions(c, p).filter((a) => !a.blocked).map((a) => a.id);
    expect(ids()).toEqual(expect.arrayContaining(["talk", "captain", "goal:starter", "goal:produce", "goal:win", "goal:healthy"]));
    for (const id of ["talk", "captain", "goal:healthy"]) expect(living.doPlayerAction(c, p, id).ok).toBe(true);
    expect(p.captain).toBe(true);
    expect(ids()).toEqual(["captain"]); // he can only lose the armband now
    expect(living.goalsSet(c)).toEqual([{ p, goal: "Stay on the field for 14 games" }]);
    const theirs = Object.values(c.players).find((x) => x.teamId === 8)!;
    expect(living.playerActions(c, theirs)).toEqual([]);
    expect(living.growthOf(c, theirs)).toBeUndefined();
  });
  it("growth points go where you say, and the staff spend the rest", () => {
    const c = make(), mine = Object.values(c.players).filter((x) => x.teamId === 3 && !x.ps);
    const p = mine.find((x) => living.growthOf({ ...c }, { ...x, growth: 5 })!.usable)!;
    p.growth = 5;
    expect(living.readyToGrow(c)[0]).toBe(p);
    const o = living.growthOf(c, p)!.options.find((x) => !x.blocked)!;
    expect(living.spendGrowth(c, p, o.key).ok).toBe(true);
    expect([p.attrs[o.key], p.growth]).toEqual([o.to, 5 - o.cost]);
    expect(weekCards(c).some((x) => x.kind === "growth" && x.staff)).toBe(true);
    expect(railItems(c).find((x) => x.id === "upgrade")!.locked).toBeUndefined();
    expect(living.spendAllGrowth(c)).toContain("1 player.");
    expect(living.readyToGrow(c)).toEqual([]);
    // Points nobody can use don't light up the desk.
    p.growth = 3;
    p.pot = 1;
    expect(living.readyToGrow(c)).toEqual([]);
  });
  it("every player has abilities with a real number in the words, takeovers first with what earns and ends them", () => {
    const c = make();
    for (const p of Object.values(c.players).filter((x) => x.teamId === 3)) {
      const list = living.abilitiesOf(p);
      expect(list.length).toBe(p.abilities!.length);
      for (const a of list) expect(a.text).toMatch(/\d/);
      expect(living.abilitySlots(p).used).toBeLessThanOrEqual(living.abilitySlots(p).max);
    }
    const star = Object.values(c.players).find((x) => x.dev === "Superstar" && x.teamId !== null)!;
    const [big] = living.abilitiesOf(star);
    expect([big.tier, !!big.earn, big.lose!.length > 0]).toEqual(["takeover", true, true]);
  });
  it("wear, holdouts and coaches say what they mean", () => {
    const c = make(), p = Object.values(c.players).find((x) => x.teamId === 3 && !x.ps)!;
    p.wear = 75;
    expect(living.wearOf(p)).toEqual({ value: 75, label: "Battered", risk: 2 });
    p.injury = { name: "Holdout", weeks: 3, ir: false };
    c.living!.holdouts[p.id] = { perYear: 21.5, refused: 0 };
    expect([living.isHoldout(p), living.holdoutAsk(c, p)]).toEqual([true, 21.5]);
    expect(weekCards(c).some((x) => x.kind === "injury" && x.playerId === p.id)).toBe(false);
    expect(railItems(c).find((x) => x.id === "contracts")!.note).toContain("holding out");
    expect(living.coachIdentity(c.teams[3].staff.OC!)).toMatch(/passes .* goes deep on \d+%/);
    expect(living.coachIdentity(c.teams[3].staff.DC!)).toMatch(/blitzes \d+% .* man coverage \d+%/);
    expect(living.coachIdentity(c.teams[3].staff.QB!)).toBeUndefined();
  });
  it("league news joins the stories without telling anything twice", () => {
    const c = make();
    for (let i = 0; i < 9; i++) advance(c);
    const list = stories(c);
    expect(list.some((s) => /^n/.test(s.id))).toBe(true);
    expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
    const mail = new Set(list.filter((s) => /^m/.test(s.id)).map((s) => s.body)), feed = list.filter((s) => /^n/.test(s.id));
    expect(feed.filter((s) => mail.has(s.body))).toEqual([]);
    expect(new Set(feed.map((s) => s.title + s.when)).size).toBe(feed.length);
  }, 60_000);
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

describe("the live stadium", () => {
  const ok = { choice: "auto", reduced: false, small: false, webgl2: true, slow: false } as const;
  it("shows only where it runs well, and your choice comes first", () => {
    expect(liveAllowed(ok)).toBe(true);
    for (const no of [{ reduced: true }, { small: true }, { webgl2: false }, { slow: true }, { choice: "still" as const }]) expect(liveAllowed({ ...ok, ...no })).toBe(false);
    expect(liveAllowed({ ...ok, slow: true, choice: "live" })).toBe(true);
    for (const no of [{ reduced: true }, { small: true }, { webgl2: false }]) expect(liveAllowed({ ...ok, choice: "live", ...no })).toBe(false);
  });
  it("the front and the matchup screen outrank the general menu styles in every rule", () => {
    for (const f of ["front.css", "matchup.css", "versus.css"]) {
      const css = readFileSync(new URL(`../src/games/gridiron/shell/${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "").replace(/@media[^{]*\{/g, "");
      const rules = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim());
      expect(rules.length).toBeGreaterThan(80);
      for (const r of rules) expect(r.startsWith(".gx"), `${f}: ${r}`).toBe(true);
    }
  });
  it("keeps three.js out of the start-up code: only the live backdrop imports it, and only on demand", () => {
    const read = (f: string) => readFileSync(new URL(`../src/games/gridiron/shell/${f}`, import.meta.url), "utf8");
    for (const f of readdirSync(new URL("../src/games/gridiron/shell/", import.meta.url)).filter((x) => /\.tsx?$/.test(x) && x !== "liveBackdrop.ts"))
      for (const m of read(f).matchAll(/^import (type )?.*from "([^"]+)"/gm)) if (/field3d|^three|liveBackdrop/.test(m[2]) && !m[2].endsWith("/field3d/uniforms")) expect(m[1], `${f}: ${m[0]}`).toBe("type ");
    // The uniform designs are plain data, and have to stay that way.
    expect(read("../field3d/uniforms.ts")).not.toMatch(/^import (?!type).*from "(three|\.\/(?!look))/m);
    expect(read("Backdrop.tsx")).toContain('await import("./liveBackdrop")');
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
