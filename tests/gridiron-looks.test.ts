/** Uniforms, builds and ability marks: everything about how a player looks that can be checked without a graphics card. */
import { describe, expect, it } from "vitest";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { abilityOf } from "../src/games/gridiron/sim/abilities/defs";
import { starOf } from "../src/games/gridiron/gmStars";
import { morph, shapeOf } from "../src/games/gridiron/field3d/bodyShape";
import { BODIES, DIGITS, inkHex, PANTS, SHELLS, SLEEVES, uniformOf, UNIFORMS } from "../src/games/gridiron/field3d/uniforms";
import { kitOf, kitsFor } from "../src/games/gridiron/field3d/kit";

const L = generateLeague(4);
const lum = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe("uniforms", () => {
  it("gives every club a design, and no two the same helmet or jersey", () => {
    expect(Object.keys(UNIFORMS).length).toBe(32);
    const [helmets, shirts] = [new Set<string>(), new Set<string>()];
    for (const t of L.teams) {
      const u = UNIFORMS[t.abbr];
      expect(u, t.abbr).toBeDefined();
      expect([SHELLS.includes(u.paint), BODIES.includes(u.body), SLEEVES.includes(u.sleeve), PANTS.includes(u.leg), DIGITS.includes(u.digits)]).toEqual([true, true, true, true, true]);
      helmets.add([u.paint, u.finish, ...u.shell.map((i) => inkHex(i, t.colors))].join());
      shirts.add([u.body, u.sleeve, ...u.home.jersey.map((i) => inkHex(i, t.colors))].join());
    }
    expect(helmets.size).toBe(32);
    expect(shirts.size).toBe(32);
  });
  it("has numbers you can read, home and away, and never sends two dark or two light teams out together", () => {
    for (const t of L.teams) for (const away of [false, true]) {
      const k = kitOf(t, away);
      expect(Math.max(contrast(k.jersey, k.number), contrast(k.jersey, inkHex(k.kit!.edge, t.colors))), `${t.abbr} ${away ? "away" : "home"}`).toBeGreaterThan(3);
    }
    for (const h of L.teams) for (const a of L.teams) if (h !== a) { const [x, y] = kitsFor(h, a); expect(contrast(x.jersey, y.jersey), `${a.abbr} at ${h.abbr}`).toBeGreaterThan(1.9); }
  });
  it("designs one for a club nobody has heard of, always the same", () => {
    expect(uniformOf({ abbr: "XYZ", name: "Comets" })).toEqual(uniformOf({ abbr: "XYZ", name: "Comets" }));
    expect(uniformOf({ abbr: "XYZ", name: "Comets" })).not.toEqual(uniformOf({ abbr: "ZZZ", name: "Owls" }));
  });
});

describe("builds", () => {
  const at = (h: number, w: number, x: number, y: number, z: number) => morph(shapeOf(h, w), "body", x, y, z, [0, 0, 0]);
  it("makes a heavy man thick and a light one thin at the same height", () => {
    const belly = [180, 215, 260, 320].map((w) => at(73, w, 0, 1.05, 0.15)[2]);
    const arm = [180, 215, 260, 320].map((w) => at(73, w, 0.4, 1.343, 0.08)[2]);
    const thigh = [180, 215, 260, 320].map((w) => at(73, w, 0.2, 0.65, 0)[0]);
    for (const row of [belly, arm, thigh]) for (let i = 1; i < 4; i++) expect(row[i]).toBeGreaterThan(row[i - 1] * 1.05);
    // Broad, and deep in the middle, but not a ball.
    expect(belly[3] / belly[0]).toBeGreaterThan(1.8);
    expect(belly[3] / belly[0]).toBeLessThan(2.05);
  });
  it("has no seams: a small step on the body is a small step on the man", () => {
    for (const w of [170, 230, 350]) for (let y = 0.02; y < 1.5; y += 0.01) for (const x of [0.05, 0.12, 0.2, 0.28]) {
      const [a, b] = [at(74, w, x, y, 0.08), at(74, w, x, y + 0.01, 0.08)];
      expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), `${w} lb at ${x}, ${y.toFixed(2)}`).toBeLessThan(0.045);
    }
  });
});

describe("ability marks", () => {
  it("marks men with abilities, superstars more, and a takeover most", () => {
    const all = Object.values(L.players);
    for (const p of all) {
      const s = starOf(p.abilities, null);
      expect(s === null, p.dev).toBe(p.dev === "Normal");
      if (s) expect(s.level).toBe(p.abilities!.some((id) => abilityOf(id)?.tier === "takeover") ? 2 : 1);
    }
    const star = all.find((p) => p.dev === "Superstar" && p.pos === "WR")!;
    const takeover = star.abilities!.find((id) => abilityOf(id)?.tier === "takeover")!;
    expect(starOf(star.abilities, takeover)!.level).toBe(3);
    expect(starOf([], null)).toBeNull();
  });
});
