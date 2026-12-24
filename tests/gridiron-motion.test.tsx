/** A quarterback's own stance and throw. */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { MOTION_KEYS, motionCode, motionFor, motionOf, ownMotion, PRESETS, readCode, THROW_KINDS, throwOf, type QbMotion } from "../src/games/gridiron/gmMotion";
import { MotionEditor } from "../src/games/gridiron/shell/MotionEditor";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { motionFilm, THROW } from "../src/games/gridiron/field3d/motionFilm";
import { Styles } from "../src/games/gridiron/field3d/style";
import { frameSize } from "../src/games/gridiron/sim/log/playlog";
import { chooseThrow, flingsIt, wildness, type ThrowSituation } from "../src/games/gridiron/sim/play/throws";
import { P, scaleOf } from "../src/games/gridiron/sim/physics/body";

vi.mock("../src/games/gridiron/field3d/GearView", () => ({ default: () => null }));
const man = { num: 7, heightIn: 75, weightLb: 222 };
const plain = motionFilm(man);
/** His body at one moment, and where the ball was drawn. */
function draw(motion: QbMotion, t: number, left = false, film = plain) {
  const s = new Styles(film, "t", [scaleOf({ ...man, speed: 0, strength: 0, agility: 0 })], { left, motion });
  const f = Math.round(t * film.hz), size = frameSize(1);
  const d = film.data.slice(f * size, (f + 1) * size);
  const holds = film.holder[f] === 0;
  s.apply(d, 0, t, holds);
  const at = (p: number) => [d[p * 7], d[p * 7 + 1], d[p * 7 + 2]];
  return { at, ball: holds || film.holder[f] === 0 ? [...s.shift.at] : null };
}
const by = (id: string) => PRESETS.find((p) => p.id === id)!.motion;

describe("motions", () => {
  it("gives every quarterback his own, always the same one", () => {
    const seen = new Set<string>();
    for (let id = 1; id <= 60; id++) { const a = JSON.stringify(motionOf({ id })); expect(JSON.stringify(motionOf({ id }))).toBe(a); seen.add(a); }
    expect(seen.size).toBe(60);
    for (const p of PRESETS) for (const k of MOTION_KEYS) { expect(p.motion[k], `${p.id} ${k}`).toBeGreaterThanOrEqual(0); expect(p.motion[k]).toBeLessThanOrEqual(100); }
  });
  it("reads a damaged save and a shared code safely", () => {
    const own = ownMotion({ id: 5 }).motion;
    const q = motionOf({ id: 5, motion: { squat: 400, slot: "high", dip: -3 } as never });
    expect([q.squat, q.slot, q.dip]).toEqual([100, own.slot, 0]);
    for (const p of PRESETS) expect(readCode(motionCode(p.motion))).toEqual(p.motion);
    for (const bad of ["", "QB1-", "QB1-zz", "hello", `${motionCode(PRESETS[0].motion)}0`]) expect(readCode(bad)).toBeNull();
  });
  it("changes the body: a squat is low, a sidearm throw is low and wide, and the ball stays in his hand", () => {
    expect(draw(by("powerlifter"), 1).at(P.pelvis)[1]).toBeLessThan(draw(by("statue"), 1).at(P.pelvis)[1] - 0.2);
    const release = THROW - 0.02;
    const [over, side] = [draw(by("oldschool"), release), draw(by("sidewinder"), release)];
    expect(over.ball![1]).toBeGreaterThan(side.ball![1] + 0.25);
    for (const p of PRESETS) for (const left of [false, true]) for (let t = THROW - 0.7; t < THROW - 0.03; t += 0.05) {
      const { at, ball } = draw(p.motion, t, left);
      const hand = at(left ? P.foreL : P.foreR);
      expect(Math.hypot(...hand.map((v, i) => v - ball![i])), `${p.id} ${t.toFixed(2)}`).toBeLessThan(0.42);
      for (const f of [P.footL, P.footR]) expect(at(f)[1]).toBeGreaterThan(-0.03);
    }
  });
});

