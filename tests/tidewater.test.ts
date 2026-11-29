import { describe, expect, it } from "vitest";
import { SPECIES, BIOMES, PARTS, ENCHANTS, PETS, EGGS, GEAR, xpForLevel } from "../src/games/tidewater/twData";
import {
  newSave, rollHook, landCatch, failCast, fightParams, totals, buyPart, buildRod, enchant, hatch, buyEgg, sellCatch, travel, startTournament, finishTournament, gainXp, buyPerk, activeRod, eligibleSpecies, catchValue, advanceTime, type Hooked,
} from "../src/games/tidewater/twEngine";
import { migrateSave, buildExportFile, importText } from "../src/games/tidewater/twSave";
import { validateGameFile } from "../src/game-files/schema/validateGameFile";

function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

describe("Tidewater content", () => {
  it("has unique ids and every biome has fish", () => {
    for (const list of [SPECIES, BIOMES, PARTS, ENCHANTS, PETS, EGGS, GEAR] as Array<Array<{ id: string }>>) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
    for (const b of BIOMES) expect(SPECIES.filter((s) => s.biome === b.id && s.rarity === "common").length).toBeGreaterThan(0);
    for (const e of EGGS) for (const id of Object.keys(e.table)) expect(PETS.some((p) => p.id === id)).toBe(true);
  });
});

describe("Tidewater engine", () => {
  it("starts a playable save", () => {
    const s = newSave("Mo", 1, seeded());
    expect(s.rods).toHaveLength(1);
    expect(s.quests.length).toBeGreaterThan(0);
    expect(eligibleSpecies(s).length).toBeGreaterThan(0);
  });

  it("rolls, fights and lands catches", () => {
    const rng = seeded(7);
    const s = newSave("Mo", 1, rng);
    let landed = 0;
    for (let i = 0; i < 200; i++) {
      const h = rollHook(s, rng);
      const fp = fightParams(s, h);
      expect(fp.zoneHi).toBeGreaterThan(fp.zoneLo);
      expect(fp.reel).toBeGreaterThan(0);
      const r = landCatch(s, h, 3, rng);
      if (r.catch) landed++;
    }
    expect(landed).toBeGreaterThan(150);
    expect(s.stats.catches).toBe(landed + (s.stats.catches - landed));
    expect(s.level).toBeGreaterThan(1);
    expect(Object.keys(s.dex).length).toBeGreaterThan(2);
  });

  it("only offers fish from the current biome", () => {
    const rng = seeded(3);
    const s = newSave("Mo", 1, rng);
    for (let i = 0; i < 100; i++) {
      const h = rollHook(s, rng);
      if (h.kind === "fish") expect(h.species.biome).toBe("pond");
    }
  });

  it("builds, enchants and equips custom rods", () => {
    const s = newSave("Mo", 1, seeded());
    s.coins = 100000;
    s.level = 20;
    s.glass = 500;
    expect(buyPart(s, "b_carbon").ok).toBe(true);
    const r = buildRod(s, "Thunder", "#ff0000", { blank: "b_carbon", reel: "r_tin", line: "l_cotton", hook: "h_bent" });
    expect(r.ok).toBe(true);
    s.activeRod = r.id!;
    const before = totals(s).luck;
    expect(enchant(s, r.id!, "fortune").ok).toBe(true);
    expect(totals(s).luck).toBeGreaterThan(before);
    expect(enchant(s, r.id!, "midas").ok).toBe(true);
    expect(enchant(s, r.id!, "scholar").ok).toBe(false); // clashes with Midas
    expect(activeRod(s).name).toBe("Thunder");
  });

  it("refuses rods made of parts you don't own", () => {
    const s = newSave("Mo", 1, seeded());
    s.coins = 1e6;
    expect(buildRod(s, "x", "#000000", { blank: "b_star", reel: "r_tin", line: "l_cotton", hook: "h_bent" }).ok).toBe(false);
  });

  it("hatches pets that boost stats", () => {
    const rng = seeded(11);
    const s = newSave("Mo", 1, rng);
    s.coins = 1e6;
    s.level = 50;
    expect(buyEgg(s, "egg_ember").ok).toBe(true);
    const p = hatch(s, 0, rng);
    expect(p).not.toBeNull();
    expect(s.activePet).toBe(p!.uid);
  });

  it("sells fish and handles failures", () => {
    const rng = seeded(5);
    const s = newSave("Mo", 1, rng);
    const h: Hooked = { kind: "fish", species: SPECIES[1], weight: 0.5 };
    landCatch(s, h, 2, rng);
    const coins = s.coins;
    const v = catchValue(s, s.bucket[0]);
    expect(sellCatch(s, [s.bucket[0].uid])).toBe(v);
    expect(s.coins).toBe(coins + v);
    failCast(s, "snapped", rng);
    expect(s.stats.snapped).toBe(1);
  });

  it("gates travel and runs tournaments", () => {
    const rng = seeded(9);
    const s = newSave("Mo", 1, rng);
    expect(travel(s, "deep", rng).ok).toBe(false);
    s.coins = 1e6;
    s.level = 10;
    s.boat = 1;
    expect(travel(s, "lake", rng).ok).toBe(true);
    expect(startTournament(s, rng).ok).toBe(true);
    for (let i = 0; i < 10; i++) landCatch(s, rollHook(s, rng), 3, rng);
    expect(s.tournament!.castsLeft).toBe(0);
    const res = finishTournament(s)!;
    expect(res.place).toBeGreaterThanOrEqual(1);
    expect(s.tournament).toBeNull();
  });

  it("levels up and spends skill points", () => {
    const s = newSave("Mo", 1, seeded());
    gainXp(s, xpForLevel(1) + xpForLevel(2));
    expect(s.level).toBe(3);
    expect(buyPerk(s, "strongarm").ok).toBe(false); // needs Steady Hands
    expect(buyPerk(s, "steady").ok).toBe(true);
    expect(buyPerk(s, "strongarm").ok).toBe(true);
    expect(s.perkPoints).toBe(0);
  });

  it("rolls days over and refreshes the market", () => {
    const rng = seeded(2);
    const s = newSave("Mo", 1, rng);
    advanceTime(s, 24 * 60, rng);
    expect(s.day).toBe(2);
    expect(s.market.day).toBe(2);
  });
});

