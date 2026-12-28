/** Every play counts: what the bodies did decides how big a moment is, and everything else follows from that. */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { afterSnap, dazedOf, DAZING } from "../src/games/gridiron/gmBody";
import { createGame, step, tilt } from "../src/games/gridiron/gmEngine";
import { cuesFor, heard } from "../src/games/gridiron/gmFieldSfx";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { carried, holdsIt, jolted, pushOf, swing } from "../src/games/gridiron/gmMomentum";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { Impact, Momentum } from "../src/games/gridiron/broadcast/Impact";
import { parseSettings } from "../src/games/gridiron/broadcast/settings";
import { Jolt } from "../src/games/gridiron/field3d/jolt";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { advance, felt, FELT, impactsOf, impactWord, lasts, rateAt, type Impact as Hit } from "../src/games/gridiron/sim/log/impacts";
import type { PlayLog, PlayLogEvent } from "../src/games/gridiron/sim/log/playlog";
import { toScript } from "../src/games/gridiron/sim/log/script";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { jolt, snap } from "./gridironSim";

/** A log with these events and man 6 carrying the ball. */
const log = (events: PlayLogEvent[]): PlayLog => ({ events, hz: 60, frames: 600, holder: new Int8Array(600).fill(6) }) as unknown as PlayLog;
const hit = (t: number, value: number, by = 15): PlayLogEvent => ({ t, kind: "move", move: "bighit", who: by, by: 6, clean: 1, value });
const over: PlayLogEvent = { t: 4, kind: "whistle" };

describe("moments", () => {
  it("are as big as the contact was", () => {
    const [a, b] = [6.5, 12].map((v) => impactsOf(log([hit(2, v), over]))[0]);
    expect(b.power).toBeGreaterThan(a.power + 0.2);
    expect([impactWord(a), impactWord(b)]).toEqual(["Big hit", "Crushing hit"]);
    const soft = impactsOf(log([{ t: 2, kind: "contact", who: 6, by: 14, value: 5 }, over]))[0];
    expect(soft).toMatchObject({ kind: "tackle", who: 14, on: 6 });
    expect(soft.power).toBeLessThan(FELT);
  });
  it("tell one story when several things happen at once, and nothing after the whistle", () => {
    const list = impactsOf(log([{ t: 2, kind: "contact", who: 6, by: 15, value: 9 }, hit(2.02, 9), { t: 2.1, kind: "fumble", who: 6, by: 15, value: 9 }, over, hit(5, 12)]));
    expect(list).toHaveLength(1);
    expect(list[0].kind).toBe("strip");
  });
  it("catch the clock for an instant and let it go again", () => {
    const x: Hit = { t: 2, kind: "hit", power: 1, who: 15, on: 6 };
    expect(rateAt([x], 1.99)).toBe(1);
    expect(rateAt([x], 2.01)).toBeLessThan(0.15);
    expect(rateAt([x], 2.4)).toBe(1);
    // The same half second, on a fast screen and a slow one.
    let a = 1.9; for (let i = 0; i < 60; i++) a = advance([x], a, 1 / 60, 1);
    let b = 1.9; for (let i = 0; i < 10; i++) b = advance([x], b, 1 / 10, 1);
    expect(Math.abs(a - b)).toBeLessThan(0.02);
    expect(a).toBeLessThan(2.55);
    expect(a).toBeGreaterThan(2.15);
    // Nobody waits for it at four times the speed.
    expect(advance([x], 1.9, 0.1, 4)).toBeCloseTo(2.3, 6);
    expect(felt([1, 2, 3, 4].map((t) => ({ ...x, t, power: 0.5 + t / 10 })))).toHaveLength(2);
  });
});

