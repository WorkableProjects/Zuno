/** The ball rules (docs/Gridiron GM 3D Improvement Plan V2, Phase 0): a caught ball stays caught, and nothing teleports. */
import { describe, expect, it } from "vitest";
import { auditBall, nextBallY, HASH_FAR, HASH_NEAR } from "../src/games/gridiron/gmBall";
import { createGame, nextDecision, step, type PlayRecord } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { buildNextScript, buildPlayScript, pathToDepth } from "../src/games/gridiron/gmPlayScript";
import type { OffCall, PlayScript } from "../src/games/gridiron/gmTypes";

const L = generateLeague(42);
const GAMES = 200;
const DRAWN = 3000;
const ballAt = (s: PlayScript, i: number): [number, number] => [s.frames[i][44], s.frames[i][45]];

interface Seen { rec: PlayRecord; script: PlayScript; prev: Seen | null; startQuarter: number }

/** Play whole games the way the live screen does: each snap built from where the last one ended. */
function watch(games: number, each: (p: Seen) => void) {
  for (let i = 0; i < games; i++) {
    const g = createGame({ home: L.teams[i % 32], away: L.teams[(i * 5 + 7) % 32 === i % 32 ? (i + 1) % 32 : (i * 5 + 7) % 32], players: L.players, seed: 41000 + i });
    let prev: Seen | null = null;
    let guard = 0;
    while (g.phase !== "final" && guard++ < 1500) {
      const rec = step(g);
      if (!rec) continue;
      if (rec.overturned) prev = prev?.prev ?? null; // the reversed play replaces the one just shown
      const script = buildNextScript(rec.spec, prev && { spec: prev.rec.spec, script: prev.script });
      const seen: Seen = { rec, script, prev, startQuarter: rec.quarter };
      each(seen);
      seen.prev = prev && { ...prev, prev: null };
      prev = seen;
    }
  }
}

describe("ball ownership", () => {
  it(`never breaks a ball rule in ${GAMES} games, and every snap starts where the last play ended`, { timeout: 300000 }, () => {
    const faults: string[] = [];
    const kinds: Record<string, number> = {};
    let chained = 0;
    let catches = 0;
    let lowCatch = 0;
    watch(GAMES, ({ rec, script, prev }) => {
      const o = rec.spec.outcome;
      const tag = `${rec.spec.id} ${o.kind}: `;
      kinds[o.kind] = (kinds[o.kind] ?? 0) + 1;
      for (const f of auditBall(script)) faults.push(`${tag}${f.t.toFixed(1)}s ${f.rule} ${f.text}`);
      // Catches are made in the hands, not on the turf.
      for (let i = 1; i < script.ball.length; i++) if (script.ball[i] === "held" && script.ball[i - 1] === "air") {
        if (script.events.some((e) => e.kind === "catch" || e.kind === "interception")) {
          catches++;
          if (script.ballHeight[i] < 0.3) lowCatch++;
        }
      }
      // Spot continuity.
      const start = ballAt(script, 0);
      const wantX = rec.spec.dir > 0 ? 10 + rec.spec.los : 110 - rec.spec.los;
      if (Math.abs(start[0] - wantX) > 0.01) faults.push(`${tag}snapped at ${start[0]}, engine has ${wantX}`);
      if (start[1] < HASH_NEAR - 0.01 || start[1] > HASH_FAR + 0.01) faults.push(`${tag}snapped outside the hashes (${start[1]})`);
      const po = prev?.rec.spec.outcome;
      const live = prev && prev.rec.after?.phase === "play" && prev.startQuarter === rec.quarter && !prev.rec.overturned;
      // A foul walked off after a kick moves the ball without anyone carrying it.
      if (live && po && !po.penalty && !["penalty", "kickoff", "fg"].includes(po.kind) && !po.touchback && !(po.kind === "interception" && prev.rec.after!.ballOn === 20)) {
        chained++;
        // The engine never spots the ball inside the 1.
        const goalLine = prev.rec.after!.ballOn <= 1 || prev.rec.after!.ballOn >= 99;
        if (!goalLine && Math.abs(prev.script.finalX - start[0]) > 0.01) faults.push(`${tag}last play ended at ${prev.script.finalX}, snapped at ${start[0]}`);
        const rest = ballAt(prev.script, prev.script.frames.length - 1);
        if (!["incomplete", "spike"].includes(po.kind)) {
          const hash = Math.min(HASH_FAR, Math.max(HASH_NEAR, rest[1]));
          if (!goalLine && Math.abs(rest[0] - start[0]) > 0.1) faults.push(`${tag}ball rested at ${rest[0]}, snapped at ${start[0]}`);
          if (po.kind !== "fumble" && Math.abs(hash - start[1]) > 0.1) faults.push(`${tag}ball rested at y ${rest[1]}, snapped at y ${start[1]}`);
        } else if (Math.abs(ballAt(prev.script, 0)[1] - start[1]) > 0.1) faults.push(`${tag}an incomplete pass moved the ball sideways`);
      }
    });
    expect(faults.slice(0, 12)).toEqual([]);
    expect(lowCatch).toBe(0);
    expect(catches).toBeGreaterThan(GAMES * 30);
    expect(chained).toBeGreaterThan(GAMES * 80);
    // The awkward endings were really exercised.
    for (const k of ["fumble", "twopoint", "penalty", "interception", "sack", "spike"]) expect(kinds[k] ?? 0, k).toBeGreaterThan(0);
  });

  it(`catches the ball on the drawing at the thrown depth over ${DRAWN} drawn-route plays`, { timeout: 300000 }, () => {
    const faults: string[] = [];
    let catches = 0;
    const shapes = [
      [[{ x: -20, y: 14 }, { x: -10, y: 16 }], [{ x: 20, y: 30 }], [{ x: 6, y: 5 }, { x: -12, y: 6 }], [{ x: 4, y: 12 }, { x: 8, y: 9 }]],
      [[{ x: -22, y: 6 }, { x: -14, y: 3 }], [{ x: 22, y: 12 }, { x: 24, y: 10 }], [{ x: 9, y: 40 }], [{ x: 0, y: 4 }]],
      [[{ x: -18, y: -2 }, { x: -20, y: 8 }], [{ x: 15, y: 18 }, { x: 5, y: 35 }], [{ x: 12, y: 2 }], [{ x: -8, y: 20 }]],
    ];
    const types = ["short", "medium", "deep", "playaction", "screen"] as const;
    for (let n = 0; n < DRAWN; n++) {
      const g = createGame({ home: L.teams[n % 32], away: L.teams[(n + 9) % 32], players: L.players, seed: 90000 + n });
      let guard = 0;
      while (nextDecision(g).kind !== "play" && guard++ < 50) step(g);
      const type = types[n % types.length];
      const off = { formation: "Shotgun", personnel: "11", type, concept: type === "screen" ? "RB Screen" : "Curl-Flat", side: 1, routes: shapes[n % shapes.length] } as OffCall;
      const rec = step(g, { off, def: DEF_CATALOG[n % DEF_CATALOG.length].call });
      if (!rec) continue;
      const s = buildPlayScript(rec.spec);
      for (const f of auditBall(s)) faults.push(`${n} ${rec.spec.outcome.kind} ${rec.text} ${f.t} ${f.rule} ${f.text} ${JSON.stringify(s.events)}`);
      const c = s.events.find((e) => e.kind === "catch");
      if (!c || rec.spec.outcome.kind !== "complete") continue;
      catches++;
      const depth = (rec.spec.dir > 0 ? c.at![0] - 10 : 110 - c.at![0]) - rec.spec.los;
      if (Math.abs(depth - rec.spec.outcome.airYards!) > 0.05) faults.push(`${n}: thrown ${rec.spec.outcome.airYards}, caught at ${depth.toFixed(1)}`);
    }
    expect(faults.slice(0, 12)).toEqual([]);
    expect(catches).toBeGreaterThan(DRAWN * 0.4);
  });
});

