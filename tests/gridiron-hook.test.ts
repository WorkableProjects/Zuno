/** The openings: every package has its own, on the beat of its own score, with two men who are really in the game. */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { poseTurns, writePose, type Pose } from "../src/games/gridiron/field3d/ceremonyPlan";
import { buildScreen, STUDIO } from "../src/games/gridiron/broadcast/hook/sets";
import { BARS, barOf, beatAt, CUTS, hookLine, hookMs, hookStars, hookTakes, SCORE, SHORT_FROM, type Package } from "../src/games/gridiron/broadcast/hook/plan";
import { STATION_IDS } from "../src/games/gridiron/broadcast/networks/stations";
import { mapMs } from "../src/games/gridiron/broadcast/segments/mapTime";
import { THEME_IDS } from "../src/games/gridiron/broadcast/themes";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { tuned } from "../src/games/gridiron/gmHook";
import { PART_COUNT } from "../src/games/gridiron/sim/physics/body";

const packs = Object.keys(SCORE) as Package[], c = newCareer({ seed: 5, teamId: 0, coachName: "A", slot: 0 });
describe("openings", () => {
  it("has a score for every package and a motif for every season, at the speed the picture is cut to", () => {
    const script = readFileSync("scripts/gridiron/hooks.py", "utf8");
    for (const p of packs) {
      expect(existsSync(`public/sounds/gridiron/hooks/${p}.mp3`), p).toBe(true);
      expect(script, p).toContain(`"${p}": spec(${SCORE[p][0]}, ${SCORE[p][1]},`);
      expect(tuned(SCORE[p][1])).toBeGreaterThan(0.7); expect(tuned(SCORE[p][1])).toBeLessThan(1.42);
    }
    for (const t of THEME_IDS) if (t !== "regular") for (const k of ["season", "tick"]) expect(existsSync(`public/sounds/gridiron/hooks/${k}-${t}.mp3`), t).toBe(true);
  });
  it("gives every NFL station a studio nobody else has", () => {
    expect(new Set(STATION_IDS.map((s) => STUDIO[s].build)).size).toBe(STATION_IDS.length);
    expect(new Set(packs.map((p) => JSON.stringify(STUDIO[p]))).size).toBe(packs.length);
    for (const p of packs) for (const g of buildScreen(STUDIO[p].build)) for (const k of ["position", "uv"]) expect(Array.from(g.getAttribute(k).array).every(Number.isFinite), `${p} ${k}`).toBe(true);
  });
  it("cuts on the bar line, and never goes on for long", () => {
    for (const p of packs) {
      CUTS.forEach((b, i) => expect(beatAt(p, b * barOf(p)), p).toBe(i));
      expect(hookMs(p)).toBeLessThan(23_000); expect(hookMs(p, SHORT_FROM)).toBeLessThan(10_000);
      const takes = hookTakes(p, [{ pos: "QB", id: 1 }, { pos: "WR", id: 2 }]);
      for (let i = 1; i < takes.length; i++) expect(takes[i].at, p).toBeGreaterThan(takes[i - 1].at);
      expect(takes[takes.length - 1].at).toBeLessThan(BARS * barOf(p));
    }
  });
  it("picks one man from each side who can play, and your own when it is his life", () => {
    const pos = new Set<string>();
    for (const g of c.schedule.slice(0, 60)) {
      const teams = [c.teams[g.home], c.teams[g.away]] as const, men = hookStars(c, teams, g.id)!;
      men.forEach((m, x) => { expect(m.teamId).toBe(teams[x].id); expect(m.injury).toBeNull(); pos.add(m.pos); const l = hookLine(m, c.seasonStats[m.id]); expect(l.stats).toHaveLength(3); expect(l.stats.every(([v]) => v !== "" && !v.includes("NaN"))).toBe(true); });
      const own = Object.values(c.players).find((p) => p.teamId === teams[1].id && p.pos === "CB")!;
      expect(hookStars(c, teams, g.id, own.id)![1].id).toBe(own.id);
    }
    expect(pos.has("QB")).toBe(true); expect(pos.size).toBeGreaterThan(3);
  });
  it("moves every part of him to a real place in every pose", () => {
    const out = new Float32Array(PART_COUNT * 7);
    for (const pose of ["point", "wings", "fold", "flex", "stomp", "call", "toss", "reach"] as Pose[]) for (let t = 0; t < 4; t += 0.13) {
      writePose(out, { x: 0, z: 0, yaw: 0, pose, t }, 1);
      expect(out.every(Number.isFinite), pose).toBe(true);
      for (const q of poseTurns({ pose, t }).turns) expect(Math.hypot(...q), `${pose} ${t}`).toBeCloseTo(1, 3);
    }
  });
});
describe("the map of the country", () => {
  it("knows where every NFL club plays, and takes no longer for a full Sunday than for six games", () => {
    const us = JSON.parse(readFileSync("public/nfl/us.json", "utf8")) as { states: Array<{ r: number[][] }>; cities: Record<string, [number, number]> };
    expect(us.states.length).toBeGreaterThanOrEqual(48);
    for (const abbr of Object.keys(us.cities)) { expect(existsSync(`public/nfl/${abbr}.webp`), abbr).toBe(true); expect(us.cities[abbr].every(Number.isFinite)).toBe(true); }
    expect(Object.keys(us.cities)).toHaveLength(32);
    expect(mapMs(15)).toBe(mapMs(6));
  });
});
