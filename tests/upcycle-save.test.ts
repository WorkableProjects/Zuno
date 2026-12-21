import { describe, expect, it } from "vitest";
import { INDUSTRIES } from "../src/games/upcycle/upData";
import { newSave, step } from "../src/games/upcycle/upEngine";
import { seedFromString } from "../src/games/upcycle/upRng";
import { validateUpSave } from "../src/games/upcycle/upValidate";
import { buildExportFile, exportText, firstFreeSlot, importText, overwriteLabel, slotInfo } from "../src/games/upcycle/upSave";
import { validateUpcycle } from "../src/game-files/schema/upcycle";
import type { UpSave } from "../src/games/upcycle/upTypes";

const T0 = "2026-01-01T00:00:00.000Z";
const id = (g: number) => INDUSTRIES[g - 1].id;
function played(): UpSave {
  let s = newSave(2, T0, 5);
  for (const k of Object.keys(s.industries)) s.industries[k].level = 3; // Phase 6: Haul bots need floor level 3
  s.currency = 1e9;
  for (let g = 1; g <= 6; g++) s = step(s, [{ type: "buyFloor", industryId: id(g), mode: 10 }, { type: "assignBot", industryId: id(g), bot: "haul" }], 10).save;
  return s;
}
const raw = (s: UpSave) => JSON.parse(JSON.stringify(s)) as Record<string, any>;
function repaired(mut: (r: Record<string, any>) => void) {
  const r = raw(played());
  mut(r);
  const v = validateUpSave(r);
  if (!v.ok) throw new Error(v.errors.join(" "));
  return v;
}

describe("UPCYCLE save round-trip", () => {
  it("a valid save loads unchanged with no warnings", () => {
    const s = played();
    const v = validateUpSave(raw(s));
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.warnings).toEqual([]);
      expect(v.save).toEqual(s);
    }
  });
  it("exports and imports through the Zuno file format", () => {
    const s = played();
    const f = buildExportFile(s);
    expect(validateUpcycle(f as unknown as Record<string, unknown>).ok).toBe(true);
    const back = importText(exportText(s));
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.save).toEqual(s);
    expect(importText("nope").ok).toBe(false);
    expect(importText(JSON.stringify({ ...f, gameType: "tidewater" })).ok).toBe(false);
  });
  it("picks a free slot, else needs an explicit overwrite", () => {
    const i = slotInfo(played());
    expect(firstFreeSlot([i, null, null])).toBe(2);
    expect(firstFreeSlot([i, i, i])).toBeNull();
    expect(overwriteLabel({ ...i, playedS: 4 * 3600 + 12 * 60, act: 6 })).toBe("Overwrite slot 2 (Act 6, 4 h 12 m)");
  });
});

