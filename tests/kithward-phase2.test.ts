import { describe, expect, it } from "vitest";
import { fighterAt, resolveTurn, startBattle, weaveName } from "../src/games/kithward/battle/battle";
import { applyOutcome } from "../src/games/kithward/battle/rewards";
import { ripenTarget, ripen } from "../src/games/kithward/kith/ripen";
import { createKith, expToNext, statsOf } from "../src/games/kithward/kith/instance";
import { mulberry32 } from "../src/games/kithward/engine/rng";
import { newSave } from "../src/games/kithward/state/save";
import { fieldSkills } from "../src/games/kithward/world/fieldSkills";
import { World } from "../src/games/kithward/world/world";
import { KITH } from "../src/games/kithward/data/kith";
import { MOVES } from "../src/games/kithward/data/moves";
import { ITEMS } from "../src/games/kithward/data/items";
import { party } from "./kithwardSim";

const T = { side: 1 as const, slot: 0 as const };
const rest = { kind: "rest" as const };

describe("Kithward Phase 2 content", () => {
  it("has the first-release roster, moves and items", () => {
    expect(KITH).toHaveLength(21);
    expect(MOVES.length).toBeGreaterThanOrEqual(65);
    expect(ITEMS.length).toBeGreaterThanOrEqual(27);
    for (const a of ["ember", "tide", "bloom", "gale", "stone", "hum"]) expect(MOVES.filter((m) => m.affinity === a).length, a).toBeGreaterThanOrEqual(8);
    expect(new Set(MOVES.filter((m) => m.tile).map((m) => m.tile)).size).toBe(6);
  });
});

describe("Kithward Weaves", () => {
  const field = (mine: Array<[string, number]>, foes: Array<[string, number]>, seed = 1) => startBattle({ party: party(mine, seed), foes: party(foes, seed + 9), kind: "wild", seed, difficulty: "standard" });
  it("names the four Weaves", () => {
    expect(weaveName("embers", { affinity: "gale", power: 40 })).toBe("Wildfire");
    expect(weaveName("puddle", { affinity: "hum", power: 40 })).toBe("Shock pool");
    expect(weaveName("thicket", { affinity: "ember", power: 40 })).toBe("Burn out");
    expect(weaveName("rubble", { affinity: "tide", power: 40 })).toBe("Mudslide");
    expect(weaveName("rubble", { affinity: "tide", power: 0 })).toBeNull();
  });
  it("Shock pool hits both, Burn out clears, Mudslide slows, Wildfire scorches the side", () => {
    let b = field([["belfry", 30], ["pebbit", 5]], [["cairnback", 30], ["cairnback", 30]]);
    b.sides[1].tile = { id: "puddle", turns: 3 };
    let ev = resolveTurn(b, [{ kind: "move", move: "resonance", target: T }, rest], [rest, rest]);
    expect(ev.filter((e) => (e.type === "damage" || e.type === "miss") && e.target.side === 1).length).toBe(2);
    b = field([["lanthorn", 30], ["pebbit", 5]], [["cairnback", 30], ["cairnback", 30]]);
    b.sides[1].tile = { id: "thicket", turns: 3 };
    resolveTurn(b, [{ kind: "move", move: "scorch-paw", target: T }, rest], [rest, rest]);
    expect(b.sides[1].tile).toBeNull();
    b = field([["weirling", 30], ["pebbit", 5]], [["cairnback", 30], ["cairnback", 30]]);
    b.sides[1].tile = { id: "rubble", turns: 3 };
    resolveTurn(b, [{ kind: "move", move: "undertow", target: T }, rest], [rest, rest]);
    expect(fighterAt(b, { side: 1, slot: 1 })!.stages.spd).toBe(-1);
    b = field([["kestrill", 30], ["pebbit", 5]], [["cairnback", 30], ["cairnback", 30]]);
    b.sides[1].tile = { id: "embers", turns: 1 };
    const hp = fighterAt(b, { side: 1, slot: 1 })!.k.hp;
    ev = resolveTurn(b, [{ kind: "move", move: "gust-wing", target: T }, rest], [rest, rest]);
    expect(fighterAt(b, { side: 1, slot: 1 })!.k.hp).toBeLessThan(hp);
    expect(ev.some((e) => e.type === "msg" && e.text.includes("Wildfire"))).toBe(true);
  });
});

