/** Fights and angry coaches: when they happen, how often, and that everybody ends up where he should be. */
import { describe, expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { createGame } from "../src/games/gridiron/gmEngine";
import { temperOf, type View } from "../src/games/gridiron/broadcast/director";
import { acting } from "../src/games/gridiron/field3d/life";
import { SCUFFLE, sceneLength, sceneShot } from "../src/games/gridiron/field3d/scenePlan";
import { rantPlan } from "../src/games/gridiron/gmTempers";
import { mulberry32 } from "../src/games/gridiron/gmRandom";
import type { PlayRecord } from "../src/games/gridiron/gmEngine";

const c = newCareer({ seed: 9, teamId: 0, coachName: "T", slot: 1 });
const g = createGame({ home: c.teams[0], away: c.teams[1], players: c.players, seed: 1 });
const v = { teams: [g.home, g.away], plays: [], stats: {} } as unknown as View;
const men = Object.values(c.players).slice(0, 22);
const play = (outcome: object): PlayRecord => ({ n: 40, poss: 0, spec: { offPlayers: men.slice(0, 11), defPlayers: men.slice(11), outcome } }) as unknown as PlayRecord;
const rough = play({ kind: "penalty", penalty: { name: "Unnecessary roughness", on: "def", yards: 15, autoFirst: true, by: men[14].id } });
const fresh = { fights: 0, rants: 0, last: -99 };

describe("tempers", () => {
  it("starts with the man who was flagged, and only so often", () => {
    const x = temperOf(rough, v, null, fresh, true, 41, 0.1, 0.3)!;
    expect(x.payload).toMatchObject({ kind: "moment", side: 1, scene: { kind: "scuffle", who: 14 } });
    expect(temperOf(rough, v, null, { fights: 2, rants: 3, last: 0 }, true, 41, 0.1, 0.3)).toBe(null);
    expect(temperOf(rough, v, null, { ...fresh, last: 36 }, true, 41, 0, 0.3)).toBe(null);
  });
  it("sends the coach of the side that was flagged", () => {
    const x = temperOf(play({ kind: "penalty", penalty: { name: "Defensive holding", on: "def", yards: 5, autoFirst: true } }), v, null, fresh, false, 41, 0.2, 0.5)!;
    expect(x.payload).toMatchObject({ side: 1, scene: { kind: "tirade", side: 1, color: g.away.colors[0] } });
  });
  it("leaves an ordinary play alone nearly every time", () => {
    let n = 0;
    for (let i = 0; i < 1000; i++) if (temperOf(play({ kind: "run", yards: 4 }), v, null, fresh, false, 41, i / 1000, 0.5)) n++;
    expect(n).toBeLessThan(8);
  });
  it("films both from somewhere sensible, for as long as they last", () => {
    for (const kind of ["scuffle", "tirade"] as const) {
      const long = sceneLength({ kind });
      expect(long).toBeGreaterThan(SCUFFLE.apart);
      for (let t = 0; t < long; t += 0.2) { const s = sceneShot({ key: 1, kind, side: 0 }, t, { x: 50, z: 20 }, 1.7); for (const n of [...s.eye, ...s.target]) expect(Number.isFinite(n)).toBe(true); expect(s.eye[1]).toBeGreaterThan(1); }
    }
    for (const a of ["yell", "grapple", "restrain", "argue", "storm"] as const) for (let t = 0; t < 4; t += 0.1) for (const q of acting(a, t, 0.4)) expect(Math.hypot(...q)).toBeCloseTo(1, 3);
  });
  it("never rants the same way twice", () => {
    const a = rantPlan(5, 180, mulberry32(1)), b = rantPlan(5, 180, mulberry32(2));
    expect(a.length).toBeGreaterThan(8);
    expect(a.map((x) => x.f)).not.toEqual(b.map((x) => x.f));
  });
});
