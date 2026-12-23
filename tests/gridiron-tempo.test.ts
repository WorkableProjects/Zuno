/** Hurry up and chew clock: what a coach orders, and what the staff does alone. */
import { describe, expect, it } from "vitest";
import { createGame, step, type GameState } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { paceFor, runoffFor, type Pace } from "../src/games/gridiron/sim/brain/coach";

const L = generateLeague(11);
const sit = (quarter: number, clock: number, scoreDiff: number) => ({ quarter, clock, scoreDiff }) as Parameters<typeof paceFor>[0];
/** A game stopped with the clock running, first down, nobody hurried. */
function running(seed: number): GameState {
  const g = createGame({ home: L.teams[1], away: L.teams[2], players: L.players, seed });
  for (let i = 0; i < 400; i++) { if (g.running && g.phase === "play" && g.down < 3 && g.quarter === 1 && g.clock > 200 && !g.review) return g; step(g); }
  throw new Error("never ran");
}

describe("tempo", () => {
  it("changes how much clock goes between snaps", () => {
    const used = (pace: Pace) => { let n = 0; for (let s = 1; s <= 12; s++) { const g = running(s); const at = g.clock; const r = step(g, { pace, off: { formation: "Shotgun", personnel: "11", type: "run", concept: "Inside Zone", gap: "A", side: 1 } }); if (r) n += at - r.clock; } return n / 12; };
    const [fast, usual, slow] = [used("hurry"), used("normal"), used("chew")];
    expect(usual - fast).toBeGreaterThan(14);
    expect(slow).toBeGreaterThan(usual);
    // There are only 40 seconds on the play clock.
    for (const pace of ["hurry", "normal", "chew"] as const) for (const tempo of [0, 50, 100]) expect(runoffFor(sit(1, 800, 0), tempo, pace)).toBeLessThanOrEqual(40);
  });
  it("tires the defense more than the offense when hurried", () => {
    const one = (pace: Pace, seed: number) => { const g = running(seed); const before = { ...g.fatigue }; const r = step(g, { pace })!; const add = (ids: number[]) => ids.reduce((n, id) => n + (g.fatigue[id] ?? 0) - (before[id] ?? 0), 0) / ids.length; return { off: add(r.spec.offPlayers.map((p) => p.id)), def: add(r.spec.defPlayers.map((p) => p.id)) }; };
    const tired = (pace: Pace) => { const all = [3, 4, 5, 6, 7, 8].map((s) => one(pace, s)); return { off: all.reduce((n, x) => n + x.off, 0), def: all.reduce((n, x) => n + x.def, 0) }; };
    const [h, c] = [tired("hurry"), tired("chew")];
    expect(h.def).toBeGreaterThan(h.off);
    expect(h.off).toBeGreaterThan(c.off);
  });
  it("is managed sensibly by a staff left alone", () => {
    expect(paceFor(sit(1, 700, -7))).toBe("normal");
    expect(paceFor(sit(2, 90, 3))).toBe("hurry");
    expect(paceFor(sit(4, 800, -3))).toBe("normal");
    expect(paceFor(sit(4, 800, -14))).toBe("hurry");
    expect(paceFor(sit(4, 200, -3))).toBe("hurry");
    expect(paceFor(sit(4, 300, 4))).toBe("chew");
    expect(paceFor(sit(4, 800, 17))).toBe("chew");
  });
});