describe("Kithward ripening", () => {
  it("starters ripen at 16 and Thistuft branches by time of day", () => {
    const k = createKith("cindle", 16, mulberry32(1), "a", "x");
    expect(ripenTarget(k, { phase: "day", area: "x" })).toBe("lanthorn");
    const t = createKith("thistuft", 14, mulberry32(1), "b", "x");
    expect(ripenTarget(t, { phase: "day", area: "x" })).toBe("galeburr");
    expect(ripenTarget(t, { phase: "night", area: "x" })).toBe("burrhound");
    k.hp = Math.floor(statsOf(k).hp / 2);
    ripen(k, "lanthorn");
    expect(k.species).toBe("lanthorn");
    expect(k.hp / statsOf(k).hp).toBeCloseTo(0.5, 1);
  });
  it("ripens after the level-up that reaches the threshold", () => {
    const s = newSave("A", 1);
    s.seals = 3;
    s.party = [createKith("rillet", 15, mulberry32(2), "r", "x")];
    const b = startBattle({ party: s.party, foes: party([["pebbit", 3]], 3), kind: "wild", seed: 5, difficulty: "standard" });
    b.phase = "over";
    b.result = "won";
    b.exp = { r: expToNext(15) + 1 };
    const out = applyOutcome(s, b);
    expect(out.ripened[0]).toMatchObject({ from: "rillet", to: "weirling" });
    expect(s.fieldbook.weirling.befriended).toBe(true);
  });
});

describe("Kithward field skills and Quiet Bell", () => {
  it("a Tide kith at Lv 8 opens the Mill Run ford", () => {
    const s = newSave("A", 1);
    s.flags.push("story.intro", "story.starter", "trainer.pim-1");
    s.party = [createKith("rillet", 7, mulberry32(1), "r", "x")];
    expect(fieldSkills(s).has("tide")).toBe(false);
    s.area = "mill-run";
    s.pos = [36, 6];
    s.facing = "right";
    const w = new World(s);
    expect(w.gateAhead()).toBe("tide");
    s.party[0].level = 8;
    expect(w.gateOpen(37, 6)).toBe(true);
    expect(w.gateAhead()).toBeNull();
  });
});

describe("Kithward Trial 2 balance (seeded sims)", () => {
  it("Ama Reed at the level cap: winnable on average, Gentle comfortable", async () => {
    const { trialWinRate } = await import("./kithwardSim");
    const teams: Array<Array<[string, number]>> = ["hedgeloaf", "weirling", "lanthorn"].flatMap((st) => ["sodwump", "thistuft"].map((x) => [[st, 18], [x, 17], ["fogsnout", 16]] as Array<[string, number]>));
    const std = teams.map((t) => trialWinRate("ama-2", t, 60));
    const avg = std.reduce((a, b) => a + b, 0) / std.length;
    expect(avg).toBeGreaterThan(0.55);
    expect(avg).toBeLessThan(0.95);
    const gentle = teams.map((t) => trialWinRate("ama-2", t, 60, "gentle"));
    expect(gentle.reduce((a, b) => a + b, 0) / gentle.length).toBeGreaterThanOrEqual(0.85);
  });
  it("Pim's second fight is fair for every starter", async () => {
    const { trialWinRate } = await import("./kithwardSim");
    for (const st of ["cindle", "mossbun", "rillet"]) expect(trialWinRate("pim-2", [[st, 13], ["pebbit", 11]], 80), st).toBeGreaterThan(0.3);
  });
});

describe("Kithward Trial 3 balance (seeded sims)", () => {
  it("Hollis Bell at the level cap: winnable on average, Gentle comfortable", async () => {
    const { trialWinRate } = await import("./kithwardSim");
    const teams: Array<Array<[string, number]>> = ["hedgeloaf", "weirling", "lanthorn"].flatMap((st) => ["cairnback", "galeburr"].map((x) => [[st, 24], [x, 22], ["fogsnout", 21]] as Array<[string, number]>));
    const std = teams.map((t) => trialWinRate("hollis-3", t, 50));
    const avg = std.reduce((a, b) => a + b, 0) / std.length;
    console.log("hollis", std.map((x) => x.toFixed(2)).join(" "));
    expect(avg).toBeGreaterThan(0.55);
    expect(avg).toBeLessThan(0.95);
    const gentle = teams.map((t) => trialWinRate("hollis-3", t, 50, "gentle"));
    expect(gentle.reduce((a, b) => a + b, 0) / gentle.length).toBeGreaterThanOrEqual(0.85);
  });
});

