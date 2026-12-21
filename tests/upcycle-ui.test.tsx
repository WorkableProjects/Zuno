import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { INDUSTRIES } from "../src/games/upcycle/upData";
import { newSave, step } from "../src/games/upcycle/upEngine";
import { ActRail, FloorCard, Ledger, SupplyRibbon, SystemPanel, nextGoalText } from "../src/games/upcycle/UpcycleHud";
import { UpcyclePlay } from "../src/games/upcycle/UpcyclePlay";
import { blankUpcycleFile } from "../src/game-files/schema/upcycle";
import { getEngine } from "../src/games/registry";
import type { UpSave } from "../src/games/upcycle/upTypes";

const html = (el: ReturnType<typeof createElement>) => renderToString(el).replace(/<!-- -->/g, "");
const id = (g: number) => INDUSTRIES[g - 1].id;

function actTwo(): UpSave {
  let s = newSave(1, "2026-01-01T00:00:00.000Z", 3);
  for (const k of Object.keys(s.industries)) s.industries[k].level = 3; // Phase 6: Haul bots need floor level 3
  s.currency = 1e9;
  for (let g = 1; g <= 6; g++) s = step(s, [{ type: "buyFloor", industryId: id(g), mode: 10 }, { type: "assignBot", industryId: id(g), bot: "haul" }], 10).save;
  return step(s, [{ type: "selectAct", act: 2 }], 10).save;
}

describe("UPCYCLE play screen renders", () => {
  it("is registered as a solo engine with its own track and font", () => {
    const e = getEngine("upcycle")!;
    expect(e.players).toBe("solo");
    expect(e.artwork).toBeNull();
    expect(e.hasBuilder).toBe(false);
    expect(e.font?.family).toBe("Alfa Slab One");
  });
  it("opens on the save slots", () => {
    const out = html(createElement(UpcyclePlay, { file: blankUpcycleFile(), onExit: () => {} }));
    expect(out).toContain("Slot 1");
    expect(out).toContain("Import a save");
  });
  it("draws the rail, floor card, ribbon, systems and ledger for an Act 2 run", () => {
    const s = actTwo();
    const rail = html(createElement(ActRail, { save: s, onAct: () => {} }));
    expect(rail).toContain("Act 1, Street Hustle, 5 of 5 floors automated");
    expect(rail).toContain("Act 3, locked");
    const card = html(createElement(FloorCard, { save: s, d: INDUSTRIES[6], mode: 10, onMode: () => {}, actions: { buy: () => {}, bot: () => {} } }));
    expect(card).toContain("Junk Mail Pulping");
    expect(card).toContain("Haul bot");
    const locked = html(createElement(FloorCard, { save: s, d: INDUSTRIES[8], mode: 1, onMode: () => {}, actions: { buy: () => {}, bot: () => {} } }));
    expect(locked).toContain("Automate Garage Sale Flipping to unlock");
    const ribbon = html(createElement(SupplyRibbon, { save: s }));
    expect(ribbon).toContain("Supply chain");
    expect(ribbon).toContain("Lawn Clippings");
    const sys = html(createElement(SystemPanel, { save: s, onClaim: () => {}, onLiquidate: () => {} }));
    expect(sys).toContain("Anomalies");
    expect(sys).not.toContain("Market");
    const ledger = html(createElement(Ledger, { save: s, activeId: id(7), onPick: () => {} }));
    expect(ledger).toContain("Soda Can Collecting");
    expect(nextGoalText(s)).toMatch(/\w/);
    for (const out of [rail, card, ribbon, sys, ledger]) expect(out).not.toMatch(/NaN|undefined|Infinity/);
  });
});
