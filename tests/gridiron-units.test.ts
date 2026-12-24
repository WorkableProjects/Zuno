/** Between plays nobody is ever moved: they run. And every film begins with everybody already in his stance. */
import { describe, expect, it } from "vitest";
import { Between } from "../src/games/gridiron/field3d/between";
import type { Film } from "../src/games/gridiron/field3d/film";
import { Body, huddleAt } from "../src/games/gridiron/field3d/life";
import { Styles } from "../src/games/gridiron/field3d/style";
import { spots } from "../src/games/gridiron/broadcast/segments/Unit";
import { defaultGear, gearOf, randomGear, setGear, wearOf } from "../src/games/gridiron/gmGear";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { frameSize, setStance } from "../src/games/gridiron/sim/log/playlog";
import { P, PART_COUNT, scaleOf } from "../src/games/gridiron/sim/physics/body";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { jolt, kick, snap } from "./gridironSim";

const J = await jolt();
const MAN = PART_COUNT * 7, SIZE = frameSize(22);
const inputs = [snap(planOf(OFF_CATALOG[30]), DEF_CATALOG[20].call, 5), snap(planOf(OFF_CATALOG[3]), DEF_CATALOG[9].call, 5, { los: 62 })];
const [one, two] = inputs.map((x) => runPlay(J, x));
const raw = one.log.data.slice(0, SIZE);
[one, two].forEach((p) => setStance(p.log));
const film = (p: typeof one, los: number, kicked = false): Film => ({ key: `f${los}`, log: p.log, snap: p.snap, plan: inputs[0].plan, dir: 1, los, ballY: 26.67, sides: [0, 1], kick: kicked });
const keys = Array.from({ length: 22 }, (_, i) => `m${i}`), ks = keys.map(() => 1);
const view = () => ({ group: { visible: true }, pose: () => undefined, dispose: () => undefined });
const ball = { position: { x: 0, y: 0, z: 0, set() {} }, quaternion: { set() {}, setFromAxisAngle() {} }, visible: true } as never;
interface Inside { men: Map<string, { body: Body; index: number }>; crew: unknown[] }
function field() {
  const b = new Between({ add() {}, remove() {}, quality: "low" } as never, {} as never);
  (b as unknown as Inside).crew = [{ body: new Body("ref0", 0, 1, "ref"), view: view() }];
  return b;
}
const men = (b: Between) => (b as unknown as Inside).men;
/** Runs until the film would start. Returns the seconds it took and the fastest anybody moved, metres a second. */
function runIn(b: Between, spot: { x: number; z: number; dir: 1 }) {
  let t = 0, fastest = 0;
  for (; b.arriving && t < 20; t += 1 / 30) {
    const was = new Map([...men(b)].map(([k, m]) => [k, [m.body.out[0], m.body.out[2]]]));
    b.update(1 / 30, spot, 0, ball);
    for (const [k, m] of men(b)) if (m.index >= 0) { const w = was.get(k)!; fastest = Math.max(fastest, Math.hypot(m.body.out[0] - w[0], m.body.out[2] - w[1]) * 30); }
  }
  return { t, fastest };
}

describe("a film's first frame", () => {
  it("has nobody standing with his arms out", () => {
    const wide = (d: Float32Array, i: number) => { const a = i * MAN + P.foreL * 7, b = i * MAN + P.foreR * 7; return Math.hypot(d[a] - d[b], d[a + 1] - d[b + 1], d[a + 2] - d[b + 2]); };
    for (let i = 0; i < 22; i++) {
      expect(wide(raw, i)).toBeGreaterThan(1.05);
      for (const p of [one, two]) expect(wide(p.log.data, i), `${i}`).toBeLessThan(1);
    }
  });
});

