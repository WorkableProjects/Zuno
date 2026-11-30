import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { validateGameFile, validateGameFileText } from "../src/game-files/schema/validateGameFile";
import { KITHWARD_TYPE, blankKithwardFile, checkKithwardSave } from "../src/game-files/schema/kithward";
import { getEngine } from "../src/games/registry";
import { buildExportFile, importText, migrateSave, exportText } from "../src/games/kithward/persist/kwSave";
import { addKith, newSave } from "../src/games/kithward/state/save";
import { createKith } from "../src/games/kithward/kith/instance";
import { mulberry32 } from "../src/games/kithward/engine/rng";

const withParty = () => {
  const s = newSave("Wren", 2, { seed: 9 });
  const rng = mulberry32(4);
  addKith(s, createKith("cindle", 5, rng, "k1", "brookfield"));
  addKith(s, createKith("pebbit", 3, rng, "k2", "mill-run"));
  s.fieldbook.cindle = { seen: true, befriended: true, lamplit: false };
  return s;
};

describe("Kithward registration", () => {
  it("registers as a solo game with its own type", () => {
    const e = getEngine(KITHWARD_TYPE)!;
    expect(e.title).toBe("Kithward");
    expect(e.players).toBe("solo");
    expect(getEngine("rpg")!.title).not.toBe("Kithward");
  });
  it("ships a sample file that validates and opens the slot screen", () => {
    const v = validateGameFileText(readFileSync("public/samples/kithward.zuno.json", "utf8"), KITHWARD_TYPE);
    expect(v.ok).toBe(true);
    if (v.ok) expect((v.file.content as { save: unknown }).save).toBeNull();
    expect(validateGameFile(blankKithwardFile()).ok).toBe(true);
  });
});

describe("Kithward saves", () => {
  it("shape-checks untrusted saves", () => {
    expect(checkKithwardSave(null)).toBeTruthy();
    expect(checkKithwardSave({ version: 2 })).toBeTruthy();
    expect(checkKithwardSave({ ...newSave("A", 1), saveVersion: 99 })).toMatch(/newer/);
    expect(checkKithwardSave(newSave("A", 1))).toBeNull();
  });
  it("round-trips through export and import", () => {
    const s = withParty();
    const r = importText(exportText(s));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.save.party.map((k) => k.species)).toEqual(["cindle", "pebbit"]);
    expect(r.save.party[0]).toEqual(s.party[0]);
    expect(r.save.name).toBe("Wren");
    expect(r.save.fieldbook.cindle.befriended).toBe(true);
    expect(buildExportFile(s).gameType).toBe("kithward");
  });
  it("recovers from unknown ids and damaged fields without throwing", () => {
    const raw = JSON.parse(JSON.stringify(withParty())) as Record<string, unknown>;
    (raw.party as unknown[]).push({ species: "not-a-kith", level: 3 }, "junk");
    (raw.party as Array<Record<string, unknown>>)[0].moves = ["wickflare", "gone-move", "wickflare"];
    (raw.party as Array<Record<string, unknown>>)[1].hp = 99999;
    raw.bag = { "plain-knot": 3, "mystery-item": 2, tonic: -4 };
    raw.area = "nowhere";
    raw.fieldbook = { cindle: { befriended: true }, ghost: { seen: true } };
    raw.flags = ["story.a", 7, "story.a"];
    const m = migrateSave(raw, 1);
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.save.party).toHaveLength(2);
    expect(m.save.party[0].moves).toEqual(["wickflare"]);
    expect(m.save.party[1].hp).toBeLessThan(100);
    expect(m.save.bag).toEqual({ "plain-knot": 3, "wardens-lantern": 1 });
    expect(m.save.area).toBe("brookfield");
    expect(Object.keys(m.save.fieldbook)).toEqual(["cindle"]);
    expect(m.save.flags).toEqual(["story.a"]);
    expect(m.notes.join(" ")).toMatch(/2 kith couldn't be read/);
  });
  it("rejects garbage with a reason", () => {
    for (const bad of [undefined, 5, "x", [], { version: 1 }]) {
      const m = migrateSave(bad);
      expect(m.ok).toBe(false);
    }
    expect(importText("{not json").ok).toBe(false);
    expect(importText(JSON.stringify(blankKithwardFile())).ok).toBe(false);
  });
});
