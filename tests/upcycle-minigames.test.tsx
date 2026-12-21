import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { Minigame } from "../src/games/upcycle/minigames/Minigame";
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
  it("phase 2 archetypes use the Work the floor fallback", () => {
    const ind = INDUSTRIES.find((d) => d.archetype === "hold_in_zone" || d.archetype === "ratio_dial" || d.archetype === "stage_build");
    expect(ind).toBeDefined();
    const out = html(createElement(Minigame, props(ind!.g)));
    expect(out).toContain(`up-mg-${ind!.archetype}`);
    expect(out).toContain("Work the floor");
    expect(out).not.toMatch(/undefined|NaN/);
  });
});