describe("kinds of throw", () => {
  it("each follows his ordinary throw until it is changed, and survives a save and a code", () => {
    const base = by("oldschool");
    expect(throwOf(base, "sidearm").slot).toBeLessThan(15);
    expect(throwOf(base, "pressure").windup).toBeLessThan(base.windup);
    const q: QbMotion = { ...base, kinds: { jump: { ...throwOf(base, "jump"), leg: 5 } } };
    expect(motionOf({ id: 1, motion: q })).toEqual(q);
    expect(readCode(motionCode(q))).toEqual(q);
    expect(motionFor(q, "jump").leg).toBe(5);
    expect(motionFor(q, "pocket").leg).toBe(base.leg);
    expect(motionOf({ id: 1, motion: { ...q, kinds: { jump: { leg: "up" } as never, dive: null as never } } }).kinds).toEqual({ jump: throwOf(base, "jump") });
  });
  it("draws every kind with the ball in his hand and his feet out of the ground", () => {
    for (const { id } of THROW_KINDS) {
      const film = motionFilm(man, id);
      for (const p of PRESETS) for (let t = THROW - 0.45; t < THROW - 0.02; t += 0.06) {
        const { at, ball } = draw(p.motion, t, false, film);
        expect(Math.hypot(...at(P.foreR).map((v, i) => v - ball![i])), `${id} ${p.id} ${t.toFixed(2)}`).toBeLessThan(0.45);
        for (const f of [P.footL, P.footR]) expect(at(f)[1], `${id} ${p.id}`).toBeGreaterThan(-0.08);
      }
    }
  });
  const calm: ThrowSituation = { gap: 5, moving: 0.5, lane: null, awr: 0.8, agi: 0.8, arm: 0.8, yards: 12, wet: 0 };
  it("he picks the one the moment asks for", () => {
    expect(chooseThrow(calm, () => 0)).toBe("pocket");
    expect(chooseThrow({ ...calm, gap: 1.2 }, () => 0)).toBe("pressure");
    expect(chooseThrow({ ...calm, moving: 4 }, () => 0)).toBe("run");
    expect(chooseThrow({ ...calm, lane: { ahead: 1.4, side: -0.2 } }, () => 0)).toBe("sidearm");
    expect(chooseThrow({ ...calm, lane: { ahead: 1.4, side: 0.5 } }, () => 0)).toBe("jump");
    expect(chooseThrow({ ...calm, lane: { ahead: 1.4, side: 0.5 } }, () => 0.99)).toBe("pocket");
  });
  it("better quarterbacks see it more often, and are less wild with it", () => {
    const often = (s: ThrowSituation) => { let n = 0; for (let i = 0; i < 200; i++) if (chooseThrow(s, () => i / 200) !== "pocket") n++; return n; };
    const lane = { ahead: 1.4, side: -0.1 };
    expect(often({ ...calm, lane })).toBeGreaterThan(often({ ...calm, lane, awr: 0.2, agi: 0.2, arm: 0.2 }) + 40);
    for (const { id } of THROW_KINDS) if (id !== "pocket" && id !== "run") expect(wildness(id, 0.95)).toBeLessThan(wildness(id, 0.2));
    // Into nobody being open, only the foolish one lets it go.
    expect(flingsIt({ awr: 0.95, agi: 0.6, arm: 0.6 }, 0.2, 1, () => 0.05)).toBe(false);
    expect(flingsIt({ awr: 0.1, agi: 0.6, arm: 0.6 }, 0.2, 1, () => 0.05)).toBe(true);
  });
});

describe("the editor", () => {
  it("offers every preset and dial, and only lets his own coach change them", () => {
    const league = generateLeague(3);
    const qb = Object.values(league.players).find((p) => p.pos === "QB" && p.teamId === 0)!;
    const show = (canEdit: boolean) => renderToString(createElement(Ctx.Provider, { value: { c: { ...league, userTeam: 0 }, update: () => {}, openPlayer: () => {}, go: () => {} } as never }, createElement(MotionEditor, { p: qb, canEdit, onGear: () => {} })));
    const html = show(true);
    for (const p of PRESETS) expect(html).toContain(p.name);
    expect(html.match(/type="range"/g)?.length).toBe(6);
    expect(html).toContain("Surprise me");
    expect(show(false)).not.toContain("Surprise me");
  });
});
