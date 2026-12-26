import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AchievementsPanel } from "../src/games/upcycle/AchievementsPanel";
import { ACHIEVEMENTS, checkAchievements, loadAchievements } from "../src/games/upcycle/upAchievements";
import { INDUSTRIES } from "../src/games/upcycle/upData";
import { newSave, step } from "../src/games/upcycle/upEngine";

const fresh = () => newSave(1, "2026-01-01T00:00:00.000Z", 7);

describe("UPCYCLE achievements", () => {
  it("has exactly 62 unique ach_ ids", () => {
    expect(ACHIEVEMENTS).toHaveLength(62);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(62);
    for (const a of ACHIEVEMENTS) expect(a.id).toMatch(/^ach_/);
  });
  it("is total and false on a fresh save", () => {
    const s = fresh();
    for (const a of ACHIEVEMENTS) expect(a.test(s), a.id).toBe(false);
  });
  it("is pure and reports each id once", () => {
    const s = fresh();
    s.stats.manualActions = 150;
    const have = {};
    const a = checkAchievements(s, have, 1000);
    expect(have).toEqual({});
    expect(a.fresh.map((x) => x.id)).toEqual(["ach_manual_1", "ach_manual_100"]);
    const b = checkAchievements(s, a.have, 2000);
    expect(b.fresh).toHaveLength(0);
    expect(b.have.ach_manual_1).toBe(1000);
  });
  it("unlocks first purchase and first bot from stepped commands", () => {
    let s = fresh();
    s.currency = 1e6;
    const id = INDUSTRIES[0].id;
    s.industries[id].level = 3; // Phase 6: Haul bots need floor level 3
    s = step(s, [{ type: "buyFloor", industryId: id, mode: 1 }, { type: "assignBot", industryId: id, bot: "haul" }], 0).save;
    const ids = checkAchievements(s, {}, 1).fresh.map((x) => x.id);
    expect(ids).toContain("ach_first_purchase");
    expect(ids).toContain("ach_first_bot");
  });
  it("loads safely without storage and the panel shows the total", () => {
    expect(loadAchievements()).toEqual({});
    expect(renderToString(createElement(AchievementsPanel, { have: {}, onClose: () => {} }))).toContain("of 62");
  });
});

describe("UPCYCLE missable trophies", () => {
  it("are lost for that save once an anomaly is claimed or the market crashes", () => {
    const has = (id: string, claimed: number, crashes: number) => { const s = fresh(); s.clearedActs = [1, 2, 3, 4, 5, 6, 7]; s.stats.anomaliesClaimed = claimed; s.stats.crashes = crashes; s.stats.liquidations = 3; return ACHIEVEMENTS.find((a) => a.id === id)!.test(s); };
    expect(has("ach_no_anomaly", 0, 3)).toBe(true);
    expect(has("ach_no_anomaly", 1, 0)).toBe(false);
    expect(has("ach_no_crash", 9, 0)).toBe(true);
    expect(has("ach_no_crash", 0, 1)).toBe(false);
  });
});

describe("UPCYCLE trophy tiers", () => {
  it("has every tier, exactly one Platinum, and 62 in total", async () => {
    const { ACHIEVEMENTS, TIERS, tierCount, PLATINUM_ID } = await import("../src/games/upcycle/upAchievements");
    expect(ACHIEVEMENTS).toHaveLength(62);
    for (const t of TIERS) expect(tierCount(t)).toBeGreaterThan(0);
    expect(tierCount("platinum")).toBe(1);
    expect(ACHIEVEMENTS.find((a) => a.tier === "platinum")!.id).toBe(PLATINUM_ID);
  });
  it("awards Platinum only once every other achievement is unlocked", async () => {
    const { ACHIEVEMENTS, PLATINUM_ID, checkAchievements } = await import("../src/games/upcycle/upAchievements");
    const { newSave } = await import("../src/games/upcycle/upEngine");
    const s = newSave(1, "2026-01-01T00:00:00.000Z", 1);
    const allButOne = Object.fromEntries(ACHIEVEMENTS.filter((a) => a.id !== PLATINUM_ID).slice(1).map((a) => [a.id, 1]));
    expect(checkAchievements(s, allButOne, 2).have[PLATINUM_ID]).toBeUndefined();
    const all = Object.fromEntries(ACHIEVEMENTS.filter((a) => a.id !== PLATINUM_ID).map((a) => [a.id, 1]));
    const r = checkAchievements(s, all, 2);
    expect(r.have[PLATINUM_ID]).toBe(2);
    expect(r.fresh.map((a) => a.id)).toEqual([PLATINUM_ID]);
    expect(checkAchievements(s, r.have, 3).fresh).toEqual([]);
  });
});
