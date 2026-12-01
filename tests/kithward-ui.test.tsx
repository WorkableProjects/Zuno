import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { KithwardPlay } from "../src/games/kithward/KithwardPlay";
import { NewGame, Slots, Title } from "../src/games/kithward/ui/screens/Front";
import { Journal } from "../src/games/kithward/ui/Journal";
import { Dialogue } from "../src/games/kithward/ui/Dialogue";
import { BattleHud } from "../src/games/kithward/ui/BattleHud";
import { newAnim } from "../src/games/kithward/ui/battleStage";
import { startBattle } from "../src/games/kithward/battle/battle";
import { blankKithwardFile } from "../src/game-files/schema/kithward";
import { newSave } from "../src/games/kithward/state/save";
import { Input } from "../src/games/kithward/engine/input";
import { migrateSave } from "../src/games/kithward/persist/kwSave";
import { party } from "./kithwardSim";

const html = (el: ReturnType<typeof createElement>) => renderToString(el).replace(/<!-- -->/g, "");

describe("Kithward screens render", () => {
  it("title, slots and new game", () => {
    expect(html(createElement(KithwardPlay, { file: blankKithwardFile(), onExit: () => {} }))).toContain("Kithward");
    const t = html(createElement(Title, { latest: null, onContinue: () => {}, onNew: () => {}, onLoad: () => {}, onExit: () => {} }));
    for (const s of ["Continue", "New game", "Save slots", "Exit to Zuno", "No saved apprentice yet"]) expect(t).toContain(s);
    expect(html(createElement(Slots, { pending: null, clearPending: () => {}, onPlay: () => {}, onNew: () => {}, onBack: () => {} }))).toContain("Slot 3");
    const n = html(createElement(NewGame, { slot: 2, onBegin: () => {}, onBack: () => {} }));
    for (const s of ["Moss cloak", "Gentle", "Wardened", "Begin", "maxLength=\"12\""]) expect(n).toContain(s);
  });
  it("journal, dialogue and battle HUD", () => {
    const s = newSave("Wren", 1);
    s.party = party([["cindle", 6], ["pebbit", 4]], 1);
    const j = html(createElement(Journal, { save: s, notes: ["1 kith couldn't be read"], status: { kind: "saved" }, onClose: () => {}, onSave: () => {}, onQuit: () => {}, onChange: () => {} }));
    for (const x of ["Party", "Fieldbook", "Cindle", "Lv 6", "Field", "couldn&#x27;t be read"]) expect(j).toContain(x);
    expect(html(createElement(Dialogue, { view: { speaker: "Elder Bryn", pages: ["Hello."] }, speed: "normal", onDone: () => {} }))).toContain("Elder Bryn");
    const b = startBattle({ party: s.party, foes: party([["sodwump", 4]], 2), kind: "wild", seed: 1, difficulty: "standard" });
    const hud = html(createElement(BattleHud, { b, save: s, anim: { current: newAnim() }, frame: () => 0, onEnd: () => {}, bar: null }));
    for (const x of ["Sodwump", "Want unknown", "Cindle", "Verve"]) expect(hud).toContain(x);
  });
});

describe("Kithward lifecycle", () => {
  it("input listeners are removed on detach", () => {
    const added = new Map<string, number>();
    const fake = {
      addEventListener: (t: string) => added.set(t, (added.get(t) ?? 0) + 1),
      removeEventListener: (t: string) => added.set(t, (added.get(t) ?? 0) - 1),
    } as unknown as Window;
    const i = new Input();
    for (let n = 0; n < 10; n++) {
      i.attach(fake);
      i.detachAll();
    }
    for (const v of added.values()) expect(v).toBe(0);
  });
});

describe("Kithward save migration v1", () => {
  it("fills missing fields of a minimal old save", () => {
    const m = migrateSave({ version: 1, name: "Old", party: [{ species: "rillet", level: 9 }], area: "mill-run", fieldbook: {} });
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.save.party[0].moves.length).toBeGreaterThan(0);
    expect(m.save.party[0].hp).toBeGreaterThan(0);
    expect(m.save.settings.textSpeed).toBe("normal");
    expect(m.save.commons).toEqual([[]]);
    expect(m.save.area).toBe("brookfield");
    expect(m.save.pos).toEqual([4, 4]);
    const ok = migrateSave({ version: 1, name: "Old", party: [], area: "mill-run", pos: [12, 6], fieldbook: {} });
    expect(ok.ok && ok.save.area === "mill-run" && ok.save.pos.join()).toBe("12,6");
  });
});

describe("Kithward audio", () => {
  it("every slice kith has a cry, SFX never throw without audio, and the theme track is wired", async () => {
    const { CRY_SPECIES, sfx, cry } = await import("../src/games/kithward/audio/kwSfx");
    const { KITH } = await import("../src/games/kithward/data/kith");
    for (const k of KITH) expect(CRY_SPECIES).toContain(k.id);
    expect(() => { sfx("hit"); cry("cindle"); }).not.toThrow();
    const { isSoundTheme } = await import("../src/lib/audio");
    expect(isSoundTheme("kithward")).toBe(true);
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("src/lib/audio.ts", "utf8")).toContain('kithward: ["Kithward.mp3"]');
  });
});

describe("Kithward journal screens", () => {
  it("quests follow the story, map fogs unvisited places, commons and detail render", async () => {
    const { mainStep, MapTab, Commons, Detail } = await import("../src/games/kithward/ui/JournalTabs");
    const s = newSave("Wren", 1);
    expect(mainStep(s)).toMatch(/Elder Bryn/);
    s.flags.push("story.starter", "story.seal1", "story.seal2");
    expect(mainStep(s)).toMatch(/Bellmere/);
    s.flags.push("story.seal3", "story.seal4", "story.hulk", "story.seal5");
    expect(mainStep(s)).toMatch(/Skyrest Waystone/);
    s.flags.push("story.hollow");
    expect(mainStep(s)).toMatch(/Lamplit/);
    s.party = party([["cindle", 6]], 1);
    s.commons = [party([["pebbit", 4]], 2)];
    const map = html(createElement(MapTab, { save: s }));
    expect(map).toContain("Brookfield");
    expect(map).toContain("???");
    expect(html(createElement(Commons, { save: s, onChange: () => {} }))).toContain("Release?");
    expect(html(createElement(Detail, { k: s.party[0], save: s, onChange: () => {}, onClose: () => {} }))).toContain("Ripening");
  });
});