describe("what is heard after a hit", () => {
  const x: Hit = { t: 2, kind: "hit", power: 1, who: 15, on: 6 };
  it("waits as long as the picture does", () => {
    // From just before it to a tenth after it: that long until the picture is there too.
    const wait = lasts([x], 1.98, 2.1, 1);
    expect(wait).toBeGreaterThan(0.35);
    expect(advance([x], 1.98, wait, 1)).toBeCloseTo(2.1, 2);
    expect(advance([x], 1.98, lasts([x], 1.98, 2.1, 0.5), 0.5)).toBeCloseTo(2.1, 2);
  });
  it("is on time everywhere else: before it, without it, and at four times the speed", () => {
    expect(lasts([x], 1.5, 1.6, 1)).toBeCloseTo(0.1, 6);
    expect(lasts([], 1.98, 2.1, 1)).toBeCloseTo(0.12, 6);
    expect(lasts([x], 1.98, 2.1, 4)).toBeCloseTo(0.03, 6);
  });
});

describe("on the field", () => {
  let logs: PlayLog[] = [];
  beforeAll(async () => { const J = await jolt(); logs = Array.from({ length: 24 }, (_, n) => runPlay(J, snap(planOf(OFF_CATALOG[(n * 13 + 3) % 40]), DEF_CATALOG[(n * 7) % 30].call, 9100 + n), 0).log); }, 90_000);
  it("happen on ordinary plays, the same way every time", () => {
    expect(logs.filter((l) => impactsOf(l).length > 0).length).toBeGreaterThan(8);
    expect(logs.some((l) => felt(impactsOf(l)).length > 0)).toBe(true);
    for (const l of logs) for (const x of impactsOf(l)) { expect(x.power).toBeGreaterThan(0); expect(x.power).toBeLessThanOrEqual(1); expect(x.who).toBeGreaterThanOrEqual(0); expect(x.who).toBeLessThan(22); }
  });
  it("are heard: a boom on the grass, and one breath from the stands", () => {
    const l = logs.find((x) => impactsOf(x).some((i) => i.power >= FELT && i.kind !== "grab" && i.kind !== "breakup" && i.kind !== "pick"))!, big = impactsOf(l).find((i) => i.power >= FELT && i.kind !== "grab" && i.kind !== "breakup" && i.kind !== "pick")!;
    const men = Array.from({ length: 11 }, (_, i) => ({ id: i, name: `M${i}`, num: i, pos: "WR" }));
    const spec = { off: OFF_CATALOG[0].call, def: DEF_CATALOG[0].call, special: null, outcome: { kind: "run", yards: 3, carrierIdx: 6 }, dir: 1, los: 40, firstDownAt: 50, ballY: 26.67, offPlayers: men, defPlayers: men } as never;
    const script = toScript(l, spec, null, null, { x: 53, y: 26 });
    expect(script.impacts).toEqual(impactsOf(l));
    const cues = cuesFor({ script, spec, poss: 0, down: 1, log: l } as never);
    const boom = cues.find((c) => c.name === "boom" && Math.abs(c.t - big.t) < 0.06), ohh = cues.find((c) => c.name === "ohh" && c.t > big.t)!;
    if (big.kind !== "hurdle") expect(boom).toBeTruthy();
    expect(ohh).toBeTruthy();
    expect(heard(ohh, false, 1)).toBe(false);
  });
});

