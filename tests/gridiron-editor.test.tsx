import { beforeAll, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MAX_CUSTOM_PLAYS as FILE_LIMIT, sanitizeCustomPlays } from "../src/game-files/schema/gridiron";
import {
  MAX_CUSTOM_PLAYS, createCustomPlay, customToDefDef, customToOffDef, draftFromBuiltIn, draftFromCustom, exportCustomPlaysJson, fitNamed, namedOf, serializeCustomPlays, importCustomPlaysJson, newCustomPlayDraft, parseCustomPlays, planFromFields, updateCustomPlay,
  type CustomDefPlay, type CustomOffPlay, type CustomPlay,
} from "../src/games/gridiron/gmCustomPlays";
import { averageMatchup, expected } from "../src/games/gridiron/sim/fast/model";
import { DEF_CATALOG, OFF_CATALOG, TRICK_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { createGame, nextDecision, runPlay as runSnap, step } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { snapInput } from "../src/games/gridiron/gmSnap";
import { MOTION_NAMES, addExchange, addFake, addLateral, addPoint, adviceFor, blockJob, endWith, giveRoutes, holderOf, moveDef, moveMan, ptsOf, reform, removeExchange, repair, setDefJob, setExchange, setJob, setMotion, setPts, setReads, setRoute, setSnap } from "../src/games/gridiron/plays/editPlan";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { readPlan } from "../src/games/gridiron/plays/planData";
import { inputFor, judge, report, seedOf, squadOf, type TestRun } from "../src/games/gridiron/plays/testPlay";
import { PlayEditor } from "../src/games/gridiron/plays/PlayEditor";
import { buildDefense, buildPlan, checkDefense, checkPlan, fitDefense, flip, flipDefense, readOptions } from "../src/games/gridiron/sim/plan/build";
import type { PlayPlan } from "../src/games/gridiron/sim/plan/types";
import { loadJolt } from "../src/games/gridiron/sim/physics/load";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { runPlay } from "../src/games/gridiron/sim/play/run";

const start = (id: string) => planOf([...OFF_CATALOG, ...TRICK_CATALOG].find((p) => p.id === id)!);
const make = (d: Parameters<typeof createCustomPlay>[1], list: CustomPlay[] = []) => {
  const r = createCustomPlay(list, d);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r;
};
/** What the coach does: hand it off, toss it back, throw. */
const fleaFlicker = () => addExchange(start("inside-zone"), 0);

let J: JoltModule;
beforeAll(async () => { J = await loadJolt(); });

describe("drawing a play", () => {
  it("turns a run into a flea flicker with one tap", () => {
    const p = fleaFlicker();
    expect(p.exchanges.map((e) => [e.kind, e.from, e.to])).toEqual([["handoff", 0, 6], ["pitch", 6, 0]]);
    expect(p.passer).toBe(0);
    expect(p.kind).toBe("trick");
    expect(p.reads.length).toBeGreaterThan(1);
    expect(adviceFor(p)).toEqual([]);
  });
  it("keeps every start legal through exchanges, fakes, endings, flips and formations", () => {
    for (const id of [...OFF_CATALOG, ...TRICK_CATALOG].map((p) => p.id)) {
      const base = start(id);
      const tries: PlayPlan[] = [endWith(base, "throw"), endWith(base, "run"), giveRoutes(base), reform(base, "Shotgun", "11"), reform(base, "Singleback", "12"), flip(base)];
      for (const to of [6, 7, 9]) tries.push(addExchange(base, to), addFake(base, to));
      for (const p of tries) {
        const bad = checkPlan(p).filter((i) => !["covered", "line", "undercenter", "far"].includes(i.code!));
        expect(bad, id).toEqual([]);
        expect(readPlan(JSON.parse(JSON.stringify(p))), id).not.toBeNull();
      }
    }
  });
  it("offers a repair that works for each broken rule", () => {
    const gun = start("dig");
    const broken: PlayPlan[] = [
      moveMan(gun, 7, { x: -15.5, y: -4 }),
      { ...gun, players: gun.players.map((p, i) => (i === 9 ? { ...p, at: { x: 8.5, y: 0.5 } } : p)) },
      { ...gun, reads: [2, 7] }, { ...gun, reads: [] }, { ...gun, reads: [0, 7] }, { ...gun, passer: 6 },
      { ...gun, players: gun.players.map((p, i) => (i === 7 || i === 9 ? { ...p, motion: { kind: "short" as const, path: [{ x: p.at.x * 0.7, y: -1.9 }], live: true } } : p)) },
      { ...gun, players: gun.players.map((p, i) => (i === 9 ? { ...p, motion: { kind: "short" as const, path: [{ x: 5, y: -0.9 }], live: true } } : p)) },
      { ...gun, exchanges: [{ kind: "handoff", from: 7, to: 6, at: 0.5 }] },
      { ...start("curl-flat"), reads: [0, 7], passer: 6, exchanges: [{ kind: "handoff", from: 0, to: 6, at: 0.5 }] },
    ];
    broken.forEach((b, n) => {
      let p = b;
      expect(checkPlan(p).length, `case ${n}`).toBeGreaterThan(0);
      for (let k = 0; k < 6 && checkPlan(p).length; k++) {
        const fix = checkPlan(p).map((i) => repair(p, i)).find(Boolean);
        expect(fix, `case ${n}: ${checkPlan(p)[0].message}`).toBeTruthy();
        p = fix!.plan;
      }
      expect(checkPlan(p), `case ${n}`).toEqual([]);
    });
  });
  it("draws routes, points, blocks, motion, laterals and reads", () => {
    let p = start("dig");
    p = setRoute(p, 7, "corner");
    const n = ptsOf(p.players[7]).length;
    p = addPoint(p, 7, { x: -20, y: 30 });
    expect(ptsOf(p.players[7])).toHaveLength(n + 1);
    p = setPts(p, 7, [{ x: 99, y: 99 }]);
    expect(ptsOf(p.players[7])).toEqual([{ x: 25, y: 40 }]);
    // Moving a man takes his route along.
    const before = ptsOf(p.players[9])[0].x;
    p = moveMan(p, 9, { x: p.players[9].at.x - 2, y: -1.7 });
    expect(ptsOf(p.players[9])[0].x).toBeCloseTo(before - 2);
    p = setJob(p, 8, blockJob(p, 8, "stalk"));
    expect(p.reads).not.toContain(8);
    p = setReads(p, [8, 7]);
    expect(p.players[8].job.do).toBe("route");
    p = addLateral(p, 6);
    expect(p.exchanges.at(-1)).toMatchObject({ kind: "lateral", from: 8, to: 6, afterCatch: true });
    for (const [k] of MOTION_NAMES) {
      const m = setMotion(start("dig"), 9, k);
      expect(checkPlan(m).filter((i) => i.code === "live" || i.code === "forward"), k).toEqual([]);
      const [was, now] = [ptsOf(start("dig").players[9]), ptsOf(setMotion(m, 9, null).players[9])];
      now.forEach((q, i) => { expect(q.x, k).toBeCloseTo(was[i].x, 0); expect(q.y, k).toBeCloseTo(was[i].y, 0); });
    }
    expect(setExchange(fleaFlicker(), 1, { at: 9 }).exchanges[1].at).toBe(4);
    expect(removeExchange(fleaFlicker(), 1).exchanges).toHaveLength(1);
    expect(holderOf(removeExchange(fleaFlicker(), 0))).toBe(0);
    expect(checkPlan(setSnap(start("dig"), 6)).filter((i) => i.code !== "line")).toEqual([]);
  });
  it("picks the branch of an option route from the coverage", () => {
    const base = start("dig");
    const plan: PlayPlan = { ...base, players: base.players.map((p, i) => (i === 7 && p.job.do === "route" ? { ...p, job: { ...p.job, vs: { man: [{ x: -9, y: 6 }], zone: [{ x: -15, y: 11 }] } } } : p)) };
    const man = inputFor({ plan, def: DEF_CATALOG.find((d) => d.id === "cover-1-man")!.call, mine: "offense" }, 3).plan.players[7].job;
    const zone = inputFor({ plan, def: DEF_CATALOG.find((d) => d.id === "nickel-cover-3")!.call, mine: "offense" }, 3).plan.players[7].job;
    expect(man).toMatchObject({ pts: [{ x: -9, y: 6 }] });
    expect(zone).toMatchObject({ pts: [{ x: -15, y: 11 }] });
    expect((flip(flip(plan)).players[7].job as { vs: unknown }).vs).toEqual({ man: [{ x: -9, y: 6 }], zone: [{ x: -15, y: 11 }] });
    expect(readOptions(base, inputFor({ plan: base, def: DEF_CATALOG[0].call, mine: "offense" }, 1).def)).toBe(base);
  });
});

describe("a drawn defense", () => {
  const drawn = () => make({ ...newCustomPlayDraft("defense"), name: "Drawn D" }).play as CustomDefPlay;
  it("is legal, repairs itself and follows the receivers it covers", () => {
    const p = drawn();
    const off = buildPlan(OFF_CATALOG.find((x) => x.id === "dig")!.call);
    expect(checkDefense(p.plan, off)).toEqual([]);
    expect(checkDefense({ ...p.plan, players: p.plan.players.map((x) => ({ ...x, at: { x: x.at.x, y: 0 } })) })).toHaveLength(11);
    const cb = p.plan.players.findIndex((x) => x.role === "CB");
    const man = setDefJob(p.plan, cb, "man", off);
    const on = (man.players[cb].job as { on: number }).on;
    const wider: PlayPlan = { ...off, players: off.players.map((x, i) => (i === on ? { ...x, at: { x: x.at.x + 3, y: x.at.y } } : x)) };
    const roles = ["DL", "DL", "DL", "EDGE", "LB", "LB", "CB", "CB", "NB", "FS", "SS"];
    const a = fitDefense(man, off, roles).players.find((x) => x.job.do === "man")!;
    const b = fitDefense(man, wider, roles).players.find((x) => x.job.do === "man")!;
    expect(b.at.x - a.at.x).toBeCloseTo(3);
    expect(fitDefense(man, flip(off), roles).players).toHaveLength(11);
    expect(flipDefense(flipDefense(man))).toEqual(man);
    expect(moveDef(man, 0, { x: 0, y: -4 }).players[0].at.y).toBeGreaterThan(0.4);
  });
  it("is what the engine lines up", () => {
    const p = drawn();
    const call = customToDefDef(p).call;
    const got = buildDefense(call, planOf(OFF_CATALOG[10]), ["DL", "DL", "DL", "DL", "LB", "LB", "CB", "CB", "NB", "FS", "SS"], () => 0.9);
    expect(got.players.map((x) => x.job)).toEqual(p.plan.players.map((x) => x.job));
  });
});

describe("keeping plays", () => {
  it("stores the plan itself and hands exactly that to the engine", () => {
    const plan = fleaFlicker();
    const { play } = make({ ...newCustomPlayDraft("offense"), name: "Lucky Flicker", plan });
    const p = play as CustomOffPlay;
    expect(p.plan.players).toEqual(readPlan(plan)!.players);
    const call = customToOffDef(p).call;
    expect(buildPlan(call).players).toEqual(p.plan.players);
    expect(customToOffDef(p).group).toBe("Trick");
    const back = importCustomPlaysJson(exportCustomPlaysJson([p]));
    expect((back.merged[0] as CustomOffPlay).plan).toEqual(p.plan);
    expect((parseCustomPlays(JSON.parse(JSON.stringify([p]))).plays[0] as CustomOffPlay).plan).toEqual(p.plan);
    expect((sanitizeCustomPlays([p]).plays[0].plan as PlayPlan).players).toHaveLength(11);
    const upd = updateCustomPlay([p], p.id, { ...draftFromCustom(p), name: "Luckier" });
    expect(upd.ok && (upd.play as CustomOffPlay).plan.players).toEqual(p.plan.players);
  });
  it("turns away an illegal or damaged plan, but never loses the play around it", () => {
    const bad = { ...start("dig"), reads: [2] };
    expect(createCustomPlay([], { ...newCustomPlayDraft("offense"), name: "Bad", plan: bad }).ok).toBe(false);
    const p = make({ ...newCustomPlayDraft("offense"), name: "Fine" }).play;
    for (const plan of [bad, null, 5, { players: [] }, { ...p.plan, players: p.plan.players.slice(1) }]) {
      const rep = parseCustomPlays([{ ...p, plan }]);
      expect(rep.plays).toHaveLength(1);
      expect(checkPlan((rep.plays[0] as CustomOffPlay).plan)).toEqual([]);
      expect(rep.changed).toBe(true);
    }
    expect(sanitizeCustomPlays([{ ...p, plan: { players: "x".repeat(30000) } }]).plays).toHaveLength(0);
  });
  it("loads every play an older version could have saved, with a plan for each", () => {
    const old: Array<Record<string, unknown>> = [];
    for (const p of OFF_CATALOG.filter((x) => !x.like)) for (const side of [-1, 1]) old.push({ id: `custom-off-o${old.length}`, unit: "offense", name: `Old ${old.length}`, tagline: "", enabled: true, aiEligible: false, schema: 1, rev: 1, formation: p.call.formation, personnel: p.call.personnel, type: p.call.type, concept: p.call.concept, ...(p.call.gap ? { gap: p.call.gap } : {}), side });
    for (const d of DEF_CATALOG.filter((x) => !x.like)) old.push({ id: `custom-def-o${old.length}`, unit: "defense", name: `Old ${old.length}`, tagline: "", enabled: true, aiEligible: false, schema: 1, rev: 1, pkg: d.call.pkg, call: d.call.call, shell: d.call.shell });
    const rep = parseCustomPlays(old);
    expect(rep.dropped).toEqual([]);
    expect(rep.plays).toHaveLength(old.length);
    for (const p of rep.plays) expect(p.unit === "offense" ? checkPlan(p.plan) : checkDefense(p.plan), p.name).toEqual([]);
    expect(parseCustomPlays(JSON.parse(JSON.stringify(rep.plays))).changed).toBe(false);
  });
  it("upgrades drawn routes to the same shape from the new spots", () => {
    const at = { formation: "Shotgun", personnel: "11", type: "medium", concept: "Dig" } as const;
    const routes = [[{ x: -22, y: 12 }, { x: -10, y: 13 }], null, [{ x: 9, y: 5 }]];
    for (const side of [1, -1] as const) {
      const plan = planFromFields({ ...at, side, routes });
      const me = plan.players[7];
      const pts = ptsOf(me);
      expect(pts[0].x).toBeCloseTo(me.at.x);
      expect(pts[0].y).toBe(12);
      // Twelve yards toward the middle, whichever side he is on now.
      expect(Math.abs(me.at.x) - Math.abs(pts[1].x)).toBeCloseTo(12);
      expect(checkPlan(plan)).toEqual([]);
    }
  });
  it("has one limit, 200, in the game and in files", () => {
    expect(MAX_CUSTOM_PLAYS).toBe(200);
    expect(FILE_LIMIT).toBe(200);
    const many = Array.from({ length: 205 }, (_, i) => ({ id: `custom-def-n${i}`, unit: "defense", name: `Number ${i}`, pkg: "Nickel", call: "Zone", shell: "Cover 3" }));
    expect(parseCustomPlays(many).plays).toHaveLength(200);
    expect(sanitizeCustomPlays(many).plays).toHaveLength(200);
  });
  it("copies built-in and trick plays", () => {
    for (const p of [...OFF_CATALOG, ...TRICK_CATALOG, ...DEF_CATALOG]) expect(createCustomPlay([], draftFromBuiltIn(p.id)!).ok, p.id).toBe(true);
  });
});

describe("a drawn play in a real game", () => {
  it("reaches the physics with its own plan, on both sides of the ball", () => {
    const L = generateLeague(42);
    const g = createGame({ home: L.teams[3], away: L.teams[4], players: L.players, seed: 77 });
    for (let k = 0; k < 50 && nextDecision(g).kind !== "play"; k++) step(g);
    const off = customToOffDef(make({ ...newCustomPlayDraft("offense"), name: "Lucky Flicker", plan: fleaFlicker() }).play as CustomOffPlay);
    const def = customToDefDef(make({ ...newCustomPlayDraft("defense"), name: "Drawn D" }).play as CustomDefPlay);
    const rec = runSnap(g, { id: off.id, name: off.name, call: off.call }, { def: def.call })!;
    expect((rec.spec.off as typeof off.call).plan).toEqual(off.call.plan);
    expect((rec.spec.def as typeof def.call).plan).toEqual(def.call.plan);
    const made = snapInput(g, rec.spec, 1);
    expect(made?.plan?.id).toBe(off.id);
    expect(made?.plan?.exchanges).toEqual(off.call.plan!.exchanges);
    expect(made?.def?.players.filter((p) => p.job.do === "rush").length).toBe(def.call.plan!.players.filter((p) => p.job.do === "rush").length);
  });
});

describe("testing a play", () => {
  it("runs a flea flicker as drawn, new or shipped, with a real roster", () => {
    const career = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 });
    for (const plan of [fleaFlicker(), start("flea-flicker")]) {
      const runs: TestRun[] = [];
      let threw = 0;
      for (let n = 0; n < 6; n++) {
        const inp = inputFor({ plan, def: DEF_CATALOG.find((d) => d.id === "nickel-cover-3")!.call, mine: "offense", career }, seedOf(n));
        const { result, log } = runPlay(J, inp);
        const order = log.events.map((e) => e.kind).filter((k) => k === "handoff" || k === "pitch" || k === "throw");
        if (order.join() === "handoff,pitch,throw") threw++;
        runs.push({ seed: seedOf(n), ...judge(result.outcome, result.facts, plan) });
      }
      expect(threw, plan.name).toBeGreaterThanOrEqual(4);
      const r = report(runs);
      expect(r.n).toBe(6);
      expect(r.avg).toBeCloseTo(runs.reduce((a, x) => a + x.yards, 0) / 6);
      expect(r.worked + r.wrong.reduce((a, w) => a + w.n, 0)).toBe(6);
    }
  }, 120_000);
  it("warns about a pitch that leaves too early, and fixes it", () => {
    const early = setExchange(fleaFlicker(), 1, { at: 0.8 });
    const issue = adviceFor(early).find((i) => i.code === "early")!;
    expect(issue).toBeTruthy();
    expect(adviceFor(repair(early, issue)!.plan)).toEqual([]);
  });
  it("gives the same run for the same seed", () => {
    const s = { plan: start("mesh"), def: DEF_CATALOG[0].call, mine: "offense" as const };
    expect(inputFor(s, 9)).toEqual(inputFor(s, 9));
    expect(squadOf(["QB", "WR", "WR"])).toHaveLength(3);
  });
});

