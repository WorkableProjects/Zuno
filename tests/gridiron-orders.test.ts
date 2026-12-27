import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
/** Everything a coach can put into a play has to show up on the field, and survive being saved, copied and turned round. */
import { describe, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { newPlayOf, createCustomPlay, customPlaysOf } from "../src/games/gridiron/gmCustomPlays";
import { TYPES } from "../src/games/gridiron/plays/NewPlay";
import { drawKick, setAim } from "../src/games/gridiron/plays/editSpecial";
import { defPlanOf, planOf } from "../src/games/gridiron/plays/pickList";
import { readDefPlan, readPlan } from "../src/games/gridiron/plays/planData";
import { readSpecial } from "../src/games/gridiron/plays/specialData";
import { kickEdge } from "../src/games/gridiron/gmSpecial";
import { flip, flipDefense, readOptions } from "../src/games/gridiron/sim/plan/build";
import { flipSpecial, standard, type SpecialPlan } from "../src/games/gridiron/sim/plan/special";
import type { DefPlan, OffJob, PlayPlan } from "../src/games/gridiron/sim/plan/types";
import { kickTrack } from "../src/games/gridiron/sim/play/flight";
import type { PlayInput } from "../src/games/gridiron/sim/play/football";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { frameSize, type PlayLog } from "../src/games/gridiron/sim/log/playlog";
import { jolt, kick, snap } from "./gridironSim";

const YARD = 0.9144;
const off = (id: string) => readPlan(JSON.parse(JSON.stringify(planOf(OFF_CATALOG.find((p) => p.id === id)!))))!;
const def = (id: string) => DEF_CATALOG.find((p) => p.id === id)!;
const again = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
/** Yards past the line and across the field from the left, for one man `t` seconds after the snap. */
const where = (log: PlayLog, inp: PlayInput, i: number, t: number) => {
  const s = log.events.find((e) => e.kind === "snap")!.t;
  const o = Math.min(log.frames - 1, Math.round((s + t) * log.hz)) * frameSize(log.players.length) + i * PART_COUNT * 7;
  return { y: log.data[o] / YARD - 10 - inp.los, x: log.data[o + 2] / YARD - inp.ballY };
};
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const route = (p: PlayPlan, i: number, more: Partial<Extract<OffJob, { do: "route" }>>): PlayPlan => ({ ...p, players: p.players.map((m, k) => (k === i && m.job.do === "route" ? { ...m, job: { ...m.job, ...more } } : m)) });
const defWith = (d: DefPlan, f: (p: DefPlan["players"][number], i: number) => DefPlan["players"][number]): DefPlan => ({ ...d, players: d.players.map(f) });

describe("on paper", () => {
  it("keeps every instruction through saving, and turns the ones with a side", () => {
    const p: PlayPlan = { ...route(route(off("dig"), 7, { release: "out", stem: "easy", hot: true }), 6, { chip: true }), count: "hard", slide: -1, tempo: "hurry" };
    expect(readPlan(again(p))).toEqual(again(p));
    expect(flip(p).slide).toBe(1);
    expect(again(flip(flip(p)))).toEqual(again(p));
    const d: DefPlan = { ...defWith(readDefPlan(again(defPlanOf(def("cover-1-man"))))!, (x) => ({ ...x, job: x.job.do === "man" ? { ...x.job, shade: "out" } : x.job.do === "rush" ? { ...x.job, move: "spin", delay: 0.4 } : x.job.do === "zone" ? { ...x.job, eyes: "qb" } : x.job })), tackle: "strip", keys: "pass" };
    expect(again(readDefPlan(again(d)))).toEqual(again(d));
    expect(again(flipDefense(flipDefense(d)))).toEqual(again(d));
    const punt = drawKick(standard("punt"), { to: { x: 18, y: 44 }, loft: 58, curve: -0.6 });
    punt.players[1] = { ...punt.players[1], job: { do: "protect", early: true } };
    punt.players[9] = { ...punt.players[9], job: { do: "cover", contain: true } };
    expect(readSpecial(again(punt))).toEqual(again(punt));
    expect(flipSpecial(punt).aim).toMatchObject({ way: -1, to: { x: -18, y: 44 }, curve: 0.6, loft: 58 });
    const ret: SpecialPlan = { ...standard("puntret"), field: "fair" };
    expect(readSpecial(again(ret))).toEqual(again(ret));
  });
  it("drops nonsense instead of the whole play", () => {
    const p = again(off("dig")) as unknown as Record<string, unknown>;
    expect(readPlan({ ...p, count: "seven", slide: 4 })).toEqual(again(off("dig")));
    expect(readSpecial({ ...again(standard("punt")), aim: { kind: "deep", way: 0, to: { x: "far" }, loft: 900 } })!.aim).toEqual({ kind: "deep", way: 0 });
    expect(setAim(drawKick(standard("punt"), {}), { kind: "high" }).aim).toEqual({ kind: "high", way: 0 });
  });
  it("goes to the hot man only when they bring five", () => {
    const p = route(off("dig"), 9, { hot: true });
    const five = readOptions(p, defPlanOf(def("zero-blitz")));
    expect(five.reads[0]).toBe(9);
    expect(five.timing).toBeLessThanOrEqual(0.7);
    expect(readOptions(p, defPlanOf(def("nickel-cover-3"))).reads).toEqual(p.reads);
  });
  it("starts a new play of every kind on both sides and special teams", () => {
    for (const unit of ["offense", "defense", "special"] as const) for (const t of TYPES[unit]) {
      const d = newPlayOf(unit, t);
      expect(d.name).toBe(`My ${t.label}`);
      const r = createCustomPlay([], d);
      expect(r.ok, `${unit} ${t.label} ${JSON.stringify(r.errors)}`).toBe(true);
      if (r.ok) expect(customPlaysOf({ customPlays: again(r.plays) } as never)).toHaveLength(1);
    }
  });
});

describe("kicks drawn by hand", () => {
  it("draws the flight it will have: steeper is longer in the air, a bend bends, a weak leg falls short", () => {
    const base = standard("punt");
    const at = (loft: number, curve = 0, pow = 0.6) => kickTrack(drawKick(base, { to: { x: 0, y: 34 }, loft, curve }), pow)!;
    expect(at(62).hang).toBeGreaterThan(at(35).hang + 0.8);
    expect(Math.abs(at(48).land.y - 34)).toBeLessThan(1.5);
    const bent = at(48, 1);
    expect(Math.abs(bent.land.x)).toBeLessThan(1.5);
    expect(Math.max(...bent.pts.map((q) => Math.abs(q.x)))).toBeGreaterThan(1);
    const far = drawKick(base, { to: { x: 0, y: 65 }, loft: 48 });
    expect(kickTrack(far, 0.1)!.reached).toBe(false);
    expect(kickTrack(far, 1)!.land.y).toBeGreaterThan(kickTrack(far, 0.1)!.land.y + 6);
  });
  it("lands there on the field", async () => {
    const J = await jolt();
    for (const [use, x, y, loft, curve] of [["punt", -16, 36, 52, 0], ["punt", 14, 32, 58, 0.9], ["kickoff", 18, 55, 45, -0.8]] as const) {
      const plan = drawKick(standard(use), { to: { x, y }, loft, curve });
      const miss: number[] = [];
      for (let s = 1; s <= 4; s++) {
        const inp = kick(use, s * 7, use === "punt" ? 32 : 35, { kick: plan });
        const { log } = runPlay(J, inp);
        const size = frameSize(log.players.length);
        const t0 = log.events.find((e) => e.kind === "kick")!.t;
        let f = Math.round((t0 + 1.5) * log.hz);
        while (f < log.frames - 1 && log.data[f * size + size - 6] > 1.6 && log.holder[f] < 0) f++;
        miss.push(Math.hypot(log.data[f * size + size - 7] / YARD - 10 - inp.los - y, log.data[f * size + size - 5] / YARD - 26.67 - x));
      }
      expect(mean(miss), `${use} to ${x}, ${y}: ${miss.map((m) => m.toFixed(1))}`).toBeLessThan(8);
    }
  }, 180_000);
  it("counts in games nobody watches", () => {
    const e = (to: { x: number; y: number }, loft: number) => kickEdge(drawKick(standard("punt"), { to, loft }), standard("puntret"));
    expect(e({ x: 0, y: 42 }, 60).back).toBeLessThan(e({ x: 0, y: 42 }, 36).back);
    expect(e({ x: 0, y: 30 }, 50).yards).toBeLessThan(e({ x: 0, y: 42 }, 50).yards);
  });
});
