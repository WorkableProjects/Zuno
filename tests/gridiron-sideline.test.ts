import { describe, expect, it } from "vitest";
import { J, Sidelines, sidelineNews } from "../src/games/gridiron/field3d/sideline";
import { FIELD } from "../src/games/gridiron/field3d/look";
import type { PlayLog } from "../src/games/gridiron/sim/log/playlog";

const HOME = { id: 1, city: "A", name: "B", abbr: "AB", colors: ["#0B3D91", "#F2B134"] as [string, string] };
const AWAY = { ...HOME, id: 2, colors: ["#8B1E2D", "#EDEDED"] as [string, string] };
const make = (still = false) => new Sidelines(HOME, AWAY, 7, still);
const run = (s: Sidelines, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) s.update(1 / 30, 0);
};
type Crews = Array<{ people: Sidelines["cast"]; figures: { pose: { array: ArrayLike<number> }; mesh: { count: number; instanceMatrix: { array: ArrayLike<number> } } } }>;
const crews = (s: Sidelines) => (s as unknown as { crews: Crews }).crews;
/** Average of one joint over the players of a side. */
const joint = (s: Sidelines, side: 0 | 1, at: number) => {
  const { people, figures } = crews(s)[0];
  const mine = people.flatMap((p, i) => (p.side === side && p.role === "line" ? [figures.pose.array[i * 16 + at]] : []));
  return mine.reduce((a, b) => a + b, 0) / mine.length;
};
const snapshot = (s: Sidelines) => crews(s).map((c) => [Array.from(c.figures.pose.array), Array.from(c.figures.mesh.instanceMatrix.array)]);

describe("the sidelines", () => {
  it("move on their own, and hold still for reduced motion", () => {
    const [alive, still] = [make(), make(true)];
    for (const s of [alive, still]) run(s, 1);
    const before = [snapshot(alive), snapshot(still)];
    for (const s of [alive, still]) run(s, 3);
    expect(snapshot(alive)).not.toEqual(before[0]);
    expect(snapshot(still)).toEqual(before[1]);
  });

  it("cheer on one side and hang their heads on the other", () => {
    const s = make();
    run(s, 1);
    s.react({ kind: "td", side: 1 });
    run(s, 2);
    expect(joint(s, 1, J.armR)).toBeGreaterThan(1.2);
    expect(joint(s, 0, J.headPitch)).toBeGreaterThan(0.4);
  });

  it("back away from a play coming over their line", () => {
    const s = make();
    run(s, 1);
    const near = s.cast.filter((p) => p.side === 0 && p.role === "line").sort((a, b) => Math.abs(a.x - 50) - Math.abs(b.x - 50))[0];
    const was = near.d;
    s.ball(near.x, -1, true);
    run(s, 1);
    expect(near.d).toBeGreaterThan(was + 0.4);
    expect(near.d).toBeLessThan(11);
  });

  it("turn their heads after the ball", () => {
    const s = make();
    s.ball(10, FIELD.midZ, false);
    run(s, 2);
    const left = joint(s, 0, J.headYaw);
    s.ball(100, FIELD.midZ, false);
    run(s, 2);
    expect(joint(s, 0, J.headYaw)).toBeGreaterThan(left + 0.4);
  });

  it("draw fewer people at low quality", () => {
    const s = make();
    const all = crews(s).reduce((n, c) => n + c.figures.mesh.count, 0);
    s.quality("low");
    expect(crews(s).reduce((n, c) => n + c.figures.mesh.count, 0)).toBeLessThan(all * 0.65);
  });

  it("read the play for who it was good for", () => {
    const log = { players: [{ team: 0 }, { team: 1 }] } as PlayLog;
    const news = (kind: "interception" | "touchdown" | "whistle", who?: number, gain = 0) => sidelineNews({ t: 1, kind, who }, log, [1, 0], gain, false);
    expect(news("interception", 1)).toEqual({ kind: "turnover", side: 0 });
    expect(news("touchdown", 0)).toEqual({ kind: "td", side: 1 });
    expect(news("whistle", undefined, 25)).toEqual({ kind: "big", side: 1 });
    expect(news("whistle", undefined, 4)).toBeNull();
  });
});
