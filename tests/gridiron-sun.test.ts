/** The sun crosses the sky and the weather changes while a game goes on. */
import { describe, expect, it } from "vitest";
import { airOf } from "../src/games/gridiron/gmSnap";
import { dayAt, dayOf, showerOf, skyNews } from "../src/games/gridiron/gmSky";
import { hourOf, kickoffAt, partOf, sunAt } from "../src/games/gridiron/gmSun";
import { airFor, softOf, weatherFor, weatherOn } from "../src/games/gridiron/field3d/weather";

describe("the sun", () => {
  it("is high at noon in September, low and gone early in December, and lower the farther north", () => {
    expect(sunAt(13, 1, "Miami").up).toBeGreaterThan(60);
    expect(sunAt(13, 1, "Buffalo").up).toBeGreaterThan(sunAt(13, 15, "Buffalo").up + 20);
    expect(sunAt(13, 15, "Seattle").up).toBeLessThan(sunAt(13, 15, "Miami").up - 12);
    expect(sunAt(17.4, 15, "Buffalo").up).toBeLessThan(0);
    expect(sunAt(17.4, 1, "Buffalo").up).toBeGreaterThan(10);
  });
  it("sinks through an afternoon game without a jump, and the light always adds up", () => {
    let last = sunAt(16.4, 11, "Denver", 4);
    const parts = new Set<string>();
    for (let m = 0; m <= 60; m += 0.5) {
      const s = sunAt(hourOf(16.4, m), 11, "Denver", 4);
      expect(Math.hypot(...s.dir)).toBeCloseTo(1, 5);
      expect(s.mix[0] + s.mix[1] + s.mix[2]).toBeCloseTo(1, 5);
      expect(Math.abs(s.up - last.up)).toBeLessThan(4);
      expect(s.up).toBeLessThanOrEqual(last.up + 1e-9);
      for (let k = 0; k < 3; k++) expect(Math.abs(s.mix[k] - last.mix[k])).toBeLessThan(0.45);
      parts.add(partOf(s));
      last = s;
    }
    expect(parts).toEqual(new Set(["dusk", "night"]));
  });
  it("no two afternoons are quite the same", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) { const k = kickoffAt(seed, 1 + (seed % 17)); const s = sunAt(k.hour, 1 + (seed % 17), "Denver", seed % 32); seen.add(s.dir.map((v) => v.toFixed(2)).join()); }
    expect(seen.size).toBeGreaterThan(45);
    expect(kickoffAt(1, 0, "BOWL").slot).toBe("late");
  });
});

describe("weather on the move", () => {
  it("stays within bounds, never jumps, and is the same every time", () => {
    for (const sky of ["Clear", "Rain", "Snow", "Wind"] as const) for (let seed = 1; seed < 40; seed++) {
      const d = dayOf(sky, seed, 5);
      let was = dayAt(d, seed, 5, 0);
      for (let m = 0.5; m <= 60; m += 0.5) {
        const now = dayAt(d, seed, 5, m);
        for (const v of [now.fall, now.wet, now.fog, now.cloud, now.gust]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
        expect(Math.abs(now.fall - was.fall)).toBeLessThan(0.3);
        expect(Math.abs(now.cloud - was.cloud)).toBeLessThan(0.35);
        was = now;
      }
      expect(dayAt(d, seed, 5, 33)).toEqual(dayAt(d, seed, 5, 33));
    }
    const dome = dayOf("Dome", 3, 5);
    expect(dayAt(dome, 3, 5, 40)).toEqual(dome);
  });
  it("some fair days get a shower that wets the ball and then dries", () => {
    let seed = 1;
    while (!showerOf(dayOf("Clear", seed, 6), seed, 6)) seed++;
    const d = dayOf("Clear", seed, 6), s = showerOf(d, seed, 6)!, mid = s.from + s.long / 2;
    expect(dayAt(d, seed, 6, Math.max(0, s.from - 6)).fall).toBe(0);
    expect(weatherOn(dayAt(d, seed, 6, mid), airOf("Clear", seed, 6, mid)).sky).toBe("rain");
    expect(airOf("Clear", seed, 6, mid).wet).toBeGreaterThan(0.05);
    expect(airOf("Clear", seed, 6, 2).wet).toBe(0);
    const said = Array.from({ length: 60 }, (_, m) => skyNews(d, seed, 6, m)).filter(Boolean);
    expect(said).toContain("The rain is moving in");
    expect(said).toContain("The rain has stopped");
  });
  it("blends the light smoothly and greys it with the clouds", () => {
    const w = weatherFor("clear", 2);
    expect(airFor("day", w, false, [1, 0, 0]).top).toBe(airFor("day", w, false).top);
    const half = airFor("dusk", w, false, [0.5, 0.5, 0]);
    expect(half.top).not.toBe(airFor("day", w, false).top);
    expect(half.far).toBeGreaterThan(100);
    expect(softOf({ ...w, cloud: 0.1 })).toBe(0);
    expect(softOf({ ...w, cloud: 0.95 })).toBeGreaterThan(0.7);
  });
});