describe("reviews", () => {
  it("an overturned call keeps the footage of the play that was shown", { timeout: 120000 }, () => {
    let overturned = 0;
    for (let i = 0; i < 60; i++) {
      const g = createGame({ home: L.teams[i % 32], away: L.teams[(i + 11) % 32], players: L.players, seed: 7000 + i });
      let shown: PlayScript | null = null;
      let guard = 0;
      while (g.phase !== "final" && guard++ < 1500) {
        const rec = step(g);
        if (!rec) continue;
        const s = buildNextScript(rec.spec, null);
        if (rec.overturned) {
          overturned++;
          expect(s.frames.map((f) => [...f])).toEqual(shown!.frames.map((f) => [...f]));
          expect(s.events).toEqual(shown!.events);
          expect(rec.spec.filmed!.kind).not.toBe(rec.spec.outcome.kind);
        }
        shown = s;
      }
    }
    expect(overturned).toBeGreaterThan(5);
  });
});

describe("helpers", () => {
  it("finds the depth on a drawing, extends short ones and drifts back for throws behind the line", () => {
    const curl: Array<[number, number]> = [[-1, 5], [12, 5], [10, 7]];
    expect(pathToDepth(curl, 11)).toEqual([[-1, 5], [12, 5], [11, 6]]); // coming back, not on the way out
    expect(pathToDepth(curl, 4)).toEqual([[-1, 5], [4, 5]]);
    expect(pathToDepth(curl, 20)).toEqual([...curl, [20, 7]]);
    expect(pathToDepth(curl, -3)).toEqual([[-1, 5], [-3, 5]]);
  });

  it("mirrors the spot when possession changes and centres kicks and tries", () => {
    const spec = { offTeam: 1, special: null, dir: 1, outcome: { kind: "run", yards: 4 } } as never;
    const prev = { spec, script: { spotY: 24.5 } as PlayScript };
    expect(nextBallY(prev, { offTeam: 1, special: null })).toBeCloseTo(24.5);
    expect(nextBallY(prev, { offTeam: 2, special: null })).toBeCloseTo(53.33 - 24.5);
    expect(nextBallY({ spec, script: { spotY: 3 } as PlayScript }, { offTeam: 1, special: null })).toBeCloseTo(HASH_NEAR);
    expect(nextBallY(prev, { offTeam: 1, special: "pat" })).toBeCloseTo(53.33 / 2);
    expect(nextBallY(null, { offTeam: 1, special: null })).toBeCloseTo(53.33 / 2);
  });
});
