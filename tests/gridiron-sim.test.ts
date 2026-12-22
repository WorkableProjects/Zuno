import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { BallPose, centered } from "../src/games/gridiron/field3d/ballPose";
import { fingerprint, frameSize } from "../src/games/gridiron/sim/log/playlog";
import { norm, qRot, scale, type V3 } from "../src/games/gridiron/sim/math";
import * as M from "../src/games/gridiron/sim/math";
import { Ball, noseTo, SPIRAL } from "../src/games/gridiron/sim/physics/ball";
import { P } from "../src/games/gridiron/sim/physics/body";
import { loadJolt } from "../src/games/gridiron/sim/physics/load";
import { BUILDS, buildScene, SCENES } from "../src/games/gridiron/sim/physics/scenes";
import { DT, MPH, YARD } from "../src/games/gridiron/sim/physics/units";
import { World, type JoltModule } from "../src/games/gridiron/sim/physics/world";

let J: JoltModule;
beforeAll(async () => {
  J = await loadJolt();
});

/** Throw a ball over empty ground until it is back at the height it left. */
function flight(spin: number, air: boolean) {
  const w = new World(J);
  const angle = Math.PI / 6;
  const v: V3 = [61.3 * MPH * Math.cos(angle), 61.3 * MPH * Math.sin(angle), 0];
  const ball = new Ball(w, [0, 2, 0]);
  ball.release(v, scale(norm(v), spin), "air", noseTo(v));
  let worst = 1;
  let nose: V3 = [1, 0, 0];
  do {
    if (air) ball.fly();
    w.step(DT);
    ball.after();
    nose = qRot(ball.rot, [1, 0, 0]);
    const dir = norm(w.vel(ball.body));
    worst = Math.min(worst, nose[0] * dir[0] + nose[1] * dir[1] + nose[2] * dir[2]);
  } while (ball.pos[1] > 2);
  const out = { yards: ball.pos[0] / YARD, nose, worst };
  w.destroy();
  return out;
}

const play = (id: (typeof SCENES)[number]["id"], seed: number, tune?: Parameters<typeof buildScene>[3]) => {
  const s = buildScene(J, id, seed, tune);
  const log = s.run(SCENES.find((x) => x.id === id)!.seconds);
  s.destroy();
  return { s, log };
};

describe("the ball on screen", () => {
  /** Turning about the nose and the nose itself, frame by frame, from release to the catch. */
  const flight = () => {
    const { log } = play("catch", 91);
    const from = Math.ceil(log.events.find((e) => e.kind === "throw")!.t * log.hz) + 2;
    let to = from;
    while (to < log.frames - 1 && log.holder[to] < 0) to++;
    const pose = new BallPose();
    const at = (f: number) => { const q = new THREE.Quaternion(); pose.pose(q, log, Math.floor(f), f % 1); return q; };
    return { log, from, to, at };
  };
  const rollOf = (a: THREE.Quaternion, b: THREE.Quaternion) => { const d = a.clone().invert().multiply(b); return 2 * Math.atan2(d.x * Math.sign(d.w || 1), Math.abs(d.w)); };

  it("spirals one way at a steady rate the eye can follow", () => {
    const { from, to, at } = flight();
    expect(to - from).toBeGreaterThan(30);
    const first = Math.sign(rollOf(at(from), at(from + 1)));
    for (let f = from; f < to - 3; f++) {
      const turn = rollOf(at(f), at(f + 1)) * first;
      expect(turn).toBeGreaterThan(0.35);
      expect(turn).toBeLessThan(0.6);
      // Half speed shows half the turn.
      expect(rollOf(at(f), at(f + 0.5)) * first).toBeCloseTo(turn / 2, 1);
    }
  });

  it("keeps the nose the physics gave it, and is back on the recording once caught", () => {
    const { log, from, to, at } = flight();
    const size = frameSize(log.players.length);
    const real = (i: number) => new THREE.Quaternion().fromArray(log.data, (i + 1) * size - 4);
    const nose = (q: THREE.Quaternion) => new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    for (let i = from; i < to; i += 5) expect(nose(at(i)).dot(nose(real(i)))).toBeGreaterThan(0.9999);
    // No jump as the hands close on it.
    for (let i = to; i < Math.min(log.frames - 2, to + 12); i++) expect(Math.abs(rollOf(at(i), at(i + 1)) - rollOf(real(i), real(i + 1)))).toBeLessThan(0.75);
    const later = Math.min(log.frames - 2, to + 12);
    if (log.holder.slice(to, later + 1).every((h) => h >= 0)) expect(Math.abs(at(later).dot(real(later)))).toBeGreaterThan(0.999);
  });

  it("turns about its own middle", () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.17, 0.17).translate(-0.14, 0.085, 0));
    const c = new THREE.Box3().setFromObject(centered(mesh)).getCenter(new THREE.Vector3());
    expect(c.length()).toBeLessThan(1e-6);
  });
});

