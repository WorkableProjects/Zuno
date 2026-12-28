import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayAt, dayOf, SKY_SOUNDS, soundOf } from "../src/games/gridiron/gmSky";

const dir = new URL("../public/sounds/gridiron/", import.meta.url), credits = readFileSync(new URL("CREDITS.md", dir), "utf8");

describe("the sound of the weather", () => {
  it("is a recording of its own for every kind, with its source written down", () => {
    const from = new Set<string>();
    for (const k of SKY_SOUNDS) {
      const f = new URL(`sky-${k}.mp3`, dir), row = credits.split("\n").find((l) => l.startsWith(`| sky-${k}.mp3 |`)) ?? "";
      expect(existsSync(f), k).toBe(true);
      expect(statSync(f).size, k).toBeGreaterThan(100_000);
      from.add(/freesound\.org\/s\/(\d+)/.exec(row)?.[1] ?? "");
    }
    expect(from.has("")).toBe(false);
    expect(from.size).toBe(SKY_SOUNDS.length);
    for (const n of [1, 2, 3]) expect(existsSync(new URL(`thunder${n}.mp3`, dir))).toBe(true);
  });
  it("is what the sky is doing: every kind is heard somewhere, dust only where there is dust, nothing under a roof or on a fair day", () => {
    const heard = new Set<string>();
    for (let seed = 1; seed < 400; seed++) for (const w of ["Rain", "Snow", "Wind", "Clear"] as const) for (const min of [0, 20, 45]) {
      const s = soundOf(dayAt(dayOf(w, seed, 9), seed, 9, min), seed % 2 === 0);
      if (!s) continue;
      heard.add(s.sky);
      expect(s.much).toBeGreaterThan(0); expect(s.much).toBeLessThanOrEqual(1);
      if (w === "Wind") expect(s.sky === "dust", String(seed)).toBe(seed % 2 === 0);
      if (w === "Clear") expect(["drizzle", "rain"]).toContain(s.sky);
      if (w === "Snow") expect(["flurries", "snow", "blizzard"]).toContain(s.sky);
    }
    expect([...heard].sort()).toEqual([...SKY_SOUNDS].sort());
    expect(soundOf(dayOf("Dome", 1, 3), true)).toBeNull();
    expect(soundOf({ kind: "sunny", fall: 0, gust: 0.2 }, true)).toBeNull();
  });
});
