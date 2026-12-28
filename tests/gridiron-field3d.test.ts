import { gpuOf, START } from "../src/games/gridiron/field3d/gpu";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { decksAt, planBowl, ring, standHeight, WALL } from "../src/games/gridiron/field3d/bowl";
import { ballAt, bestAngle, cut, isSafe, keepClear, project, shotAt, trackOf, type CameraKind, type Preset, type Track } from "../src/games/gridiron/field3d/cameras";
import { contrast, FIELD, readable } from "../src/games/gridiron/field3d/look";
import { Move } from "../src/games/gridiron/field3d/menuStage";
import { Pace, STEPS, ratioFor, SHARES } from "../src/games/gridiron/field3d/stage";
import { wearAt } from "../src/games/gridiron/field3d/turf";
import { settle, weatherFor, type Sky } from "../src/games/gridiron/field3d/weather";
import { DEFAULT_TEAMS } from "../src/games/gridiron/gmLeague";
import { frameSize, PART_FLOATS, type PlayLog } from "../src/games/gridiron/sim/log/playlog";
import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
import { loadJolt } from "../src/games/gridiron/sim/physics/load";
import { buildScene, SCENES } from "../src/games/gridiron/sim/physics/scenes";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";

let J: JoltModule;
beforeAll(async () => {
  J = await loadJolt();
});

const ASPECTS = [1440 / 900, 16 / 9, 844 / 390, 390 / 700, 1];
const KINDS: CameraKind[] = ["behind", "sideline", "all22", "orbit", "kickoff"];

/** A log with standing players and a ball that follows `path`. */
function fake(seconds: number, path: (t: number) => [number, number, number], losX = 32, dir: 1 | -1 = 1): PlayLog {
  const hz = 60;
  const frames = Math.round(seconds * hz);
  const size = frameSize(22);
  const data = new Float32Array(frames * size);
  const players = Array.from({ length: 22 }, (_, i) => ({ team: (i < 11 ? 0 : 1) as 0 | 1, num: i, heightIn: 74, weightLb: 220 }));
  for (let f = 0; f < frames; f++) {
    for (let p = 0; p < 22; p++) for (let k = 0; k < PART_COUNT; k++) {
      const o = f * size + (p * PART_COUNT + k) * PART_FLOATS;
      data.set([losX + dir * (p < 11 ? -1 : 1), 1, 24.4 + ((p % 11) - 5) * 2.6, 0, 0, 0, 1], o);
    }
    data.set([...path(f / hz), 0, 0, 0, 1], (f + 1) * size - PART_FLOATS);
  }
  return { hz, frames, players, data, holder: new Int8Array(frames), events: [] };
}
const arc = (from: number, to: number, z0: number, z1: number, start: number, time: number, top: number) => (t: number): [number, number, number] => {
  const u = Math.min(1, Math.max(0, (t - start) / time));
  return [from + (to - from) * u, 1.6 + 4 * top * u * (1 - u), z0 + (z1 - z0) * u];
};
const SYNTHETIC: Array<[string, () => PlayLog]> = [
  ["a 60 yard bomb", () => fake(6, arc(25, 80, 24, 45, 2, 3, 14))],
  ["a screen behind the line", () => fake(4, arc(28, 24, 24, 4, 1.2, 0.8, 1.5))],
  ["a bullet over the middle", () => fake(3, arc(25, 45, 24, 26, 1.5, 0.7, 0.6))],
  ["a long pass the other way", () => fake(6, arc(85, 20, 24, 3, 2, 3.2, 15), 78, -1)],
  ["a kickoff out of the end zone", () => fake(6, arc(32, 112, 24.4, 12, 0.6, 4, 24), 40)],
  ["a pick run all the way back", () => fake(9, (t) => (t < 3 ? arc(25, 50, 24, 30, 1.5, 1.4, 4)(t) : [50 - Math.min(52, (t - 3) * 9.2), 1.1, 30 - (t - 3) * 3])) ],
  ["a ball on the sideline", () => fake(3, (t) => [32 + t * 8, 1, 48.5])],
];

function worst(k: Track, kind: CameraKind, aspect: number, bottom = 0, preset?: Preset): string | null {
  for (let f = 0; f < k.frames; f++) {
    const t = f / k.hz;
    const s = shotAt(kind, k, t, { aspect, bottom, preset });
    const b = ballAt(k, t);
    if (![...s.eye, ...s.target, s.fov].every(Number.isFinite)) return `frame ${f} is not a number`;
    if (!isSafe(s, b, aspect)) return `${kind} ${aspect.toFixed(2)} frame ${f}: ${project(s, b, aspect).map((v) => v.toFixed(2))}`;
    if (bottom && project(s, b, aspect)[1] < -1 + bottom * 2) return `${kind} frame ${f}: under the scorebug`;
  }
  return null;
}