describe("getting to the line", () => {
  const at = { x: (10 + 62) * 0.9144, z: 26.67 * 0.9144, dir: 1 as const };
  it("takes real running from wherever the last play left them, with no huddle", () => {
    const b = field();
    b.after(film(one, 40), keys.map(view) as never, keys, ks, false);
    for (let i = 0; i < 24; i++) b.update(1 / 30, at, 0, ball, true);
    b.arrive(film(two, 62), keys.map(view) as never, keys, ks, false);
    const { t, fastest } = runIn(b, at);
    expect(t).toBeGreaterThan(1.5);
    expect(t).toBeLessThan(11);
    expect(fastest).toBeLessThan(11);
    // Whoever is there is standing exactly where the film picks him up.
    for (const [k, m] of men(b)) { const o = Number(k.slice(1)) * MAN; expect(Math.hypot(m.body.out[0] - two.log.data[o], m.body.out[2] - two.log.data[o + 2])).toBeLessThan(0.02); }
  });
  it("sends a new man in for the one who leaves, and never from the bench", () => {
    const b = field();
    b.after(film(one, 40), keys.map(view) as never, keys, ks, true);
    for (let i = 0; i < 60; i++) b.update(1 / 30, at, 0, ball);
    const next = keys.map((k, i) => (i === 9 ? "new" : k));
    const left = men(b).get("m9")!.body;
    const [x, z] = [left.x, left.z];
    b.arrive(film(two, 62), next.map(view) as never, next, ks, false);
    const sub = men(b).get("new")!.body;
    expect(Math.hypot(sub.x - x, sub.z - z)).toBeLessThan(0.01);
    expect(men(b).has("m9")).toBe(false);
  });
  it("cuts straight to a kick", () => {
    const b = field();
    const k = runPlay(J, kick("punt", 3, 40));
    setStance(k.log);
    b.after(film(one, 40), keys.map(view) as never, keys, ks, true);
    const names = keys.map((x) => `k${x}`);
    b.arrive(film(k, 40, true), names.map(view) as never, names, ks, true);
    expect(men(b).size).toBe(22);
    expect(runIn(b, at).t).toBeLessThan(1.2);
  });
  it("brings an offense from its own bench into the huddle", () => {
    const b = field();
    b.after(film(one, 40), keys.map(view) as never, keys, ks, true);
    const fresh = keys.map((x) => `u${x}`);
    b.bring({ key: "a", offense: 1, men: [] }, at, fresh.map(view) as never, fresh, ks);
    for (let i = 0; i < 11; i++) expect(men(b).get(`um${i}`)!.body.z).toBeGreaterThan(48);
    for (let i = 0; i < 30 * 7; i++) b.update(1 / 30, at, 1, ball);
    for (let i = 0; i < 11; i++) { const g = huddleAt(at, i), m = men(b).get(`um${i}`)!.body; expect(Math.hypot(m.x - g.x, m.z - g.z), `${i}`).toBeLessThan(0.7); }
  });
});

describe("the throwing hand", () => {
  const scales = one.log.players.map((p) => scaleOf({ heightIn: p.heightIn, weightLb: p.weightLb, speed: 0, strength: 0, agility: 0 }));
  it("keeps the ball in two hands by the right shoulder, or the left", () => {
    const side = (left: boolean) => {
      const s = new Styles(one.log, "q", scales, { left });
      let sum = 0, n = 0, apart = 0;
      const to = one.log.events.find((e) => e.kind === "throw" || e.kind === "handoff" || e.kind === "sack")!.t;
      for (let t = one.snap + 0.45; t < to - 0.6; t += 0.05) {
        const f = Math.round(t * one.log.hz);
        if (one.log.holder[f] !== 0) continue;
        // A pump fake is one-handed by design, until the ball is back.
        if (one.log.events.some((e) => e.kind === "move" && e.move === "pumpfake" && t > e.t - 0.05 && t < e.t + 0.62)) continue;
        const d = one.log.data.slice(f * SIZE, f * SIZE + MAN);
        s.apply(d, 0, t, true);
        // Which side of his breastbone the ball is on: his own left is where the left shoulder is.
        const l = P.armL * 7, r = P.armR * 7;
        const ax = [d[l] - d[r], d[l + 1] - d[r + 1], d[l + 2] - d[r + 2]], c = P.chest * 7;
        sum += (s.shift.at[0] - d[c]) * ax[0] + (s.shift.at[1] - d[c + 1]) * ax[1] + (s.shift.at[2] - d[c + 2]) * ax[2];
        apart = Math.max(apart, Math.hypot(d[P.foreL * 7] - s.shift.at[0], d[P.foreL * 7 + 1] - s.shift.at[1], d[P.foreL * 7 + 2] - s.shift.at[2]), Math.hypot(d[P.foreR * 7] - s.shift.at[0], d[P.foreR * 7 + 1] - s.shift.at[1], d[P.foreR * 7 + 2] - s.shift.at[2]));
        n++;
      }
      expect(n).toBeGreaterThan(12);
      return { x: sum / n, apart };
    };
    const [r, l] = [side(false), side(true)];
    expect(r.x).toBeLessThan(0);
    expect(l.x).toBeGreaterThan(0);
    expect(Math.max(r.apart, l.apart)).toBeLessThan(0.45);
  });
  it("is born with him, a few of them left-handed, and can be changed", () => {
    const qbs = [1, 2, 3, 4, 5, 6].flatMap((s) => Object.values(generateLeague(s).players).filter((p) => p.pos === "QB"));
    const left = qbs.filter((p) => gearOf(p).throws === "left").length / qbs.length;
    expect(left).toBeGreaterThan(0.03);
    expect(left).toBeLessThan(0.2);
    const p = qbs[0], own = defaultGear(p).throws;
    expect(randomGear(p, 4).throws).toBe(own);
    setGear(p, { throws: own === "left" ? "right" : "left" });
    expect(wearOf(p).gear.throws).not.toBe(own);
    expect(wearOf(p).passer).toBe(true);
  });
});

it("draws eleven men in eleven different places", () => {
  for (const roles of [["QB", "LT", "LG", "C", "RG", "RT", "RB", "WR", "WR", "WR", "TE"], ["QB", "LT", "LG", "C", "RG", "RT", "RB", "WR", "TE", "TE", "FB"]]) {
    const all = spots(roles.map((slot, id) => ({ id, slot, num: id, name: "", rating: 70 })));
    expect(new Set(all.map((m) => `${m.col}:${m.row}`)).size).toBe(11);
  }
});
