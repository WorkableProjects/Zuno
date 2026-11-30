import { describe, expect, it } from "vitest";
import { startLoop, STEP_MS, type LoopDeps } from "../src/games/kithward/engine/loop";
import { cameraFor } from "../src/games/kithward/engine/camera";
import { integerScale } from "../src/games/kithward/engine/scale";
import { Input } from "../src/games/kithward/engine/input";

function fakeDeps() {
  let t = 0;
  const q = new Map<number, (t: number) => void>();
  let id = 0;
  let vis: ((h: boolean) => void) | null = null;
  const deps: LoopDeps = {
    raf: (cb) => (q.set(++id, cb), id),
    caf: (i) => void q.delete(i),
    now: () => t,
    onVisibility: (cb) => ((vis = cb), () => (vis = null)),
  };
  const advance = (ms: number) => {
    t += ms;
    const cbs = [...q.values()];
    q.clear();
    cbs.forEach((cb) => cb(t));
  };
  return { deps, advance, pending: () => q.size, hide: (h: boolean) => vis?.(h), hasVis: () => !!vis };
}

describe("Kithward loop", () => {
  it("runs a fixed 60 Hz update with one render per frame", () => {
    const f = fakeDeps();
    let updates = 0;
    let renders = 0;
    const loop = startLoop(() => updates++, () => renders++, f.deps);
    for (let i = 0; i < 60; i++) f.advance(STEP_MS);
    expect(updates).toBeGreaterThanOrEqual(59);
    expect(updates).toBeLessThanOrEqual(60);
    expect(renders).toBe(60);
    f.advance(1000);
    expect(updates).toBeLessThan(70); // catch-up is capped
    loop.stop();
    expect(f.pending()).toBe(0);
    expect(f.hasVis()).toBe(false);
  });
  it("pauses while hidden and resumes", () => {
    const f = fakeDeps();
    let updates = 0;
    const loop = startLoop(() => updates++, () => {}, f.deps);
    f.advance(STEP_MS);
    f.hide(true);
    expect(f.pending()).toBe(0);
    expect(loop.running()).toBe(false);
    f.hide(false);
    f.advance(STEP_MS);
    expect(loop.running()).toBe(true);
    loop.stop();
  });
});

describe("Kithward camera and scale", () => {
  it("centres, clamps and centres small maps", () => {
    expect(cameraFor(8, 8, 640, 480, 320, 192)).toEqual({ x: 0, y: 0 });
    expect(cameraFor(400, 300, 640, 480, 320, 192)).toEqual({ x: 240, y: 204 });
    expect(cameraFor(630, 470, 640, 480, 320, 192)).toEqual({ x: 320, y: 288 });
    expect(cameraFor(50, 50, 160, 160, 320, 192).x).toBe(-80);
  });
  it("picks the largest integer scale", () => {
    expect(integerScale(1280, 720, 320, 192)).toBe(3);
    expect(integerScale(360, 640, 320, 192)).toBe(1);
    expect(integerScale(700, 400, 320, 192)).toBe(2);
    expect(integerScale(100, 100, 320, 192)).toBe(1);
  });
});

describe("Kithward input", () => {
  it("tracks held keys from several sources and the latest direction", () => {
    const i = new Input();
    i.down("left", "k");
    i.down("up", "touch");
    expect(i.dir()).toBe("up");
    i.up("up", "touch");
    expect(i.dir()).toBe("left");
    expect(i.pressed.has("left")).toBe(true);
    i.endFrame();
    expect(i.pressed.size).toBe(0);
    i.down("left", "pad");
    i.up("left", "k");
    expect(i.isHeld("left")).toBe(true);
  });
  it("maps gamepad buttons and B+direction to run", () => {
    const i = new Input();
    const btn = (on: number[]) => Array.from({ length: 16 }, (_, k) => ({ pressed: on.includes(k) }));
    const nav = (on: number[], axes = [0, 0]) => ({ getGamepads: () => [{ connected: true, buttons: btn(on), axes }] }) as unknown as Navigator;
    i.pollGamepad(nav([1], [0.9, 0]));
    expect(i.isHeld("right")).toBe(true);
    expect(i.isHeld("run")).toBe(true);
    i.pollGamepad(nav([]));
    expect(i.isHeld("right")).toBe(false);
  });
});
