/** Between the plays: men get up, huddle, line up exactly where the next film starts, and nobody sinks or flies. */
import { describe, expect, it } from "vitest";
import { OFF_CATALOG, DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { acting, benchAt, Body, gait, huddleAt, waitAt, type Act } from "../src/games/gridiron/field3d/life";
import { postAt } from "../src/games/gridiron/field3d/referees";
import { refereeWords, rideFor, sceneLength, sceneShot, signalFor } from "../src/games/gridiron/field3d/scenePlan";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { frameSize } from "../src/games/gridiron/sim/log/playlog";
import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { jolt, snap } from "./gridironSim";

const J = await jolt();
const play = (n: number) => runPlay(J, snap(planOf(OFF_CATALOG[n * 13]), DEF_CATALOG[n * 9].call, 60 + n)).log;
const SIZE = PART_COUNT * 7;
const DT = 1 / 30;
const finite = (b: Body) => b.out.every(Number.isFinite);

describe("life between plays", () => {
  const a = play(1), b = play(4);
  it("gets everybody off the ground and into the huddle, never through the grass", () => {
    const end = (a.frames - 1) * frameSize(22);
    const spot = { x: 50, z: 24, dir: 1 as const };
    const men = a.players.map((p, i) => { const m = new Body(`${i}`, p.team, 1.05); m.from(a.data, end + i * SIZE); m.go(i < 11 ? huddleAt(spot, i) : waitAt(spot, i - 11, m.seed)); return m; });
    for (let t = 0; t < 12; t += DT) for (const m of men) {
      const was = [m.x, m.z];
      m.update(DT, men);
      expect(finite(m)).toBe(true);
      expect(Math.hypot(m.x - was[0], m.z - was[1]) / DT).toBeLessThan(11);
      if (t > 3) for (let i = 0; i < PART_COUNT; i++) expect(m.out[i * 7 + 1]).toBeGreaterThan(0);
    }
    for (const m of men) {
      expect(Math.hypot(m.x - m.goal.x, m.z - m.goal.z), m.key).toBeLessThan(1.2);
      expect(m.out[3 * 7 + 1], `${m.key} head`).toBeGreaterThan(1);
    }
  });
  it("ends on the first frame of the next film, part for part", () => {
    const men = b.players.map((p, i) => {
      const m = new Body(`${i}`, p.team, 1.05);
      m.put(b.data[i * SIZE] - 6, b.data[i * SIZE + 2] + 1, 0);
      m.film = { data: b.data, at: 0 };
      m.go({ x: b.data[i * SIZE], z: b.data[i * SIZE + 2], pace: 6 }, 0);
      return m;
    });
    for (let t = 0; t < 2.4; t += DT) for (const [i, m] of men.entries()) { m.update(DT, men); m.settle(Math.min(1, Math.max(0, (t - 1.8) / 0.5)), i * SIZE); }
    men.forEach((m, i) => { for (let k = 0; k < SIZE; k++) expect(Math.abs(m.out[k]) - Math.abs(b.data[i * SIZE + k])).toBeCloseTo(0, 2); });
  });
  it("has a body for every act and gait", () => {
    const acts: Act[] = ["stand", "hips", "knees", "kneel", "huddle", "talk", "listen", "lie", "sit", "lean", "tend", "clap", "cheer", "spot", "mic", "hold", "roll", "push", "chop", "fold", "point", "first", "wave", "grab"];
    for (const act of acts) {
      expect(acting(act, 1.3, 0.4).flat().every(Number.isFinite)).toBe(true);
      const m = new Body(act, 0, 1);
      m.put(10, 10, 0.3, act);
      m.update(DT, []);
      const low = Math.min(...Array.from({ length: PART_COUNT }, (_, i) => m.out[i * 7 + 1]));
      expect(low, act).toBeGreaterThan(0);
      expect(low, act).toBeLessThan(0.3);
    }
    for (const v of [0.5, 2, 5, 9]) expect(gait(2, v, 0.5).flat().every(Number.isFinite)).toBe(true);
    expect(benchAt(0, 50, 0.5).z).toBeLessThan(0);
    expect(postAt({ x: 50, z: 24, dir: -1 }, "ref").x).toBeGreaterThan(50);
  });
  it("says a flag the way a referee does", () => {
    expect(refereeWords({ name: "Offensive holding", on: "off", yards: -10, num: 72, down: 2 })).toBe("Holding, offense, number 72. Ten-yard penalty. Repeat second down.");
    expect(refereeWords({ name: "Defensive pass interference", on: "def", yards: 23, autoFirst: true, down: 1 })).toBe("Pass interference, defense. The ball will be placed at the spot of the foul. Automatic first down.");
    expect(refereeWords({ name: "Offside", on: "def", yards: 5, declined: true, down: 3 })).toContain("declined");
    expect(signalFor("Offensive holding")).toBe("hold");
    expect([rideFor(1), rideFor(4), rideFor(12)]).toEqual(["walk", "cart", "ambulance"]);
    for (const ride of ["walk", "cart", "ambulance"] as const) for (let t = 0; t < sceneLength({ kind: "injury", ride }); t += 0.2) expect(Object.values(sceneShot({ key: 1, kind: "injury", ride }, t, { x: 50, z: 24 }, 1.7)).flat().every(Number.isFinite)).toBe(true);
  });
});
