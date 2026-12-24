import { KEEPERS } from "../src/games/gridiron/sim/plan/league";
import { beforeAll, describe, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { fingerprint } from "../src/games/gridiron/sim/log/playlog";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { buildPlan } from "../src/games/gridiron/sim/plan/build";
import { runPlay, turnLog } from "../src/games/gridiron/sim/play/run";
import { auditLog, jolt, sampled, snap } from "./gridironSim";

const BOOK = sampled(OFF_CATALOG, (p) => p.id.startsWith("bk-"));
let J: JoltModule;
beforeAll(async () => {
  J = await jolt();
});

/** Drawn for the quarterback, with nobody to hand it to. */
const keeps = (x: (typeof BOOK)[number]) => KEEPERS.has(x.call.concept ?? "") && !buildPlan({ ...x.call, side: 1 }).exchanges.length;
describe("a full snap", () => {
  it("every catalogue play can be snapped, played and whistled dead with the ball accounted for", () => {
    const broken: string[] = [];
    BOOK.forEach((p, i) => {
      const inp = snap(buildPlan({ ...p.call, side: i % 2 ? 1 : -1 }), DEF_CATALOG[(i * 5) % DEF_CATALOG.length].call, i + 1, { ballY: [23.58, 26.67, 29.75][i % 3] });
      const { log, result } = runPlay(J, inp, 0.3);
      expect(result.facts.stuck, p.id).toBe(false);
      for (const x of auditLog(log)) broken.push(`${p.id} ${x}`);
      expect(log.events.some((e) => e.kind === "whistle"), p.id).toBe(true);
      const o = result.outcome;
      expect(Number.isInteger(o.yards), p.id).toBe(true);
      expect(o.yards).toBeLessThanOrEqual(60);
      expect(result.facts.maxSpeed / 0.9144, p.id).toBeLessThan(12);
      // Officials can miss a foot on the line: then what really happened is there for a challenge.
      const missed = result.ruling?.call.kind === "sideline" && result.ruling.called !== result.ruling.call.truth;
      if (o.kind === "complete" && missed) expect(result.alt?.kind, p.id).toBe("incomplete");
      else if (o.kind === "complete") expect(result.facts.caught?.complete, p.id).toBe(true);
    });
    expect(broken).toEqual([]);
  }, 400_000);
  it("the back gets the ball in stride on every run, from every formation and to both sides", () => {
    const slow: string[] = [];
    for (const p of BOOK.filter((x) => x.call.type === "run" && !keeps(x) && !["Draw", "Read Keep", "Speed Option"].includes(x.call.concept))) // on the options he may keep it
      for (const side of [1, -1] as const) {
      const plan = buildPlan({ ...p.call, side });
      const { log } = runPlay(J, snap(plan, DEF_CATALOG[0].call, side + 5), 0);
      const at = (k: string) => log.events.find((e) => e.kind === k)?.t ?? 99;
      const wait = Math.min(at("handoff"), at("pitch")) - at("snap");
      if (wait > 1.25) slow.push(`${p.id} ${side}: ${wait.toFixed(2)}`);
    }
    expect(slow).toEqual([]);
  }, 400_000);
  it("the quarterback runs it himself on the plays drawn for him", () => {
    const own = BOOK.filter(keeps);
    expect(own.map((x) => x.id)).toEqual(expect.arrayContaining(["tush-push", "qb-power", "qb-counter"]));
    for (const p of own) {
      const { log, result } = runPlay(J, snap(buildPlan({ ...p.call, side: 1 }), DEF_CATALOG[0].call, 6), 0);
      expect(log.events.some((e) => e.kind === "handoff" || e.kind === "pitch" || e.kind === "throw"), p.id).toBe(false);
      expect(result.facts.carrier, p.id).toBe(0);
    }
  }, 60_000);
  it("gives the same film for the same snap, and a turned film is the same play the other way", () => {
    const inp = snap(buildPlan({ ...OFF_CATALOG[6].call, side: 1 }), DEF_CATALOG[2].call, 4);
    const a = runPlay(J, inp, 0.2);
    const b = runPlay(J, inp, 0.2);
    const print = fingerprint(a.log);
    expect(fingerprint(b.log)).toBe(print);
    const x = a.log.data[0];
    turnLog(a.log);
    expect(a.log.data[0]).toBeCloseTo(120 * 0.9144 - x, 3);
    turnLog(a.log);
    expect(a.log.data[0]).toBeCloseTo(x, 3);
  }, 60_000);
});
it("on the Tush Push the backs really push, and it is worth having", () => {
  const push = OFF_CATALOG.find((x) => x.id === "tush-push")!;
  let made = 0;
  for (let seed = 1; seed <= 5; seed++) {
    const plan = buildPlan({ ...push.call, side: 1 });
    expect(plan.players.filter((m) => m.job.do === "block" && m.job.shove)).toHaveLength(2);
    const { log, result } = runPlay(J, snap(plan, DEF_CATALOG[seed * 7].call, seed), 0);
    expect(log.events.some((e) => e.move === "tushpush"), `seed ${seed}`).toBe(true);
    if (result.outcome.yards >= 1) made++;
  }
  expect(made).toBeGreaterThanOrEqual(4);
}, 60_000);
