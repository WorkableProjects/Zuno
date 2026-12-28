import { expect, it } from "vitest";
import { frameSize, PART_FLOATS, type PlayLog } from "../src/games/gridiron/sim/log/playlog";
import { P, PART_COUNT } from "../src/games/gridiron/sim/physics/body";
import { qRot, type Quat } from "../src/games/gridiron/sim/math";
import { gaitFilm } from "../src/games/gridiron/field3d/motionFilm";
import { Styles } from "../src/games/gridiron/field3d/style";

const film = gaitFilm({ num: 7, heightIn: 74, weightLb: 210 }, "run");
const at = (move: "flip" | "helicopter", u: number) => {
  const t = 1.2, log: PlayLog = { ...film, events: [...film.events, { t, kind: "move", move, who: 0, clean: 1 }] }, s = new Styles(log, "wild", [1], null);
  const size = frameSize(1), f = Math.round((t + u) * log.hz), parts = Float32Array.from(log.data.subarray(f * size, f * size + PART_COUNT * PART_FLOATS));
  s.apply(parts, 0, t + u, false);
  const part = (p: number) => parts.subarray(p * PART_FLOATS, p * PART_FLOATS + 7), chest = part(P.chest);
  return { up: qRot([chest[3], chest[4], chest[5], chest[6]] as Quat, [0, 1, 0])[1], head: part(P.head)[1], hips: part(P.pelvis)[1], foot: Math.min(part(P.footL)[1], part(P.footR)[1]), ok: [...parts].every(Number.isFinite) };
};
it("a flip goes all the way over in the air and comes back the right way up", () => {
  const mid = at("flip", 0.35), end = at("flip", 0.8), start = at("flip", -0.1);
  expect([start.ok, mid.ok, end.ok]).toEqual([true, true, true]);
  expect(start.up).toBeGreaterThan(0.6);
  expect(mid.up).toBeLessThan(-0.4);
  expect(mid.head).toBeLessThan(mid.hips);
  expect(mid.head).toBeGreaterThan(0.3);
  expect(end.up).toBeGreaterThan(0.2);
});
it("a helicopter spins without ever turning him upside down", () => { for (const u of [0.1, 0.25, 0.4, 0.6]) { const x = at("helicopter", u); expect(x.ok).toBe(true); expect(x.up).toBeGreaterThan(-0.3); } });
