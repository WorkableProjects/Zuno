import { describe, expect, it } from "vitest";
import { loudness, pulseOf } from "../src/games/gridiron/field3d/pulse";
import { callOf, Crew } from "../src/games/gridiron/sim/rules/crew";
import { habitsOf, softSpot, stale, takenBy, trades } from "../src/games/gridiron/sim/brain/mind";
import type { V3 } from "../src/games/gridiron/sim/math";

const man = (x: number, z: number, vx = 0, vz = 0) => ({ com: [x, 1, z] as V3, comVel: [vx, 0, vz] as V3 });
describe("one moment, felt everywhere", () => {
  it("is worth something only when it comes off, but a dive always lands", () => {
    expect(pulseOf({ t: 1, kind: "move", move: "hurdle", who: 6, clean: 1 })).toMatchObject({ who: 6, good: true });
    expect(pulseOf({ t: 1, kind: "move", move: "juke", who: 6 })).toBeNull();
    expect(pulseOf({ t: 1, kind: "move", move: "divecatch", who: 7 })).toMatchObject({ worth: 0, lands: [0.6, 0.8] });
    expect(pulseOf({ t: 1, kind: "contact", who: 7 })).toBeNull();
  });
  it("is loudest for the home side, and a flag against the visitors is good news", () => {
    const p = pulseOf({ t: 1, kind: "move", move: "onehand", who: 7, clean: 1 })!, flag = pulseOf({ t: 1, kind: "flag", who: 2 })!;
    expect(loudness(p, true, false)).toBeGreaterThan(loudness(p, false, false));
    expect(loudness(flag, false, false)).toBeGreaterThan(loudness(flag, true, false));
  });
});
describe("officials", () => {
  const near = { id: 1, com: [50, 1, 24] as V3 }, on = { id: 12, com: [50.5, 1, 24] as V3 };
  it("call what they see, and not what is hidden from them", () => {
    const open = new Crew(50).sees("Offensive holding", [50.2, 1.2, 24], [1, 12], [near, on]);
    const wall = Array.from({ length: 60 }, (_, i) => ({ id: 30 + i, com: [50.2 + 1.2 * Math.cos(i / 9.55), 1, 24 + 1.2 * Math.sin(i / 9.55)] as V3 }));
    const shut = new Crew(50).sees("Offensive holding", [50.2, 1.2, 24], [1, 12], [near, on, ...wall, ...wall.map((w) => ({ ...w, com: [50.2 + (w.com[0] - 50.2) * 1.7, 1, 24 + (w.com[2] - 24) * 1.7] as V3 })), ...wall.map((w) => ({ ...w, com: [50.2 + (w.com[0] - 50.2) * 2.4, 1, 24 + (w.com[2] - 24) * 2.4] as V3 }))]);
    expect(open.view).toBeGreaterThan(shut.view);
    expect(callOf(0.05)).toBe(0);
    expect(callOf(open.view)).toBeGreaterThan(0.86);
  });
  it("run with the play", () => {
    const c = new Crew(50);
    for (let i = 0; i < 480; i++) c.run(1 / 120, [80, 1, 24]);
    expect(c.at[2][0]).toBeGreaterThan(65);
    expect(c.at[6][0]).toBeGreaterThan(80);
  });
});
describe("minds", () => {
  it("notice a favorite and a habit after a few", () => {
    const ids = [1, 2, 3, 4, 5, 6, 77, 8, 9, 10, 11];
    expect(habitsOf({ targets: [77, 77, 77, 8, 9, 77], moves: ["hurdle", undefined, "hurdle", "hurdle"] }, ids)).toEqual({ favorite: { who: 6, share: 4 / 6 }, tell: "hurdle" });
    expect(habitsOf({ targets: [77, 77], moves: ["spin"] }, ids)).toEqual({});
    expect(stale("hurdle", { tell: "hurdle" })).toBeLessThan(stale("spin", { tell: "hurdle" }));
  });
  it("find the hole in a zone, and stay when there is none", () => {
    const to = softSpot(man(60, 24), [45, 1, 24], [man(60.6, 24.4)], 50, 48.8)!;
    expect(Math.hypot(to[0] - 60.6, to[2] - 24.4)).toBeGreaterThan(1.5);
    expect(softSpot(man(60, 24), [45, 1, 24], [], 50, 48.8)).toBeNull();
  });
  it("trade men who cross, and leave the one who is taken", () => {
    expect(trades(man(55, 20), man(55, 26), man(54, 24, 0, 6), man(54, 22, 0, -6))).toBe(true);
    expect(trades(man(55, 20), man(55, 26), man(54, 20), man(54, 26))).toBe(false);
    expect(takenBy(man(60, 30), [60, 0, 30], [60, 0, 20], [{ man: man(60, 21), home: [60, 0, 20] }])).toBeGreaterThan(0.8);
  });
});
