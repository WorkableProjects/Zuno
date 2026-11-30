import { describe, expect, it } from "vitest";
import { damage, stageMult, terrainMult } from "../src/games/kithward/battle/damage";
import { effectiveness } from "../src/games/kithward/data/affinities";
import { fighterAt, foeActions, predictedOrder, resolveTurn, startBattle, trainerTeam, needsReplace, replace, readWant } from "../src/games/kithward/battle/battle";
import { applyOutcome } from "../src/games/kithward/battle/rewards";
import { knotChance, chanceWord } from "../src/games/kithward/kith/accord";
import { createKith, expToNext, gainExp, statsOf } from "../src/games/kithward/kith/instance";
import { mulberry32 } from "../src/games/kithward/engine/rng";
import { KITH } from "../src/games/kithward/data/kith";
import { MOVES } from "../src/games/kithward/data/moves";
import { ITEMS } from "../src/games/kithward/data/items";
import { TRAITS } from "../src/games/kithward/data/traits";
import { TRAINERS } from "../src/games/kithward/data/trainers";
import { ENCOUNTERS } from "../src/games/kithward/data/encounters";
import { newSave } from "../src/games/kithward/state/save";
import { party, simulate, trialWinRate } from "./kithwardSim";

describe("Kithward content tables", () => {
  it("ids are unique kebab-case and references resolve", () => {
    for (const list of [KITH, MOVES, ITEMS, TRAITS, TRAINERS, ENCOUNTERS] as Array<Array<{ id: string }>>) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
      for (const x of list) expect(x.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    const moves = new Set(MOVES.map((m) => m.id));
    const traits = new Set(TRAITS.map((t) => t.id));
    const species = new Set(KITH.map((k) => k.id));
    for (const k of KITH) {
      for (const l of k.learnset) expect(moves.has(l.move), `${k.id} ${l.move}`).toBe(true);
      for (const t of k.traits) expect(traits.has(t)).toBe(true);
      const b = k.base;
      const total = b.hp + b.atk + b.grd + b.wit + b.spi + b.spd + b.verve;
      expect(total).toBeGreaterThanOrEqual(280);
      expect(total).toBeLessThanOrEqual(k.rarity === "boss" ? 600 : 540);
      for (const r of k.ripens ?? []) expect(species.has(r.to), `${k.id} → ${r.to}`).toBe(true);
      expect(b.verve).toBeGreaterThanOrEqual(20);
      expect(k.name.length).toBeLessThanOrEqual(12);
      expect(k.fieldbook.length).toBeLessThanOrEqual(180);
      if (k.wants.includes("curious")) expect(k.curiousOf).toBeTruthy();
    }
    for (const m of MOVES) {
      expect(m.name.length).toBeLessThanOrEqual(14);
      expect(m.text.length).toBeLessThanOrEqual(80);
      expect(m.verve).toBeLessThanOrEqual(12);
    }
    for (const t of TRAINERS) for (const p of t.party) expect(species.has(p.species)).toBe(true);
    for (const e of ENCOUNTERS) for (const x of e.entries) expect(species.has(x.kith)).toBe(true);
  });
});

describe("Kithward damage", () => {
  it("matches the formula fixtures", () => {
    // 40 power, equal stats, level 5, no modifiers, top roll: 40 × 1 × 15/90 = 6.67 → 6
    expect(damage({ power: 40, level: 5, a: 10, d: 10, moveAff: "none", userAffs: [], targetAffs: [], roll: 1 }).amount).toBe(6);
    // Strong + STAB: 6.67 × 1.6 × 1.2 = 12.8 → 12
    expect(damage({ power: 40, level: 5, a: 10, d: 10, moveAff: "ember", userAffs: ["ember"], targetAffs: ["bloom"], roll: 1 })).toEqual({ amount: 12, eff: 1.6 });
    // Min roll scales by 0.9 and never drops below 1.
    expect(damage({ power: 40, level: 50, a: 20, d: 20, moveAff: "none", userAffs: [], targetAffs: [], roll: 0 }).amount).toBe(24);
    expect(damage({ power: 25, level: 1, a: 1, d: 100, moveAff: "none", userAffs: [], targetAffs: [], roll: 0 }).amount).toBe(1);
    expect(stageMult(2)).toBe(2);
    expect(stageMult(-2)).toBe(0.5);
    expect(stageMult(9)).toBe(3);
  });
  it("follows the affinity wheel and clamps duals", () => {
    expect(effectiveness("ember", ["bloom"])).toBe(1.6);
    expect(effectiveness("bloom", ["ember"])).toBe(0.6);
    expect(effectiveness("tide", ["ember"])).toBe(1.6);
    expect(effectiveness("hum", ["gale"])).toBe(1.6);
    expect(effectiveness("ember", ["stone"])).toBe(1);
    expect(effectiveness("tide", ["stone", "ember"])).toBeCloseTo(2.56);
    expect(effectiveness("ember", ["stone", "bloom"])).toBe(1.6);
    expect(effectiveness("none", ["stone"])).toBe(1);
  });
  it("terrain tiles change damage into their side", () => {
    expect(terrainMult("embers", { affinity: "ember", kind: "knack" })).toBe(1.2);
    expect(terrainMult("thicket", { affinity: "ember", kind: "force" })).toBe(1.3);
    expect(terrainMult("puddle", { affinity: "hum", kind: "knack" })).toBe(1.3);
    expect(terrainMult("rubble", { affinity: "none", kind: "force" })).toBe(0.8);
    expect(terrainMult(null, { affinity: "ember", kind: "force" })).toBe(1);
  });
});

describe("Kithward levels", () => {
  it("uses the medium curve and levels up with stat growth", () => {
    expect(expToNext(5)).toBe(Math.floor(0.8 * 125) - Math.floor(0.8 * 64) + 10);
    expect(expToNext(5, "slow")).toBe(Math.floor(expToNext(5) * 1.25));
    const k = createKith("cindle", 5, mulberry32(1), "a", "x");
    const before = statsOf(k).hp;
    const lu = gainExp(k, expToNext(5) + expToNext(6) + 1);
    expect(lu?.to).toBe(7);
    expect(statsOf(k).hp).toBeGreaterThan(before);
    expect(k.moves).toContain("wickflare");
  });
});

describe("Kithward Accord", () => {
  it("keeps knot chance within bounds and words it", () => {
    const lo = knotChance({ rarity: "boss", trust: 0, knotMult: 1, hpRatio: 1 });
    const hi = knotChance({ rarity: "common", trust: 100, knotMult: 1.7, status: "drowsy", hpRatio: 0, difficulty: "gentle" });
    expect(lo).toBeGreaterThanOrEqual(0.03);
    expect(hi).toBe(0.97);
    expect(knotChance({ rarity: "common", trust: 0, knotMult: 1, heart: true, hpRatio: 1 })).toBeCloseTo(0.75);
    expect(chanceWord(0.1)).toBe("Unlikely");
    expect(chanceWord(0.6)).toBe("Likely");
    // Trust raises odds monotonically.
    let prev = 0;
    for (let t = 0; t <= 100; t += 10) {
      const p = knotChance({ rarity: "common", trust: t, knotMult: 1, hpRatio: 0.5 });
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
  });
  it("Weary, Hungry and Curious raise trust; a knot can befriend", () => {
    const mk = (want: "weary" | "hungry" | "curious", seed: number) => {
      const foe = createKith("pebbit", 4, mulberry32(seed), "w", "mill-run");
      const b = startBattle({ party: party([["cindle", 8], ["rillet", 8]], seed), foes: [foe], kind: "wild", seed, difficulty: "standard" });
      const f = fighterAt(b, { side: 1, slot: 0 })!;
      f.accord!.want = want;
      f.accord!.curiousOf = "ember";
      return { b, f };
    };
    const t = { side: 1 as const, slot: 0 as const };
    {
      const { b, f } = mk("hungry", 3);
      resolveTurn(b, [{ kind: "item", item: "salty-snack", target: t }, { kind: "rest" }], [{ kind: "rest" }, null]);
      expect(f.accord!.trust).toBe(40);
      expect(readWant(b, t)?.read).toBe(true);
    }
    {
      const { b, f } = mk("curious", 4);
      resolveTurn(b, [{ kind: "move", move: "scorch-paw", target: t }, { kind: "rest" }], [{ kind: "rest" }, null]);
      expect(f.accord!.trust === 30 || f.k.hp === 0 || b.phase === "over").toBe(true);
    }
    {
      const { b, f } = mk("weary", 5);
      f.k.hp = Math.ceil(statsOf(f.k).hp * 0.5);
      for (let i = 0; i < 6 && !f.accord!.done && f.k.hp > 0; i++) resolveTurn(b, [{ kind: "move", move: "tackle", target: t }, { kind: "rest" }], [{ kind: "rest" }, null]);
      if (f.k.hp > 0) expect(f.accord!.trust).toBeGreaterThanOrEqual(35);
    }
    // Offer knots until it joins (high trust, low HP).
    let joined = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { b, f } = mk("weary", seed);
      f.accord!.trust = 100;
      f.k.hp = 1;
      resolveTurn(b, [{ kind: "knot", item: "plain-knot", target: t }, { kind: "rest" }], [{ kind: "rest" }, null]);
      if (b.result === "accord") {
        joined++;
        const s = newSave("A", 1);
        s.party = b.sides[0].team.map((x) => x.k);
        const out = applyOutcome(s, b);
        expect(out.joined).toBe("party");
        expect(s.party).toHaveLength(3);
        expect(s.fieldbook.pebbit.befriended).toBe(true);
      }
    }
    expect(joined).toBeGreaterThan(14);
  });
});

describe("Kithward battle flow", () => {
  it("orders by priority then speed and is deterministic per seed", () => {
    const run = (seed: number) => {
      const b = startBattle({ party: party([["rillet", 8], ["pebbit", 8]], 2), foes: trainerTeam("bryn-1", 3), kind: "trainer", trainerId: "bryn-1", seed, difficulty: "standard" });
      const order = predictedOrder(b, [{ kind: "move", move: "splash-jab" }, { kind: "rest" }]);
      expect(order[0]).toEqual({ side: 0, slot: 0 });
      return JSON.stringify(simulate(b).sides.map((s) => s.team.map((f) => f.k.hp)));
    };
    expect(run(42)).toBe(run(42));
  });
  it("Rest restores Verve, 0 Verve falls back to Struggle, statuses tick", () => {
    const b = startBattle({ party: party([["sodwump", 8]], 1), foes: party([["pebbit", 8]], 2), kind: "wild", seed: 9, difficulty: "standard" });
    const me = fighterAt(b, { side: 0, slot: 0 })!;
    me.k.verve = 0;
    resolveTurn(b, [{ kind: "rest" }, null], [{ kind: "rest" }, null]);
    expect(me.k.verve).toBe(Math.ceil(statsOf(me.k).verve * 0.4) + 0);
    me.k.verve = 0;
    const ev = resolveTurn(b, [{ kind: "move", move: "sod-slam" }, null], [{ kind: "rest" }, null]);
    expect(ev.some((e) => e.type === "use" && e.move === "struggle")).toBe(true);
    const foe = fighterAt(b, { side: 1, slot: 0 })!;
    foe.k.status = "scorch";
    foe.statusTurns = 5;
    const hp = foe.k.hp;
    resolveTurn(b, [{ kind: "rest" }, null], [{ kind: "rest" }, null]);
    expect(foe.k.hp).toBeLessThan(hp);
  });
  it("tiles last three turns and replacement is asked for", () => {
    const b = startBattle({ party: party([["cindle", 9], ["mossbun", 9], ["rillet", 9]], 1), foes: party([["pebbit", 5]], 3), kind: "wild", seed: 4, difficulty: "standard" });
    resolveTurn(b, [{ kind: "rest" }, { kind: "move", move: "frond-shield" }], [{ kind: "rest" }, null]);
    expect(b.sides[0].tile?.id).toBe("thicket");
    for (let i = 0; i < 3; i++) resolveTurn(b, [{ kind: "rest" }, { kind: "rest" }], [{ kind: "rest" }, null]);
    expect(b.sides[0].tile).toBeNull();
    fighterAt(b, { side: 0, slot: 0 })!.k.hp = 1;
    fighterAt(b, { side: 1, slot: 0 })!.k.moves = ["tackle"];
    for (let i = 0; i < 10 && b.phase === "choose"; i++) resolveTurn(b, [{ kind: "rest" }, { kind: "rest" }], foeActions(b));
    if (b.phase === "replace") {
      expect(needsReplace(b)).toEqual([0]);
      replace(b, 0, 2);
      expect(b.phase).toBe("choose");
    }
  });
  it("losing sends you to the Hearth with a small coin loss", () => {
    const s = newSave("A", 1);
    s.party = party([["pebbit", 2]], 1);
    s.coins = 500;
    const b = simulate(startBattle({ party: s.party, foes: trainerTeam("bryn-1", 1), kind: "trainer", trainerId: "bryn-1", seed: 1, difficulty: "standard" }));
    expect(b.result).toBe("lost");
    applyOutcome(s, b);
    expect(s.coins).toBe(450);
    expect(s.area).toBe("brookfield-hearth");
    expect(s.party[0].hp).toBe(statsOf(s.party[0]).hp);
  });
});

describe("Kithward Trial 1 balance (seeded sims)", () => {
  const pairs: Array<Array<[string, number]>> = ["cindle", "mossbun", "rillet"].flatMap((st) => ["pebbit", "sodwump"].map((x) => [[st, 10], [x, 9]] as Array<[string, number]>));
  it("Standard at the level cap is winnable but not free; Gentle is comfortable", () => {
    const std = pairs.map((p) => trialWinRate("bryn-1", p, 120));
    const avg = std.reduce((a, b) => a + b, 0) / std.length;
    expect(avg).toBeGreaterThan(0.55);
    expect(avg).toBeLessThan(0.9);
    const gentle = pairs.map((p) => trialWinRate("bryn-1", p, 120, "gentle"));
    expect(gentle.reduce((a, b) => a + b, 0) / gentle.length).toBeGreaterThanOrEqual(0.85);
  });
  it("Pim is a fair first fight for every starter", () => {
    for (const st of ["cindle", "mossbun", "rillet"]) expect(trialWinRate("pim-1", [[st, 6]], 100)).toBeGreaterThan(0.6);
  });
});
describe("Kithward learnsets", () => {
  it("have no duplicate moves", () => {
    for (const k of KITH) expect(new Set(k.learnset.map((l) => l.move)).size, k.id).toBe(k.learnset.length);
  });
});
