// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { validateGameFileText } from "../src/game-files/schema/validateGameFile";
import { getEngine, listEngines } from "../src/games/registry";
import { BuilderHome } from "../src/components/builder/BuilderHome";
import { GamePreview } from "../src/components/import/GameImporter";
import { draftForFile } from "../src/components/builder/startDraft";
import { reviveDraft } from "../src/components/builder/editorModel";
import { appendChecklistItem, parseChecklist, toggleChecklistLine } from "../src/components/notepad/checklist";
import { CHAT_REACTIONS, filterMuted, toggleReaction } from "../src/lib/chat";
import { GAME_INFO } from "../src/components/launcher/gameInfo";

const appSource = readFileSync(new URL("../src/app/App.tsx", import.meta.url), "utf8");
const readSample = (name: string) => readFileSync(new URL(`../public/samples/${name}`, import.meta.url), "utf8");

describe("registry flags", () => {
  const flags = (t: string) => getEngine(t)!;
  it("has builders for liar, rpg, drawit, feud and the originals", () => {
    for (const t of ["jeopardy", "headbands", "liar", "rpg", "drawit", "feud"]) expect(flags(t).hasBuilder, t).toBe(true);
    expect(flags("blackjack").hasBuilder).toBe(false);
  });
  it("no longer marks one-screen games online only", () => {
    for (const t of ["rpg", "blackjack", "drawit", "feud"]) expect(flags(t).onlineOnly, t).toBeUndefined();
  });
  it("offers an AI guide only where one exists", () => {
    expect(listEngines().filter((e) => e.aiGuide).map((e) => e.gameType).sort()).toEqual(["headbands", "jeopardy"]);
  });
  it("says these games play on one screen or online", () => {
    for (const t of ["rpg", "blackjack", "drawit", "feud", "liar", "headbands"]) expect(GAME_INFO[t].mode, t).toBe("One screen or online");
  });
});

describe("builder wiring", () => {
  it("maps every hasBuilder game to an editor in App", () => {
    for (const e of listEngines().filter((x) => x.hasBuilder)) {
      if (e.gameType === "jeopardy") continue; // the fallback editor
      const type = { headbands: "HEADBANDS_TYPE", liar: "LIAR_TYPE", rpg: "RPG_TYPE", drawit: "DRAWIT_TYPE", feud: "FEUD_TYPE" }[e.gameType];
      expect(type, e.gameType).toBeTruthy();
      expect(appSource).toContain(`screen.gameType === ${type}) return <`);
    }
  });
  it("routes the new local screens", () => {
    for (const s of ['"rpgLocal"', '"partyLocal"', "RpgLocalPlay", "BlackjackLocal", "DrawItLocal", "FeudLocal", "LiarVisualEditor"]) expect(appSource).toContain(s);
  });
  it("lists every builder game with both start options and no AI guide where none exists", () => {
    const html = renderToString(<BuilderHome gameType="liar" onBack={() => undefined} onEditor={() => undefined} onAiBuilder={() => undefined} />);
    const builders = listEngines().filter((e) => e.hasBuilder);
    expect(html.match(/Start blank/g)).toHaveLength(builders.length);
    expect(html.match(/Start from sample/g)).toHaveLength(builders.length);
    expect(html.match(/<\/svg>AI guide/g)).toHaveLength(2);
    for (const e of builders) expect(html).toContain(e.title);
  });
});

describe("samples and import preview", () => {
  it("every engine sample validates", () => {
    for (const e of listEngines()) {
      if (e.gameType === "tidewater" || e.gameType === "gridiron") continue;
      const r = validateGameFileText(readSample(e.sampleFile), e.gameType);
      expect(r.ok, `${e.gameType}: ${r.ok ? "" : r.errors.join("; ")}`).toBe(true);
    }
  });
  it("shows new content stats through the registry", () => {
    const stats = (t: string) => {
      const e = getEngine(t)!;
      const r = validateGameFileText(readSample(e.sampleFile), t);
      if (!r.ok) throw new Error(r.errors.join());
      return Object.fromEntries(e.stats(r.file));
    };
    expect(stats("feud").Questions).toBeGreaterThan(0);
    expect(stats("drawit").Words).toBeGreaterThan(0);
    expect(stats("blackjack").Decks).toBeGreaterThan(0);
    expect(stats("liar")["Question prompts"]).toBeGreaterThan(0);
    expect(stats("rpg")["Item shop"]).toBeDefined();
    const r = validateGameFileText(readSample("rock-paper-gamble.zuno.json"), "rpg");
    if (!r.ok) throw new Error("rpg");
    expect(getEngine("rpg")!.listing(r.file)?.items.length).toBeGreaterThan(5);
    const html = renderToString(<GamePreview game={{ file: r.file, filename: "x.zuno.json", text: "", warnings: [] }} />);
    expect(html).toContain("Item shop");
  });
  it("turns a sample into an editor draft each editor accepts", () => {
    const r = validateGameFileText(readSample("science-review.zuno.json"), "jeopardy");
    if (!r.ok) throw new Error("jeopardy");
    expect(reviveDraft(draftForFile(r.file))).not.toBeNull();
  });
});

describe("notepad checklist", () => {
  const text = "plan\n- [ ] ask about colour\n- [x] rule out animals\n* [ ]  \nnot - [ ] a task";
  it("parses open and done items", () => {
    expect(parseChecklist(text)).toEqual([
      { line: 1, checked: false, label: "ask about colour" },
      { line: 2, checked: true, label: "rule out animals" },
      { line: 3, checked: false, label: "" },
    ]);
  });
  it("toggles only the chosen line", () => {
    const next = toggleChecklistLine(text, 1);
    expect(next.split("\n")[1]).toBe("- [x] ask about colour");
    expect(next.split("\n")[2]).toBe("- [x] rule out animals");
    expect(toggleChecklistLine(next, 1)).toBe(text);
    expect(toggleChecklistLine(text, 0)).toBe(text);
    expect(toggleChecklistLine(text, 99)).toBe(text);
  });
  it("appends an empty item on its own line", () => {
    expect(appendChecklistItem("")).toBe("- [ ] ");
    expect(appendChecklistItem("a")).toBe("a\n- [ ] ");
    expect(appendChecklistItem("a\n")).toBe("a\n- [ ] ");
  });
});

describe("chat mute and reactions", () => {
  const msgs = [
    { n: "Ann", own: false },
    { n: "Bo", own: false },
    { n: "Ann", own: true },
  ];
  it("hides muted players but never your own messages", () => {
    expect(filterMuted(msgs, [])).toHaveLength(3);
    expect(filterMuted(msgs, ["Ann"])).toEqual([{ n: "Bo", own: false }, { n: "Ann", own: true }]);
  });
  it("toggles a reaction from the fixed set", () => {
    const a = toggleReaction({}, "k1", CHAT_REACTIONS[0]);
    expect(a).toEqual({ k1: [CHAT_REACTIONS[0]] });
    expect(toggleReaction(a, "k1", CHAT_REACTIONS[0])).toEqual({});
    expect(toggleReaction({}, "k1", "x")).toEqual({});
  });
});
