import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { DEF_CATALOG, OFF_CATALOG, TRICK_CATALOG, validateOffensivePlay } from "../src/games/gridiron/gmPlayCatalog";
import { aiOffCall, getOffensivePlays, offCallFor } from "../src/games/gridiron/gmPlaybook";
import { createGame, nextDecision, runPlay, step } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { mulberry32 } from "../src/games/gridiron/gmRandom";
import { artOf, frameOf, showOf, spotAt, trim, whereAt } from "../src/games/gridiron/plays/art";
import { PlayArt } from "../src/games/gridiron/plays/PlayArt";
import { defPlanOf, flippedPlay, move, planOf, DIRECT, rowsOf, sectionsFor, tabsFor } from "../src/games/gridiron/plays/pickList";
import { ballTo } from "../src/games/gridiron/plays/planData";
import { MAX_TRICKS, aiTrick, trickSetup, type PastCall } from "../src/games/gridiron/plays/trickCalls";
import { defText, planText } from "../src/games/gridiron/plays/words";
import { PlayPicker } from "../src/games/gridiron/screens/PlayPicker";
import { buildPlan, checkPlan, flip } from "../src/games/gridiron/sim/plan/build";

const ALL = [...OFF_CATALOG, ...TRICK_CATALOG];
const sit = { down: 2, dist: 6, ballOn: 45, quarter: 2, clock: 600, diff: 0 };
const none = () => {};
const base = { sit, storageKey: "t", onPick: none, onCoordinator: none, coordinatorLabel: "Let the coordinator pick" };

