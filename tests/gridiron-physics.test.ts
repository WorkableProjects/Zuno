/** Watched games: the engine applies exactly what the physics played. */
import { describe, expect, it } from "vitest";
import { createGame, nextDecision, step, type GameState } from "../src/games/gridiron/gmEngine";
import { snapHits, snapStats, warm } from "../src/games/gridiron/gmHot";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { Ahead, physicsPlay, shadow, type Options, type Snap } from "../src/games/gridiron/gmPhysics";
import type { PlayRoom } from "../src/games/gridiron/sim/client";
import { runPlay, turnLog } from "../src/games/gridiron/sim/play/run";
import { jolt } from "./gridironSim";

const J = await jolt();
const room = {
  broken: false,
  play: async (inp: Parameters<typeof runPlay>[1], turn: boolean) => {
    const p = runPlay(J, inp);
    if (turn) turnLog(p.log);
    return p;
  },
} as unknown as PlayRoom;
const league = generateLeague(42);
const game = (seed: number): GameState => createGame({ home: league.teams[3], away: league.teams[17], players: league.players, seed });
const opts = (prev: Options["prev"] = null): Options => ({ room, week: 3, prev });

describe("watched plays", () => {
  it("keeps the score, the downs and the film telling the same story", async () => {
    const g = game(9);
    let prev: Options["prev"] = null;
    let filmed = 0;
    for (let i = 0; i < 14 && g.phase !== "final"; i++) {
      const before = { ballOn: g.ballOn, score: g.score[0] + g.score[1], plays: g.plays.length };
      const r: Snap = await physicsPlay(g, {}, undefined, opts(prev));
      if (!r.rec) continue;
      expect(g.plays.length).toBe(before.plays + 1);
      expect(g.ballOn).toBeGreaterThanOrEqual(0);
      expect(g.ballOn).toBeLessThanOrEqual(100);
      if (g.phase === "play") {
        expect(g.down).toBeGreaterThanOrEqual(1);
        expect(g.down).toBeLessThanOrEqual(4);
        expect(g.dist).toBeGreaterThanOrEqual(1);
      }
      if (!r.played || !r.film || !r.script) continue;
      filmed++;
      prev = { spec: r.rec.spec, script: r.script };
      const f = r.played.result.facts;
      const o = r.rec.spec.outcome;
      if ((o.kind === "run" || o.kind === "complete") && !o.touchdown && !r.played.result.ruling) expect(o.yards).toBe(Math.round(f.spot - r.rec.spec.los));
      if (o.kind === "incomplete" && !r.played.result.ruling) expect(f.end).toBe("incomplete");
      expect(r.film.log.players.length).toBe(22);
      // The film runs the way the teams are going.
      expect(r.film.dir).toBe(r.rec.spec.dir);
    }
    expect(filmed).toBeGreaterThan(8);
  }, 240_000);

  it("looks ahead without touching the real game, and gives the same play", async () => {
    const [a, b] = [game(31), game(31)];
    const seen = JSON.stringify({ ...a, players: 0 });
    const s = shadow(a);
    step(s);
    expect(JSON.stringify({ ...a, players: 0 })).toBe(seen);
    const ahead = new Ahead();
    ahead.start(a, opts());
    const [x, y] = [await physicsPlay(a, {}, undefined, opts(), ahead), await physicsPlay(b, {}, undefined, opts())];
    expect(x.rec!.text).toBe(y.rec!.text);
    expect(Buffer.from(x.film!.log.data.buffer).equals(Buffer.from(y.film!.log.data.buffer))).toBe(true);
    expect(JSON.stringify({ ...a, players: 0 })).toBe(JSON.stringify({ ...b, players: 0 }));
  }, 120_000);

  it("falls back to the quick model when the physics fails", async () => {
    const [a, b] = [game(5), game(5)];
    const down = { broken: false, play: () => Promise.reject(new Error("no worker")) } as unknown as PlayRoom;
    const r = await physicsPlay(a, {}, undefined, { ...opts(), room: down });
    const plain = step(b);
    expect(r.film).toBeNull();
    expect(r.rec!.text).toBe(plain!.text);
    expect(nextDecision(a)).toEqual(nextDecision(b));
  });

  it("counts hits and switches a takeover on from what happened", async () => {
    const g = game(12);
    let r = await physicsPlay(g, {}, undefined, opts());
    while (!r.played || r.rec!.spec.special) r = await physicsPlay(g, {}, undefined, opts());
    const rec = structuredClone(r.rec!);
    expect(Object.values(snapHits(rec, r.played)).reduce((n, x) => n + x, 0)).toBeGreaterThan(0);
    const back = rec.spec.offPlayers[6].id;
    rec.spec.outcome = { kind: "run", yards: 14, carrierIdx: 6 };
    expect(snapStats(rec, r.played)).toContainEqual([back, "run10"]);
    g.players = { ...g.players, [back]: { ...g.players[back], abilities: ["runaway"] } };
    g.heat = undefined;
    expect(warm(g, rec, r.played)).toEqual([]);
    expect(warm(g, rec, r.played)[0]).toMatchObject({ kind: "earn", playerId: back, ability: "runaway" });
    expect(g.heat!.hits[back] ?? 0).toBeGreaterThanOrEqual(0);
  }, 120_000);
});

