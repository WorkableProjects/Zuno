import { readFileSync } from "node:fs";
import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MadeShow } from "../src/components/console/MadeShow";
import { TrophyArt, TrophyCup } from "../src/components/console/TrophyArt";
import { cleanCustom } from "../src/lib/customTrophies";
import { ART_MAX, cleanArt, cleanShow, CUP_MOVES, LAYERS, MAX_LAYERS, newLayer, packShow, PRESETS, SHOW_MAX, surprise, WORD_MOVES, type LayerKind } from "../src/lib/trophyShow";

const css = readFileSync(new URL("../src/components/console/madeShow.css", import.meta.url), "utf8");
const seeded = (n: number) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;

describe("a trophy's own animation", () => {
  it("comes back from the database exactly as it was made, and always fits", () => {
    for (const [k, p] of Object.entries(PRESETS)) {
      expect(cleanShow(packShow(p.show)), k).toEqual(p.show);
      expect(packShow(p.show).length, k).toBeLessThan(SHOW_MAX);
    }
    const full = { ...PRESETS.quiet.show, len: 12, layers: [PRESETS.quiet.show.layers[1], ...Array.from({ length: MAX_LAYERS - 1 }, () => ({ ...newLayer("word", 12), t: 10.35, d: 1.65, s: 10, n: 10, word: "W".repeat(24) }))] };
    expect(cleanShow(full)!.layers).toHaveLength(MAX_LAYERS);
    expect(packShow(full).length).toBeLessThanOrEqual(SHOW_MAX);
  });
  it("lets nothing odd in: one trophy exactly, numbers in range, colors that are colors", () => {
    for (const bad of [null, 5, "nope", "{", {}, { layers: [] }, { layers: [{ k: "snow", t: 0, d: 1 }] }, "x".repeat(SHOW_MAX + 1)]) expect(cleanShow(bad)).toBeNull();
    const s = cleanShow({ len: 900, from: "url(x)", sound: "constructor", at: -4, layers: [{ k: "cup", m: "toString", t: 99, d: -1, s: 1e9 }, { k: "cup" }, { k: "__proto__" }, null, { k: "word", word: "   " }, { k: "word", word: "<b>hi</b>", color: "red;}" }] })!;
    expect(s.layers.map((l) => l.k)).toEqual(["cup", "word"]);
    expect(s).toMatchObject({ len: 12, sound: "gold", at: 0, from: "#1b2a4a" });
    expect(s.layers[0]).toMatchObject({ m: "drop", s: 10 });
    for (const l of s.layers) { expect(l.color).toMatch(/^#[0-9a-f]{6}$/); expect(l.t + l.d).toBeLessThanOrEqual(12.001); }
    expect(html(<MadeShow show={s} emblem={null} cup={null} />)).not.toContain("<b>hi");
  });
  it("surprises with something whole every time, and not the same thing", () => {
    const seen = new Set<string>();
    for (let i = 1; i <= 200; i++) { const s = surprise(seeded(i * 7919)); expect(cleanShow(packShow(s)), String(i)).toEqual(s); expect(s.layers.length).toBeGreaterThanOrEqual(4); seen.add(packShow(s)); }
    expect(seen.size).toBe(200);
  });
  it("draws every layer, every way in and every kind of word", () => {
    for (const k of Object.keys(LAYERS) as LayerKind[]) {
      const s = cleanShow({ len: 5, layers: [newLayer("cup", 5), ...(k === "cup" ? [] : [newLayer(k, 5)])] })!, h = html(<MadeShow show={s} emblem={<b />} cup={<em />} />);
      expect(k === "shake" ? h : h.split(`mk-l-${k}`)[1], k).toMatch(k === "shake" ? /mk-shake-/ : /class="mk-/);
    }
    for (const m of Object.keys(CUP_MOVES)) if (m !== "drop" && m !== "halves") expect(css, m).toContain(`.mk-cup[data-m="${m}"]`);
    for (const m of Object.keys(WORD_MOVES)) if (m !== "pop") expect(css, m).toContain(`.mk-word[data-m="${m}"]`);
    // Every animation a rule names is there.
    for (const [, name] of css.matchAll(/animation(?:-name)?: (mk-[a-z-]+)/g)) expect(css, name).toContain(`@keyframes ${name} `);
  });
});

describe("a trophy's own picture", () => {
  const px = "data:image/png;base64,iVBORw0KGgo=";
  it("is a drawn line or a small picture, and nothing else", () => {
    expect(cleanArt("M1 2L3.5 4")).toBe("M1 2L3.5 4");
    expect(cleanArt(px)).toBe(px);
    for (const bad of ["", "L1 2", 'M1 2"/><script>', "https://example.com/a.png", "data:image/svg+xml;base64,AAAA", "data:text/html;base64,AAAA", `${px}${"A".repeat(ART_MAX)}`, 4]) expect(cleanArt(bad)).toBeUndefined();
  });
  it("stands on the cup and in its frame in place of the emblem", () => {
    for (const [art, tag] of [["M1 2L3 4", 'd="M1 2L3 4"'], [px, `href="${px}"`]] as const) {
      const def = { id: "c-1", tier: "gold", emblem: "star", art } as const;
      expect(html(<TrophyCup def={def} />)).toContain(tag);
      expect(html(<TrophyArt def={def} />)).toContain(tag);
    }
  });
  it("travels with the trophy, and a broken one leaves the trophy standing", () => {
    const t = { label: "A", tier: "gold", emblem: "star", when: "now" };
    expect(cleanCustom({ "c-a": { ...t, art: "M1 2L3 4", show: packShow(PRESETS.deep.show) } })[0]).toMatchObject({ art: "M1 2L3 4", show: PRESETS.deep.show });
    const [b] = cleanCustom({ "c-b": { ...t, art: "javascript:1", show: "{" } });
    expect(b).toMatchObject({ label: "A" });
    expect(b.art ?? b.show).toBeUndefined();
  });
});
