import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
/** What a quarterback decides with the ball in his hands, and what the men around him do about it. */
import { describe, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { describePlay } from "../src/games/gridiron/gmPlayText";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { bestLane, escape, pocketStep, pumpBite, pumpChance, slideNow, type Escape, type Man, type Slide } from "../src/games/gridiron/sim/brain/pocket";
import { gritOf } from "../src/games/gridiron/gmGrit";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { auditLog, jolt, kick, snap } from "./gridironSim";

const man = (x: number, z: number, more: Partial<Man> = {}): Man => ({ x, z, vx: 0, vz: 0, speed: 8, held: false, ...more });
const play = (id: string) => planOf(OFF_CATALOG.find((p) => p.id === id)!);
const call = (id: string) => DEF_CATALOG.find((p) => p.id === id)!.call;

describe("in the pocket", () => {
  it("climbs away from the edge and slides away from the middle", () => {
    const edge = pocketStep([man(-0.3, 2, { vz: -4 })]);
    expect(edge.x).toBeGreaterThan(0);
    expect(edge.z).toBeLessThan(0);
    const middle = pocketStep([man(1.8, 0.4, { vx: -4 })]);
    expect(Math.abs(middle.z)).toBeGreaterThan(0.05);
    expect(pocketStep([])).toEqual({ x: 0, z: 0 });
    expect(pocketStep([man(9, 3)])).toEqual({ x: 0, z: 0 });
  });
  it("finds the open lane and values it by who can get there", () => {
    const right = bestLane(8, [man(5, -1), man(5, -4), man(9, -3)], 25, 25);
    expect(right.z).toBeGreaterThan(0);
    const walled = bestLane(8, [man(3, -4), man(3, 0), man(3, 4), man(2, -7), man(2, 7)], 25, 25);
    expect(walled.gain).toBeLessThan(right.gain);
    expect(bestLane(8, [man(6, 0, { blind: true, vx: 6 })], 25, 25).gain).toBeGreaterThan(bestLane(8, [man(6, 0)], 25, 25).gain);
  });
  const at = (more: Partial<Escape>): Escape => ({ lane: { x: 1, z: 0, gain: 14, time: 2 }, behind: 6, toMarker: 15, down: 1, gap: 2, late: 0.5, legs: 0.6, awr: 0.6, outside: 2, ...more });
  it("runs when there is grass, unless he is told to stay", () => {
    expect(escape(at({}))).toBe("run");
    expect(escape(at({ orders: { run: "stay" } }))).toBe("stay");
    expect(escape(at({ lane: { x: 1, z: 0, gain: 5, time: 1 } }))).toBe("stay");
    expect(escape(at({ lane: { x: 1, z: 0, gain: 9, time: 1 }, legs: 0.1, gap: 4, late: -0.5, awr: 0.9 }))).toBe("stay");
    expect(escape(at({ lane: { x: 1, z: 0, gain: 9, time: 1 }, legs: 0.1, gap: 4, late: -0.5, awr: 0.9, orders: { run: "go" } }))).toBe("run");
  });
  it("gets outside with his eyes up when the pocket is gone and the edge is clear", () => {
    expect(escape(at({ lane: { x: 1, z: 0, gain: 3, time: 1 }, outside: 8 }))).toBe("extend");
    expect(escape(at({ lane: { x: 1, z: 0, gain: 3, time: 1 }, outside: 8, legs: 0.05, awr: 0.1 }))).toBe("stay");
  });
  it("leaves sooner on a restless play, and never when told to stay", () => {
    const calm = { lane: { x: 1, z: 0, gain: 3, time: 1 }, outside: 8, gap: 3.3 };
    expect(escape(at(calm))).toBe("stay");
    expect(escape(at({ ...calm, restless: true }))).toBe("extend");
    expect(escape(at({ ...calm, restless: true, orders: { run: "stay" } }))).toBe("stay");
  });
  it("pumps only with time to do it", () => {
    const p = { gap: 5, sitting: 3, deep: true, spare: 1, awr: 0.7, wet: 0 };
    expect(pumpChance(p)).toBeGreaterThan(0);
    expect(pumpChance({ ...p, gap: 1.5 })).toBe(0);
    expect(pumpChance({ ...p, gap: 1.5, orders: { pump: true } })).toBe(0);
    expect(pumpChance({ ...p, orders: { pump: true } })).toBe(1);
    expect(pumpBite({ awr: 0.1, far: 3, rusher: false, man: false })).toBeGreaterThan(pumpBite({ awr: 0.9, far: 3, rusher: false, man: false }));
  });
  const run: Slide = { gap: 3, closing: 7, ahead: 2, toGoal: 40, toMarker: -2, down: 1, behind: false, protect: false, awr: 0.7, str: 0.4, speed: 7 };
  it("slides once he has the first down, and not a yard before he needs to", () => {
    expect(slideNow(run)).toBe(true);
    expect(slideNow({ ...run, gap: 9 })).toBe(false);
    expect(slideNow({ ...run, toMarker: 1.5 })).toBe(false);
    expect(slideNow({ ...run, toMarker: 5, down: 3 })).toBe(false);
    expect(slideNow({ ...run, toMarker: 5, down: 3, orders: { slide: "early" } })).toBe(true);
    expect(slideNow({ ...run, toGoal: 3 })).toBe(false);
    expect(slideNow({ ...run, orders: { slide: "fight" } })).toBe(false);
    expect(slideNow({ ...run, orders: { slide: "fight" }, protect: true })).toBe(true);
  });
  it("keeps running while it is open, and only then does it matter who he is", () => {
    for (const grit of [0.1, 0.5, 0.95]) expect(slideNow({ ...run, lane: 8, grit })).toBe(false);
    const hole = { ...run, lane: 2.4 };
    expect(slideNow({ ...hole, grit: 0.2 })).toBe(true);
    expect(slideNow({ ...hole, grit: 0.75 })).toBe(false);
    // One man left: a tough one takes him on. In a crowd only the toughest goes on.
    const shut = { ...run, lane: 0 };
    expect(slideNow({ ...shut, grit: 0.6 })).toBe(false);
    expect(slideNow({ ...shut, grit: 0.6, others: 1 })).toBe(true);
    expect(slideNow({ ...shut, grit: 0.95, others: 2 })).toBe(false);
    expect(slideNow({ ...shut, grit: 0.95, others: 3 })).toBe(true);
    // Nobody goes down for one yard, and nobody goes down with the man still far off.
    expect(slideNow({ ...shut, gained: 1 })).toBe(false);
    expect(slideNow({ ...shut, gap: 5.5 })).toBe(false);
  });
  it("knows a scrambler from a pocket passer", () => {
    const attrs = (spd: number, str: number) => ({ spd, str, bcv: 60 }) as never;
    const bull = gritOf({ archetype: "Scrambler", attrs: attrs(88, 72), persona: ["Fiery"] }, 238), statue = gritOf({ archetype: "Pocket Passer", attrs: attrs(62, 58), persona: ["Quiet"] }, 218);
    expect(bull).toBeGreaterThan(0.8);
    expect(statue).toBeLessThan(0.35);
    expect(gritOf({ archetype: "Scrambler", attrs: attrs(88, 72) }, 238, 1, 1)).toBeLessThan(gritOf({ archetype: "Scrambler", attrs: attrs(88, 72) }, 238));
  });
});

describe("on the field", () => {
  it("pumps when told to, and the ball never leaves his hand", async () => {
    const J = await jolt();
    let pumped = 0;
    for (let n = 0; n < 3; n++) {
      const { log, result } = runPlay(J, snap(play("hitch-seam"), call("nickel-cover-3"), 300 + n * 17, { qb: { pump: true } }));
      const e = log.events.find((x) => x.move === "pumpfake");
      expect(auditLog(log)).toEqual([]);
      if (!e) continue;
      pumped++;
      for (let f = Math.ceil(e.t * log.hz); f < (e.t + 0.35) * log.hz; f++) expect(log.holder[f]).toBe(0);
      expect(result.facts.pumps).toBe(1);
    }
    expect(pumped).toBeGreaterThan(0);
  }, 60_000);
  it("hands it off or keeps it from the same call", async () => {
    const J = await jolt();
    const read = new Set<string | null>();
    for (let n = 0; n < 8 && read.size < 2; n++) {
      const { result, log } = runPlay(J, snap(play("read-keep"), call(["nickel-cover-3", "a-gap-blitz", "cover-1-spy", "goal-line"][n % 4] ?? "nickel-cover-3"), 700 + n * 41));
      const { read: r, handoffTo } = result.facts;
      if (r) read.add(r);
      if (r) expect(handoffTo).toBe(r === "give" ? 6 : -1);
      expect(auditLog(log)).toEqual([]);
    }
    expect(read.size).toBe(2);
  }, 90_000);
  it("kicks with the leg: the ball leaves off the foot, and place kicks still go through", async () => {
    const J = await jolt();
    let good = 0;
    for (let n = 0; n < 6; n++) {
      const { log, result } = runPlay(J, kick("fg", 40 + n * 13, 72));
      if (result.facts.kick!.good) good++;
      const k = log.events.find((e) => e.kind === "kick")!;
      const f = Math.round(k.t * log.hz) * (22 * PART_COUNT * 7 + 7);
      const foot = 13 * 7; // right foot of the first man
      const ball = 22 * PART_COUNT * 7;
      expect(Math.hypot(log.data[f + foot] - log.data[f + ball], log.data[f + foot + 2] - log.data[f + ball + 2])).toBeLessThan(0.9);
    }
    expect(good).toBeGreaterThanOrEqual(4);
  }, 60_000);
});

describe("what is said about it", () => {
  const names = Array.from({ length: 11 }, (_, i) => `O${i}`), def = names.map((x) => x.replace("O", "D"));
  const off = { formation: "Shotgun", personnel: "11", type: "short", concept: "Dig", side: 1 } as const;
  it("names the pump fake, the slide and the right runner on an option", () => {
    expect(describePlay({ kind: "complete", yards: 22, airYards: 18, targetIdx: 7 }, off, names, def, { move: "pumpfake" })).toContain("after a pump fake");
    expect(describePlay({ kind: "scramble", yards: 7, carrierIdx: 0 }, off, names, def, { move: "slide" })).toBe("O0 scrambles for 7 yards and a slide");
    expect(describePlay({ kind: "run", yards: 5, carrierIdx: 6 }, { ...off, type: "run", concept: "Read Keep", gap: "C" }, names, def)).toContain("up the middle");
    expect(describePlay({ kind: "run", yards: 5, carrierIdx: 0 }, { ...off, type: "run", concept: "Read Keep", gap: "C" }, names, def)).toContain("right tackle");
  });
});

describe("a draw", () => {
  it("keeps some of them rushing and dropping after the handoff, the slow readers above all", async () => {
    const { Football } = await import("../src/games/gridiron/sim/play/football"), { buildPlan } = await import("../src/games/gridiron/sim/plan/build"), { OFF_CATALOG, DEF_CATALOG } = await import("../src/games/gridiron/gmPlayCatalog"), { jolt, snap } = await import("./gridironSim");
    const J = await jolt(), nickel = DEF_CATALOG.find((d) => d.call.pkg === "Nickel")!.call, late = OFF_CATALOG.map((p) => buildPlan(p.call)).filter((p) => { const e = p.exchanges.find((x) => x.kind !== "fake"); return p.kind === "run" && !p.trick && e && e.at > 0.8; });
    expect(late.length).toBeGreaterThan(2);
    const fooled = (awr: number) => { let n = 0; for (let s = 1; s <= 5; s++) { const inp = snap(late[s % late.length], nickel, s); for (const p of inp.dfn) p.r.awr = awr; const g = new Football(J, inp); g.play(0.1); n += (g as unknown as { dupe: number[] }).dupe.filter((x) => x > 0).length; g.destroy(); } return n; };
    const slow = fooled(50), sharp = fooled(98);
    expect(slow).toBeGreaterThan(4);
    expect(sharp).toBeLessThan(slow);
  }, 60_000);
});
