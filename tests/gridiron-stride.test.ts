/** A running man's feet: they land once, stay where they land, and never come up behind his back. */
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { groundLength, stepLength, Strides, swingHeight } from "../src/games/gridiron/field3d/stride";
import { Tumble } from "../src/games/gridiron/field3d/loose";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import type { PlayLog } from "../src/games/gridiron/sim/log/playlog";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { jolt, snap } from "./gridironSim";

let log: PlayLog, s: Strides;
beforeAll(async () => { const J = await jolt(); log = runPlay(J, snap(planOf(OFF_CATALOG[18]), DEF_CATALOG[14].call, 82)).log; s = new Strides(log, log.players.map(() => 1.05)); }, 60_000);

describe("strides", () => {
  it("are as long and as high as a man's", () => {
    expect(stepLength(1.4, 1)).toBeGreaterThan(0.6);
    expect(stepLength(9.5, 1)).toBeLessThan(2.2);
    for (let v = 0; v < 12; v += 0.5) { expect(swingHeight(v, 1)).toBeLessThan(0.47); expect(groundLength(v, 1)).toBeLessThan(stepLength(v, 1) * 1.3); }
  });
  it("hold a planted foot still while he runs over it", () => {
    let planted = 0;
    for (let i = 6; i < 22; i++) for (const side of [1, -1] as const) for (let f = 60; f < log.frames - 8; f += 2) {
      const [a, b] = [s.foot(i, side, f / log.hz), s.foot(i, side, (f + 1) / log.hz)];
      expect(a.ankle.every(Number.isFinite) && a.ankle[1] > 0.05 && a.ankle[1] < 0.75).toBe(true);
      // The ball of the foot, which is what it stands on.
      const ball = (x: typeof a) => { const [c, d] = [Math.cos(x.toe), Math.sin(x.toe)], k = 1.05 * (x.toe < 0 ? 0.13 : 0.13 * c - 0.09 * d); return [x.ankle[0] + x.way[0] * k, x.ankle[2] + x.way[2] * k]; };
      if (!a.planted || !b.planted || s.speed(i, f / log.hz) < 3) continue;
      planted++;
      expect(Math.hypot(ball(a)[0] - ball(b)[0], ball(a)[1] - ball(b)[1])).toBeLessThan(0.005);
    }
    expect(planted).toBeGreaterThan(200);
  });
  it("put one foot down after the other, and give the same answer whenever they are asked", () => {
    const t = 2.4, a = s.foot(7, 1, t);
    s.foot(7, -1, 0.3); s.foot(9, 1, 4);
    expect(s.foot(7, 1, t)).toEqual(a);
    for (let i = 6; i < 11; i++) expect(Math.abs(s.phase(i, t))).toBeLessThan(1);
  });
});
it("a helmet that comes off falls, hops and lies still on the grass, the same way every time", () => {
  const make = () => new Tumble(new THREE.Vector3(10, 1.7, 5), new THREE.Quaternion(), new THREE.Vector3(3, 2.5, 1), 0.13, 7), [a, b] = [make(), make()], [p, q] = [new THREE.Vector3(), new THREE.Vector3()], r = new THREE.Quaternion();
  for (let t = 0; t < 6; t += 0.1) { a.read(t, p, r); b.read(t, q, r); expect(p.equals(q)).toBe(true); expect(p.y).toBeGreaterThan(0.1); }
  a.read(5, p, r); a.read(5.9, q, r);
  expect(p.distanceTo(q)).toBeLessThan(0.08);
  expect(q.y).toBeLessThan(0.2);
  expect(q.distanceTo(new THREE.Vector3(10, 0.13, 5))).toBeGreaterThan(0.8);
});
