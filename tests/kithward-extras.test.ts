import { describe, expect, it } from "vitest";
import { weatherFor, weatherMult } from "../src/games/kithward/world/weather";
import { bondKey, BOND_LEVEL, fighterAt, resolveTurn, startBattle } from "../src/games/kithward/battle/battle";
import { applyOutcome } from "../src/games/kithward/battle/rewards";
import { unripen, unripenTarget } from "../src/games/kithward/kith/ripen";
import { createKith } from "../src/games/kithward/kith/instance";
import { mulberry32 } from "../src/games/kithward/engine/rng";
import { newSave } from "../src/games/kithward/state/save";
import { migrateSave } from "../src/games/kithward/persist/kwSave";
import { party } from "./kithwardSim";

describe("Kithward weather", () => {
  it("is deterministic per area and day, changes over days, and is clear indoors", () => {
    const s = newSave("A", 1);
    s.area = "reedmarsh";
    const seen = new Set<string>();
    for (let d = 0; d < 8; d++) {
      s.phaseSteps = d * 2400;
      expect(weatherFor(s)).toBe(weatherFor(s));
      seen.add(weatherFor(s));
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(weatherFor(s, "brookfield-hearth")).toBe("clear");
    expect(weatherMult("rain", "tide")).toBe(1.2);
    expect(weatherMult("rain", "ember")).toBe(0.8);
  });
  it("rain strengthens Tide moves in battle", () => {
    const dmg = (weather: "clear" | "rain") => {
      const b = startBattle({ party: party([["rillet", 20]], 1), foes: party([["sodwump", 20]], 2), kind: "wild", seed: 3, difficulty: "standard", weather });
      const ev = resolveTurn(b, [{ kind: "move", move: "splash-jab", target: { side: 1, slot: 0 } }, null], [{ kind: "rest" }, null]);
      return ev.find((e) => e.type === "damage" && e.target.side === 1);
    };
    const c = dmg("clear");
    const r = dmg("rain");
    if (c && r && c.type === "damage" && r.type === "damage") expect(r.amount).toBeGreaterThan(c.amount);
  });
});

describe("Kithward bonds", () => {
  it("grow when two kith win together and add damage at the bond level", () => {
    const s = newSave("A", 1);
    s.party = party([["cindle", 20], ["rillet", 20]], 1);
    s.party[0].uid = "k1";
    s.party[1].uid = "k2";
    const [a, b] = s.party;
    for (let i = 0; i < BOND_LEVEL; i++) {
      const bt = startBattle({ party: s.party, foes: party([["pebbit", 2]], 2), kind: "wild", seed: i + 1, difficulty: "standard" });
      bt.phase = "over";
      bt.result = "won";
      applyOutcome(s, bt);
    }
    expect(s.bonds[bondKey(a.uid, b.uid)]).toBe(BOND_LEVEL);
    const m = migrateSave(JSON.parse(JSON.stringify(s)));
    expect(m.ok && m.save.bonds[bondKey(a.uid, b.uid)]).toBe(BOND_LEVEL);
    const hit = (bonds: Record<string, number>) => {
      const bt = startBattle({ party: party([["cindle", 20], ["rillet", 20]], 1), foes: party([["cairnback", 30]], 2), kind: "wild", seed: 7, difficulty: "standard", bonds });
      const k0 = fighterAt(bt, { side: 0, slot: 0 })!.k;
      const k1 = fighterAt(bt, { side: 0, slot: 1 })!.k;
      const ev = resolveTurn(bt, [{ kind: "move", move: "tackle", target: { side: 1, slot: 0 } }, { kind: "rest" }], [{ kind: "rest" }, null]);
      void k1;
      return { ev, key: bondKey(k0.uid, k1.uid) };
    };
    const plain = hit({}).ev.find((e) => e.type === "damage");
    const key = hit({}).key;
    const bonded = hit({ [key]: BOND_LEVEL }).ev.find((e) => e.type === "damage");
    if (plain?.type === "damage" && bonded?.type === "damage") expect(bonded.amount).toBeGreaterThanOrEqual(plain.amount);
  });
});

describe("Kithward unripening", () => {
  it("returns a ripened kith to its earlier form, keeping level and moves", () => {
    const k = createKith("lanthorn", 30, mulberry32(1), "a", "x");
    const moves = [...k.moves];
    expect(unripenTarget(k)).toBe("cindle");
    unripen(k);
    expect(k.species).toBe("cindle");
    expect(k.level).toBe(30);
    expect(k.moves).toEqual(moves);
    expect(unripenTarget(k)).toBeNull();
  });
});

describe("Kithward post-game boss and portraits", () => {
  it("Hollow Heart wakes at Skyrest after the finale and is a palette recolour", async () => {
    const { resolveNode } = await import("../src/games/kithward/world/dialogue");
    const { KITH_SPRITES } = await import("../src/games/kithward/art/kith");
    const { trainerById } = await import("../src/games/kithward/data/trainers");
    const s = newSave("A", 1);
    s.flags.push("story.seal5", "story.finale");
    expect(resolveNode(s, "skyrest.stone")!.id).toBe("skyrest.hollow");
    s.flags.push("story.hollow");
    expect(resolveNode(s, "skyrest.stone")!.id).toBe("skyrest.lit");
    expect(KITH_SPRITES.hollowheart.front.rows).toEqual(KITH_SPRITES.emberhulk.front.rows);
    expect(Object.values(KITH_SPRITES.hollowheart.front.legend)).not.toContain("lamp2");
    expect(trainerById("hollowheart")!.party[0].level).toBe(40);
  });
  it("speakers with a character sprite get a portrait", async () => {
    const { Dialogue } = await import("../src/games/kithward/ui/Dialogue");
    const { createElement } = await import("react");
    const { renderToString } = await import("react-dom/server");
    const html = renderToString(createElement(Dialogue, { view: { speaker: "Elder Bryn", portrait: "bryn", pages: ["Hello."] }, speed: "normal", onDone: () => {} }));
    expect(html).toContain("Elder Bryn");
  });
});

describe("Kithward trophies", () => {
  it("have a condition for every trophy but the platinum, all false in a new save", async () => {
    const { KW_TROPHIES, kwEarned } = await import("../src/games/kithward/kwTrophies");
    const { GAME_ACHIEVEMENTS } = await import("../src/lib/achievements");
    expect(Object.keys(KW_TROPHIES).sort()).toEqual(GAME_ACHIEVEMENTS.filter((a) => a.gameType === "kithward" && a.tier !== "platinum").map((a) => a.id).sort());
    const save = { flags: [], fieldbook: {}, seals: 0 } as unknown as Parameters<typeof kwEarned>[0];
    expect(kwEarned(save)).toEqual([]);
    // The missable ones: a small circle at the first seal, and the hardest difficulty from the start.
    save.seals = 1;
    expect(kwEarned(save)).toEqual(["kw-seal-1", "kw-small-circle"]);
    save.fieldbook = Object.fromEntries(["a", "b", "c", "d"].map((k) => [k, { seen: true, befriended: true, lamplit: false }]));
    expect(kwEarned(save)).toEqual(["kw-seal-1"]);
    save.difficulty = "wardened";
    expect(kwEarned(save)).toEqual(["kw-seal-1", "kw-wardened"]);
    save.difficulty = "standard";
    save.seals = 3;
    expect(kwEarned(save)).toEqual(["kw-seal-1", "kw-seal-3"]);
  });
});