describe("what it does to the game", () => {
  const L = generateLeague(42), game = () => createGame({ home: L.teams[0], away: L.teams[1], players: L.players, seed: 5 });
  it("a man who is hit that hard is not himself for a few plays", () => {
    const g = game();
    let r = step(g); while (!r || r.spec.special) r = step(g);
    const him = r.spec.offPlayers[6].id;
    afterSnap(g, r, [{ id: him, force: DAZING + 0.5, kind: "big" }]);
    expect(dazedOf(g, him)).toBe(1);
    for (let i = 0; i < 5; i++) afterSnap(g, r, []);
    expect(dazedOf(g, him)).toBe(0);
    afterSnap(g, r, [{ id: him, force: DAZING - 1, kind: "big" }]);
    expect(dazedOf(g, him)).toBe(0);
  });
  it("big plays swing the momentum, quiet ones let it go, and it is never worth much", () => {
    const play = (outcome: object, poss: 0 | 1 = 0) => ({ spec: { outcome, special: null }, poss, down: 1, quarter: 1 }) as never;
    expect(pushOf(play({ kind: "interception", yards: 0 }))).toBeLessThan(-20);
    const up = swing(0, play({ kind: "complete", yards: 34, firstDown: true }));
    expect(up).toBeGreaterThan(10);
    expect(swing(0, play({ kind: "complete", yards: 34 }, 1))).toBe(-up);
    expect(swing(60, play({ kind: "run", yards: 3 }))).toBeLessThan(60);
    expect(jolted(0, { t: 1, kind: "hit", power: 1, who: 15, on: 6 }, 0)).toBeLessThan(0);
    expect(jolted(0, { t: 1, kind: "truck", power: 1, who: 6, on: 15 }, 0)).toBeGreaterThan(0);
    expect(carried(100, 0)).toBeCloseTo(1.02);
    expect(carried(100, 1)).toBeCloseTo(0.98);
    expect([holdsIt(10), holdsIt(-50)?.side]).toEqual([null, 1]);
    const g = game();
    for (let i = 0; i < 400 && g.phase !== "final"; i++) { step(g); expect(Math.abs(g.momentum ?? 0)).toBeLessThanOrEqual(100); 
      // Momentum alone is still worth at most two in a hundred. With how the sideline feels on top (PLAYS) it is a real factor, and still no more than about five.
      expect(Math.abs(carried(g.momentum, 0) - 1)).toBeLessThanOrEqual(0.0201); expect(Math.abs(tilt(g, 0) - 1)).toBeLessThanOrEqual(0.055); }
  });
});

describe("the picture", () => {
  const shot = { eye: [40, 12, 20], target: [60, 1, 24], fov: 40 } as never as Parameters<Jolt["apply"]>[0];
  it("punches in, settles where it was, and stays still for those who ask", () => {
    const j = new Jolt(false);
    j.hit(1, { x: 66, z: 30 });
    let s = shot;
    for (let i = 0; i < 12; i++) s = j.apply(shot, 1 / 60);
    expect(s.fov).toBeLessThan(25);
    expect(Math.hypot(s.target[0] - 66, s.target[2] - 30)).toBeLessThan(2);
    for (let i = 0; i < 150; i++) s = j.apply(shot, 1 / 60);
    expect(s).toEqual(shot);
    const calm = new Jolt(true);
    calm.hit(1, { x: 66, z: 30 });
    expect(calm.apply(shot, 0.1)).toBe(shot);
  });
  it("is shoved the way he was hit, and comes to rest", () => {
    // The camera looks along x, so a man driven along z goes across the picture.
    const across = (z: number) => { const j = new Jolt(false); j.hit(1, null, { x: 0, z }); let most = 0; for (let i = 0; i < 9; i++) { const d = j.apply({ eye: [40, 12, 24], target: [60, 1, 24], fov: 40 } as never, 1 / 60).target[2] - 24; if (Math.abs(d) > Math.abs(most)) most = d; } return most; };
    expect(across(1)).toBeGreaterThan(0.1);
    expect(across(-1)).toBeLessThan(-0.1);
    const j = new Jolt(false); j.hit(1, null, { x: 0, z: 1 });
    let s = shot; for (let i = 0; i < 60; i++) s = j.apply(shot, 1 / 60);
    expect(s).toEqual(shot);
  });
  it("says who and how hard, and can be turned off", () => {
    const card = (body: boolean, flash: boolean) => renderToString(createElement(Impact, { hit: { key: 1, word: "Crushing hit", num: 54, name: "M. Louis", side: 0, power: 0.96, body }, vars: {}, flash }));
    expect(card(true, true)).toContain("Hit power");
    expect(card(true, true)).toContain("96");
    expect(card(false, true)).not.toContain("Hit power");
    expect(card(true, false)).not.toContain("gi-flash");
    expect(renderToString(createElement(Momentum, { team: "Bills", level: 0.6, vars: {} }))).toContain("Bills");
    expect([parseSettings(null).impact, parseSettings('{"impact":false}').impact]).toEqual([true, false]);
  });
});