describe("the editor screen", () => {
  it("names every player, point, control and panel", () => {
    const html = renderToString(createElement(PlayEditor, { draft: { ...newCustomPlayDraft("offense"), plan: fleaFlicker() }, customs: [], onSave: () => {}, onCancel: () => {} })).replace(/<!-- -->/g, "");
    const handles = html.match(/<g data-handle=[^>]*>/g)!;
    expect(handles.length).toBeGreaterThanOrEqual(11);
    for (const h of handles) { expect(h).toMatch(/aria-label="[^"]{8,}"/); expect(h).toContain('role="button"'); expect(h).toContain('tabindex="0"'); }
    for (const t of ["Quarterback", "Give the ball to", "Legal play.", "Start from", "Undo", "Redo", "Flip", "Test it 20 times", "Throws", 'role="slider"', "Your coordinator may call it"]) expect(html).toContain(t);
    const d = renderToString(createElement(PlayEditor, { draft: newCustomPlayDraft("defense"), customs: [], onSave: () => {}, onCancel: () => {} }));
    for (const t of ["Defensive end", "Deep zone", "Spy", "Shows something else before the snap", "Sound call"]) expect(d).toContain(t);
  });
});

describe("custom copies of named defenses", () => {
  const named = (c: object) => { const o = namedOf(c); return Object.fromEntries(Object.entries(o)); };

  it("keep every name through a save, a reload and the quick simulation", () => {
    for (const d of DEF_CATALOG.filter((x) => x.like)) {
      const made = createCustomPlay([], draftFromBuiltIn(d.id)!);
      if (!made.ok) throw new Error(`${d.id}: ${JSON.stringify(made.errors)}`);
      const back = parseCustomPlays(JSON.parse(JSON.stringify(serializeCustomPlays(made.plays)))).plays[0] as CustomDefPlay;
      const call = customToDefDef(back).call;
      expect(named(call), d.id).toEqual(named(d.call));
      expect(expected(OFF_CATALOG[0].call, call, averageMatchup("11", call.pkg)).yards, d.id).toBe(expected(OFF_CATALOG[0].call, d.call, averageMatchup("11", call.pkg)).yards);
    }
  });

  it("leave older saves as they were and ignore values that are not real", () => {
    const old = { unit: "defense", id: "custom-def-old", name: "Old Call", pkg: "Nickel", call: "Zone", shell: "Cover 3", cover: "99", stunt: 4, spy: "yes" };
    const [p] = parseCustomPlays([old]).plays as CustomDefPlay[];
    expect(named(p)).toEqual({});
    expect(p).toMatchObject({ pkg: "Nickel", call: "Zone", shell: "Cover 3" });
  });

  it("drop a name the drawing no longer matches", () => {
    const d = DEF_CATALOG.find((x) => x.id === "cover-1-spy")!;
    const draft = draftFromBuiltIn(d.id)!;
    const plan = { ...draft.defPlan!, players: draft.defPlan!.players.map((p) => ({ ...p, job: p.job.do === "rush" ? p.job : { do: "zone" as const, at: { x: 0, y: 9 }, w: 9, h: 8 } })) };
    expect(fitNamed(plan, namedOf(d.call))).toEqual({});
  });
});
