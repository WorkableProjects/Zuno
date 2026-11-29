import { describe, expect, it } from "vitest";
import { BIOMES, SPECIES } from "../src/games/tidewater/twData";
import { newSave, eligibleSpecies, landCatch, canTravel, totals, activeBuffs, gameMinutes, type Catch, type Hooked, type TwSave } from "../src/games/tidewater/twEngine";
import { ARCHIVE_LEGEND_ID, ARCHIVE_NOTES, ARCHIVE_UNLOCK_NOTES, TROPHY_MAX, claimCollection, equipTitle, legendAvailable, milestones, mountTrophy, rollNote } from "../src/games/tidewater/twArchive";
import { cook, eat, craftBait, RECIPES } from "../src/games/tidewater/twKitchen";
import { migrateSave } from "../src/games/tidewater/twSave";

function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
const fishOf = (rarity: string, shape?: string) => SPECIES.find((x) => x.rarity === rarity && x.biome !== "archive" && (!shape || x.shape === shape))!;
function addCatch(s: TwSave, sp: (typeof SPECIES)[number], weight = 1): Catch {
  const c: Catch = { uid: `c${s.nextId++}`, species: sp.id, weight, rarity: sp.rarity, stars: 2, day: s.day, biome: sp.biome };
  s.bucket.push(c);
  return c;
}

describe("Sunken Archive content", () => {
  it("adds a sixth water with eight species, one gated legendary", () => {
    expect(BIOMES.map((b) => b.id)).toContain("archive");
    const arc = BIOMES.find((b) => b.id === "archive")!;
    const deep = BIOMES.find((b) => b.id === "deep")!;
    expect(arc.level).toBeGreaterThan(deep.level);
    expect(arc.boat).toBeGreaterThan(deep.boat);
    const here = SPECIES.filter((x) => x.biome === "archive");
    expect(here).toHaveLength(8);
    expect(here.filter((x) => x.rarity === "legendary")).toHaveLength(1);
    expect(here.find((x) => x.rarity === "legendary")!.id).toBe(ARCHIVE_LEGEND_ID);
  });
});

describe("bottle notes", () => {
  it("only drop in deeper waters, in story order, and unlock the Archive after N notes", () => {
    const s = newSave("N", 1, seeded());
    s.biome = "pond";
    expect(rollNote(s, () => 0)).toBeNull();
    expect(s.archive.notes).toEqual([]);
    s.biome = "deep";
    for (let i = 0; i < ARCHIVE_UNLOCK_NOTES - 1; i++) rollNote(s, () => 0);
    expect(s.archive.unlocked).toBe(false);
    s.level = 60;
    s.boat = 4;
    s.coins = 1e6;
    expect(canTravel(s, "archive")).toMatch(/bottle notes/);
    rollNote(s, () => 0);
    expect(s.archive.notes).toEqual(ARCHIVE_NOTES.slice(0, ARCHIVE_UNLOCK_NOTES).map((n) => n.id));
    expect(s.archive.unlocked).toBe(true);
    expect(canTravel(s, "archive")).toBeNull();
    // no roll when the chance misses
    expect(rollNote(s, () => 0.999)).toBeNull();
  });
  it("a landed catch in deep water can reveal a note", () => {
    const s = newSave("N", 1, seeded());
    s.biome = "deep";
    const h: Hooked = { kind: "fish", species: fishOf("common"), weight: 1 };
    const r = landCatch(s, h, 2, () => 0);
    expect(s.archive.notes.length).toBe(1);
    expect(r.notes.join(" ")).toMatch(/Journal/);
  });
});

describe("archive legendary gating", () => {
  it("bites only when unlocked and every note is found", () => {
    const s = newSave("L", 1, seeded());
    s.biome = "archive";
    const has = () => eligibleSpecies(s, "archive", () => 0.5).some((x) => x.id === ARCHIVE_LEGEND_ID);
    expect(has()).toBe(false);
    s.archive.unlocked = true;
    s.archive.notes = ARCHIVE_NOTES.slice(0, 5).map((n) => n.id);
    expect(has()).toBe(false);
    s.archive.notes = ARCHIVE_NOTES.map((n) => n.id);
    expect(legendAvailable(s)).toBe(true);
    expect(has()).toBe(true);
    s.archive.unlocked = false;
    expect(has()).toBe(false);
  });
  it("landing it marks the hunt done and rewards a pet once", () => {
    const s = newSave("L", 1, seeded());
    s.biome = "archive";
    s.archive = { notes: ARCHIVE_NOTES.map((n) => n.id), unlocked: true, legendaryCaught: false };
    const sp = SPECIES.find((x) => x.id === ARCHIVE_LEGEND_ID)!;
    landCatch(s, { kind: "fish", species: sp, weight: 30 }, 3, () => 0.99);
    landCatch(s, { kind: "fish", species: sp, weight: 30 }, 3, () => 0.99);
    expect(s.archive.legendaryCaught).toBe(true);
    expect(s.pets.filter((p) => p.def === "scribecrab")).toHaveLength(1);
    expect(s.cosmetics).toContain("title:archivist");
  });
});

