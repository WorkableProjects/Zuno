import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { crestColors, crestOf } from "../src/games/gridiron/gmCrests";
import { DEFAULT_TEAMS, generateLeague } from "../src/games/gridiron/gmLeague";
import { TeamLogo } from "../src/games/gridiron/screens/ui";
import { Mark } from "../src/games/gridiron/shell/parts";

const { teams } = generateLeague(3);
const PATH = /^M-?[\d.]+ -?[\d.]+(?:[ML]-?[\d.]+ -?[\d.]+|C-?[\d.]+(?: -?[\d.]+){5}|Q-?[\d.]+(?: -?[\d.]+){3}|Z)*Z$/;

describe("club crests", () => {
  it("has a mark for each of the 32 default clubs, in range and well formed", () => {
    expect(teams).toHaveLength(32);
    for (const t of teams) {
      const c = crestOf(t);
      expect(c, t.name).not.toBeNull();
      for (const s of c!.steps) {
        expect(s.d, t.name).toMatch(PATH);
        for (const v of s.d.match(/-?[\d.]+/g)!) expect(Number.isFinite(Number(v))).toBe(true);
      }
      const n = c!.body.match(/-?[\d.]+/g)!.map(Number);
      expect(Math.min(...n)).toBeGreaterThanOrEqual(6);
      expect(Math.max(...n)).toBeLessThanOrEqual(94);
      const ink = crestColors(t.colors);
      for (const v of Object.values(ink)) expect(v).toMatch(/^#[0-9a-f]{6}$/i);
      expect(new Set(c!.steps.map((s) => s.fill)).size, t.name).toBeGreaterThanOrEqual(3);
    }
  });
  it("gives every club its own silhouette", () => {
    expect(new Set(teams.map((t) => crestOf(t)!.body)).size).toBe(DEFAULT_TEAMS.length);
  });
  it("keeps the generated crest for renamed clubs and clubs with their own letters", () => {
    const t = teams[0];
    expect(crestOf({ ...t, name: "Bisons" })).toBeNull();
    expect(crestOf({ ...t, logo: { ...t.logo, glyph: "QX" } })).toBeNull();
    expect(crestOf({ ...t, name: "constructor", logo: { ...t.logo, glyph: "C" } })).toBeNull();
    const custom = { ...t, name: "Bisons" };
    expect(renderToString(createElement(TeamLogo, { team: custom }))).toContain("</text>");
    expect(renderToString(createElement(Mark, { team: custom }))).toContain("</text>");
  });
  it("draws the same mark in the menus and the broadcast", () => {
    const inside = (html: string) => html.replace(/^<svg[^>]*>/, "");
    for (const t of teams) expect(inside(renderToString(createElement(TeamLogo, { team: t })))).toBe(inside(renderToString(createElement(Mark, { team: t }))));
  });
});