describe("cameras", () => {
  it("keep the ball in the inner 80% on every frame of made-up plays", () => {
    for (const [name, make] of SYNTHETIC) {
      const k = trackOf(make());
      for (const kind of KINDS) for (const a of ASPECTS) expect(worst(k, kind, a, 0.08), name).toBeNull();
      for (const preset of ["wide", "tight"] as const) expect(worst(k, "behind", 1.6, 0.08, preset), name).toBeNull();
    }
  }, 60_000);

  it("keep the ball in the inner 80% on every frame of simulated plays", () => {
    for (const { id, seconds } of SCENES) for (const seed of [1, 2, 3]) {
      const s = buildScene(J, id, seed);
      const k = trackOf(s.run(seconds));
      s.destroy();
      for (const kind of KINDS) for (const a of [1.6, 390 / 700]) expect(worst(k, kind, a, 0.08), `${id} ${seed}`).toBeNull();
      const best = bestAngle(k);
      for (let t = best.from; t <= best.to; t += 1 / 30) expect(isSafe(shotAt("orbit", k, t, { ...best.options, aspect: 1.6 }), ballAt(k, t), 1.6), `${id} ${seed} replay`).toBe(true);
    }
  }, 120_000);

  it("follow a real throw without jumping", () => {
    const s = buildScene(J, "catch", 2);
    const k = trackOf(s.run(9));
    s.destroy();
    for (const kind of KINDS) {
      let last = shotAt(kind, k, 0, { aspect: 1.6 });
      for (let f = 1; f < k.frames; f++) {
        const now = shotAt(kind, k, f / k.hz, { aspect: 1.6 });
        expect(Math.hypot(...now.eye.map((v, i) => v - last.eye[i])), `${kind} frame ${f} eye`).toBeLessThan(0.6);
        expect(Math.abs(now.fov - last.fov), `${kind} frame ${f} zoom`).toBeLessThan(1);
        last = now;
      }
    }
  });

  it("the live camera frames the formation like a football game", () => {
    for (const dir of [1, -1] as const) {
      const los = 40;
      const k = trackOf(fake(2, () => [los, 0.2, 24.4], los, dir));
      const s = shotAt("behind", k, 0, { aspect: 1.6, bottom: 64 / 900 });
      const back = (los - s.eye[0]) * dir * 1.0936;
      expect(back).toBeGreaterThan(22);
      expect(back).toBeLessThan(27);
      expect(s.eye[1] * 1.0936).toBeGreaterThan(8.5);
      expect(s.eye[1] * 1.0936).toBeLessThan(11);
      const line = (1 - project(s, [los, 0, 24.4], 1.6)[1]) / 2;
      expect(line).toBeGreaterThan(0.52);
      expect(line).toBeLessThan(0.66);
      // Upfield is up the screen, and both outside men are in the picture.
      expect(project(s, [los + dir * 30, 0, 24.4], 1.6)[1]).toBeGreaterThan(project(s, [los, 0, 24.4], 1.6)[1]);
      for (const z of [-12.5, 12.5]) expect(Math.abs(project(s, [los - dir, 1, 24.4 + z], 1.6)[0])).toBeLessThan(1);
      // The quarterback stands in the lower middle, clear of the scorebug.
      const qb = project(s, [los - dir * 4.6, 0, 24.4], 1.6);
      expect(qb[1]).toBeLessThan(0);
      expect(qb[1]).toBeGreaterThan(-0.8);
    }
  });

  it("rises and widens on a deep ball", () => {
    const k = trackOf(SYNTHETIC[0][1]());
    const a = shotAt("behind", k, 0, { aspect: 1.6 });
    const b = shotAt("behind", k, 3.5, { aspect: 1.6 });
    expect(b.eye[1]).toBeGreaterThan(a.eye[1] + 1);
    expect(b.fov).toBeGreaterThan(a.fov);
  });

  it("glides and cuts between cameras with the ball still in view", () => {
    const k = trackOf(SYNTHETIC[0][1]());
    const list = [{ at: 0, kind: "behind" as const }, { at: 2.5, kind: "sideline" as const, glide: 0.8 }, { at: 4, kind: "all22" as const }];
    for (let t = 0; t < k.seconds; t += 1 / 60) expect(isSafe(cut(list, k, t, 1.6), ballAt(k, t), 1.6), `at ${t}`).toBe(true);
  });

  it("never sit inside the seats of any stadium", () => {
    for (const [name, make] of SYNTHETIC) {
      const k = trackOf(make());
      for (let team = 0; team < 32; team += 5) for (const market of ["Small", "Medium", "Large"] as const) {
        const plan = planBowl(team, market, team % 3 === 0);
        for (const kind of KINDS) for (let t = 0; t < k.seconds; t += 0.5) {
          const [x, y, z] = shotAt(kind, k, t, { aspect: 1.6, zoom: 1 }).eye;
          expect(y, `${name}, ${kind}, team ${team}`).toBeGreaterThan(standHeight(plan, x, z) + (kind === "sideline" || kind === "all22" ? 1.5 : -0.01) * (standHeight(plan, x, z) > 0 ? 1 : 0));
        }
      }
    }
    expect(keepClear([400, 1, 24])[0]).toBeLessThan(FIELD.long + WALL.end);
  }, 60_000);
});

