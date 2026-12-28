import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";
/** Every club's own building, and the ones people design. */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { DEFAULT_TEAMS, generateLeague } from "../src/games/gridiron/gmLeague";
import { capacityOf, homeOf, INDOORS, readStadium, ROOFS, SPANS, stadiumOf, surpriseStadium } from "../src/games/gridiron/gmStadium";
import { decksAt, planFrom, rimAt, ring, standHeight } from "../src/games/gridiron/field3d/bowl";
import { shotAt, trackOf } from "../src/games/gridiron/field3d/cameras";
import { StadiumDesigner } from "../src/games/gridiron/shell/StadiumEditor";
import { frameSize, type PlayLog } from "../src/games/gridiron/sim/log/playlog";

vi.mock("../src/games/gridiron/field3d/StadiumView", () => ({ default: () => null }));
const league = generateLeague(5);

describe("the 32 stadiums", () => {
  it("are all different, inside and out", () => {
    const outside = new Set<string>(), inside = new Set<string>();
    for (const t of DEFAULT_TEAMS) {
      const d = homeOf(t);
      outside.add([d.shape, d.roof, d.facade, d.landmark, d.seats].join());
      inside.add([d.indoor, d.roofInk, d.screens, d.seats, d.facade].join());
      expect(readStadium(d), t.name).toEqual(d);
    }
    expect(outside.size).toBe(32);
    expect(inside.size).toBe(32);
    expect(new Set(DEFAULT_TEAMS.map((t) => homeOf(t).roof)).size).toBe(ROOFS.length);
  });
  it("the ones that play indoors use every kind of roof, and any club can move indoors", () => {
    const indoors = league.teams.filter((t) => t.dome);
    expect(indoors.length).toBeGreaterThan(8);
    expect(new Set(indoors.map((t) => stadiumOf(t).indoor)).size).toBe(INDOORS.length);
    for (const t of league.teams) for (const dome of [false, true]) {
      const plan = planFrom(stadiumOf(t), t.market, dome);
      expect(plan.shape === "dome").toBe(dome);
      for (const p of ring()) {
        const { lower, club, upper } = decksAt(plan, p), list = [lower, club, upper].filter((x) => x !== null);
        for (let i = 1; i < list.length; i++) expect(list[i].high).toBeGreaterThan(list[i - 1].high + 3);
        expect(rimAt(plan, p)[1]).toBeGreaterThan(5);
      }
    }
  });
});

describe("designs", () => {
  it("keep only what makes sense from a damaged save", () => {
    expect(readStadium(null)).toBeUndefined();
    expect(readStadium({ roof: "lava", lower: "tall" })).toBeUndefined();
    expect(readStadium({ roof: "halo", lower: 900, dip: -4, steel: "#12345", seatA: "#ABCDEF", junk: 1 })).toEqual({ roof: "halo", lower: SPANS.lower[1], dip: 0, seatA: "#ABCDEF" });
    const t = { ...league.teams[3], arena: { roof: "sails", upper: NaN } as never };
    expect(stadiumOf(t)).toEqual({ ...homeOf(t), roof: "sails" });
  });
  it("a new club gets one of its own, always the same", () => {
    const seen = new Set<string>();
    for (let id = 0; id < 40; id++) { const a = JSON.stringify(homeOf({ id, name: `Club ${id}` })); expect(JSON.stringify(homeOf({ id, name: `Club ${id}` }))).toBe(a); seen.add(a); }
    expect(seen.size).toBe(40);
  });
  it("cameras stay out of the seats in every club's building and in wild ones", () => {
    const size = frameSize(22), frames = 60;
    const data = new Float32Array(frames * size);
    for (let f = 0; f < frames; f++) for (let i = 0; i < 22; i++) for (let p = 0; p < PART_COUNT; p++) data.set([20 + i * 1.5 + f, 1, 4 + (i % 11) * 4, 0, 0, 0, 1], f * size + (i * 14 + p) * 7);
    for (let f = 0; f < frames; f++) data.set([20 + f * 1.2, 1.5, 24, 0, 0, 0, 1], (f + 1) * size - 7);
    const log = { hz: 10, frames, data, holder: new Int8Array(frames).fill(0), events: [], players: Array.from({ length: 22 }, (_, i) => ({ team: i < 11 ? 0 : 1, num: i, heightIn: 73, weightLb: 220 })) } as unknown as PlayLog;
    const k = trackOf(log);
    const plans = [...league.teams.flatMap((t) => [false, true].map((dome) => planFrom(stadiumOf(t), t.market, dome))), ...Array.from({ length: 30 }, (_, i) => planFrom(surpriseStadium(i), "Large", i % 2 === 0))];
    for (const plan of plans) for (const kind of ["behind", "sideline", "all22", "kickoff"] as const) for (const t of [0, 2.5, 5]) {
      const [x, y, z] = shotAt(kind, k, t, { aspect: 1.6, zoom: 1 }).eye;
      expect(y).toBeGreaterThan(standHeight(plan, x, z) - 0.01);
    }
  });
  it("hold more people the bigger they are", () => {
    const d = homeOf(league.teams[0]);
    expect(capacityOf({ ...d, upper: 30 }, false)).toBeGreaterThan(capacityOf({ ...d, upper: 10 }, false));
    for (const t of league.teams) { const n = capacityOf(stadiumOf(t), t.dome); expect(n, t.name).toBeGreaterThan(28000); expect(n, t.name).toBeLessThan(100000); }
  });
  it("the designer offers the right roofs inside and out", () => {
    const show = (dome: boolean) => renderToString(createElement(StadiumDesigner, { c: { ...league, userTeam: 0 } as never, t: { ...league.teams[0], dome }, onChange: () => {} }));
    expect(show(false)).toContain("Landmark");
    expect(show(true)).not.toContain("Landmark");
    expect(show(false)).toContain("Plays indoors");
  });
});