describe("Kithward Trial 4 balance (seeded sims)", () => {
  it("Captain Sefa at the level cap: winnable on average, Gentle comfortable", async () => {
    const { trialWinRate } = await import("./kithwardSim");
    const teams: Array<Array<[string, number]>> = ["hedgeloaf", "weirling", "lanthorn"].flatMap((st) => ["galeburr", "belfry"].map((x) => [[st, 30], [x, 28], ["cairnback", 27]] as Array<[string, number]>));
    const std = teams.map((t) => trialWinRate("sefa-4", t, 50));
    const avg = std.reduce((a, b) => a + b, 0) / std.length;

    expect(avg).toBeGreaterThan(0.55);
    expect(avg).toBeLessThan(0.95);
    const gentle = teams.map((t) => trialWinRate("sefa-4", t, 50, "gentle"));
    expect(gentle.reduce((a, b) => a + b, 0) / gentle.length).toBeGreaterThanOrEqual(0.85);
  });
});

describe("Kithward Trial 5 and the boss (seeded sims)", () => {
  it("Odile Marsh at the level cap is winnable on average; Gentle comfortable", async () => {
    const { trialWinRate } = await import("./kithwardSim");
    const teams: Array<Array<[string, number]>> = ["hedgeloaf", "weirling", "lanthorn"].flatMap((st) => ["kestrill", "glimmerkoi"].map((x) => [[st, 36], [x, 34], ["cairnback", 33], ["belfry", 33]] as Array<[string, number]>));
    const std = teams.map((t) => trialWinRate("odile-5", t, 40));
    const avg = std.reduce((a, b) => a + b, 0) / std.length;
    expect(avg).toBeGreaterThan(0.55);
    expect(avg).toBeLessThan(0.97);
    const gentle = teams.map((t) => trialWinRate("odile-5", t, 40, "gentle"));
    expect(gentle.reduce((a, b) => a + b, 0) / gentle.length).toBeGreaterThanOrEqual(0.85);
    expect(trialWinRate("emberhulk", [["weirling", 32], ["cairnback", 30], ["kestrill", 30]], 40)).toBeLessThan(1.01);
  });
});

describe("Kithward post-game and errands", () => {
  it("rematches exist at +10 levels and the Wardens offer them after the finale", async () => {
    const { trainerById } = await import("../src/games/kithward/data/trainers");
    const { resolveNode } = await import("../src/games/kithward/world/dialogue");
    expect(trainerById("bryn-1-re")!.party[0].level).toBe(trainerById("bryn-1")!.party[0].level + 10);
    expect(trainerById("odile-5-re")!.seal).toBeUndefined();
    const s = newSave("A", 1);
    s.flags.push("story.seal1");
    expect(resolveNode(s, "w1.bryn")!.id).toBe("w1.bryn.after");
    s.flags.push("story.finale");
    expect(resolveNode(s, "w1.bryn")!.id).toBe("bryn-1.rematch");
  });
  it("shops close at night", async () => {
    const { resolveNode } = await import("../src/games/kithward/world/dialogue");
    const s = newSave("A", 1);
    expect(resolveNode(s, "hearth.shop")!.id).toBe("hearth.shop");
    s.phaseSteps = 1800;
    expect(resolveNode(s, "hearth.shop")!.id).toBe("hearth.shop.closed");
  });
  it("12 errands with valid rewards that complete from save state", async () => {
    const { ERRANDS } = await import("../src/games/kithward/data/quests");
    const { itemById } = await import("../src/games/kithward/data/items");
    expect(ERRANDS).toHaveLength(12);
    for (const e of ERRANDS) {
      expect(e.step.length).toBeLessThanOrEqual(60);
      if (e.reward.item) expect(itemById(e.reward.item), e.id).toBeTruthy();
    }
    const s = newSave("A", 1);
    const nell = ERRANDS.find((e) => e.id === "nell-pebbit")!;
    expect(nell.done(s)).toBe(false);
    s.fieldbook.pebbit = { seen: true, befriended: true, lamplit: false };
    expect(nell.done(s)).toBe(true);
  });
  it("held charms change battle numbers", () => {
    const b = startBattle({ party: party([["kestrill", 20]], 1), foes: party([["pebbit", 20]], 2), kind: "wild", seed: 1, difficulty: "standard" });
    const k = fighterAt(b, { side: 0, slot: 0 })!.k;
    const before = statsOf(k).verve;
    k.verve = 0;
    k.trinket = "wick-stub";
    resolveTurn(b, [{ kind: "rest" }, null], [{ kind: "rest" }, null]);
    expect(k.verve).toBe(Math.ceil(before * 0.4) + 2);
  });
});