describe("stadiums", () => {
  it("the ring closes and has one tunnel", () => {
    const r = ring();
    expect(r.filter((p) => p.tunnel)).toHaveLength(1);
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length];
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(7);
      expect(Math.hypot(p.nx, p.nz)).toBeCloseTo(1);
    });
  });
  it("differ from team to team and stack their decks in order", () => {
    const seen = new Set<string>();
    for (let team = 0; team < 32; team++) for (const dome of [false, true]) {
      const plan = planBowl(team, (["Small", "Medium", "Large"] as const)[team % 3], dome);
      seen.add(JSON.stringify(plan));
      expect(plan.shape === "dome").toBe(dome);
      for (const p of ring()) {
        const { lower, club, upper } = decksAt(plan, p);
        const list = [lower, club, upper].filter((d) => d !== null);
        for (let i = 1; i < list.length; i++) expect(list[i].high).toBeGreaterThan(list[i - 1].high + 3);
      }
    }
    expect(seen.size).toBe(64);
  });
  it("letters can be read on every team's colours", () => {
    for (const t of DEFAULT_TEAMS) expect(contrast(t.colors[0], readable(t.colors[0], t.colors[1])), t.name).toBeGreaterThan(2.9);
  });
  it("grass wears in the middle, not in the corners", () => {
    expect(wearAt(60, 26.7)).toBeGreaterThan(0.9);
    expect(wearAt(60, 26.7)).toBeGreaterThan(wearAt(25, 26.7));
    expect(wearAt(60, 9)).toBeLessThan(0.1);
  });
});

describe("weather", () => {
  it("gives the physics sane numbers, the same for the same seed", () => {
    for (const sky of ["clear", "cloudy", "rain", "snow", "fog", "wind"] as Sky[]) for (let seed = 0; seed < 40; seed++) {
      const w = weatherFor(sky, seed);
      expect(w).toEqual(weatherFor(sky, seed));
      for (const v of [w.wet, w.snow, w.fall, w.fog]) expect(v >= 0 && v <= 1).toBe(true);
      expect(Math.hypot(...w.wind)).toBeLessThan(4.5);
      expect(w.snow > 0).toBe(sky === "snow");
    }
    expect(weatherFor("snow", 3, true)).toMatchObject({ wind: [0, 0, 0], snow: 0, wet: 0 });
  });
  it("snow keeps settling", () => {
    const w = { ...weatherFor("snow", 1), snow: 0.1 };
    expect(settle(w, 60).snow).toBeGreaterThan(0.2);
    expect(settle(w, 6000).snow).toBe(1);
  });
});

describe("menu camera", () => {
  it("arrives exactly, at rest, and can be interrupted without a jerk", () => {
    const a = [0, 2, 0, 10, 0, 0, 40];
    const b = [50, 20, 10, 0, 0, 0, 50];
    const c = [-30, 5, 0, 5, 5, 5, 45];
    const one = new Move(a, a.map(() => 0), b, 0.7);
    expect(one.at(0)).toEqual(a);
    expect(one.at(0.7)).toEqual(b);
    const two = new Move(one.at(0.3), one.speedAt(0.3), c, 0.7);
    two.speedAt(0.001).forEach((v, i) => expect(Math.abs(v - one.speedAt(0.3)[i])).toBeLessThan(6));
    expect(two.at(9)).toEqual(c);
  });
});

describe("automatic quality", () => {
  it("steps down when frames are slow, stays put when they are fine, and ignores a paused tab", () => {
    const p = new Pace();
    for (let i = 0; i < 600; i++) p.frame(16.7);
    expect(p.step).toBe(0);
    p.frame(5000);
    expect(p.step).toBe(0);
    for (let i = 0; i < 400; i++) p.frame(45);
    expect(p.step).toBe(STEPS.length - 1);
    for (let i = 0; i < 4000; i++) p.frame(16);
    expect(p.step).toBe(STEPS.length - 1);
  });
});