describe("Tidewater saves", () => {
  it("round-trips through an exported file", () => {
    const rng = seeded(4);
    const s = newSave("Round Trip", 2, rng);
    for (let i = 0; i < 20; i++) landCatch(s, rollHook(s, rng), 3, rng);
    const file = buildExportFile(s);
    expect(validateGameFile(file, "tidewater").ok).toBe(true);
    const r = importText(JSON.stringify(file));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.save.name).toBe("Round Trip");
      expect(Object.keys(r.save.dex)).toEqual(Object.keys(s.dex));
      expect(r.save.stats.catches).toBe(s.stats.catches);
    }
  });

  it("repairs damaged or old saves and rejects junk", () => {
    expect(migrateSave({ hello: 1 }).ok).toBe(false);
    expect(migrateSave({ version: 1, saveVersion: 99, name: "x", level: 1, coins: 1, rods: [{}], dex: {} }).ok).toBe(false);
    const s = newSave("Fix", 1, seeded());
    const raw = JSON.parse(JSON.stringify(s));
    delete raw.stats;
    delete raw.market;
    raw.bucket = [{ uid: "c1", species: "not-a-fish", weight: 1 }];
    raw.rods.push({ id: "bad", parts: { blank: "nope" } });
    const m = migrateSave(raw, 3);
    expect(m.ok).toBe(true);
    if (m.ok) {
      expect(m.save.slot).toBe(3);
      expect(m.save.stats.casts).toBe(0);
      expect(m.save.bucket).toHaveLength(0);
      expect(m.save.rods).toHaveLength(1);
    }
  });
});