describe("card art", () => {
  it("draws every route, run, block and exchange in the plan, for every play, both ways", () => {
    for (const p of ALL) for (const plan of [planOf(p), planOf(p, true)]) {
      const art = artOf(plan);
      plan.players.forEach((m, i) => {
        const spot = spotAt(m);
        expect(art.spots[i], p.id).toEqual(spot);
        const mine = art.lines.filter((l) => l.who === i);
        if ("pts" in m.job) {
          // The line runs through exactly the points the player will run through.
          const job = m.job;
          expect(mine.some((l) => JSON.stringify(l.pts) === JSON.stringify([spot, ...job.pts])), `${p.id} ${i}`).toBe(true);
        }
        if (m.next?.do === "route") {
          const pts = m.next.pts;
          expect(mine.some((l) => JSON.stringify(l.pts.slice(1)) === JSON.stringify(pts)), `${p.id} ${i} after the fake`).toBe(true);
        }
        if (m.job.do === "block") expect(mine.some((l) => l.end === "tee"), `${p.id} ${i} block`).toBe(true);
        if (m.motion) expect(mine.find((l) => l.tone === "motion")?.pts).toEqual([m.at, ...m.motion.path]);
      });
      expect(art.swaps.map((s) => [s.from, s.to, s.kind]), p.id).toEqual(plan.exchanges.map((e) => [e.from, e.to, e.kind]));
      expect(art.star).toBe(ballTo(plan));
      expect(art.lines.some((l) => l.who === art.star && (l.tone === (plan.passer === null ? "carry" : "primary"))), `${p.id} main line`).toBe(true);
    }
  });
  it("keeps every man inside the frame at every card shape", () => {
    for (const p of ALL) for (const aspect of [1.35, 1.8, 2.2]) {
      const f = frameOf(planOf(p), aspect);
      expect(f.w / f.h).toBeCloseTo(aspect, 5);
      for (const s of artOf(planOf(p)).spots) {
        expect(s.x, p.id).toBeGreaterThan(f.x);
        expect(s.x, p.id).toBeLessThan(f.x + f.w);
        expect(s.y, p.id).toBeGreaterThan(f.y);
      }
      for (const l of artOf(planOf(p)).lines) for (const q of trim(l.pts, f)) expect(q.y).toBeLessThanOrEqual(f.y + f.h);
    }
  });
  it("puts the ball where the plan says, exchange by exchange, in the moving card", () => {
    for (const p of ALL) {
      const plan = planOf(p);
      const show = showOf(plan);
      for (const e of plan.exchanges.filter((x) => x.kind !== "fake" && !x.afterCatch)) {
        const later = e.at + 0.5;
        if (plan.exchanges.some((x) => x !== e && x.kind !== "fake" && x.at > e.at && x.at < later)) continue;
        const b = show.ball(later);
        const man = whereAt(show.men[e.to], later);
        expect(Math.hypot(b.x - man.x, b.y - man.y), `${p.id} at ${later}`).toBeLessThan(0.01);
      }
      expect(Number.isFinite(show.to)).toBe(true);
    }
  });
  it("draws the scrimmage line, the line to gain and eleven men on the right yards", () => {
    const html = renderToString(createElement(PlayArt, { plan: planOf(OFF_CATALOG[0]), on: { los: 38, toGo: 6 }, label: true }));
    expect(html.match(/data-man=/g)).toHaveLength(11);
    expect(html).toContain('data-line="scrimmage"');
    expect(html).toMatch(/y1="-6" y2="-6"[^>]*data-line="gain"/);
    expect(html).toContain(">40<");
    expect(renderToString(createElement(PlayArt, { plan: planOf(OFF_CATALOG[0]), on: { los: 96, toGo: 4 } }))).not.toContain('data-line="gain"');
  });
  it("draws zones, man lines and rushers for every defense", () => {
    for (const d of DEF_CATALOG) {
      const plan = defPlanOf(d);
      const html = renderToString(createElement(PlayArt, { plan: buildPlan(OFF_CATALOG[10].call), def: plan }));
      const n = (k: string) => plan.players.filter((p) => p.job.do === k).length;
      expect((html.match(/data-zone=/g) ?? []).length, d.id).toBe(n("zone"));
      expect((html.match(/data-rush=/g) ?? []).length, d.id).toBe(n("rush"));
      expect((html.match(/data-cover=/g) ?? []).length, d.id).toBe(n("man") + n("spy"));
      expect(defText(plan)).toMatch(/rush/);
    }
  });
  it("describes every play in a sentence", () => {
    for (const p of ALL) expect(planText(planOf(p)), p.id).toMatch(/^[A-Z][^A-Z]{12,}\.$/);
  });
});

