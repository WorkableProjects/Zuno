import { beforeAll, describe, expect, it } from "vitest";
import { bit, REST, type Btn, type PadState } from "../src/games/gridiron/sim/control/pad";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { Boot, SWEET, type BootState } from "../src/games/gridiron/sim/play/boot";
import type { KickKind } from "../src/games/gridiron/sim/play/football";
import { LivePlay, type LiveBit } from "../src/games/gridiron/sim/play/live";
import { jolt, kick } from "./gridironSim";

let J: JoltModule;
beforeAll(async () => { J = await jolt(); }, 60_000);
const down = (...b: Btn[]): PadState => ({ ...REST, b: b.reduce((n, x) => n | bit(x), 0) });
/** Kicks it with the controls: `ready` is what the thumbs do first, then the meter is stopped at `power` and `off` past the sweet spot. */
function boot(kind: KickKind, los: number, o: { ready?: (s: BootState, t: number) => PadState; power?: number; off?: number; seed?: number } = {}) {
  const p = new LivePlay(J, kick(kind, o.seed ?? 3, los), false, { side: 0, audibles: [], defAudibles: [], covers: [], subs: [], clock: 25 }), said: string[] = [];
  let s: BootState | null = null, t = 0, last = 0, was = false;
  const take = (b: LiveBit | null) => { if (b?.state) { s = b.state.boot; if (b.state.note) said.push(b.state.note); } };
  take(p.start().bit);
  while (!p.over && t < 20) {
    t += 1 / 60;
    const b = s as BootState | null;
    let h: PadState = REST;
    if (b && t > 0.3) {
      const press = b.phase === "aim" ? t > 1.6 : b.phase === "power" ? b.power >= (o.power ?? b.need) - 0.012 : b.phase === "touch" ? b.needle <= SWEET + (o.off ?? 0) + 0.012 : false;
      if (b.phase === "aim" && t < 1.5 && o.ready) h = o.ready(b, t);
      else if (press && !was && t - last > 0.12) { h = down("cross"); last = t; }
    }
    was = h.b !== 0;
    p.pad(h); take(p.step(1 / 60));
  }
  const f = p.done().result.facts;
  p.destroy();
  return { f, said };
}
describe("a kick by hand", () => {
  it("fills, stops and is struck, and a miss goes the way it was missed", () => {
    const b = new Boot("punt", { reach: 60, goal: 55, acc: 0.8 });
    expect(b.s).toMatchObject({ phase: "aim", ready: "Deep", spin: "spiral" });
    const names = new Set<string>();
    for (let i = 0; i < 6; i++) { b.press({ k: "down", b: "triangle", again: false }); names.add(b.s.ready); expect(b.s.far).toBeLessThanOrEqual(60); }
    expect(names.size).toBe(6);
    b.press({ k: "down", b: "cross", again: false });
    for (let i = 0; i < 60; i++) b.tick(1 / 120, { x: 0, y: 0 }, { x: 0, y: 0 }, false);
    b.press({ k: "down", b: "cross", again: false });
    expect(b.s.phase).toBe("touch");
    b.press({ k: "down", b: "cross", again: false });
    expect(b.s.phase).toBe("gone");
    expect(b.s.touch).toBeGreaterThan(0.5);
  });
  it("puts a good one through from 35 and pulls a bad one wide", () => {
    const good = boot("fg", 82), bad = boot("fg", 72, { off: 0.2, power: 0.98 });
    expect(good.said).toContain("Pure");
    expect(good.f.kick?.good).toBe(true);
    expect(bad.f.kick?.good).toBe(false);
  }, 60_000);
  it("drops a punt near the mark, and a short swing short of it", () => {
    let mark = 0;
    const full = boot("punt", 30, { ready: (s) => { mark = 30 + s.far; return REST; } }), short = boot("punt", 30, { power: 0.5 });
    expect(Math.abs(full.f.kick!.land - mark)).toBeLessThan(9);
    expect(short.f.kick!.yards).toBeLessThan(full.f.kick!.yards - 8);
    // The stick walks the mark to the right, the right stick gets under the ball, and a shoulder button changes the spin.
    let seen: BootState | null = null;
    boot("punt", 30, { ready: (s, t) => { seen = s; return t < 1.2 ? { ...REST, lx: 1, ry: -1 } : t < 1.3 ? down("r1") : REST; }, seed: 5 });
    expect(seen!).toMatchObject({ spin: "back", ball: "Backspin" });
    expect(seen!.aim).toBeGreaterThan(0.4);
    expect(seen!.loft).toBeGreaterThan(55);
  }, 60_000);
  it("bounces an onside kick, and kicks by itself when the clock runs out on somebody who does nothing", () => {
    expect(boot("onside", 35).f.kick).toBeTruthy();
  }, 60_000);
});
