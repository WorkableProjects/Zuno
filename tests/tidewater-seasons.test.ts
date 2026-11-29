import { describe, expect, it } from "vitest";
import { SPECIES, MASTERY_THRESHOLDS, SEASON_MODS, FESTIVAL_COLORS } from "../src/games/tidewater/twData";
import {
  newSave, seasonOf, rollHook, landCatch, totals, activeRod, applyBuff, activeBuffs, advanceTime, masteryOf, addMasteryXp, startFestival, finishTournament, festivalOpen, catchValue, bucketLimit, seasonDaysLeft, type Hooked,
} from "../src/games/tidewater/twEngine";

function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

describe("seasons", () => {
  it("rotates every 7 days over a 28-day year", () => {
    expect([1, 7, 8, 14, 15, 21, 22, 28, 29].map(seasonOf)).toEqual(["spring", "spring", "summer", "summer", "autumn", "autumn", "winter", "winter", "spring"]);
    expect(seasonDaysLeft(1)).toBe(7);
    expect(seasonDaysLeft(7)).toBe(1);
  });
  it("seasonal weights change what rolls", () => {
    const count = (day: number) => {
      const s = newSave("T", 1, seeded(3));
      s.day = day;
      s.biome = "pond";
      const rng = seeded(9);
      const c: Record<string, number> = {};
      for (let i = 0; i < 3000; i++) {
        const h = rollHook(s, rng);
        if (h.kind === "fish") c[h.species.shape] = (c[h.species.shape] ?? 0) + 1;
      }
      return c;
    };
    const biomes = new Set(SPECIES.map((x) => x.biome));
    expect(biomes.size).toBeGreaterThan(0);
    const a = count(1), b = count(22);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });
  it("seasons scale market prices", () => {
    const s = newSave("T", 1, seeded());
    const sp = SPECIES.find((x) => SEASON_MODS.spring.price[x.shape] && !SEASON_MODS.winter.price[x.shape])!;
    const c = { uid: "c1", species: sp.id, weight: 1, rarity: sp.rarity, stars: 1, day: 1, biome: sp.biome } as never;
    s.day = 1;
    const spring = catchValue(s, c);
    s.day = 22;
    expect(spring).toBeGreaterThanOrEqual(catchValue(s, c));
  });
});

describe("rod mastery", () => {
  it("earns xp from catches and tiers up", () => {
    const s = newSave("T", 1, seeded());
    const sp = SPECIES.find((x) => x.biome === s.biome && x.rarity === "common")!;
    const hooked: Hooked = { kind: "fish", species: sp, weight: 1 };
    let notes: string[] = [];
    for (let i = 0; i < 30; i++) notes = notes.concat(landCatch(s, hooked, 2, seeded(i + 1)).notes);
    expect(masteryOf(s, s.activeRod).xp).toBeGreaterThanOrEqual(MASTERY_THRESHOLDS[0]);
    expect(masteryOf(s, s.activeRod).tier).toBeGreaterThanOrEqual(1);
    expect(notes.some((n) => /mastery tier 1/.test(n))).toBe(true);
  });
  it("perks feed totals and the bucket", () => {
    const s = newSave("T", 1, seeded());
    const base = totals(s);
    const cap = bucketLimit(s);
    addMasteryXp(s, s.activeRod, 800);
    expect(masteryOf(s, s.activeRod).tier).toBe(4);
    expect(totals(s).luck).toBe(base.luck + 2);
    expect(totals(s).control).toBe(base.control + 3);
    expect(bucketLimit(s)).toBe(cap + 1);
    addMasteryXp(s, s.activeRod, 5000);
    expect(masteryOf(s, s.activeRod).tier).toBe(5);
    expect(activeRod(s).id).toBe(s.activeRod);
  });
});

describe("buffs", () => {
  it("applies, boosts totals and expires", () => {
    const s = newSave("T", 1, seeded());
    const base = totals(s).luck;
    expect(applyBuff(s, "nope", 60)).toBe(false);
    expect(applyBuff(s, "lucky_stew", 120)).toBe(true);
    expect(activeBuffs(s)).toHaveLength(1);
    expect(totals(s).luck).toBeGreaterThan(base);
    advanceTime(s, 60, seeded());
    expect(activeBuffs(s)).toHaveLength(1);
    const notes = advanceTime(s, 70, seeded());
    expect(activeBuffs(s)).toHaveLength(0);
    expect(s.buffs).toHaveLength(0);
    expect(notes.some((n) => /wore off/.test(n))).toBe(true);
    expect(totals(s).luck).toBe(base);
  });
});

describe("festival", () => {
  it("opens late in the season and grants cosmetics only", () => {
    const s = newSave("T", 1, seeded());
    expect(startFestival(s).ok).toBe(false);
    s.day = 6;
    expect(festivalOpen(s)).toBe(true);
    s.coins = 0;
    const glass = s.glass;
    const r = startFestival(s, seeded());
    expect(r.ok).toBe(true);
    expect(s.coins).toBe(0);
    s.tournament!.score = 9999;
    const res = finishTournament(s)!;
    expect(res.place).toBe(1);
    expect(res.coins).toBe(0);
    expect(res.glass).toBe(0);
    expect(res.egg).toBeNull();
    expect(s.coins).toBe(0);
    expect(s.glass).toBe(glass);
    expect(s.cosmetics!.some((c) => c.startsWith("title:"))).toBe(true);
    expect(s.cosmetics!.filter((c) => c.startsWith("color:")).every((c) => FESTIVAL_COLORS.includes(c.slice(6)))).toBe(true);
    expect(festivalOpen(s)).toBe(false);
  });
});