describe("trick plays", () => {
  it("are in the catalogue with a legal plan, tags and a setup, and the picker's own tab", () => {
    expect(TRICK_CATALOG.length).toBeGreaterThanOrEqual(16);
    for (const p of TRICK_CATALOG) {
      expect(validateOffensivePlay(p.call), p.id).toEqual([]);
      expect(p.group).toBe("Trick");
      expect(p.trick!.setup.length).toBeGreaterThan(5);
      expect(buildPlan(p.call)).toBe(p.call.plan);
    }
    expect(sectionsFor("trick", getOffensivePlays({}), [], [])[0].plays).toHaveLength(TRICK_CATALOG.length);
    expect(validateOffensivePlay({ ...TRICK_CATALOG[0].call, plan: { ...TRICK_CATALOG[0].call.plan!, reads: [2] } }).some((i) => i.field === "plan")).toBe(true);
  });
  it("run through the quick engine by their type", () => {
    const L = generateLeague(42);
    TRICK_CATALOG.forEach((p, i) => {
      const g = createGame({ home: L.teams[3], away: L.teams[4], players: L.players, seed: 900 + i });
      for (let k = 0; k < 50 && nextDecision(g).kind !== "play"; k++) step(g);
      const rec = runPlay(g, { id: p.id, name: p.name, call: offCallFor(p) });
      expect(rec?.spec.playName, p.id).toBe(p.name);
    });
  });
  it("are never called by the ordinary coordinator", () => {
    const r = mulberry32(5);
    const ids = new Set(TRICK_CATALOG.map((t) => t.call.concept));
    for (let i = 0; i < 2000; i++) expect(ids.has(aiOffCall(r, { ...sit, scoreDiff: 0, ballOn: 10 + (i % 85) }, { passRatio: 55, aggression: 90, blitz: 40, tempo: 50, twoPoint: "Situational" }, "Spread").concept)).toBe(false);
  });
  const runs: PastCall[] = Array.from({ length: 5 }, () => ({ type: "run", concept: "Outside Zone", yards: 6 }));
  it("wait for their setup", () => {
    const flea = TRICK_CATALOG.find((p) => p.id === "flea-flicker")!;
    expect(trickSetup(flea, [], sit).ready).toBe(false);
    expect(trickSetup(flea, runs.map((x) => ({ ...x, yards: 1 })), sit).ready).toBe(false);
    expect(trickSetup(flea, runs, sit).ready).toBe(true);
    expect(trickSetup(flea, [...runs, { type: "playaction", concept: "Flea Flicker", id: "flea-flicker", yards: 30 }], sit).ready).toBe(false);
    const punt = TRICK_CATALOG.find((p) => p.id === "fake-punt")!;
    expect(trickSetup(punt, runs, sit).ready).toBe(false);
    expect(trickSetup(punt, runs, { ...sit, down: 4, dist: 2 }).ready).toBe(true);
  });
  it("are called by the AI only when ready, never twice, and three times at most", () => {
    const quiet = mulberry32(1);
    const early: PastCall[] = [{ type: "medium", concept: "Dig", yards: 3 }];
    for (let i = 0; i < 3000; i++) {
      const c = aiTrick(quiet, sit, early);
      if (c) expect(["jet-sweep"]).toContain(c.playId);
    }
    for (let seed = 1; seed <= 25; seed++) {
      const r = mulberry32(seed);
      const past = [...runs];
      const got: string[] = [];
      for (let i = 0; i < 400; i++) {
        const s = { ...sit, down: 1 + (i % 4), dist: 1 + (i % 11) };
        const c = aiTrick(r, s, past, 100);
        if (!c) { past.push({ type: i % 2 ? "run" : "short", concept: i % 2 ? "Toss" : "Mesh", yards: 6 }); continue; }
        const def = TRICK_CATALOG.find((t) => t.id === c.playId)!;
        expect(trickSetup(def, past, s).ready).toBe(true);
        expect(checkPlan(c.plan!)).toEqual([]);
        expect(c.plan!.side).toBe(c.side);
        got.push(c.playId!);
        past.push({ type: c.type, concept: c.concept, id: c.playId, yards: 5 });
      }
      expect(got.length).toBeLessThanOrEqual(MAX_TRICKS);
      expect(new Set(got).size).toBe(got.length);
    }
  });
});

