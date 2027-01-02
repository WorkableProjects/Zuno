import { describe, expect, it } from "vitest";
import { blankColdAisleFile, checkColdAisleSave, validateColdAisle } from "../src/game-files/schema/coldaisle";
import {
  buildExportFile,
  defaultGameState,
  exportText,
  importText,
  migrateSave,
  type StoredSave,
} from "../src/games/coldaisle/persist/caSave";

describe("Cold Aisle save schema and migration", () => {
  it("validates a blank Cold Aisle file and rejects invalid save shapes", () => {
    const blank = blankColdAisleFile();
    expect(validateColdAisle(blank as unknown as Record<string, unknown>).ok).toBe(true);
    expect(checkColdAisleSave(null)).toBeTruthy();
    expect(checkColdAisleSave({ version: 2 })).toBeTruthy();
    expect(checkColdAisleSave({ version: 1, seed: 1, era: 11, money: 0, clock: {}, model: {}, servers: [] })).toBeTruthy();
  });

  it("fills defaults for every missing field during migration", () => {
    const sparse = {
      version: 1,
      seed: 42,
      era: 2,
      money: 900,
      clock: { tick: 10 },
      model: { name: "Tiny-1" },
      servers: [],
    };
    const res = migrateSave(sparse, 2);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.record.slot).toBe(2);
    expect(res.record.state.era).toBe(2);
    expect(res.record.state.money).toBe(900);
    expect(res.record.state.model.name).toBe("Tiny-1");
    expect(res.record.state.model.skills.chat).toBe(0);
    expect(res.record.state.automation.reinvest.unlocked).toBe(false);
    expect(res.record.state.feats.count.predictions).toBe(0);
    expect(res.record.state.feats.missables.speedrun).toBe("open");
    expect(res.record.state.settings.notation).toBe("short");
    expect(res.record.state.settings.confirmResets).toBe(true);
  });

  it("round-trips export and import as a .zuno.json file", () => {
    const rec: StoredSave = {
      saveVersion: 1,
      slot: 1,
      updatedAt: 1700000000000,
      label: "Main Room",
      state: defaultGameState(12345, "Helix-1"),
    };
    rec.state.money = 12345.67;
    rec.state.era = 3;
    const text = exportText(rec);
    const file = buildExportFile(rec);
    expect(file.gameType).toBe("coldaisle");

    const imported = importText(text);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.record.state.era).toBe(3);
    expect(imported.record.state.money).toBe(12345.67);
    expect(imported.record.state.model.name).toBe("Helix-1");
  });

  it("reports corrupt JSON cleanly without throwing", () => {
    const bad = importText("{not valid json");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.length).toBeGreaterThan(0);

    const mig = migrateSave("corrupt");
    expect(mig.ok).toBe(false);
  });
});
