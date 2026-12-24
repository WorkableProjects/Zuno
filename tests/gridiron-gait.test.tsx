/** How every man moves, and the new things he may try. */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { GAIT_KEYS, GAITS, gaitOf, ownGait, partsFor } from "../src/games/gridiron/gmGait";
import { CALLOUT } from "../src/games/gridiron/sim/log/script";
import { frameSize } from "../src/games/gridiron/sim/log/playlog";
import { pickRush, runMoves, type RunScene, type Skills } from "../src/games/gridiron/sim/play/moves";
import { P, scaleOf } from "../src/games/gridiron/sim/physics/body";
import { GAIT_WINDOW, gaitFilm, type GaitScene } from "../src/games/gridiron/field3d/motionFilm";
import { Styles } from "../src/games/gridiron/field3d/style";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { GaitEditor } from "../src/games/gridiron/shell/GaitEditor";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { POSITIONS } from "../src/games/gridiron/gmTypes";

vi.mock("../src/games/gridiron/field3d/GearView", () => ({ default: () => null }));
const man = { num: 22, heightIn: 71, weightLb: 210 };

describe("gaits", () => {
  it("everybody has his own, fit for his position, and a damaged one is mended", () => {
    const seen = new Set<string>();
    for (let id = 1; id <= 80; id++) { const pos = POSITIONS[id % POSITIONS.length], a = gaitOf({ id, pos }); expect(gaitOf({ id, pos })).toEqual(a); expect(ownGait({ id, pos }).from.like).toContain(pos); seen.add(JSON.stringify(a)); for (const k of GAIT_KEYS) { expect(a[k]).toBeGreaterThanOrEqual(0); expect(a[k]).toBeLessThanOrEqual(100); } }
    expect(seen.size).toBe(80);
    const own = gaitOf({ id: 3, pos: "WR" });
    expect(gaitOf({ id: 3, pos: "WR", gait: { knees: 900, arms: "x" as never } })).toEqual({ ...own, knees: 100 });
    for (const pos of POSITIONS) { expect(partsFor(pos).length).toBeGreaterThan(1); expect(GAITS.some((g) => g.like.includes(pos)), pos).toBe(true); }
  });
  it("keeps every body whole: feet on ankles, nothing in the grass, ball by the hand", () => {
    const size = frameSize(1), k = scaleOf({ ...man, speed: 0, strength: 0, agility: 0 });
    for (const scene of Object.keys(GAIT_WINDOW) as GaitScene[]) {
      const film = gaitFilm(man, scene, scene === "catch");
      for (const g of GAITS) {
        const s = new Styles(film, "g", [k], null, [g.gait]);
        for (let t = GAIT_WINDOW[scene].from; t < GAIT_WINDOW[scene].to; t += 0.09) {
          const f = Math.round(t * film.hz), d = film.data.slice(f * size, (f + 1) * size), at = (p: number) => [d[p * 7], d[p * 7 + 1], d[p * 7 + 2]];
          s.apply(d, 0, t, film.holder[f] === 0);
          expect(d.every(Number.isFinite)).toBe(true);
          for (const [sh, ft] of [[P.shinL, P.footL], [P.shinR, P.footR]]) {
            expect(Math.hypot(...at(sh).map((v, i) => v - at(ft)[i])), `${scene} ${g.id} ${t.toFixed(2)}`).toBeLessThan(0.33);
            expect(at(ft)[1], `${scene} ${g.id} ${t.toFixed(2)}`).toBeGreaterThan(-0.09);
          }
        }
      }
    }
  });
  it("shows up in the body: a bruiser runs lower than a gazelle", () => {
    const film = gaitFilm(man, "run"), size = frameSize(1), k = scaleOf({ ...man, speed: 0, strength: 0, agility: 0 });
    const low = (id: string) => { const s = new Styles(film, "g", [k], null, [GAITS.find((g) => g.id === id)!.gait]); let sum = 0; for (let f = 60; f < 160; f++) { const d = film.data.slice(f * size, (f + 1) * size); s.apply(d, 0, f / film.hz, true); sum += d[P.chest * 7 + 1] / 100; } return sum; };
    expect(low("bruiser")).toBeLessThan(low("gazelle") - 0.02);
  });
  it("has an editor for every position, and only his own coach may use it", () => {
    const league = generateLeague(3);
    for (const pos of ["WR", "K", "OG"] as const) {
      const p = Object.values(league.players).find((x) => x.pos === pos && x.teamId === 0)!;
      const show = (canEdit: boolean) => renderToString(createElement(Ctx.Provider, { value: { c: { ...league, userTeam: 0 }, update: () => {}, openPlayer: () => {}, go: () => {} } as never }, createElement(GaitEditor, { p, canEdit, onGear: () => {} })));
      expect(show(true)).toContain(pos === "K" ? "Follow-through" : pos === "WR" ? "Knees" : "Hips");
      expect(show(false)).not.toContain("Surprise me");
    }
  });
});

describe("new moves", () => {
  const best: Skills = { agi: 0.95, spd: 0.9, str: 0.5, bcv: 0.9, awr: 0.8, tak: 0, weight: 200, tired: 0 }, slow: Skills = { ...best, agi: 0.3, spd: 0.4, weight: 245 };
  const scene: RunScene = { threat: { ahead: 2, side: 0.1, closing: 4, low: false, skills: { ...best, agi: 0.5, tak: 0.6, weight: 220 } }, crowd: 0, roomL: 4, roomR: 2.5, speed: 6, toGoal: 40, toMarker: 6, down: 1, protect: false };
  it("a jump cut is for quick men with room, and never a sure thing", () => {
    const cut = (me: Skills, s = scene) => runMoves(me, s).find((x) => x.move === "jumpcut");
    expect(cut(best)!.chance).toBeGreaterThan(cut(slow)!.chance + 0.2);
    expect(cut(best)!.chance).toBeLessThan(0.93);
    expect(cut(best, { ...scene, roomL: 1, roomR: 1 })).toBeUndefined();
  });
  it("a strong heavy rusher goes through a light blocker", () => {
    let bulls = 0;
    for (let i = 0; i < 60; i++) if (pickRush({ prs: 0.6, str: 0.95, agi: 0.3, awr: 0.8, weight: 330 }, { pbk: 0.5, str: 0.4, agi: 0.6, weight: 290 }, false, () => (i * 0.37) % 1).move === "bull") bulls++;
    expect(bulls).toBeGreaterThan(30);
  });
  it("are called out by name", () => { for (const m of ["onehand", "jumpcut", "pancakeblock", "cutblock", "bull", "punchout", "sidearm", "jumpthrow", "divethrow"] as const) expect(CALLOUT[m], m).toBeTruthy(); });
});
