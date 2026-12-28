import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import baked from "../src/games/scenes/stage/baked.json";
import { flipAt, hourTint, poseOf, revealAt } from "../src/games/scenes/stage/painter";
import { startStage, type FromPage } from "../src/games/scenes/stage/stage";
import { SCENE_GAMES, SCENES, variantAt } from "../src/games/scenes/stage/table";
import { listEngines } from "../src/games/registry";

type Cut = { part: number; sx: number; sy: number; sw: number; sh: number; x: number; y: number; w: number; h: number };
const names = Object.entries(SCENES).flatMap(([k, s]) => (s.one ? [k] : [k, `${k}-light`]));
const sheets = baked as unknown as Record<string, { sheet: boolean; cuts: Cut[] }>;

describe("the scenes behind the games", () => {
  it("has one for every game and for the builder, at every hour", () => {
    expect([...SCENE_GAMES].sort()).toEqual([...listEngines().map((e) => e.gameType), "build"].sort());
    for (const g of SCENE_GAMES) for (let h = 0; h < 24; h++) expect(SCENES[variantAt(g, h)], `${g} at ${h}`).toBeDefined();
    // Every place that was baked is seen at some hour.
    const seen = new Set(SCENE_GAMES.flatMap((g) => Array.from({ length: 24 }, (_, h) => variantAt(g, h))));
    expect([...seen].sort()).toEqual(Object.keys(SCENES).sort());
  });
  it("was baked after the last change to the list of parts, and is small", () => {
    expect(Object.keys(sheets).sort()).toEqual([...names].sort());
    let all = 0;
    for (const n of names) {
      const scene = SCENES[n.replace(/-light$/, "")];
      expect(new Set(sheets[n].cuts.map((c) => c.part)).size, `${n}: run scripts/bake-scenes.mjs`).toBe(scene.parts.length);
      for (const f of ["base", "sheet", "still"]) { const p = `public/scenes/${n}.${f}.webp`; expect(existsSync(p), p).toBe(true); all += statSync(p).size; }
      expect(statSync(`public/scenes/${n}.still.webp`).size, n).toBeLessThan(48 * 1024);
    }
    expect(all).toBeLessThan(4 * 1024 * 1024);
  });
  it("starts at rest, exactly like the still picture, and then every scene moves", () => {
    for (const [n, s] of Object.entries(SCENES)) {
      let moved = 0;
      s.parts.forEach((p, i) => {
        const at0 = poseOf(p, i, 0);
        expect([at0.x, at0.y, at0.s, at0.fx, at0.fy].map((v) => +v.toFixed(6)), `${n} ${p.sel}`).toEqual([0, 0, 1, 1, 1]);
        if (!p.r0) expect(at0.r).toBeCloseTo(0);
        if (Array.from({ length: 60 }, (_, k) => poseOf(p, i, k * 0.7)).some((q) => Math.abs(q.x - at0.x) + Math.abs(q.y - at0.y) + Math.abs(q.r - at0.r) + Math.abs(q.a - at0.a) > 0.2) || p.run || p.reveal) moved++;
      });
      expect(moved + s.fx.length, n).toBeGreaterThan(1);
    }
    expect(revealAt(0, 12, 0.5)).toBe(1);
    expect(flipAt(0, 11, 0.4)).toBe(1);
  });
  it("lets nothing that runs jump when it starts", () => {
    for (const n of names) for (const c of sheets[n].cuts) {
      const p = SCENES[n.replace(/-light$/, "")].parts[c.part];
      if (!p.wrap) continue;
      expect(c.x, `${n} ${p.sel}`).toBeGreaterThanOrEqual(p.from ?? 0);
      expect(c.x, `${n} ${p.sel}`).toBeLessThan((p.from ?? 0) + p.wrap);
    }
  });
  it("goes with the hour, gently", () => {
    expect(hourTint(12)[1]).toBe(0);
    for (let h = 0; h < 24; h++) expect(hourTint(h)[1]).toBeLessThan(0.15);
  });
  it("draws in a worker, and never brings the drawings themselves into the app", () => {
    expect(readFileSync("src/games/scenes/StageScene.tsx", "utf8")).toContain("transferControlToOffscreen");
    expect(readFileSync("src/components/dashboard/AmbientBackground.tsx", "utf8")).not.toContain("GameScene");
  });
  it("keeps moving after it was held, sized again or told to go slower", async () => {
    let queue: ((t: number) => void)[] = [], now = 1000, drawn = 0;
    const g = new Proxy({}, { get: (_, k) => (k === "clearRect" ? undefined : k === "createImageData" ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === "setTransform" ? () => void drawn++ : () => undefined), set: () => true });
    const canvas = () => ({ width: 0, height: 0, getContext: () => g });
    vi.stubGlobal("OffscreenCanvas", class { constructor() { return canvas(); } });
    vi.stubGlobal("fetch", async () => ({ ok: true, blob: async () => ({}) }));
    vi.stubGlobal("createImageBitmap", async () => ({}));
    const told: boolean[] = [], stage = startStage((f) => queue.push(f), (m) => told.push(m.ready));
    const run = (ms: number) => { const was = drawn; for (let t = 0; t < ms; t += 16) { now += 16; const q = queue; queue = []; q.forEach((f) => f(now)); } return drawn - was; };
    stage({ do: "on", id: 1, name: "blackjack", root: "/", canvas: canvas(), w: 100, h: 60, hour: 12, light: false, fps: 60, few: false, mine: { count: 3 } } as unknown as FromPage);
    await new Promise((r) => setTimeout(r, 5));
    expect(run(500)).toBeGreaterThan(20);
    expect(told).toEqual([true]);
    stage({ do: "set", id: 1, fps: 15, few: true, hold: false });
    expect(run(1000)).toBeGreaterThan(10);
    stage({ do: "set", id: 1, hold: true });
    expect(run(500)).toBe(0);
    stage({ do: "set", id: 1, hold: false });
    expect(run(1000)).toBeGreaterThan(10);
    stage({ do: "off", id: 1 });
    run(32);
    expect(run(500)).toBe(0);
    vi.unstubAllGlobals();
  });
});
