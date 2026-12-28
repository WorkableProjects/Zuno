import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
/** What the drawn instructions do to real bodies: the same snap with and without each one. */
import { expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { readOptions } from "../src/games/gridiron/sim/plan/build";
import { standard, type SpecialPlan } from "../src/games/gridiron/sim/plan/special";
import type { DefPlan, OffJob, PlayPlan } from "../src/games/gridiron/sim/plan/types";
import type { PlayInput } from "../src/games/gridiron/sim/play/football";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { frameSize, type PlayLog } from "../src/games/gridiron/sim/log/playlog";
import { jolt, kick, snap } from "./gridironSim";

const YARD = 0.9144;
const off = (id: string) => planOf(OFF_CATALOG.find((p) => p.id === id)!);
const call = (id: string) => DEF_CATALOG.find((p) => p.id === id)!.call;
const where = (log: PlayLog, inp: PlayInput, i: number, t: number) => {
  const s = (log.events.find((e) => e.kind === "kick") ?? log.events.find((e) => e.kind === "snap"))!.t;
  const o = Math.min(log.frames - 1, Math.round((s + t) * log.hz)) * frameSize(log.players.length) + i * PART_COUNT * 7;
  return { y: log.data[o] / YARD - 10 - inp.los, x: log.data[o + 2] / YARD - inp.ballY };
};
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const route = (p: PlayPlan, i: number, more: Partial<Extract<OffJob, { do: "route" }>>): PlayPlan => ({ ...p, players: p.players.map((m, k) => (k === i && m.job.do === "route" ? { ...m, job: { ...m.job, ...more } } : m)) });
/** The same snaps under two plans, each measured the same way. */
async function compare(a: (seed: number) => PlayInput, b: (seed: number) => PlayInput, of: (log: PlayLog, inp: PlayInput) => number, n = 3): Promise<[number, number]> {
  const J = await jolt();
  const one = (f: (seed: number) => PlayInput) => mean(Array.from({ length: n }, (_, k) => { const inp = f(11 + k * 23); return of(runPlay(J, inp).log, inp); }));
  return [one(a), one(b)];
}
const wide = (p: PlayPlan) => p.players.findIndex((m, i) => i > 5 && m.job.do === "route" && Math.abs(m.at.x) > 8 && !m.motion);

it("a receiver takes the shoulder and the speed he is told to", async () => {
  const p = off("four-verticals"), w = wide(p), side = Math.sign(p.players[w].at.x);
  const with_ = (more: Partial<Extract<OffJob, { do: "route" }>>) => (s: number) => { const i = snap(p, call("nickel-cover-3"), s); return { ...i, plan: readOptions(route(i.plan, w, more), i.def) }; };
  const [inn, out] = await compare(with_({ release: "in" }), with_({ release: "out" }), (l, i) => where(l, i, w, 0.9).x * side);
  expect(out - inn).toBeGreaterThan(0.8);
  const dig = off("dig"), d = wide(dig);
  const stem = (v: "easy" | "hard") => (s: number) => { const i = snap(dig, call("nickel-cover-3"), s); return { ...i, plan: route(i.plan, d, { stem: v }) }; };
  const [easy, hard] = await compare(stem("easy"), stem("hard"), (l, i) => where(l, i, d, 1.7).y);
  expect(hard - easy).toBeGreaterThan(0.25);
}, 120_000);
it("a man in coverage takes away the side he is told to", async () => {
  const p = off("four-verticals");
  const shade = (v: "in" | "out") => (s: number) => { const i = snap(p, call("cover-1-man"), s); return { ...i, def: { ...i.def, players: i.def.players.map((d) => (d.job.do === "man" ? { ...d, job: { ...d.job, shade: v } } : d)) } }; };
  const [inn, out] = await compare(shade("in"), shade("out"), (l, i) => mean(i.def.players.flatMap((d, k) => (d.job.do === "man" && Math.abs(i.plan.players[d.job.on].at.x) > 8 ? [(where(l, i, 11 + k, 2.1).x - where(l, i, d.job.on, 2.1).x) * Math.sign(i.plan.players[d.job.on].at.x)] : []))));
  expect(out - inn).toBeGreaterThan(0.4);
}, 120_000);
it("the line slides, a chip lands, and a hard count holds the rush", async () => {
  const p = off("dig");
  const slide = (v: -1 | 1) => (s: number) => snap({ ...p, slide: v }, call("nickel-cover-3"), s);
  const [left, right] = await compare(slide(-1), slide(1), (l, i) => mean([1, 2, 3, 4, 5].map((k) => where(l, i, k, 0.9).x)));
  expect(right - left).toBeGreaterThan(0.2);
  const te = p.players.findIndex((m, i) => i > 5 && m.job.do === "route" && m.role === "TE" && Math.abs(m.at.x) < 6);
  const chip = (v: boolean) => (s: number) => { const i = snap(p, call("nickel-cover-3"), s); return { ...i, plan: route(i.plan, te, { chip: v || undefined }) }; };
  const [free, held] = await compare(chip(false), chip(true), (l, i) => where(l, i, te, 0.9).y);
  expect(free).toBeGreaterThan(held + 0.4);
  const slow = (i: PlayInput): PlayInput => ({ ...i, dfn: i.dfn.map((d) => ({ ...d, r: { ...d.r, awr: 20 } })) });
  const [usual, frozen] = await compare((s) => slow(snap(p, call("nickel-cover-3"), s)), (s) => slow(snap({ ...p, count: "hard" }, call("nickel-cover-3"), s)), (l, i) => mean(i.def.players.flatMap((d, k) => (d.job.do === "rush" ? [-where(l, i, 11 + k, 0.6).y] : []))));
  expect(frozen).toBeLessThan(usual - 0.05);
}, 120_000);
it("zone eyes and run keys change where they stand", async () => {
  const p = off("curl-flat");
  const eyes = (v: "qb" | "men") => (s: number) => { const i = snap(p, call("nickel-cover-3"), s); return { ...i, def: { ...i.def, players: i.def.players.map((d) => (d.job.do === "zone" ? { ...d, job: { ...d.job, eyes: v } } : d)) } }; };
  // Watching the quarterback he stays near his spot; watching receivers he leaves it to go with them.
  const [qb, men] = await compare(eyes("qb"), eyes("men"), (l, i) => mean(i.def.players.flatMap((d, k) => { if (d.job.do !== "zone" || d.job.deep) return []; const a = where(l, i, 11 + k, 2.0); return [Math.hypot(a.x - d.job.at.x, a.y - d.job.at.y)]; })));
  expect(men).toBeGreaterThan(qb + 0.15);
  const keys = (v: DefPlan["keys"]) => (s: number) => { const i = snap(off("power-o"), call("nickel-cover-3"), s); return { ...i, def: { ...i.def, keys: v } }; };
  const [run, pass] = await compare(keys("run"), keys("pass"), (l, i) => mean(i.def.players.flatMap((d, k) => (d.job.do === "zone" && !d.job.deep ? [where(l, i, 11 + k, 1.5).y] : []))));
  expect(run).toBeLessThan(pass - 0.2);
}, 120_000);
it("a fair catch is a fair catch", async () => {
  const J = await jolt();
  const fair = (field: SpecialPlan["field"]) => [3, 10, 17, 24, 31].filter((s) => runPlay(J, kick("punt", s, 32, { ret: { ...standard("puntret"), field } })).result.facts.kick!.fair).length;
  expect(fair("fair")).toBeGreaterThan(fair("run"));
}, 120_000);
it("a man told to go early is gone", async () => {
  const punt = (early: boolean): SpecialPlan => { const p = standard("punt"); return { ...p, players: p.players.map((m, i) => (i === 6 || i === 7 ? { ...m, job: { do: "protect" as const, ...(early ? { early: true } : {}) } } : m)) }; };
  const [stay, gone] = await compare((s) => kick("punt", s, 32, { kick: punt(false) }), (s) => kick("punt", s, 32, { kick: punt(true) }), (l, i) => (where(l, i, 6, 0.4).y + where(l, i, 7, 0.4).y) / 2);
  expect(gone).toBeGreaterThan(stay + 1.5);
}, 120_000);
