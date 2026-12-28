/** How far a kick goes is his power, and nothing else. */
import { beforeAll, expect, it } from "vitest";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { reachOf } from "../src/games/gridiron/sim/play/flight";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { beyond } from "../src/games/gridiron/sim/abilities/beyond";
import { LINES, lineFor, RAGE_SHOUTS } from "../src/games/gridiron/gmShouts";
import { RAGES } from "../src/games/gridiron/field3d/touchdown";
import { jolt, kick } from "./gridironSim";

let J: JoltModule;
beforeAll(async () => { J = await jolt(); });
it("lets every leg aim as far as it really kicks, without a limit", () => {
  for (const use of ["kickoff", "punt"] as const) {
    const far = [60, 80, 99, 120, 160, 250, 400].map((k) => reachOf(k, use));
    far.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(far[i]));
    expect(far[6]).toBeGreaterThan(far[2] * 1.8);
  }
});
it("a field goal from his own half is good with a leg past the scale, and short with an ordinary one", () => {
  const from = (kpw: number) => {
    const inp = kick("fg", 3, 45), k = inp.off[0], fx = beyond({ kpw }, {} as never), full = new Proxy(fx, { get: (o, p) => (o as never)[p] ?? 1 });
    void full;
    inp.off[0] = { ...k, r: { ...k.r, kpw, kac: 99 }, fx: { ...k.fx, kickPower: 1 + 0.012 * Math.max(0, kpw - 99) } } as never;
    return !!runPlay(J, inp, 0.3).result.facts.kick?.good;
  };
  expect(from(70)).toBe(false);
  expect(from(150)).toBe(true);
}, 60_000);
it("has a line for everything that is shouted, never the same one twice running", () => {
  for (const g of ["set", "call", "hut", "line", "defense", "ball", "coach-mad", "coach-ref", "coach-glad", "coach-tell", "joy", "blame", "lift"] as const) { const [a, b] = [lineFor(g, 0, () => 0), lineFor(g, 0, () => 0)]; expect(a.len).toBeGreaterThan(0.1); if (LINES.filter((l) => l.group === g && l.voice === 0).length > 1) expect(b.say).not.toBe(a.say); }
  // Two recordings, one after the other: the shouts, and the words and calls of a cadence.
  const calls = LINES.filter((l) => ["word", "route", "check"].includes(l.group)), shouts = LINES.filter((l) => !calls.includes(l));
  for (const list of [shouts, calls]) list.slice(1).forEach((l, i) => expect(l.at).toBeGreaterThanOrEqual(list[i].at + list[i].len));
  for (const r of RAGES) for (const [g, , how] of RAGE_SHOUTS[r]) expect(LINES.some((l) => l.group === g && l.say.startsWith(how?.say ?? ""))).toBe(true);
});
