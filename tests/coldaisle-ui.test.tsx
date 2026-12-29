import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ColdAisleVista } from "../src/games/coldaisle/ColdAisleVista";
import { createFixtureView } from "../src/games/coldaisle/ui/fixtures";
import { formatMoney, formatNum } from "../src/games/coldaisle/ui/format";
import { Hud } from "../src/games/coldaisle/ui/Hud";
import { LimitsDrawer, BenchDrawer } from "../src/games/coldaisle/ui/Drawers";
import { TitleScreen } from "../src/games/coldaisle/ui/Front";
import { Pace, STEPS } from "../src/games/coldaisle/field3d/pace";
import { specForHardwareKind } from "../src/games/coldaisle/field3d/hardwareRegistry";

const noop = () => {};

describe("Cold Aisle UI shell", () => {
  it("formats numbers deterministically in short and scientific notation", () => {
    expect(formatMoney(420)).toBe("$420");
    expect(formatMoney(12500)).toBe("$12.5K");
    expect(formatNum(2_500_000)).toBe("2.50M");
    expect(formatNum(2_500_000, "scientific")).toBe("2.50e+6");
  });

  it("renders the top HUD line with cash, tokens/s and tightest limit", () => {
    const view = createFixtureView({ era: 1 });
    const html = renderToString(
      createElement(Hud, {
        view,
        saveStatus: { kind: "saved" },
        onOpenLimits: noop,
        onOpenRoom: noop,
        onSave: noop,
        onExit: noop,
      }),
    ).replace(/<!-- -->/g, "");
    expect(html).toContain("Cold Aisle");
    expect(html).toContain("Era 1");
    expect(html).toContain("$420");
    expect(html).toContain("Cooling");
    expect(html).toContain("Tightest limit");
  });

  it("renders all ten limits in the limits drawer and dials in the bench drawer", () => {
    const view = createFixtureView({ era: 1 });
    const limitsHtml = renderToString(createElement(LimitsDrawer, { open: true, view, onClose: noop }));
    for (const name of ["Cooling", "Power", "Memory", "Compute", "Bandwidth", "Intelligence", "Storage", "Data", "Space", "Trust"]) {
      expect(limitsHtml, name).toContain(name);
    }
    const benchHtml = renderToString(
      createElement(BenchDrawer, { open: true, view, onClose: noop, onExpandPlot: noop, onFocusHero: noop, onFocusModel: noop }),
    );
    expect(benchHtml).toContain("Rig 01");
    expect(benchHtml).toContain("Core temp");
    expect(benchHtml).toContain("Buy plot");
  });

  it("renders the title screen and SVG vista fallback cleanly", () => {
    const titleHtml = renderToString(
      createElement(TitleScreen, { latest: null, flying: false, onContinue: noop, onSlots: noop, onExit: noop }),
    );
    expect(titleHtml).toContain("Cold Aisle");
    expect(titleHtml).toContain("Enter room");
    expect(titleHtml).toContain("Save slots");

    const vistaHtml = renderToString(createElement(ColdAisleVista, { caption: true, era: 1 }));
    expect(vistaHtml).toContain("<svg");
    expect(vistaHtml).toContain("Era 1: Spare Room");
  });

  it("steps pace down on slow frames and defines 40 hardware kind specs", () => {
    const pace = new Pace(0, STEPS.length - 1, 20);
    let dropped = false;
    for (let i = 0; i < 60; i++) if (pace.frame(45)) dropped = true;
    expect(dropped).toBe(true);
    expect(pace.step).toBeGreaterThan(0);

    for (let i = 0; i < 40; i++) {
      const s = specForHardwareKind(i);
      expect(s.width).toBeGreaterThan(0);
      expect(s.height).toBeGreaterThan(0);
    }
  });
});