describe("kitchen", () => {
  it("cooking consumes the cheapest matching fish, and eating applies the buff", () => {
    const s = newSave("K", 1, seeded());
    const common = fishOf("common");
    for (let i = 0; i < 4; i++) addCatch(s, common);
    const rare = addCatch(s, fishOf("rare"));
    expect(cook(s, "chowder").ok).toBe(true);
    expect(s.bucket.length).toBe(2);
    expect(s.bucket.some((c) => c.uid === rare.uid)).toBe(true);
    expect(s.pantry.chowder).toBe(1);
    expect(cook(s, "chowder").ok).toBe(false);
    const before = totals(s).bite;
    expect(eat(s, "chowder").ok).toBe(true);
    expect(s.pantry.chowder).toBeUndefined();
    expect(totals(s).bite).toBe(before + 10);
    const b = activeBuffs(s)[0];
    expect(b.until - gameMinutes(s)).toBe(RECIPES.find((r) => r.id === "chowder")!.minutes);
    expect(eat(s, "chowder").ok).toBe(false);
  });
  it("crafts bait from spare fish", () => {
    const s = newSave("K", 1, seeded());
    addCatch(s, fishOf("common"));
    const before = s.bait.worm ?? 0;
    expect(craftBait(s, "c_worm").ok).toBe(true);
    expect(s.bait.worm).toBe(before + 5);
    expect(s.bucket).toHaveLength(0);
    expect(craftBait(s, "c_worm").ok).toBe(false);
  });
});

describe("collections, trophies and titles", () => {
  it("claims a Fishdex milestone only once", () => {
    const s = newSave("C", 1, seeded());
    const here = SPECIES.filter((x) => x.biome === "pond");
    for (const sp of here.slice(0, Math.ceil(here.length / 4))) s.dex[sp.id] = { count: 1, best: 1, firstDay: 1 };
    const m = milestones(s, "pond").find((x) => x.pct === 25)!;
    expect(m.done).toBe(true);
    expect(milestones(s, "pond").find((x) => x.pct === 50)!.done).toBe(false);
    const coins = s.coins;
    const r1 = claimCollection(s, m.id);
    expect(r1.ok).toBe(true);
    expect(s.coins).toBeGreaterThan(coins);
    expect(claimCollection(s, m.id).ok).toBe(false);
    expect(claimCollection(s, "pond:50").ok).toBe(false);
    expect(s.collections).toEqual([m.id]);
  });
  it("100% grants a title and a colour that can be equipped", () => {
    const s = newSave("C", 1, seeded());
    for (const sp of SPECIES.filter((x) => x.biome === "pond")) s.dex[sp.id] = { count: 1, best: 1, firstDay: 1 };
    expect(claimCollection(s, "pond:100").ok).toBe(true);
    expect(s.cosmetics).toContain("title:willow-warden");
    expect(equipTitle(s, "willow-warden").ok).toBe(true);
    expect(s.title).toBe("willow-warden");
    expect(equipTitle(s, "archivist").ok).toBe(false);
  });
  it("caps the trophy room at 12 and keeps the heavier of one species", () => {
    const s = newSave("T", 1, seeded());
    const list = SPECIES.slice(0, TROPHY_MAX + 3);
    const cs = list.map((sp) => addCatch(s, sp, 5));
    for (const c of cs.slice(0, TROPHY_MAX)) expect(mountTrophy(s, c.uid).ok).toBe(true);
    expect(s.trophies).toHaveLength(TROPHY_MAX);
    expect(mountTrophy(s, cs[TROPHY_MAX].uid).ok).toBe(false);
    expect(s.trophies).toHaveLength(TROPHY_MAX);
    const heavy = addCatch(s, list[0], 9);
    expect(mountTrophy(s, heavy.uid).ok).toBe(true);
    expect(s.trophies).toHaveLength(TROPHY_MAX);
    expect(s.trophies.find((t) => t.species === list[0].id)!.weight).toBe(9);
    expect(mountTrophy(s, cs[0].uid).ok).toBe(false);
  });
  it("mounts a Fishdex best", () => {
    const s = newSave("T", 1, seeded());
    s.dex[SPECIES[2].id] = { count: 3, best: 4.2, firstDay: 2 };
    expect(mountTrophy(s, `dex:${SPECIES[2].id}`).ok).toBe(true);
    expect(s.trophies[0].weight).toBe(4.2);
  });
});

describe("migration keeps Archive content", () => {
  it("keeps archive species, biome, notes and trophies, drops unknown ones", () => {
    const s = newSave("M", 1, seeded());
    s.biome = "archive";
    s.visited.push("archive");
    const legend = SPECIES.find((x) => x.id === ARCHIVE_LEGEND_ID)!;
    s.dex[legend.id] = { count: 1, best: 20, firstDay: 3 };
    s.dex.ghost_fish = { count: 1, best: 1, firstDay: 1 };
    s.archive = { notes: [ARCHIVE_NOTES[0].id, "bogus", ARCHIVE_NOTES[1].id, ARCHIVE_NOTES[2].id], unlocked: false, legendaryCaught: true };
    s.trophies = [{ uid: "t1", species: legend.id, weight: 20, rarity: "legendary", stars: 3, day: 3, biome: "archive" }, { uid: "t2", species: "ghost_fish", weight: 1, rarity: "common", stars: 1, day: 1, biome: "pond" }];
    s.bucket.push({ uid: "cx", species: "arc_inkeel", weight: 1, rarity: "common", stars: 1, day: 1, biome: "archive" });
    s.title = "not-earned";
    const m = migrateSave(JSON.parse(JSON.stringify(s)));
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.save.biome).toBe("archive");
    expect(m.save.visited).toContain("archive");
    expect(m.save.dex[legend.id]).toBeDefined();
    expect(m.save.dex.ghost_fish).toBeUndefined();
    expect(m.save.bucket.map((c) => c.species)).toContain("arc_inkeel");
    expect(m.save.archive.notes).toEqual(ARCHIVE_NOTES.slice(0, 3).map((n) => n.id));
    expect(m.save.archive.unlocked).toBe(true);
    expect(m.save.trophies.map((t) => t.uid)).toEqual(["t1"]);
    expect(m.save.title).toBeNull();
  });
});
