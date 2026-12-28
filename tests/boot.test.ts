import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BEAT, fold, GAMES, sceneAt, SHORT_FROM, type Look } from "../src/components/intro/boot/beats";
import { bootNow, bootSeen, loadBoot, saveBoot, specialOf, tuneOf } from "../src/components/intro/boot/plan";
import { listEngines } from "../src/games/registry";
import { BOOT_TUNES } from "../src/lib/sfx";

const look: Look = { aspect: 1.78, a: [1, 0.5, 0.4], b: [0.6, 0.5, 1], ink: [1, 1, 1], from: [0, 0], special: false, few: false, home: { mark: [-1.6, 0.9, 0.08], word: [-1.5, 0.9, 0.05] } };
const all = Array.from({ length: Math.round(BEAT.end * 60) }, (_, i) => i / 60);
const store = new Map<string, string>();
beforeEach(() => { store.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }); });

describe("the startup", () => {
  it("shows every game, each in its own color", () => {
    expect(GAMES.length).toBe(listEngines().length);
    expect(new Set(GAMES.map(([s]) => s)).size).toBe(GAMES.length);
  });
  it("is the same every time, fits in one drawing, and has no broken numbers", () => {
    for (const aspect of [1.78, 0.46]) for (const t of all) {
      const f = sceneAt(t, { ...look, aspect });
      expect(f.items.length, `at ${t}`).toBeLessThan(520);
      for (const i of f.items) for (const v of [i.x, i.y, i.z, i.w, i.h, i.turn, i.lean, i.back, i.alpha, ...i.color]) expect(Number.isFinite(v), `${i.shape} at ${t}`).toBe(true);
    }
    expect(sceneAt(1.3, look)).toEqual(sceneAt(1.3, look));
  });
  it("stops dead before the lock, and the halves meet on it", () => {
    const half = (t: number, s: string) => sceneAt(t, look).items.filter((i) => i.shape === s).at(-1)!;
    expect(sceneAt(2.8, look).items.every((i) => i.shape === "markA" || i.shape === "markB")).toBe(true);
    expect(half(2.8, "markA").x).toBeLessThan(half(2.8, "markB").x - 0.4);
    expect(half(BEAT.lock, "markA").x).toBeCloseTo(half(BEAT.lock, "markB").x);
    expect(sceneAt(BEAT.lock - 0.01, look).shock).toBe(-1);
    expect(sceneAt(BEAT.lock, look).shock).toBe(0);
  });
  it("lands the mark on the page's own logo, with nothing dark left", () => {
    const f = sceneAt(BEAT.end, look), m = f.items.filter((i) => i.shape === "markA").at(-1)!;
    expect(f.dark).toBe(0);
    expect([m.x, m.y, m.w].map((v) => +v.toFixed(3))).toEqual([-1.6, 0.9, 0.08]);
  });
  it("flashes once, on the lock: nothing else fills the screen with light", () => {
    // The pictures themselves are measured by scripts/flash-check.mjs. Here: what is large and filled comes once, and nothing twinkles fast.
    const fill = all.map((t) => sceneAt(t, look).items.filter((i) => i.shape === "dot" && i.w > 1).reduce((a, i) => a + i.alpha, 0));
    const ups = fill.map((v, i) => (i > 1 && v - fill[i - 2] > 0.25 ? i / 60 : -1)).filter((t) => t >= 0);
    expect(ups.length).toBeGreaterThan(0);
    for (const t of ups) expect(Math.abs(t - BEAT.lock)).toBeLessThan(0.1);
  });
  it("keeps its sparks on the screen", () => { for (let v = -9; v < 9; v += 0.37) expect(Math.abs(fold(v, 1.3))).toBeLessThanOrEqual(1.3 + 1e-9); });
  it("has one note for each letter, on the same moment in the picture and the sound", () => {
    expect(BEAT.letters.length).toBe(4);
    for (const t of BOOT_TUNES) expect(t.length).toBe(4);
    const sfx = readFileSync("src/lib/sfx.ts", "utf8");
    expect(sfx).toContain(`[${BEAT.letters.join(", ")}][i]`);
    for (const t of [BEAT.lock, BEAT.heart, BEAT.open, BEAT.storm]) expect(sfx, String(t)).toMatch(new RegExp(`at\\(${String(t).replace(".", "\\.")}, `));
    expect(sfx).toContain(`at(${BEAT.game} + i * ${BEAT.each},`);
    expect(SHORT_FROM).toBeLessThan(BEAT.heart);
  });
  it("plays in full once a day, short after that and when the player changes, and not at all when it is off", () => {
    const day = new Date(2026, 5, 3);
    expect(loadBoot()).toBe("full");
    expect(bootNow(false, day)).toBe("full");
    expect(bootNow(true, day)).toBe("short");
    bootSeen(day);
    expect(bootNow(false, day)).toBe("short");
    expect(bootNow(false, new Date(2026, 5, 4))).toBe("full");
    saveBoot("short"); expect(bootNow(false, new Date(2026, 5, 5))).toBe("short");
    saveBoot("off"); expect(bootNow(false, day)).toBe("off");
  });
  it("knows what day it is, and what you just earned", () => {
    expect(specialOf(new Date(2026, 5, 3), 1)).toBe("");
    expect(specialOf(new Date(2026, 5, 4), 2)).toBe("🏆");
    expect(specialOf(new Date(2026, 5, 5), 2)).toBe("");
    expect(specialOf(new Date(2026, 9, 31), 2)).toBe("🎃");
    expect([tuneOf(new Set()), tuneOf(new Set(["z"])), tuneOf(new Set(["shoulderR"]))]).toEqual([0, 1, 2]);
  });
  it("never moves a CSS filter", () => { expect(readFileSync("src/components/intro/boot/boot.css", "utf8")).not.toMatch(/filter:/); });
});
