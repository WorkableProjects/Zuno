import { describe, expect, it } from "vitest";
import { migrateSave, importText, exportText } from "../src/games/kithward/persist/kwSave";
import { newSave } from "../src/games/kithward/state/save";
import { chapterState, continueToChapter, nextChapter } from "../src/games/kithward/state/chapters";
import { CHAPTERS } from "../src/games/kithward/data/chapters";
import { hasMap } from "../src/games/kithward/data/maps";
import { party } from "./kithwardSim";

describe("Kithward chapters", () => {
  it("old v1 saves migrate to Chapter 1 and keep everything", () => {
    const v1 = { ...JSON.parse(JSON.stringify(newSave("Old", 1))), saveVersion: 1 } as Record<string, unknown>;
    delete v1.chapter;
    v1.party = party([["cindle", 20]], 1);
    const m = migrateSave(v1);
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.save.chapter).toBe(1);
    expect(m.save.saveVersion).toBe(2);
    expect(m.save.party[0].level).toBe(20);
    expect(m.notes.join(" ")).toMatch(/format 1 to 2/);
  });
  it("the next chapter stays locked until the finale, and unshipped chapters say so", () => {
    const s = newSave("A", 1);
    const next = nextChapter(s)!;
    expect(chapterState(s, next)).toBe("locked");
    expect(continueToChapter(s, 2)).toMatch(/Finish Chapter 1/);
    s.flags.push("story.finale");
    expect(chapterState(s, next)).toBe(next.ready ? "open" : "soon");
    if (!next.ready) expect(continueToChapter(s, 2)).toMatch(/isn't out yet/);
  });
  it("continuing carries the whole save over and only moves the apprentice", () => {
    const s = newSave("A", 1);
    s.party = party([["lanthorn", 38], ["belfry", 36]], 2);
    s.seals = 5;
    s.coins = 999;
    s.flags.push("story.finale");
    const ch2 = CHAPTERS.find((c) => c.id === 2)!;
    ch2.ready = true; // simulate the chapter shipping
    try {
      expect(continueToChapter(s, 2)).toBeNull();
      expect(s.chapter).toBe(2);
      expect(s.area).toBe(ch2.start.area);
      expect(s.party.map((k) => k.species)).toEqual(["lanthorn", "belfry"]);
      expect([s.seals, s.coins]).toEqual([5, 999]);
      const back = importText(exportText(s));
      expect(back.ok && back.save.chapter).toBe(2);
    } finally {
      ch2.ready = false;
    }
  });
  it("every chapter starts on a real map", () => {
    for (const c of CHAPTERS) expect(hasMap(c.start.area), c.title).toBe(true);
  });
});
