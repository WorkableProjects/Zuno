import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Just enough of a player to hear whether it is on. */
class Song extends EventTarget {
  static all: Song[] = [];
  paused = true; volume = 1; currentTime = 0; duration = 100; src = ""; loop = false; preload = ""; muted = false;
  constructor() { super(); Song.all.push(this); }
  play() { this.paused = false; this.dispatchEvent(new Event("playing")); return Promise.resolve(); }
  pause() { this.paused = true; }
  load() { /* nothing to fetch */ }
}
const on = () => Song.all.filter((s) => !s.paused).length;
beforeEach(() => {
  Song.all = [];
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  vi.stubGlobal("requestAnimationFrame", (f: (t: number) => void) => setTimeout(() => f(performance.now()), 16)); vi.stubGlobal("window", globalThis); vi.stubGlobal("Audio", Song);
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.resetModules(); });

it("stops the menu music in a game, also when a trophy pops up on the way in", async () => {
  vi.resetModules();
  const a = await import("../src/lib/audio");
  a.setMenuMusic(true);
  await vi.advanceTimersByTimeAsync(4000);
  expect(on()).toBe(1);
  a.setMenuMusic(false);
  await vi.advanceTimersByTimeAsync(100);
  a.yieldMusic(1800);
  await vi.advanceTimersByTimeAsync(9000);
  expect(on()).toBe(0);
  a.setMenuMusic(true);
  await vi.advanceTimersByTimeAsync(4000);
  expect(on()).toBe(1);
});
it("stops it even when no picture is drawn", async () => {
  vi.resetModules();
  const a = await import("../src/lib/audio");
  a.setMenuMusic(true);
  await vi.advanceTimersByTimeAsync(4000);
  vi.stubGlobal("requestAnimationFrame", () => 1);
  a.setMenuMusic(false);
  await vi.advanceTimersByTimeAsync(9000);
  expect(on()).toBe(0);
});
