import { describe, expect, it } from "vitest";
import { createGame, nextDecision, step } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { buildPlayScript } from "../src/games/gridiron/gmPlayScript";
import { conceptFromRoutes, sanitizeRoutes } from "../src/games/gridiron/gmRoutes";
import { PASS_CONCEPTS, DEF_CATALOG, conceptsForType } from "../src/games/gridiron/gmPlayCatalog";
import {
  createCustomPlay, customToOffDef, duplicateCustomPlay, exportCustomPlaysJson, importCustomPlaysJson, newCustomPlayDraft, parseCustomPlays, updateCustomPlay,
  type CustomOffPlay, type CustomPlay,
} from "../src/games/gridiron/gmCustomPlays";
import { sanitizeCustomPlays } from "../src/game-files/schema/gridiron";

const L = generateLeague(5);
const pts = (...p: Array<[number, number]>) => p.map(([x, y]) => ({ x, y }));

describe("conceptFromRoutes", () => {
  it("maps depth and break direction to a concept legal for the type", () => {
    expect(conceptFromRoutes("short", [pts([-20, 3], [-12, 6])])).toBe("Slant-Flat");
    expect(conceptFromRoutes("short", [pts([-12, 3], [-20, 5])])).toBe("Quick Out");
    expect(conceptFromRoutes("medium", [pts([-20, 12], [-8, 13])])).toBe("Dig");
    expect(conceptFromRoutes("medium", [pts([-20, 12], [-24, 12])])).toBe("Smash");
    expect(conceptFromRoutes("deep", [pts([-20, 20], [-20, 35])])).toBe("Verticals");
    expect(conceptFromRoutes("deep", [pts([-20, 20], [-10, 30])])).toBe("Deep Cross");
    expect(conceptFromRoutes("screen", [pts([4, -2])])).toBe("RB Screen");
  });
  it("uses the deepest receiver as primary", () => {
    expect(conceptFromRoutes("medium", [pts([-20, 4], [-10, 6]), pts([20, 15], [20, 30])])).toBe("Curl-Flat");
  });
  it("always returns a legal concept, even for empty or odd input", () => {
    for (const t of ["short", "medium", "deep", "screen", "playaction", "run"] as const) {
      for (const r of [undefined, [], [null], [pts([0, 5])], [pts([-25, 40], [25, -5], [0, 0], [3, 3])], "junk"]) {
        expect(conceptsForType(t)).toContain(conceptFromRoutes(t, r));
      }
    }
    expect(Object.keys(PASS_CONCEPTS).length).toBeGreaterThan(0);
  });
});

describe("route sanitizing", () => {
  it("drops bad points, clamps, snaps and caps lengths", () => {
    const r = sanitizeRoutes([[{ x: 99, y: 99 }, { x: "a", y: 1 }, null, { x: 1.4, y: -50 }, { x: 0, y: 5 }, { x: 1, y: 1 }, { x: 2, y: 2 }], "bad", [], [{ x: 1, y: 1 }], [{ x: 1, y: 1 }], [{ x: 5, y: 5 }]]);
    expect(r![0]).toEqual([{ x: 25, y: 40 }, { x: 1, y: -5 }, { x: 0, y: 5 }, { x: 1, y: 1 }]);
    expect(r!.length).toBeLessThanOrEqual(4);
    expect(r![1]).toBeNull();
  });
  it("custom play parsing and the save schema agree", () => {
    const base = newCustomPlayDraft("offense");
    const made = createCustomPlay([], { ...base, name: "Drawn", routes: [pts([-20, 12], [-8, 13])] as never, type: "medium", personnel: "11" });
    expect(made.ok).toBe(true);
    const play = (made as { play: CustomOffPlay }).play;
    const raw = { ...play, routes: [[{ x: 500, y: 1 }, { x: NaN, y: 2 }, { x: 3, y: 99 }]] };
    const p = parseCustomPlays([raw]).plays[0] as CustomOffPlay;
    expect(p.routes).toEqual([[{ x: 25, y: 1 }, { x: 3, y: 40 }]]);
    const s = sanitizeCustomPlays([raw]);
    expect((s.plays[0].routes as unknown[]).length).toBe(1);
    expect(s.plays[0].routes).toEqual([[{ x: 25, y: 1 }, { x: 3, y: 40 }]]);
  });
});

