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
  const { line: _l, kick: _k, ...rule } = FOULS[name];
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
    expect(o.declined).toMatchObject({ name: "Offensive holding", on: "off" });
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
    // The points stand, and the yards wait for the kickoff.
    expect(b.o.penalty).toMatchObject({ later: true, yards: 15 });
    expect(b.g.kickShift).toBe(15);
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

/** A kick that went the way it is told to, with a flag on it. */
function kicked(kind: "punt" | "kickoff" | "fg", name: FoulName, facts: Partial<Played["result"]["facts"]>, kick: Record<string, unknown> = {}, sit: Partial<GameState> = {}, more: { spotFoul?: number } = {}) {
  const g = createGame({ home: L.teams[3], away: L.teams[4], players: L.players, seed: 5 });
  if (kind !== "kickoff") {
    while (g.phase !== "play") step(g);
    Object.assign(g, { down: 4, dist: 8, ballOn: 40, clock: 600 });
  }
  Object.assign(g, sit);
  const { line: _l, kick: _k, ...rule } = FOULS[name];
  const by = /kicker|block/i.test(name) || more.spotFoul !== undefined && name === "Offensive holding" ? 14 : 4;
  const on = by < 11 ? "off" : "def";
  const poss = g.poss;
  const before = seenLive(g);
  const pens = [g.team[0].penalties, g.team[1].penalties];
  const forced = { ...film.result, facts: { ...film.result.facts, seconds: 8, end: "tackle", carrier: 11, spot: 70, kick: { yards: 45, land: 85, good: null, blocked: -1, fair: false, touchback: false, returner: 11, muffed: false, downed: false, ...kick }, ...facts, flags: [{ name, by, ...rule, on, ...more }] } };
  const rec = step(g, { fourth: kind === "fg" ? "fg" : "punt", onside: false, forced } as never)!;
  return { g, rec, o: rec.spec.outcome, poss, before, fined: [g.team[0].penalties - pens[0], g.team[1].penalties - pens[1]] };
}

describe("flags on kicks", () => {
  it("roughing the kicker gives the ball back with a first down, and says only that", () => {
    const { g, o, rec, poss, before } = kicked("punt", "Roughing the kicker", {});
    expect(o).toMatchObject({ kind: "penalty", penalty: { yards: 15 } });
    expect([g.poss, g.down, g.ballOn]).toEqual([poss, 1, 55]);
    expect(g.stats[rec.spec.offPlayers[0].id]?.punts ?? 0).toBe(0);
    const at = seenAtSnap(before, rec);
    expect(eventsFor(rec, at, seenAfter(at, rec), snapView(g)).map((e) => e.kind)).toEqual(["flag"]);
  });
  it("running into him only matters when five yards is enough", () => {
    expect(kicked("punt", "Running into the kicker", {}).o.declined).toBeTruthy();
    const { g, poss } = kicked("punt", "Running into the kicker", {}, {}, { dist: 4 });
    expect([g.poss, g.down, g.ballOn]).toEqual([poss, 1, 45]);
  });
  it("a block in the back costs ten from the spot, and brings back a touchdown", () => {
    // Caught at his own 15, blocked in the back at his own 25, down at his own 30.
    const a = kicked("punt", "Illegal block in the back", {}, {}, {}, { spotFoul: 35 });
    expect(a.g.poss).not.toBe(a.poss);
    expect(a.g.ballOn).toBe(15);
    expect(a.o).toMatchObject({ kind: "punt", returnYards: 10, penalty: { on: "def", yards: 10 } });
    const b = kicked("kickoff", "Illegal block in the back", { end: "touchdown", spot: 0 }, { land: 95 }, {}, { spotFoul: 25 });
    expect(b.o.touchdown).toBeUndefined();
    expect(b.g.phase).toBe("play");
    expect(b.g.ballOn).toBe(30);
    expect(b.rec.text).not.toMatch(/TOUCHDOWN/);
    expect(b.g.score).toEqual([0, 0]);
    expect(b.fined[b.g.poss]).toBe(1);
  });
  it("interference with the catch and a grabbed facemask add fifteen", () => {
    expect(kicked("punt", "Kick catch interference", { spot: 85 }, { fair: true }, {}, { spotFoul: 45 }).g.ballOn).toBe(30);
    const { g, o, rec, before } = kicked("kickoff", "Facemask", {}, { land: 95 });
    expect(g.ballOn).toBe(45);
    expect(o.returnYards).toBe(25);
    const at = seenAtSnap(before, rec);
    expect(eventsFor(rec, at, seenAfter(at, rec), snapView(g)).find((e) => e.kind === "flag")!.detail).toMatch(/^15 yards from the spot\. .* ball at /);
  });
  it("a kickoff out of bounds is spotted at the 40", () => {
    expect(kicked("kickoff", "Kickoff out of bounds", { end: "out", carrier: -1, spot: 92 }, { returner: -1, land: 92 }).g.ballOn).toBe(40);
  });
  it("a made field goal stands, a miss gets another chance", () => {
    const a = kicked("fg", "Roughing the kicker", {}, { good: true }, { ballOn: 75 });
    expect(a.g.score[a.poss]).toBe(3);
    expect(a.o.declined).toBeTruthy();
    const b = kicked("fg", "Roughing the kicker", {}, { good: false, miss: "left" }, { ballOn: 70 });
    expect([b.g.poss, b.g.down, b.g.ballOn]).toEqual([b.poss, 1, 85]);
  });
  it("happen in games nobody watches too, and never when penalties are off", () => {
    const count = (penalties: boolean) => {
      let n = 0;
      for (let i = 0; i < 40; i++) {
        const g = createGame({ home: L.teams[i % 32], away: L.teams[(i + 7) % 32], players: L.players, seed: 300 + i });
        g.rules = { ...g.rules, penalties };
        for (let k = 0; k < 400 && g.phase !== "final"; k++) { const r = step(g); if (r?.spec.special && r.spec.outcome.penalty) n++; }
        expect(g.phase).toBe("final");
      }
      return n / 40;
    };
    expect(count(true)).toBeGreaterThan(0.3);
    expect(count(true)).toBeLessThan(1.8);
    expect(count(false)).toBe(0);
  }, 120_000);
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
