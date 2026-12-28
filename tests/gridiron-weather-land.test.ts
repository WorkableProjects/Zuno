/** Weather that lands: on each man, on the grass, and on the football. */
import { readFileSync, statSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { firstOf, gustNow, land } from "../src/games/gridiron/field3d/caught";
import { Spray } from "../src/games/gridiron/field3d/spray";
import { GROUND } from "../src/games/gridiron/gmAmbience";
import { airOf } from "../src/games/gridiron/gmSnap";
import { dayAt, dayOf } from "../src/games/gridiron/gmSky";

const sky = (o: Partial<Parameters<typeof firstOf>[2]>) => ({ rain: 0, snow: 0, dust: 0, wind: 0, blow: new THREE.Vector3(), gust: 0, wet: 0, lying: 0, day: 0, ...o });
const out = (o: ReturnType<typeof sky>, seconds: number, speed = 0, down = false, heat = 0, from = new THREE.Vector4(0, 0, 0, 0)) => { for (let t = 0; t < seconds; t += 0.05) land(from, 0.05, speed, down, heat, o); return from; };

describe("weather on a man", () => {
  it("soaks him in the rain, and the longer he is out the more", () => {
    const o = sky({ rain: 0.8, wet: 0.7 }), a = out(o, 10).x, b = out(o, 40).x;
    expect(a).toBeGreaterThan(0.2); expect(b).toBeGreaterThan(a); expect(b).toBeLessThanOrEqual(1);
  });
  it("lets snow pile up while he stands, shakes it off when he runs, and melts it into his shirt", () => {
    const o = sky({ snow: 0.9, lying: 0.6 }), still = out(o, 60), run = out(o, 60, 7);
    expect(still.y).toBeGreaterThan(0.4); expect(run.y).toBeLessThan(still.y * 0.5);
    expect(still.x).toBeGreaterThan(0.1);
    expect(out(o, 60, 0, false, 1).x).toBeGreaterThan(still.x);
  });
  it("puts dust on him, which rain washes off, and mud where he lay", () => {
    const dusty = out(sky({ dust: 0.8, wind: 5 }), 40);
    expect(dusty.z).toBeGreaterThan(0.3);
    const before = dusty.z; expect(out(sky({ rain: 0.8, wet: 0.7 }), 20, 0, false, 0, dusty).z).toBeLessThan(before);
    expect(out(sky({ rain: 0.8, wet: 0.7 }), 1.5, 3, true).w).toBeGreaterThan(0.5);
    expect(out(sky({}), 5, 3, true).w).toBe(0);
  });
  it("leaves him clean on a fair day, and never goes past full", () => {
    const v = new THREE.Vector4(); firstOf(v, 0.5, sky({})); expect(v.length()).toBe(0);
    for (const o of [sky({ rain: 1, wet: 1 }), sky({ snow: 1, lying: 1 }), sky({ dust: 1 })]) for (const x of out(o, 300, 2, true, 1).toArray()) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); }
  });
  it("blows in gusts, and evenly when there are none", () => {
    const all = Array.from({ length: 400 }, (_, i) => gustNow(i * 0.1, 0.9));
    expect(Math.max(...all)).toBeGreaterThan(1.6); expect(Math.min(...all)).toBeGreaterThan(0.2); expect(Math.min(...all)).toBeLessThan(0.8);
    expect(gustNow(3, 0)).toBe(1);
  });
});
describe("weather on the football", () => {
  it("still changes while the game goes on, and hides the field when it is at its worst", () => {
    let moved = 0, blind = 0;
    for (let seed = 1; seed < 60; seed++) {
      const a = dayAt(dayOf("Snow", seed, 14), seed, 14, 2), b = dayAt(dayOf("Snow", seed, 14), seed, 14, 50);
      if (Math.abs(a.fall - b.fall) > 0.1) moved++;
      if (b.fall > 0.55) { blind++; expect(airOf("Snow", seed, 14, 50).murk).toBeGreaterThan(0.3); }
      expect(airOf("Clear", seed, 14, 10).murk ?? 0).toBeLessThan(0.9);
      const wind = airOf("Wind", seed, 14, 30), dust = airOf("Wind", seed, 14, 30, true);
      expect(wind.murk).toBeUndefined(); expect(dust.murk).toBeGreaterThan(0.15); expect(dust.wind).toEqual(wind.wind);
    }
    expect(moved).toBeGreaterThan(25); expect(blind).toBeGreaterThan(5);
  });
});
describe("weather underfoot", () => {
  it("has a recording for every ground, long enough for every sound in it, with its license", () => {
    const credits = readFileSync("public/sounds/gridiron/CREDITS.md", "utf8");
    for (const [name, [slot, many]] of Object.entries(GROUND)) {
      const size = statSync(`public/sounds/gridiron/${name}.mp3`).size;
      // 96 kbit a second.
      expect(size / 12000, name).toBeGreaterThan(slot * many - 0.3);
      expect(credits, name).toContain(`${name}.mp3`);
    }
  });
  it("throws up real drops, and none that are not a number", () => {
    const s = new Spray();
    for (const g of ["water", "snow", "dust"] as const) { s.dive(g, 10, 10, 5, 1, 1); s.dive(g, 10, 10, 0, 0, 0.4); s.step(g, 12, 10, 6, 0); s.off(g, 12, 1.5, 10, 4, 0); }
    for (const k of ["from", "go", "is"]) expect(Array.from(s.mesh.geometry.getAttribute(k).array).every(Number.isFinite), k).toBe(true);
    s.dispose();
  });
});
