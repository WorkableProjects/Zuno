import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { launchShow, SHOWS } from "../src/components/ui/launchShow";
import { listEngines } from "../src/games/registry";

describe("opening a game", () => {
  it("has a show for every game, and no two do the same", () => {
    const games = listEngines().map((e) => e.gameType);
    expect(Object.keys(SHOWS).sort()).toEqual([...games].sort());
    expect(new Set(Object.values(SHOWS).map((s) => JSON.stringify([s.act, s.exit]))).size).toBe(games.length);
  });
  it("moves with position, size, turn and opacity only, and lands where it began its moment", () => {
    for (const [g, s] of Object.entries(SHOWS)) {
      for (const k of [...s.act, ...s.exit]) expect(Object.keys(k).filter((x) => !["transform", "opacity", "offset"].includes(x)), g).toEqual([]);
      expect(String(s.exit.at(-1)!.opacity), g).toBe("0");
    }
    expect(readFileSync("src/components/ui/launchShow.css", "utf8")).not.toMatch(/filter:/);
  });
  it("leaves the opening to the button where there is nothing to play it on", () => {
    let opened = 0;
    expect(launchShow("jeopardy", () => opened++)).toBe(false);
    expect(opened).toBe(0);
  });
  it("never grows the tile inside the row, which would cut it off", () => {
    const css = readFileSync("src/components/console/homeMotion.css", "utf8");
    expect(css).not.toMatch(/@keyframes hm-go[^}]*\{[^@]*scale\(1\.\d+\)/);
  });
});