describe("the first second", () => {
  const run = (ms: number, frames = 40) => { const p = new Pace(0, STEPS.length - 1, true); let at = -1; for (let i = 0; i < frames; i++) if (p.frame(i < 6 ? 300 : ms) && at < 0) at = i; return { step: p.step, at }; };
  it("jumps to where the machine belongs, and lets a quick one be", () => {
    expect(run(16.7).step).toBe(0);
    expect(run(33).step).toBe(1);
    expect(run(50).step).toBe(2);
    expect(run(110).step).toBeGreaterThanOrEqual(3);
    // Decided within a second or so of real pictures.
    expect(run(110).at).toBeLessThan(18);
  });
});

describe("pixels", () => {
  it("knows a built-in laptop chip from a graphics card, on Windows and elsewhere, and starts it lighter", () => {
    const shared = ["ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)", "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)", "ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)", "Adreno (TM) 740", "Mali-G78"];
    const fast = ["ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)", "ANGLE (AMD, AMD Radeon RX 6700 XT (0x000073DF) Direct3D11 vs_5_0 ps_5_0, D3D11)", "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)", "ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11 vs_5_0 ps_5_0, D3D11)", ""];
    for (const n of shared) expect(gpuOf(n), n).toBe("shared");
    for (const n of fast) expect(gpuOf(n), n).toBe("fast");
    for (const n of ["ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)", "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)"]) expect(gpuOf(n), n).toBe("none");
    expect(START.shared.step).toBeGreaterThan(START.fast.step);
    expect(START.none.share).toBeLessThan(SHARES.length);
  });
  it("never draws more than a step allows, however sharp or large the screen, and as sharp as the screen when there is room", () => {
    for (const s of STEPS) for (const [w, h, screen] of [[1000, 620, 2], [1728, 1000, 2], [2560, 1300, 2], [3840, 2000, 1], [390, 700, 3]]) {
      const r = ratioFor(w, h, screen, s);
      expect(r).toBeLessThanOrEqual(Math.max(0.5, Math.min(screen, s.ratio)));
      if (r > 0.5) expect((w * h * r * r) / 1e6).toBeLessThanOrEqual(s.most + 0.001);
    }
    expect(ratioFor(1000, 620, 2, STEPS[0])).toBe(2);
    expect(ratioFor(1728, 1000, 2, STEPS[0])).toBeGreaterThan(1.2);
  });
  it("steps down at once where every picture takes half a second, and forgives a tab that was away", () => {
    const p = new Pace(0, STEPS.length - 1, true);
    for (let i = 0; i < 5; i++) { p.frame(5000); p.frame(16); }
    expect(p.step).toBe(0);
    for (let i = 0; i < 4; i++) p.frame(600);
    expect(p.step).toBe(STEPS.length - 1);
  });
  it("gives up sharpness a little at a time when a chosen detail is too much, and never more than half", () => {
    const p = new Pace(0, SHARES.length - 1), seen = new Set<number>();
    for (let i = 0; i < 400; i++) { p.frame(45); seen.add(p.step); }
    expect([...seen]).toEqual(SHARES.map((_, i) => i));
    expect(Math.min(...SHARES)).toBeGreaterThan(0.5);
  });
});

it("the simulation never imports the drawing code", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]));
  for (const f of files("src/games/gridiron/sim")) expect(readFileSync(f, "utf8"), f).not.toMatch(/from "three|field3d\//);
});

describe("what knocks the camera", () => {
  const at = (x: number, z = 0) => ({ x, z });
  it("is two men meeting at the ball, and nothing else", async () => {
    const { seen } = await import("../src/games/gridiron/sim/log/impacts");
    const hit = { t: 2, kind: "hit" as const, power: 0.9, who: 14, on: 3 };
    expect(seen(hit, at(0), at(0.9), at(1))).toEqual({ knock: 0.9, closer: true });
    expect(seen(hit, at(0), at(4), at(4)).knock).toBe(0);
    expect(seen(hit, at(0), at(0.9), at(20)).knock).toBe(0);
    for (const kind of ["grab", "breakup", "pick", "stand", "ankles", "pancake", "tackle"] as const) expect(seen({ ...hit, kind }, at(0), at(0.9), at(1)).knock).toBe(0);
    expect(seen({ ...hit, power: 0.44 }, at(0), at(0.9), at(1)).knock).toBe(0);
  });
});
