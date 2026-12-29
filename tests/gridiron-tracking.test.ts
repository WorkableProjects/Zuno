/** Field tracking: every number a replay shows has to come from the film. */
import { describe, expect, it } from "vitest";
import { OFF_CATALOG, DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { comesAt, freezeAt } from "../src/games/gridiron/broadcast/segments/Gen";
import { ballOf, catchChance, clockAt, headline, paces, placeOf, speedOf, tiles, trackPlay } from "../src/games/gridiron/gmTracking";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { YARD } from "../src/games/gridiron/sim/physics/units";
import { runPlay, turnLog } from "../src/games/gridiron/sim/play/run";
import { jolt, kick, snap } from "./gridironSim";

const J = await jolt();
const plays = Array.from({ length: 8 }, (_, n) => {
  const p = OFF_CATALOG[(n * 17) % OFF_CATALOG.length];
  const inp = snap(planOf(p), DEF_CATALOG[(n * 11) % DEF_CATALOG.length].call, 400 + n);
  return { ...runPlay(J, inp), los: inp.los };
});

describe("field tracking", () => {
  it("matches the simulation's own facts", () => {
    for (const { log, result, snap: before, los } of plays) {
      const t = trackPlay({ log, snap: before, dir: 1, los });
      const end = (log.frames - 1) / log.hz;
      const f = result.facts;
      expect(t.over).toBeGreaterThan(t.snap);
      expect(t.over).toBeLessThanOrEqual(end);
      for (const x of t.facts) {
        expect(Number.isFinite(x.n), x.key).toBe(true);
        expect(x.at).toBeGreaterThanOrEqual(0);
        expect(x.at).toBeLessThanOrEqual(end);
        expect(x.value).not.toMatch(/NaN|undefined/);
        if (x.key === "throw-speed" || x.key === "kick-speed") expect(x.n).toBeLessThan(100);
        else if (x.unit === "mph" && x.key !== "hit") expect(x.n).toBeLessThan(24);
      }
      expect(t.facts.some((x) => x.key === "sack-time")).toBe(log.events.some((e) => e.kind === "sack"));
      if (t.gap) expect(t.gap.yards * YARD).toBeCloseTo(Math.hypot(placeOf(log, t.gap.a, t.gap.at)[0] - placeOf(log, t.gap.b, t.gap.at)[0], placeOf(log, t.gap.a, t.gap.at)[1] - placeOf(log, t.gap.b, t.gap.at)[1]), 3);
      const wait = t.facts.find((x) => x.key === "time-to-throw");
      if (wait) expect(wait.n).toBeCloseTo(f.timeToThrow, 0);
      expect(ballOf(log, t.key).every(Number.isFinite)).toBe(true);
      expect(tiles(t).length).toBeLessThanOrEqual(5);
    }
  });
  it("shows the whole play: from before the snap to after the whistle, slow only around the key moment", () => {
    for (const { log, snap: before, los } of plays) {
      const t = trackPlay({ log, snap: before, dir: 1, los });
      const end = (log.frames - 1) / log.hz;
      const p = paces(t, end);
      expect(p[0].from).toBeLessThan(t.snap);
      expect(p[p.length - 1].to).toBeGreaterThanOrEqual(Math.min(end, t.over + 1) - 0.001);
      p.slice(1).forEach((x, i) => expect(x.from).toBeCloseTo(p[i].to));
      expect(clockAt(p, end)).toBeLessThan(18_000);
      const slow = p.find((x) => x.rate < 0.5);
      if (slow) expect(t.key).toBeGreaterThanOrEqual(slow.from);
    }
  });
  it("never shows one number twice at once: what is stamped on the picture joins the others when the stamp has gone, with time to read it", () => {
    let seen = 0;
    for (const { log, snap: before, los } of plays) {
      const t = trackPlay({ log, snap: before, dir: 1, los }), end = (log.frames - 1) / log.hz, p = paces(t, end), star = headline(t), z = freezeAt(p)!;
      if (!star) continue;
      seen++;
      expect(comesAt(star, p, star)).toBeGreaterThanOrEqual(z.from + z.long);
      expect(clockAt(p, end) - comesAt(star, p, star)).toBeGreaterThan(1500);
      expect(comesAt(star, p, null)).toBe(Math.round(clockAt(p, star.at)));
      for (const f of tiles(t)) if (f.key !== star.key) expect(comesAt(f, p, star)).toBe(Math.round(clockAt(p, f.at)));
    }
    expect(seen).toBeGreaterThan(3);
  });
  it("reads the same going the other way, and measures kicks", () => {
    const inp = kick("punt", 77, 32);
    const a = runPlay(J, inp);
    const there = trackPlay({ log: a.log, snap: a.snap, dir: 1, los: inp.los });
    const b = runPlay(J, inp);
    turnLog(b.log);
    const back = trackPlay({ log: b.log, snap: b.snap, dir: -1, los: inp.los });
    expect(there.facts.some((f) => f.key === "hang")).toBe(true);
    expect(back.facts.map((f) => [f.key, f.value])).toEqual(there.facts.map((f) => [f.key, f.value]));
    expect(speedOf(a.log, 0, 0.1)).toBeLessThan(6);
  });
  it("thinks a longer, tighter, hurried throw is harder", () => {
    expect(catchChance(8, 4, 5, 20)).toBeGreaterThan(catchChance(40, 4, 5, 20));
    expect(catchChance(20, 4, 5, 20)).toBeGreaterThan(catchChance(20, 0.5, 5, 20));
    expect(catchChance(20, 3, 5, 20)).toBeGreaterThan(catchChance(20, 3, 1, 1));
  });
});
