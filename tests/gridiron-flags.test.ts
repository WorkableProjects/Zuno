import { beforeAll, describe, expect, it } from "vitest";
import { createGame, runPlay as runSnap, step, type GameState } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { OFF_CATALOG, DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { eventItem, eventsFor, injuryEvents } from "../src/games/gridiron/broadcast/bugEvents";
import { seenAfter, seenAtSnap, seenLive } from "../src/games/gridiron/broadcast/bugState";
import { snapView } from "../src/games/gridiron/broadcast/view";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { buildPlan } from "../src/games/gridiron/sim/plan/build";
import { runPlay, type Played } from "../src/games/gridiron/sim/play/run";
import { FOULS, type FoulName } from "../src/games/gridiron/sim/rules/fouls";
import type { PlayOutcome } from "../src/games/gridiron/gmTypes";
import { jolt, snap } from "./gridironSim";

let J: JoltModule;
let film: Played;
const dig = OFF_CATALOG.find((p) => p.id === "dig")!;
const def = DEF_CATALOG.find((p) => p.id === "nickel-cover-3")!;
beforeAll(async () => {
  J = await jolt();
  film = runPlay(J, snap(buildPlan({ ...dig.call, side: 1 }), def.call, 3), 0.2);
});

const L = generateLeague(42);
/** A snap from the 40 that ended the way it is told to, with a flag on it. */
function flagged(name: FoulName, outcome: PlayOutcome, sit: Partial<GameState> = {}, more: { spotFoul?: number } = {}, rules: Partial<GameState["rules"]> = {}) {
  const g = createGame({ home: L.teams[3], away: L.teams[4], players: L.players, seed: 5 });
  while (g.phase !== "play") step(g);
  Object.assign(g, { down: 1, dist: 10, ballOn: 40, clock: 600, ...sit });
  g.rules = { ...g.rules, ...rules };
  const { line: _l, ...rule } = FOULS[name];
  const poss = g.poss;
  const before = seenLive(g);
  const forced = { ...film.result, outcome, alt: null, check: null, ruling: null, seconds: 5, outOfBounds: false, facts: { ...film.result.facts, flags: [{ name, by: 3, ...rule, ...more }] } };
  const rec = runSnap(g, { id: dig.id, name: dig.name, call: dig.call }, { def: def.call, fourth: "go", forced } as never)!;
  return { g, rec, o: rec.spec.outcome, poss, before };
}
const gain = (yards: number): PlayOutcome => ({ kind: "complete", yards, airYards: yards, targetIdx: 7, tacklerIdx: 6 });

describe("flags thrown during the play", () => {
  it("holding wipes out the gain and costs ten", () => {
    const { g, o } = flagged("Offensive holding", gain(12));
    expect(o).toMatchObject({ kind: "penalty", penalty: { name: "Offensive holding", on: "off", yards: -10 } });
    expect([g.down, g.dist, g.ballOn]).toEqual([1, 20, 30]);
  });
  it("is declined when the other side likes the play better, and says so", () => {
    const { g, o, rec } = flagged("Offensive holding", { kind: "incomplete", yards: 0, targetIdx: 7 });
    expect(o.kind).toBe("incomplete");
    expect(o.declined).toEqual({ name: "Offensive holding", on: "off" });
    expect(g.down).toBe(2);
    const at = seenAtSnap(seenLive(g), rec);
    expect(eventsFor(rec, at, seenAfter(at, rec), snapView(g)).find((e) => e.kind === "flag")).toMatchObject({ title: "Flag declined" });
  });
  it("pass interference goes to the spot with a first down", () => {
    const { g, o } = flagged("Defensive pass interference", { kind: "incomplete", yards: 0, targetIdx: 7 }, { down: 3 }, { spotFoul: 27 });
    expect(o.penalty).toMatchObject({ yards: 27, autoFirst: true });
    expect([g.down, g.dist, g.ballOn]).toEqual([1, 10, 67]);
  });
  it("roughing the passer is added to the end of a completion", () => {
    const { g, o, rec, before } = flagged("Roughing the passer", gain(8));
    expect(o).toMatchObject({ kind: "complete", yards: 8, firstDown: true, penalty: { after: true, yards: 15 } });
    expect([g.down, g.dist, g.ballOn]).toEqual([1, 10, 63]);
    expect(rec.after).toMatchObject({ down: 1, ballOn: 63 });
    expect(g.stats[rec.spec.offPlayers[0].id].pYds).toBe(8);
    const at = seenAtSnap(before, rec);
    const flag = eventsFor(rec, at, seenAfter(at, rec), snapView(g)).find((e) => e.kind === "flag")!;
    expect(flag).toMatchObject({ title: "Flag on the play", size: "takeover", detail: "15 yards added to the play, first down. Now 1st & 10" });
    expect(eventItem(flag, 4).ms).toBeGreaterThanOrEqual(3000);
  });
  it("roughing on an interception gives the ball back, but not on a touchdown", () => {
    const a = flagged("Roughing the passer", { kind: "interception", yards: 0, airYards: 12, targetIdx: 7, defenderIdx: 7, returnYards: 4 });
    expect(a.g.poss).toBe(a.poss);
    expect(a.g.ballOn).toBe(55);
    const b = flagged("Roughing the passer", { ...gain(60), touchdown: true });
    expect(b.g.phase).toBe("pat");
    expect(b.o.declined).toBeTruthy();
  });
  it("a personal foul keeps the drive alive on fourth down", () => {
    const { g, poss } = flagged("Facemask", gain(2), { down: 4, dist: 8 });
    expect(g.poss).toBe(poss);
    expect([g.down, g.ballOn]).toEqual([1, 55]);
  });
  it("grounding costs the down as well", () => {
    const { g } = flagged("Intentional grounding", { kind: "incomplete", yards: 0 }, { down: 2 });
    expect([g.down, g.dist, g.ballOn]).toEqual([3, 20, 30]);
  });
  it("half the distance near the goal line, both ways", () => {
    expect(flagged("Facemask", gain(4), { ballOn: 88 }).g.ballOn).toBe(96);
    expect(flagged("Offensive holding", gain(12), { ballOn: 8 }).g.ballOn).toBe(4);
  });
  it("a league without the rule never calls it", () => {
    expect(flagged("Illegal contact", { kind: "incomplete", yards: 0, targetIdx: 7 }, {}, {}, { holding: false }).o.penalty).toBeUndefined();
    expect(flagged("Facemask", gain(5), {}, {}, { penalties: false }).o.penalty).toBeUndefined();
  });
  it("the same snap always gets the same flags", () => {
    const again = runPlay(J, snap(buildPlan({ ...dig.call, side: 1 }), def.call, 3), 0.2);
    expect(again.result.facts.flags).toEqual(film.result.facts.flags);
  });
});

describe("injuries", () => {
  it("name the man, the injury and how long he is out", () => {
    const g = createGame({ home: L.teams[3], away: L.teams[4], players: L.players, seed: 5 });
    const p = Object.values(L.players).find((x) => x.teamId === L.teams[4].id)!;
    const [e] = injuryEvents([{ playerId: p.id, name: "Ankle sprain", weeks: 2 }], snapView(g));
    expect(e).toMatchObject({ kind: "injury", size: "takeover", side: 1, title: "Injury on the play", detail: "Out today. Expected back in 2 weeks" });
    expect(e.how).toContain(`${p.first} ${p.last}: ankle sprain`);
    expect(eventItem(e, 4).ms).toBeGreaterThanOrEqual(3000);
  });
});
