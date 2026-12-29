/** Contract tests for Cold Aisle inline capability tokens. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEMOS, DEMO_STEPS } from "../src/games/coldaisle/tokens/demos";
import { TOKEN_IDS, TOKEN_ORDER } from "../src/games/coldaisle/tokens/ids";
import { parseTokens } from "../src/games/coldaisle/tokens/parse";
import { TOKENS } from "../src/games/coldaisle/tokens/registry";
import { TokenText } from "../src/games/coldaisle/tokens/TokenText";

const dir = (p: string) => new URL(`../src/games/coldaisle/${p}`, import.meta.url).pathname;
const filesIn = (p: string): string[] => {
  const root = dir(p);
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true })
    .filter((f) => typeof f === "string" && /\.(ts|tsx|js|jsx|json)$/.test(f))
    .map((f) => join(root, f));
};

describe("Cold Aisle capability tokens", () => {
  it("parses tokens without mistaking times or prose for tokens", () => {
    expect(parseTokens("10:30 and a: b are text")).toEqual({
      pieces: [{ kind: "text", text: "10:30 and a: b are text" }],
      unknown: [],
    });
    expect(parseTokens("note:foo: stays text")).toEqual({
      pieces: [{ kind: "text", text: "note:foo: stays text" }],
      unknown: [],
    });
    expect(parseTokens("Run :imageGen: at 10:30 with :gpu::heat:")).toEqual({
      pieces: [
        { kind: "text", text: "Run " },
        { kind: "token", id: "imageGen" },
        { kind: "text", text: " at 10:30 with " },
        { kind: "token", id: "gpu" },
        { kind: "token", id: "heat" },
      ],
      unknown: [],
    });
    expect(parseTokens("Try :nope: and :imageGen:").unknown).toEqual(["nope"]);
  });

  it("has all 25 ids in the registry, parse list, icons and demos", () => {
    expect(TOKEN_ORDER).toHaveLength(25);
    expect(Object.keys(TOKEN_IDS)).toEqual(TOKEN_ORDER);
    expect(Object.keys(TOKENS).sort()).toEqual([...TOKEN_ORDER].sort());
    expect(Object.keys(DEMOS).sort()).toEqual([...TOKEN_ORDER].sort());
    for (const id of TOKEN_ORDER) {
      const def = TOKENS[id];
      expect(def.label, id).toBeTruthy();
      expect(def.steps, id).toBe(DEMO_STEPS);
      const svg = renderToString(createElement(def.Icon, { size: 24 }));
      expect(svg, id).toContain('viewBox="0 0 24 24"');
      expect(svg, id).toContain('stroke-width="2"');
      expect(svg, id).toContain('stroke-linecap="square"');
      expect(svg, id).toContain('stroke="currentColor"');
    }
    const outlines = new Set(TOKEN_ORDER.map((id) => renderToString(createElement(TOKENS[id].Icon, { size: 24 }))));
    expect(outlines.size).toBe(25);
  });

  it("draws every demo deterministically from seed, step and size", () => {
    for (const id of TOKEN_ORDER) {
      const Demo = DEMOS[id];
      const a = renderToString(createElement(Demo, { seed: 123, step: 7, size: 120 }));
      const b = renderToString(createElement(Demo, { seed: 123, step: 7, size: 120 }));
      expect(a, id).toBe(b);
      expect(a.length, id).toBeGreaterThan(40);
      if (id !== "imageGen") {
        expect(renderToString(createElement(Demo, { seed: 123, step: 0, size: 120 })), id)
          .not.toBe(renderToString(createElement(Demo, { seed: 123, step: DEMO_STEPS, size: 120 })));
      }
    }
  });

  it("renders inline icons with a screen-reader label", () => {
    const html = renderToString(createElement(TokenText, { text: "Build :imageGen: at 10:30 with :gpu:" }));
    expect(html).toContain("Build ");
    expect(html).toContain(" at 10:30 with ");
    expect(html).toContain('aria-label="Image generation"');
    expect(html).toContain('aria-label="GPU"');
    expect(html.match(/class="ca-tok-inline"/g)).toHaveLength(2);
  });

  it("finds no unknown token in any game string in data or ui", () => {
    const bad: string[] = [];
    for (const path of [...filesIn("data"), ...filesIn("ui")]) {
      const text = readFileSync(path, "utf8");
      for (const lit of text.matchAll(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g)) {
        const inner = lit[0].slice(1, -1);
        for (const name of parseTokens(inner).unknown) bad.push(`${path}: :${name}:`);
      }
    }
    expect(bad).toEqual([]);
  });
});
