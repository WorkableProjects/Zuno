import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { Minigame } from "../src/games/upcycle/minigames/Minigame";
import { precisionMult } from "../src/games/upcycle/minigames/types";
import type { MinigameInput, MinigameProps } from "../src/games/upcycle/minigames/types";
import { INDUSTRIES } from "../src/games/upcycle/upData";

const input: MinigameInput = { spaceHeld: false, spacePresses: 0, enterPresses: 0, arrow: { dir: null, presses: 0 } };
const html = (el: ReturnType<typeof createElement>) => renderToString(el).replace(/<!-- -->/g, "");
const props = (g: number, over: Partial<MinigameProps> = {}): MinigameProps => ({
  industry: INDUSTRIES[g - 1], accent: "#E0A33A", disabled: false, reducedMotion: false, assist: 0, input, onAction: () => {}, ...over,
});

const HELP: Record<string, string> = {
  scatter_tap: "Space taps the oldest",
  sweep_drag: "hold Space + arrows",
  sort_queue: "Left/Right then Space",
  scratch_reveal: "Space reveals the next square",
  market_exit: "Space sells",
  timing_band: "Space or click strikes",
};

describe("UPCYCLE minigames render", () => {
  for (let g = 1; g <= 10; g++) {
    const ind = INDUSTRIES[g - 1];
    it(`${g} ${ind.name} (${ind.archetype})`, () => {
      const out = html(createElement(Minigame, props(g)));
      expect(out).toContain(`up-mg-${ind.archetype}`);
      expect(out).toContain(`aria-label="${ind.name.replace(/&/g, "&amp;")} minigame"`);
      expect(out).toContain(HELP[ind.archetype]);
      expect(out).not.toMatch(/undefined|NaN/);
    });
  }
  it("assist, disabled and reduced motion variants still render", () => {
    for (const g of [1, 8, 9, 10]) {
      const out = html(createElement(Minigame, props(g, { assist: 3, disabled: true, reducedMotion: true })));
      expect(out).toContain("up-mg-disabled");
      expect(out).not.toMatch(/undefined|NaN/);
    }
  });
  it("hold_in_zone, ratio_dial and stage_build use their own components, not the fallback", () => {
    for (const a of ["hold_in_zone", "ratio_dial", "stage_build"]) {
      const ind = INDUSTRIES.find((d) => d.archetype === a)!;
      const out = html(createElement(Minigame, props(ind.g)));
      expect(out).toContain(`up-mg-${a}`);
      expect(out).not.toContain("Work the floor");
    }
  });
  it("hold_in_zone shows text states alongside the band", () => {
    const out = html(createElement(Minigame, props(15)));
    expect(out).toMatch(/Too cold|In band|Too hot/);
    expect(out).toContain("up-mg-vband");
  });
});

describe("every industry 1-49 renders", () => {
  for (let g = 1; g <= 49; g++) {
    const ind = INDUSTRIES[g - 1];
    it(`${g} ${ind.name} (${ind.archetype}, act ${ind.act})`, () => {
      for (const over of [{}, { assist: 3 as const, disabled: true, reducedMotion: true }]) {
        const out = html(createElement(Minigame, props(g, over)));
        expect(out).toContain(`up-mg-${ind.archetype}`);
        expect(out).toMatch(/<p class="up-mg-help">[^<]{12,}<\/p>/);
        expect(out).not.toMatch(/undefined|NaN/);
      }
    });
  }
});

describe("Precision skill", () => {
  it("renders every archetype with skill precision 5", () => {
    for (const a of ["scatter_tap", "sort_queue", "market_exit", "timing_band", "hold_in_zone", "ratio_dial", "sweep_drag", "scratch_reveal", "stage_build"]) {
      const ind = INDUSTRIES.find((d) => d.archetype === a)!;
      const out = html(createElement(Minigame, props(ind.g, { skill: { precision: 5 } })));
      expect(out).toContain(`up-mg-${a}`);
      expect(out).not.toMatch(/undefined|NaN/);
    }
  });
  it("precisionMult is capped at 2 and defaults to 1", () => {
    expect(precisionMult()).toBe(1);
    expect(precisionMult({ precision: 5 })).toBeCloseTo(1.5);
    expect(precisionMult({ precision: 50 })).toBe(2);
  });
});