describe("the play log says what it is made of", () => {
  it("opens a log from before it had names, and dresses an older body in a newer one", async () => {
    const { frameSize, logHead, openLog, ORIGINAL_PARTS, LOG_VERSION, PART_FLOATS } = await import("../src/games/gridiron/sim/log/playlog");
    const { CENTRE, PARTS } = await import("../src/games/gridiron/sim/physics/body");
    const n = ORIGINAL_PARTS.length, size = 2 * n * PART_FLOATS + PART_FLOATS, data = new Float32Array(3 * size).map((_, i) => (i % PART_FLOATS === 6 ? 1 : i % PART_FLOATS < 3 ? i : 0));
    const old = { hz: 60, frames: 3, players: [{ team: 0, num: 1, heightIn: 74, weightLb: 220 }, { team: 1, num: 2, heightIn: 70, weightLb: 190 }], data, holder: new Int8Array(3), events: [] } as never as import("../src/games/gridiron/sim/log/playlog").PlayLog;
    const now = openLog(old);
    expect(now.version).toBe(LOG_VERSION);
    expect(now.parts).toEqual(PARTS);
    if (PARTS.length === n) expect(now.data).toBe(data);
    expect(openLog(now)).toBe(now);
    expect(logHead().parts).toEqual(PARTS);
    // A body with a hand the old one did not have, in another order.
    const names = ["handL", "pelvis", ...ORIGINAL_PARTS.filter((p) => p !== "pelvis")], fore = CENTRE[PARTS.indexOf("foreL")], centre = names.map((p) => (p === "handL" ? ([fore[0] + 0.2, fore[1], fore[2]] as [number, number, number]) : CENTRE[PARTS.indexOf(p as never)]));
    const more = openLog(old, names, centre), at = (d: Float32Array, frame: number, stride: number, man: number, parts: number, p: number) => Array.from(d.slice(frame * stride + (man * parts + p) * PART_FLOATS, frame * stride + (man * parts + p) * PART_FLOATS + 3));
    const wide = 2 * names.length * PART_FLOATS + PART_FLOATS;
    expect(more.data.length).toBe(3 * wide);
    expect(at(more.data, 2, wide, 1, names.length, 1)).toEqual(at(data, 2, size, 1, n, 0));
    const arm = at(data, 2, size, 1, n, ORIGINAL_PARTS.indexOf("foreL"));
    expect(at(more.data, 2, wide, 1, names.length, 0)[0]).toBeCloseTo(arm[0] + 0.2, 3);
    // The ball stays last.
    expect(more.data[2 * wide + wide - PART_FLOATS]).toBe(data[2 * size + size - PART_FLOATS]);
    expect(frameSize(2)).toBe(2 * PARTS.length * PART_FLOATS + PART_FLOATS);
    expect(() => openLog({ ...old, version: 99, parts: ["x"] })).toThrow(/newer/);
  });
});

describe("the two builds of the engine", () => {
  it("give the same play, to the last bit", async () => {
    const { fourAtATime, loadBuild } = await import("../src/games/gridiron/sim/physics/load");
    const { buildScene } = await import("../src/games/gridiron/sim/physics/scenes");
    const { fingerprint } = await import("../src/games/gridiron/sim/log/playlog");
    expect(fourAtATime()).toBe(true);
    const film = async (fast: boolean) => { const engine = await loadBuild(fast), s = buildScene(engine, "pile", 3), log = s.run(3); s.destroy(); return fingerprint(log); };
    expect(await film(true)).toBe(await film(false));
  }, 60_000);
});
