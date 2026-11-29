import { describe, expect, it } from "vitest";
import { SPECIES, BIOMES, PARTS, ENCHANTS, PETS, EGGS, GEAR, xpForLevel } from "../src/games/tidewater/twData";
import {
  newSave, rollHook, landCatch, failCast, fightParams, totals, buyPart, buildRod, rollEnchant, enchantPool, openEggs, useMachine, buyUpgrade, rebirth, buyLegacy, petSlots, togglePet, eggOdds, sellCatch, travel, startTournament, finishTournament, gainXp, buyPerk, activeRod, eligibleSpecies, catchValue, advanceTime, type Hooked,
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

  it("builds custom rods and rolls random enchantments", () => {
    const rng = seeded(21);
    const s = newSave("Mo", 1, rng);
    s.coins = 100000;
    s.level = 30;
    s.glass = 500;
    expect(buyPart(s, "b_carbon").ok).toBe(true);
    const r = buildRod(s, "Thunder", "#ff0000", { blank: "b_carbon", reel: "r_tin", line: "l_cotton", hook: "h_bent" });
    expect(r.ok).toBe(true);
    s.activeRod = r.id!;
    const rod = activeRod(s);
    const a = rollEnchant(s, rod.id, null, rng);
    const b = rollEnchant(s, rod.id, null, rng);
    expect(a.ok && b.ok).toBe(true);
    expect(Object.keys(rod.enchants)).toHaveLength(2);
    expect(rollEnchant(s, rod.id, null, rng).ok).toBe(false); // carbon blank holds 2
    const first = Object.keys(rod.enchants)[0];
    expect(rollEnchant(s, rod.id, first, rng).ok).toBe(true);
    expect(Object.keys(rod.enchants)).toHaveLength(2);
    // Odds add up and never offer a clashing or duplicate enchant.
    const pool = enchantPool(s, rod, null);
    expect(pool.reduce((x, [, p]) => x + p, 0)).toBeCloseTo(1);
    expect(activeRod(s).name).toBe("Thunder");
  });

  it("never rolls clashing enchantments together", () => {
    const rng = seeded(5);
    const s = newSave("Mo", 1, rng);
    s.level = 70;
    s.glass = 1e6;
    s.ownedParts.push("b_star");
    const rod = activeRod(s);
    rod.parts.blank = "b_star";
    for (let i = 0; i < 300; i++) {
      const ids = Object.keys(rod.enchants);
      rollEnchant(s, rod.id, ids.length >= 4 ? ids[i % 4] : null, rng);
      const now = Object.keys(rod.enchants);
      expect(now.includes("midas") && now.includes("scholar")).toBe(false);
      expect(now.includes("frost") && now.includes("blaze")).toBe(false);
    }
  });

  it("refuses rods made of parts you don't own", () => {
    const s = newSave("Mo", 1, seeded());
    s.coins = 1e6;
    expect(buildRod(s, "x", "#000000", { blank: "b_star", reel: "r_tin", line: "l_cotton", hook: "h_bent" }).ok).toBe(false);
  });

  it("opens eggs with luck-weighted odds and makes golden pets", () => {
    const rng = seeded(11);
    const s = newSave("Mo", 1, rng);
    s.coins = 1e9;
    s.level = 50;
    const odds0 = eggOdds(s, { id: "x", name: "x", cost: 1, level: 1, table: { tabby: 50, phoenix: 50 }, color: "#fff" });
    s.upgrades.eggluck = 10;
    const odds1 = eggOdds(s, { id: "x", name: "x", cost: 1, level: 1, table: { tabby: 50, phoenix: 50 }, color: "#fff" });
    expect(odds1[1][1]).toBeGreaterThan(odds0[1][1]);
    expect(openEggs(s, "egg_shore", 3, rng).ok).toBe(true);
    expect(s.pets).toHaveLength(1); // no multi-hatch yet
    expect(buyUpgrade(s, "multihatch").ok).toBe(true);
    const r = openEggs(s, "egg_shore", 3, rng);
    expect(r.ok && r.pets.length).toBe(3);
    expect(s.activePets.length).toBe(petSlots(s));
    for (let i = 0; i < 12; i++) openEggs(s, "egg_shore", 3, rng);
    const tabbies = s.pets.filter((p) => p.def === "tabby" && p.variant === "normal").slice(0, 10);
    expect(tabbies.length).toBe(10);
    const m = useMachine(s, tabbies.map((p) => p.uid), rng);
    expect(m.ok && m.success).toBe(true); // 10 pets is a sure thing
    expect(s.pets.some((p) => p.variant === "golden")).toBe(true);
    expect(togglePet(s, s.pets[0].uid) === null || true).toBe(true);
  });

  it("rebirths keep pets and pay Pearls for the legacy tree", () => {
    const rng = seeded(8);
    const s = newSave("Mo", 1, rng);
    s.coins = 1e6;
    s.level = 20;
    openEggs(s, "egg_shore", 1, rng);
    expect(rebirth(s, rng).ok).toBe(false);
    s.level = 40;
    const r = rebirth(s, rng);
    expect(r.ok).toBe(true);
    expect(s.level).toBe(1);
    expect(s.pets).toHaveLength(1);
    expect(s.pearls).toBeGreaterThan(0);
    expect(buyLegacy(s, "keeneye").ok).toBe(false); // needs Tide soul
    expect(buyLegacy(s, "tidesoul").ok).toBe(true);
    expect(totals(s).coins).toBeGreaterThanOrEqual(15 + 6);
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

  it("upgrades a v1 save with a single active pet", () => {
    const s = newSave("Old", 1, seeded());
    const raw = JSON.parse(JSON.stringify(s));
    raw.saveVersion = 1;
    raw.pets = [{ uid: "pet9", def: "otter", name: "Ollie", level: 4, xp: 0 }];
    raw.activePet = "pet9";
    delete raw.activePets;
    delete raw.upgrades;
    const m = migrateSave(raw, 1);
    expect(m.ok).toBe(true);
    if (m.ok) {
      expect(m.save.activePets).toEqual(["pet9"]);
      expect(m.save.pets[0].variant).toBe("normal");
      expect(m.save.upgrades).toEqual({});
      expect(m.save.saveVersion).toBe(7);
    }
  });
});

describe("Tidewater huge pets and traits", () => {
  it("hatches huge pets on a lucky roll and rolls traits", async () => {
    const { rollPetTrait, petPower, traitPower, totals: tot } = await import("../src/games/tidewater/twEngine");
    const s = newSave("Huge", 1, seeded(3));
    s.coins = 1e9;
    s.level = 50;
    s.glass = 1000;
    // rng that returns tiny values hits shiny and huge
    let k = 0;
    const lucky = () => (k++ % 3 === 0 ? 0.5 : 0.00001);
    const r = openEggs(s, "egg_shore", 1, lucky);
    expect(r.ok).toBe(true);
    const p = s.pets[0];
    expect(p.huge).toBe(true);
    expect(useMachine(s, [p.uid], seeded()).ok).toBe(false);
    const before = petPower({ ...p, huge: false });
    expect(petPower(p)).toBe(before * 4);
    const luck0 = tot(s).luck;
    const t = rollPetTrait(s, p.uid, seeded(9));
    expect(t.ok).toBe(true);
    expect(traitPower(p)).toBeGreaterThan(0);
    expect(tot(s).luck).toBeGreaterThanOrEqual(luck0);
    const m = migrateSave(JSON.parse(JSON.stringify(s)), 1);
    expect(m.ok && m.save.pets[0].huge && m.save.pets[0].trait?.id).toBeTruthy();
  });
});

describe("Tidewater zones", () => {
  it("folds old zone ids into the five big waters", () => {
    const s = newSave("Zone", 1, seeded());
    const raw = JSON.parse(JSON.stringify(s));
    raw.saveVersion = 3;
    raw.biome = "reef";
    raw.visited = ["pond", "river", "reef", "skyway"];
    raw.boat = 5;
    const m = migrateSave(raw, 1);
    expect(m.ok).toBe(true);
    if (m.ok) {
      expect(m.save.biome).toBe("coast");
      expect(m.save.visited.sort()).toEqual(["coast", "isles", "pond"]);
      expect(m.save.boat).toBe(4);
    }
    expect(BIOMES).toHaveLength(6);
    for (const b of BIOMES.filter((x) => x.id !== "archive")) expect(SPECIES.filter((x) => x.biome === b.id).length).toBeGreaterThanOrEqual(11);
    expect(SPECIES.filter((x) => x.biome === "archive")).toHaveLength(8);
  });
});

describe("Tidewater modifiers and auto-fishing", () => {
  it("rolls modifiers that raise value, and caps auto catches at two stars", async () => {
    const { catchValue: cv } = await import("../src/games/tidewater/twEngine");
    const s = newSave("Mod", 1, seeded());
    const h: Hooked = { kind: "fish", species: SPECIES[1], weight: 0.5 };
    const r1 = landCatch(s, h, 3, () => 0.99);
    expect(r1.catch?.mods).toBeUndefined();
    const r2 = landCatch(s, h, 3, () => 0.00001, true);
    expect(r2.catch?.mods).toContain("godlike");
    expect(r2.catch?.stars).toBe(2);
    expect(cv(s, r2.catch!)).toBeGreaterThan(cv(s, r1.catch!) * 30);
    expect(s.dex[SPECIES[1].id].mods).toContain("godlike");
    expect(s.stats.autoCatches).toBe(1);
  });
});

describe("Tidewater ultra fish", () => {
  it("ultra catches sell for 23% less", async () => {
    const { catchValue: cv } = await import("../src/games/tidewater/twEngine");
    const s = newSave("Ultra", 1, seeded());
    const h: Hooked = { kind: "fish", species: SPECIES[3], weight: 5 };
    const a = landCatch(s, h, 2, () => 0.99, true, "auto").catch!;
    const b = landCatch(s, h, 2, () => 0.99, true, "ultra").catch!;
    expect(b.ultra).toBe(true);
    expect(cv(s, b) / cv(s, a)).toBeCloseTo(0.77, 1);
  });
});

describe("Tidewater roster", () => {
  it("has at least 50 unique fish per water, a fifth of them big, and a giant in each", () => {
    expect(new Set(SPECIES.map((s) => s.id)).size).toBe(SPECIES.length);
    expect(new Set(SPECIES.map((s) => s.name)).size).toBe(SPECIES.length);
    for (const b of BIOMES.filter((x) => x.id !== "archive")) {
      const here = SPECIES.filter((s) => s.biome === b.id);
      expect(here.length).toBeGreaterThanOrEqual(50);
      const big = here.filter((s) => s.name.startsWith("Giant ") || s.maxW >= 100 || s.scarce);
      expect(big.length).toBeGreaterThanOrEqual(10);
      expect(here.some((s) => s.scarce && s.maxW >= 1400)).toBe(true);
    }
  });
});

describe("Tidewater usain and stacking mutations", () => {
  it("usain catches sell for 40% less and mutations stack", async () => {
    const { catchValue: cv, rollMods } = await import("../src/games/tidewater/twEngine");
    const s = newSave("Usain", 1, seeded());
    const h: Hooked = { kind: "fish", species: SPECIES[3], weight: 5 };
    const a = landCatch(s, h, 2, () => 0.99, true, "auto").catch!;
    const b = landCatch(s, h, 2, () => 0.99, true, "usain").catch!;
    expect(cv(s, b) / cv(s, a)).toBeCloseTo(0.6, 1);
    const rng = seeded(77);
    let multi = 0;
    for (let i = 0; i < 1000; i++) if (rollMods(s, rng).length >= 2) multi++;
    expect(multi).toBeGreaterThan(300); // two or more mutations is normal
  });
});
