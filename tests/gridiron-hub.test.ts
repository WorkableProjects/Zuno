import { describe, expect, it } from "vitest";
import { after, openness, PLAYS, placeAt, SACK, START, type Drive } from "../src/games/gridiron/hub/drive";

describe("the drive on the page", () => {
  it("has plays where everybody comes open before anybody has to go down with it", () => {
    for (const p of PLAYS) { expect(new Set(p.men.map((m) => m.key)).size).toBe(5); for (const m of p.men) { expect(m.open[1]).toBeLessThan(SACK); expect(openness(m, (m.open[0] + m.open[1]) / 2)).toBe(1); expect(openness(m, 0)).toBe(0); expect(placeAt(m.path, 0)).toEqual(m.path[0]); expect(placeAt(m.path, 30)).toEqual(m.path.at(-1)); } }
  });
  it("counts downs, moves the chains, and ends in the end zone or on fourth down", () => {
    const sacked = after(START, null, SACK, 0.5);
    expect(sacked).toMatchObject({ ball: 19, down: 2, toGo: 16 });
    const te = PLAYS[0].men[3], good = after(START, 3, (te.open[0] + te.open[1]) / 2, 0.4);
    expect(good.ball).toBeGreaterThan(25);
    expect(after({ ...START, ball: 95, toGo: 5 }, 0, 2.3, 0.1)).toMatchObject({ over: "touchdown", ball: 100 });
    expect(after({ ...START, down: 4 }, 0, 0.1, 0.5)).toMatchObject({ over: "ball over" });
  });
  it("can be scored on by a man who waits, and not by one who throws at once", () => {
    const run = (when: (d: Drive) => [number, number], seed: number) => { let d = START, s = seed; for (let n = 0; n < 40 && !d.over; n++) { s = (s * 16807) % 2147483647; const [who, t] = when(d); d = after(d, who, t, s / 2147483647); } return d.over === "touchdown"; };
    const many = (f: (d: Drive) => [number, number]) => Array.from({ length: 200 }, (_, i) => run(f, i * 7919 + 13)).filter(Boolean).length;
    const patient = many((d) => { const m = PLAYS[d.play].men[3]; return [3, (m.open[0] + m.open[1]) / 2]; });
    expect(patient).toBeGreaterThan(90);
    expect(many(() => [0, 0.2])).toBe(0);
  });
});
describe("what the page says", () => {
  it("counts right", async () => {
    const { COUNTS } = await import("../src/games/gridiron/hub/facts"), C = await import("../src/games/gridiron/gmPlayCatalog"), { ABILITY_LIST } = await import("../src/games/gridiron/sim/abilities/defs"), { COLLEGES } = await import("../src/games/gridiron/rtg/schools"), { COACH_SHELVES } = await import("../src/games/gridiron/gmCoachLook"), { KNOCKS } = await import("../src/games/gridiron/rtg/knocks");
    expect(COUNTS).toEqual({ plays: C.OFF_CATALOG.length + C.TRICK_CATALOG.length + C.CLOCK_CATALOG.length, abilities: ABILITY_LIST.length, colleges: COLLEGES.length, coach: COACH_SHELVES.reduce((n, s) => n + s.pieces.length, 0), doors: KNOCKS.length });
  });
});
