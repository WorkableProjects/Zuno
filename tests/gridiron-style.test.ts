/** The drawn body language: it may bend a man, never move him, and always the same way for the same moment. */
import { expect, it } from "vitest";
import { Styles } from "../src/games/gridiron/field3d/style";
import { OFF_CATALOG, DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { fingerprint, frameSize, PART_FLOATS } from "../src/games/gridiron/sim/log/playlog";
import { P, PART_COUNT, scaleOf } from "../src/games/gridiron/sim/physics/body";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { jolt, snap } from "./gridironSim";

const J = await jolt();
const SIZE = PART_COUNT * PART_FLOATS;
it("keeps feet on the grass, joints together and the hips where the film has them", () => {
  let moved = 0;
  for (const n of [2, 7, 11]) {
    const { log } = runPlay(J, snap(planOf(OFF_CATALOG[n * 9]), DEF_CATALOG[n * 7].call, 80 + n));
    const print = fingerprint(log);
    const scales = log.players.map((p) => scaleOf({ heightIn: p.heightIn, weightLb: p.weightLb, speed: 0, strength: 0, agility: 0 }));
    const [a, b] = [new Styles(log, "play", scales), new Styles(log, "play", scales)];
    const size = frameSize(22);
    for (let f = 0; f < log.frames; f += 5) for (let i = 0; i < 22; i++) {
      const from = log.data.slice(f * size + i * SIZE, f * size + (i + 1) * SIZE);
      const [x, y] = [from.slice(), from.slice()];
      const holds = log.holder[f] === i;
      const along = a.apply(x, i, f / log.hz, holds);
      b.apply(y, i, f / log.hz, holds);
      expect(x).toEqual(y);
      expect(x.every(Number.isFinite)).toBe(true);
      expect(along).toBe(holds);
      // The hips may sink a little. They never travel.
      expect(Math.hypot(x[0] - from[0], x[2] - from[2])).toBeLessThan(0.001);
      expect(Math.abs(x[1] - from[1])).toBeLessThan(0.22);
      for (const p of [P.footL, P.footR]) expect(x[p * 7 + 1]).toBeGreaterThan(Math.min(0.02, from[p * 7 + 1] - 0.03));
      if (holds) expect(Math.hypot(a.shift.at[0] - a.shift.from[0], a.shift.at[1] - a.shift.from[1], a.shift.at[2] - a.shift.from[2])).toBeLessThan(0.75);
      moved += Math.hypot(x[P.head * 7] - from[P.head * 7], x[P.head * 7 + 2] - from[P.head * 7 + 2]);
    }
    expect(fingerprint(log)).toBe(print);
  }
  expect(moved).toBeGreaterThan(1);
}, 60_000);