describe("UPCYCLE repair policy (§14), one test per row", () => {
  it("rejects a non-object or a save without saveVersion", () => {
    expect(validateUpSave(null).ok).toBe(false);
    expect(validateUpSave([1, 2]).ok).toBe(false);
    expect(validateUpSave({ currency: 5 }).ok).toBe(false);
  });
  it("rejects a newer saveVersion with an update message", () => {
    const v = validateUpSave({ ...raw(played()), saveVersion: 99 });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.errors[0]).toMatch(/newer version/);
  });
  it("drops unknown ids with a warning", () => {
    const v = repaired((r) => {
      r.industries.ind_99_moon_cheese = { owned: 3 };
      r.constellationNodes.push("node_zz");
      r.legacyTools.legacy_bogus = 2;
    });
    expect(v.save.industries.ind_99_moon_cheese).toBeUndefined();
    expect(v.warnings.filter((w) => /unknown/.test(w))).toHaveLength(3);
  });
  it("replaces NaN, Infinity and non-numeric values", () => {
    const v = repaired((r) => {
      r.currency = "lots";
      r.lifetimeEarnings = NaN;
      r.peakIncomePerSec = Infinity;
    });
    expect(v.save.currency).toBe(0);
    expect(v.save.lifetimeEarnings).toBe(0);
    expect(v.save.peakIncomePerSec).toBe(Number.MAX_VALUE);
    expect(v.warnings.length).toBeGreaterThanOrEqual(3);
  });
  it("clamps negative currency, owned and counts to 0", () => {
    const v = repaired((r) => {
      r.currency = -50;
      r.industries[id(1)].owned = -3;
      r.equity = -1;
    });
    expect(v.save.currency).toBe(0);
    expect(v.save.industries[id(1)].owned).toBe(0);
    expect(v.save.equity).toBe(0);
  });
  it("clamps values above Number.MAX_VALUE", () => {
    const v = repaired((r) => (r.currency = Infinity));
    expect(v.save.currency).toBe(Number.MAX_VALUE);
  });
  it("floors non-integer counts", () => {
    const v = repaired((r) => (r.industries[id(1)].owned = 12.7));
    expect(v.save.industries[id(1)].owned).toBe(12);
    expect(v.warnings.some((w) => /whole number/.test(w))).toBe(true);
  });
  it("unlocks a floor that is owned but locked", () => {
    const v = repaired((r) => {
      r.industries[id(9)].owned = 2;
      r.industries[id(9)].unlocked = false;
    });
    expect(v.save.industries[id(9)].unlocked).toBe(true);
  });
  it("clears automated without a Haul bot", () => {
    const v = repaired((r) => {
      r.industries[id(1)].bots.haul = false;
    });
    expect(v.save.industries[id(1)].automated).toBe(false);
  });
  it("removes cleared Acts that aren't unlocked", () => {
    const v = repaired((r) => (r.clearedActs = [1, 4, 9]));
    expect(v.save.clearedActs).toEqual([1]);
  });
  it("moves currentAct to the highest unlocked Act", () => {
    const v = repaired((r) => (r.currentAct = 8));
    expect(v.save.currentAct).toBe(2);
  });
  it("reseeds a missing or invalid rngState from createdAt", () => {
    const v = repaired((r) => (r.rngState = -4));
    expect(v.save.rngState).toBe(seedFromString(T0));
    const v2 = repaired((r) => delete r.rngState);
    expect(v2.warnings.some((w) => /reseeded/.test(w))).toBe(true);
  });
  it("maps retired ids when a replacement exists (none retired yet: unknown ids drop)", () => {
    const v = repaired((r) => (r.industries.ind_00_retired = { owned: 1 }));
    expect(Object.keys(v.save.industries)).toHaveLength(50);
  });
});

describe("UPCYCLE save format 2 migration (Phase 6)", () => {
  it("loads a format-1 save and gives floors enough levels that nothing goes idle", async () => {
    const { ceiling, runningUnits } = await import("../src/games/upcycle/upEconomy");
    const v1 = raw(played());
    v1.saveVersion = 1;
    for (const st of Object.values(v1.industries) as Array<Record<string, unknown>>) {
      delete st.level;
      delete st.xp;
      delete st.tunedCeiling;
      delete st.upgrades;
    }
    v1.industries[id(1)].owned = 500;
    const v = validateUpSave(v1);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.saveVersion).toBe(2);
    expect(v.warnings.some((w) => /format 1 to 2/.test(w))).toBe(true);
    const st = v.save.industries[id(1)];
    expect(ceiling(st.level)).toBeGreaterThanOrEqual(500);
    expect(runningUnits(st)).toBe(500);
  });
  it("refunds upgrades that exceed the floor's level", () => {
    const v = repaired((r) => {
      r.industries[id(1)].upgrades = { precision: 50, yield: 0, drive: 0 };
    });
    expect(v.save.industries[id(1)].upgrades.precision).toBe(0);
  });
});

describe("UPCYCLE time speed in saves", () => {
  it("keeps a valid speed and repairs an invalid one", () => {
    expect(repaired((r) => (r.timeScale = 10)).save.timeScale).toBe(10);
    const bad = repaired((r) => (r.timeScale = 7));
    expect(bad.save.timeScale).toBe(1);
    expect(bad.warnings.some((w) => /time speed/.test(w))).toBe(true);
  });
});
