import { describe, expect, it } from "vitest";
import { PALETTE, PALETTE_KEYS, REMAPS, isPaletteKey } from "../src/games/kithward/art/palette";
import { checkSprite, sprite } from "../src/games/kithward/art/sprite";
import { ALL_SPRITES } from "../src/games/kithward/art";
import { FONT_CHARS, glyph, GLYPH_H, GLYPH_W } from "../src/games/kithward/art/font";

describe("Kithward palette", () => {
  it("is the fixed Lamplit palette: 32 colours plus Pure", () => {
    expect(PALETTE_KEYS).toHaveLength(33);
    expect(new Set(Object.values(PALETTE)).size).toBe(33);
    for (const v of Object.values(PALETTE)) expect(v).toMatch(/^#[0-9A-F]{6}$/);
  });
  it("remaps only to palette keys", () => {
    for (const [name, r] of Object.entries(REMAPS)) for (const [from, to] of Object.entries(r)) {
      expect(isPaletteKey(from), `${name}.${from}`).toBe(true);
      expect(isPaletteKey(to as string), `${name}.${from}→${to}`).toBe(true);
    }
  });
});

describe("Kithward sprites", () => {
  it("every sprite is the right size and uses palette keys only", () => {
    const problems = Object.entries(ALL_SPRITES).flatMap(([n, d]) => checkSprite(n, d));
    expect(problems).toEqual([]);
    expect(Object.keys(ALL_SPRITES).length).toBeGreaterThan(10);
  });
  it("rejects unknown keys and bad sizes", () => {
    const bad = sprite(3, 2, `
      KXK
      KK`, { K: "ink", X: "neon" as never });
    const p = checkSprite("bad", bad);
    expect(p.some((x) => x.includes("not a palette key"))).toBe(true);
    expect(p.some((x) => x.includes("row 1"))).toBe(true);
    expect(checkSprite("hole", sprite(2, 1, "KZ", { K: "ink" }))[0]).toMatch(/not in the legend/);
  });
});

describe("Kithward pixel font", () => {
  it("has well-formed 5×7 glyphs including digits and letters", () => {
    for (const c of FONT_CHARS) {
      const g = glyph(c);
      expect(g, c).toHaveLength(GLYPH_H);
      for (const row of g) expect(row, c).toHaveLength(GLYPH_W);
    }
    for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") expect(FONT_CHARS).toContain(c);
    expect(glyph("a")).toEqual(glyph("A"));
  });
});