describe("custom play routes", () => {
  const draft = { ...newCustomPlayDraft("offense"), name: "Drawn Dig", type: "medium" as const, formation: "Shotgun" as const, personnel: "11" as const, routes: [pts([-20, 12], [-8, 13])] };
  it("routes override the concept and round-trip create, edit, duplicate, export and import", () => {
    const c = createCustomPlay([], draft);
    expect(c.ok).toBe(true);
    const play = (c as { play: CustomOffPlay }).play;
    expect(play.concept).toBe("Dig");
    expect(customToOffDef(play).call.concept).toBe("Dig");
    expect((customToOffDef(play).call as { routes?: unknown }).routes).toEqual(play.routes);
    const upd = updateCustomPlay([play], play.id, { ...draft, routes: [pts([-20, 12], [-24, 12])] });
    expect((upd as { play: CustomOffPlay }).play.concept).toBe("Smash");
    const dup = duplicateCustomPlay([play], play.id);
    expect((dup as { play: CustomOffPlay }).play.routes).toEqual(play.routes);
    const json = exportCustomPlaysJson([play]);
    const back = importCustomPlaysJson(json, []);
    expect((back.merged[0] as CustomOffPlay).routes).toEqual(play.routes);
    expect(DEF_CATALOG.length).toBeGreaterThan(0);
  });
  it("run plays carry no routes and extra receivers are trimmed", () => {
    const run = createCustomPlay([], { ...draft, type: "run", concept: "Dive", gap: "A", name: "Runner" });
    expect((run as { play: CustomOffPlay }).play.routes).toBeUndefined();
    const many = createCustomPlay([], { ...draft, personnel: "10", name: "Many", routes: [pts([1, 5]), pts([2, 5]), pts([3, 5]), pts([4, 5]), pts([5, 5])] });
    expect(((many as { play: CustomOffPlay }).play.routes ?? []).length).toBeLessThanOrEqual(4);
  });
});

describe("buildPlayScript with drawn routes", () => {
  it("animates the drawn waypoints for that receiver", () => {
    const list: CustomPlay[] = [(createCustomPlay([], { ...newCustomPlayDraft("offense"), name: "Drawn Y", type: "medium", formation: "Shotgun", personnel: "11", routes: [pts([-20, 14], [-10, 16])] }) as { play: CustomPlay }).play];
    const call = customToOffDef(list[0] as CustomOffPlay).call;
    let found = false;
    for (let seed = 0; seed < 25 && !found; seed++) {
      const g = createGame({ home: L.teams[3], away: L.teams[4], players: L.players, seed: 700 + seed });
      let guard = 0;
      while (nextDecision(g).kind !== "play" && guard++ < 50) step(g);
      const rec = step(g, { off: { ...call }, def: DEF_CATALOG[0].call });
      if (!rec || rec.spec.outcome.kind === "sack" || rec.spec.outcome.kind === "scramble") continue;
      const script = buildPlayScript(rec.spec);
      const mine = script.routes.find((r) => r.points.length === 3 && Math.abs(r.points[1][1] - (53.33 / 2 - 20)) < 0.01);
      if (!mine) continue;
      found = true;
      // x is field coordinates (end zone offset, possibly mirrored): the drawn 14 -> 16 yard stem keeps its 2-yard step.
      expect(Math.abs(mine.points[2][0] - mine.points[1][0])).toBeCloseTo(2, 5);
      expect(Math.abs(mine.points[1][0] - mine.points[0][0])).toBeGreaterThan(10);
      expect(mine.points[2][1]).toBeCloseTo(53.33 / 2 - 10, 5);
    }
    expect(found).toBe(true);
  });
});
