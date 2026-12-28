import { describe, expect, it } from "vitest";
import { aimThrow, forecast } from "../src/games/gridiron/sim/physics/ball";
import { armSpeed } from "../src/games/gridiron/sim/play/football";
import { aimMiss } from "../src/games/gridiron/sim/play/manual";
import { beyond } from "../src/games/gridiron/sim/abilities/beyond";
import { effectsFor } from "../src/games/gridiron/sim/abilities/effects";

const calm: [number, number, number] = [0, 0, 0], clamp = (v: number) => Math.min(1, Math.max(0, v));
const speed = (thp: number) => armSpeed(clamp((thp - 40) / 59)) * beyond({ thp } as never, effectsFor(undefined, {} as never, 0, null)).armSpeed;
/** As far as he can throw it with all he has: where a ball aimed out of range comes down to a receiver's hands, in yards. */
function reach(thp: number): number {
  const from: [number, number, number] = [0, 2.1, 0], { vel } = aimThrow(from, () => [400, 1.4, 0], speed(thp), calm, 0.35);
  let far = 0;
  for (const up of [0.55, 0.62, 0.7, 0.78, 0.85]) { const s = speed(thp), v: [number, number, number] = [s * Math.cos(up), s * Math.sin(up), 0]; forecast(from, v, calm, 14, (_t, p) => { if (p[1] > 1.4) far = Math.max(far, p[0]); return p[1] < 0; }); }
  expect(vel[0]).toBeGreaterThan(0);
  return far / 0.9144;
}
describe("a passer's arm", () => {
  it("throws farther with every point of throw power, and nothing ends it", () => {
    const at = [50, 60, 70, 80, 90, 99, 110, 130, 160, 200].map((x) => [x, Math.round(reach(x))]);
    console.log(JSON.stringify(at));
    for (let i = 1; i < at.length; i++) expect(at[i][1], `${at[i][0]}`).toBeGreaterThan(at[i - 1][1]);
    expect(at[1][1]).toBeGreaterThan(38); expect(at[5][1]).toBeGreaterThan(64); expect(at[5][1]).toBeLessThan(90);
    expect(at[9][1]).toBeGreaterThan(at[5][1] * 1.5);
  });
  it("puts a controlled ball almost where he wants it at 99, and a little further off with each step down", () => {
    // Metres off at a man 15 yards away: about 14 metres.
    const off = (r: number) => aimMiss(clamp((r - 40) / 59)) * 14;
    expect(off(99)).toBeLessThan(0.05); expect(off(120)).toBe(off(99));
    for (let r = 50; r < 99; r += 7) expect(off(r)).toBeGreaterThan(off(r + 7));
    expect(off(80)).toBeLessThan(0.2); expect(off(60)).toBeLessThan(0.45);
  });
});