describe("ball flight", () => {
  it("matches the textbook distance with no air", () => {
    const got = flight(SPIRAL, false).yards;
    expect(Math.abs(got / 72.6 - 1)).toBeLessThan(0.01);
  });
  it("keeps a good spiral nose-first and turning over at the end", () => {
    const f = flight(SPIRAL, true);
    expect(f.nose[1]).toBeLessThan(-0.3);
    expect(f.worst).toBeGreaterThan(0.9);
    expect(f.yards).toBeGreaterThan(52);
    expect(f.yards).toBeLessThan(68);
  });
  it("tumbles and falls short without enough spin", () => {
    const good = flight(SPIRAL, true);
    const bad = flight(SPIRAL / 4, true);
    expect(bad.worst).toBeLessThan(0.7);
    expect(good.yards - bad.yards).toBeGreaterThan(10);
  });
});

describe("bodies", () => {
  it("never fall over when nobody touches them", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { s } = play("run", seed);
      expect(s.players[0].down, `seed ${seed}`).toBe(false);
    }
  });
  it("stay on the ground, under human speed and in one piece in every scene", () => {
    for (const { id } of SCENES) for (let seed = 1; seed <= 3; seed++) {
      const { s } = play(id, seed);
      expect(s.worst.sink, `${id} ${seed} sinks`).toBeLessThan(0.075);
      expect(s.worst.speed / YARD, `${id} ${seed} speed`).toBeLessThan(12);
      expect(s.worst.bad).toBe(0);
    }
  }, 60_000);
  it("the runner is brought down by hands and momentum", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { s } = play("tackle", seed);
      const grip = s.events.find((e) => e.kind === "grip");
      if (s.players[0].down) expect(grip, `seed ${seed}`).toBeTruthy();
    }
  });
  it("a small tackler loses his grip on a big back far more often", () => {
    const count = (id: "tackle" | "broken") => {
      let broken = 0;
      for (let seed = 1; seed <= 12; seed++) broken += play(id, seed).s.events.filter((e) => e.kind === "break").length;
      return broken;
    };
    expect(count("tackle")).toBeLessThan(3);
    expect(count("broken")).toBeGreaterThan(5);
  }, 30_000);
  it("the bigger man wins the block, whichever side he is on", () => {
    const moved = (tune?: Parameters<typeof buildScene>[3]) => {
      const { s } = play("block", 1, tune);
      return s.players[1].part(P.pelvis)[0] - 31.6;
    };
    const big = moved();
    const small = moved({ OL: { weightLb: 205, strength: 0.3 }, LB: { weightLb: 290, strength: 0.9 } });
    expect(big).toBeGreaterThan(1);
    expect(small).toBeLessThan(-1);
    expect(BUILDS.OL.weightLb).toBeGreaterThan(BUILDS.LB.weightLb);
  });
});

describe("catching", () => {
  it("a caught ball stays in the hands, hit or not", () => {
    let caught = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { s, log } = play("catch", seed);
      const c = s.events.find((e) => e.kind === "catch");
      if (!c) continue;
      caught++;
      const from = Math.ceil(c.t * log.hz) + 1;
      for (let f = from; f < log.frames; f++) expect(log.holder[f], `seed ${seed} frame ${f}`).toBe(1);
      expect(s.worst.ballGap).toBeLessThan(0.3);
    }
    expect(caught).toBeGreaterThan(24);
  }, 60_000);
});

describe("repeatability", () => {
  it("the same seed gives the same play, byte for byte, and another seed does not", () => {
    for (const { id } of SCENES) {
      const a = fingerprint(play(id, 5).log);
      expect(fingerprint(play(id, 5).log), id).toBe(a);
      expect(fingerprint(play(id, 6).log), id).not.toBe(a);
    }
  }, 60_000);
  it("the simulation never uses anything a browser may round its own way", () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]));
    for (const f of files("src/games/gridiron/sim")) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toMatch(/Math\.(sin|cos|tan|atan|atan2|asin|acos|exp|log|pow|hypot|random)\(|Date\.now/);
      expect(text, f).not.toMatch(/from "three|field3d/);
    }
  });
  it("its own trigonometry is accurate", () => {
    for (let x = -7; x < 7; x += 0.013) {
      expect(M.sin(x)).toBeCloseTo(Math.sin(x), 8);
      expect(M.cos(x)).toBeCloseTo(Math.cos(x), 8);
      expect(M.atan(x)).toBeCloseTo(Math.atan(x), 8);
    }
  });
});