describe("the picker", () => {
  it("lays every tab out in rows of three and reaches every card with the arrows", () => {
    const plays = getOffensivePlays({});
    for (const [tab] of tabsFor("offense")) {
      if (tab === "suggested" || tab === "mine") continue;
      const sections = sectionsFor(tab, plays, plays.slice(0, 5).map((p) => p.id), plays.slice(0, 7).map((p) => p.id));
      const rows = rowsOf(sections);
      const total = sections.reduce((n, s) => n + s.plays.length, 0);
      expect(rows.every((r) => r.plays.length >= 1 && r.plays.length <= 3)).toBe(true);
      const seen = new Set<number>();
      for (let i = 0, k = 0; k < total; k++) { seen.add(i); i = move(rows, i, "right"); }
      expect(seen.size, tab).toBe(total);
      // Down then up comes back to the same row.
      if (rows.length > 1) expect(move(rows, move(rows, 0, "down"), "up")).toBe(0);
      expect(move(rows, 0, "left")).toBe(0);
      expect(move(rows, total - 1, "right")).toBe(total - 1);
      expect(move(rows, total - 1, "down")).toBe(total - 1);
    }
    for (const tab of ["formation", "concept", "type", "player", "personnel"] as const) expect(sectionsFor(tab, plays, [], []).reduce((n, s) => n + s.plays.length, 0), tab).toBe(plays.length);
  });
  it("shows an estimate only when the coordinator gave one", () => {
    const plays = getOffensivePlays({});
    const plain = renderToString(createElement(PlayPicker, { ...base, unit: "offense", plays }));
    expect(plain).not.toContain("%");
    const p = plays[3];
    const html = renderToString(createElement(PlayPicker, { ...base, unit: "offense", plays, suggestions: [{ id: p.id, name: p.name, call: p.call, score: 2, success: 0.473, why: "Their ends are crashing." }], counts: { [p.id]: { n: 3, yards: 14 } }, previous: { off: { name: "Dig" }, def: { name: "Cover 2 Zone" }, result: "Gain of 8." }, abilityHint: () => ({ bad: { text: "Mills jumps outside runs" } }) })).replace(/<!-- -->/g, "");
    for (const t of ["47%", "Their ends are crashing.", "4.7", "Previous play", "Cover 2 Zone", "Gain of 8.", "Mills jumps outside runs"]) expect(html).toContain(t);
  });
  it("names every card for a screen reader", () => {
    const html = renderToString(createElement(PlayPicker, { ...base, unit: "offense", plays: getOffensivePlays({}) }));
    const cards = html.match(/<button[^>]*class="gp-card-btn"[^>]*>/g)!;
    expect(cards.length).toBeGreaterThanOrEqual(3);
    for (const c of cards) { expect(c).toMatch(/aria-label="[^"]+, (run|pass), [^"]+"/); expect(c).toContain("aria-describedby"); }
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    // One card is in the tab order; the arrows do the rest.
    expect(cards.filter((c) => c.includes('tabindex="0"'))).toHaveLength(1);
  });
  it("flips a call, plan and all", () => {
    for (const p of ALL) {
      const f = flippedPlay(p);
      const plan = buildPlan(f.call);
      expect(checkPlan(plan), p.id).toEqual([]);
      const a = planOf(p, true).players.map((m) => m.at.x);
      plan.players.forEach((m, i) => expect(m.at.x, p.id).toBeCloseTo(a[i]));
      if (p.call.plan) expect(plan).toEqual(flip(p.call.plan));
    }
  });
  it("uses the same cards for a decision", () => {
    const html = renderToString(createElement(PlayPicker, { ...base, unit: "offense", plays: [], decision: { kind: "fourth", title: "Fourth and 2", onChoose: none, options: [{ id: "go", name: "Go for it", text: "Need 2.", art: { kind: "play", plan: planOf(OFF_CATALOG[0]) } }, { id: "punt", name: "Punt", text: "Flip the field.", art: { kind: "kick", from: 45, to: 88 } }, { id: "fg", name: "Field goal", text: "Too far.", art: { kind: "kick", from: 38, to: 110, goal: true }, disabled: true }] } }));
    for (const t of ["Fourth and 2", 'data-option="go"', 'data-option="punt"', 'data-key="3"', "disabled"]) expect(html).toContain(t);
    expect(html).not.toContain("tablist");
  });
});

describe("finding a play in the book", () => {
  it("keeps play type and formation one press away, with every built-in play under a heading", () => {
    for (const unit of ["offense", "defense"] as const) for (const t of ["type", "formation"] as const) { expect(DIRECT[unit]).toContain(t); expect(tabsFor(unit).some(([x]) => x === t)).toBe(true); }
    const book = [...OFF_CATALOG];
    for (const t of ["type", "formation"] as const) expect(new Set(sectionsFor(t, book, [], []).flatMap((s) => s.plays.map((p) => p.id))).size).toBe(book.length);
  });
});
