import { beforeAll, describe, expect, it } from "vitest";
import { bit, isDualSense, PadReader, REST, type Btn, type PadState } from "../src/games/gridiron/sim/control/pad";
import { SHEETS, TARGETS } from "../src/games/gridiron/sim/control/scheme";
import { hotRoute, shiftDefense, targetsOf } from "../src/games/gridiron/sim/control/menus";
import { LivePlay, type LiveBit } from "../src/games/gridiron/sim/play/live";
import type { LiveSetup } from "../src/games/gridiron/sim/play/manual";
import type { JoltModule } from "../src/games/gridiron/sim/physics/world";
import { frameSize, type PlayLogEvent } from "../src/games/gridiron/sim/log/playlog";
import { buildPlan } from "../src/games/gridiron/sim/plan/build";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import type { PlayInput } from "../src/games/gridiron/sim/play/football";
import { jolt, kick, snap } from "./gridironSim";

let J: JoltModule;
beforeAll(async () => { J = await jolt(); });
const down = (...b: Btn[]): PadState => ({ ...REST, b: b.reduce((n, x) => n | bit(x), 0) });
const call = (type: string, n = 0) => OFF_CATALOG.filter((p) => p.call.type === type && !p.call.plan)[n].call;
const input = (type: string, seed: number, more: Partial<PlayInput> = {}) => snap(buildPlan(call(type)), DEF_CATALOG.find((d) => d.call.pkg === "Nickel")!.call, seed, more);
const setup = (side: 0 | 1, more: Partial<LiveSetup> = {}): LiveSetup => ({ side, audibles: [], defAudibles: [], covers: [], subs: [], clock: 25, ...more });

/** Plays it out as fast as it goes: `hands` is asked what the thumbs do at each moment. */
function drive(inp: PlayInput, side: 0 | 1, hands: (x: { t: number; since: number; state: NonNullable<LiveBit["state"]>; events: PlayLogEvent[] }) => PadState, more: Partial<LiveSetup> = {}, limit = 45) {
  const p = new LivePlay(J, inp, false, setup(side, more));
  const events: PlayLogEvent[] = [], states: Array<NonNullable<LiveBit["state"]>> = [], calls: unknown[] = [];
  let snapAt = -1, t = 0, frames = 0;
  const take = (b: LiveBit | null) => { if (!b) return; frames += b.frames.length; events.push(...b.events); if (b.state) states.push(b.state); if (b.calls) calls.push(...b.calls); if (b.snap >= 0) snapAt = b.snap; };
  take(p.start().bit);
  while (!p.over && t < limit) { t += 1 / 60; p.pad(hands({ t, since: snapAt < 0 ? -1 : t - snapAt, state: states.at(-1)!, events })); take(p.step(1 / 60)); }
  const over = p.over, played = over ? p.done() : null;
  p.destroy();
  return { events, states, calls, frames, played, over, t, snapAt };
}
const tap = (t: number, at: number, ...b: Btn[]) => (t >= at && t < at + 0.07 ? down(...b) : REST);

describe("reading a controller", () => {
  it("knows a PlayStation 5 controller from the others", () => {
    for (const id of ["DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", "Wireless Controller (Vendor: 054c Product: 0ce6)", "054c-0df2-DualSense Edge", "DualSense Wireless Controller Extended Gamepad"]) expect(isDualSense(id)).toBe(true);
    for (const id of ["Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", "Wireless Controller (Vendor: 054c Product: 09cc)", "Pro Controller"]) expect(isDualSense(id)).toBe(false);
  });
  it("tells taps, second taps and holds apart", () => {
    const r = new PadReader();
    expect(r.read(down("cross"), 1)).toEqual([{ k: "down", b: "cross", again: false }]);
    expect(r.read(REST, 1.08)).toEqual([{ k: "up", b: "cross", held: expect.closeTo(0.08) }]);
    expect(r.read(down("cross"), 1.2)).toEqual([{ k: "down", b: "cross", again: true }]);
    expect(r.read(down("cross"), 1.7)).toEqual([]);
    expect(r.age("cross", 1.7)).toBeCloseTo(0.5);
  });
  it("reads a flick once, eight ways, and a stick rolled round as a spin", () => {
    const r = new PadReader(), at = (x: number, y: number): PadState => ({ ...REST, rx: x, ry: y });
    expect(r.read(at(0, 0.9), 1)).toEqual([{ k: "flick", way: "up", x: 0, y: 1 }]);
    expect(r.read(at(0, 1), 1.02)).toEqual([]);
    r.read(REST, 1.1);
    expect(r.read(at(-0.6, -0.6), 1.2)[0]).toMatchObject({ way: "downleft" });
    r.read(REST, 1.3);
    let roll = 0;
    for (let k = 0; k < 12; k++) for (const e of r.read(at(Math.cos(k * 0.25), -Math.sin(k * 0.25)), 1.4 + k * 0.02)) if (e.k === "roll") roll++;
    expect(roll).toBe(1);
  });
});

describe("at the line", () => {
  it("has all ten Madden sheets, and five pass buttons", () => {
    expect(SHEETS.map((s) => s.name)).toEqual(["Ballcarrier", "Passing", "Preplay offense", "Preplay defense", "Ball in air", "Defensive engaged", "Defensive pursuit", "Defensive coverage", "Blocking", "Player locked receiver"]);
    expect(TARGETS).toEqual(["cross", "circle", "square", "triangle", "r1"]);
  });
  it("gives the buttons out from left to right with the backs last", () => {
    const plan = buildPlan(call("short")), list = targetsOf(plan), wide = list.filter((i) => plan.players[i].at.y >= -3);
    expect(list.length).toBeGreaterThan(2);
    expect(wide.map((i) => plan.players[i].at.x)).toEqual(wide.map((i) => plan.players[i].at.x).sort((a, b) => a - b));
  });
  it("draws hot routes from where he stands, and moves a line without moving the backs", () => {
    const go = hotRoute({ x: -12, y: 0 }, "slantR");
    expect(go.do === "route" && go.pts.at(-1)!.x).toBeGreaterThan(0);
    const { def } = input("short", 3), was = structuredClone(def);
    shiftDefense(def, "lineL");
    def.players.forEach((p, i) => expect(p.at.x - was.players[i].at.x).toBeCloseTo(["DE", "DT", "NT", "EDGE"].includes(p.role) ? -0.9 : 0));
  });
  it("waits for his snap, answers a hot route, and asks for a timeout", () => {
    const r = drive(input("short", 5), 0, ({ t }) => {
      if (t < 1) return REST;
      if (t < 3) return [tap(t, 1, "triangle"), tap(t, 1.3, "cross"), tap(t, 1.6, "down"), tap(t, 2.2, "touch"), tap(t, 2.6, "r1")].find((x) => x.b) ?? REST;
      return tap(t, 4, "cross");
    });
    expect(r.snapAt).toBeGreaterThan(3.4);
    expect(r.states.some((s) => s.menu?.id === "who")).toBe(true);
    expect(r.states.some((s) => s.menu?.id === "route")).toBe(true);
    expect(r.states.some((s) => s.changed > 0)).toBe(true);
    expect(r.calls).toContainEqual({ do: "timeout" });
    expect(r.events.some((e) => e.kind === "fake")).toBe(true);
    expect(r.played!.snap).toBeLessThan(1.8);
  }, 40000);
});

describe("every button does what its sheet says", () => {
  const moves = (events: PlayLogEvent[]) => new Set(events.flatMap((e) => (e.kind === "move" ? [e.move] : [])));
  const flick = (x: number, y: number, b: Btn[] = []): PadState => ({ ...down(...b), rx: x, ry: y });
  /** With the ball: the button a moment after he has it, running all the while. */
  const run = (press: PadState, at = 0.35) => {
    let from = -1;
    return drive(input("run", 4), 0, ({ t, since, state }) => {
      if (since < 0) return tap(t, 0.6, "cross");
      if (state.sheet !== "ballcarrier" || state.me === 0) return REST;
      if (from < 0) from = since;
      const u = since - from;
      return u > at && u < at + 0.08 ? { ...press, ly: 1, b: press.b | bit("r2") } : { ...REST, ly: 1, b: bit("r2") };
    });
  };
  it.each([
    ["hurdle", down("triangle")], ["spin", down("circle")], ["stiffarm", down("cross")], ["truck", flick(0, 1)], ["hesitate", flick(0, -1)], ["juke", flick(1, 0)], ["reach", flick(0, 1, ["l2"])], ["showboat", down("cross", "l2")], ["giveup", down("square")],
  ] as Array<[string, PadState]>)("ballcarrier: %s", (move, press) => { expect(moves(run(press).events)).toContain(move); }, 30000);
  it("rolls the stick into a spin, and dives when square is held", () => {
    let from = -1;
    const r = drive(input("run", 4), 0, ({ t, since, state }) => {
      if (since < 0) return tap(t, 0.6, "cross");
      if (state.sheet !== "ballcarrier" || state.me === 0) return REST;
      if (from < 0) from = since;
      const u = since - from, a = -(u - 0.3) * 16;
      return u > 0.3 && u < 0.5 ? { ...REST, ly: 1, rx: Math.cos(a), ry: Math.sin(a) } : u > 0.62 ? { ...down("square"), ly: 1 } : { ...REST, ly: 1 };
    });
    expect(moves(r.events)).toContain("spin");
    expect(moves(r.events)).toContain("dive");
  }, 30000);
  /** A lineman against a pass: into his man, then the stick. */
  const rush = (press: PadState) => {
    let at = -1;
    return drive(input("deep", 15), 1, ({ t, since, state }) => {
      // Down to a man on the line first.
      if (since < 0) return (state.me > 13 || state.me < 12) && t < 4 && Math.floor(t * 5) % 2 ? down("circle") : REST;
      if (state.sheet !== "engaged") return REST;
      if (at < 0) at = since;
      return Math.floor((since - at) * 4) % 2 ? press : REST;
    });
  };
  it.each([["bull", flick(0, 1)], ["longarm", flick(0, -1)], ["rip", flick(1, 0)], ["club", flick(0.7, 0.7)], ["swim", flick(0.7, -0.7)], ["batdown", down("triangle")]] as Array<[string, PadState]>)("engaged: %s", (move, press) => {
    const r = rush(press), me = r.states.at(-1)!.me;
    expect(me).toBeLessThan(15);
    expect(moves(r.events.filter((e) => e.who === me))).toContain(move);
  }, 30000);
  /** A linebacker who runs to the ball by himself until the moment he is told what to do. */
  const chase = (press: PadState) => drive(input("run", 6), 1, ({ since, state }) => (since > 1 && state.sheet === "pursuit" && Math.floor(since * 6) % 2 ? press : REST));
  it.each([["cutstick", flick(0, -1)], ["divetackle", down("square")], ["wrap", flick(1, 0)]] as Array<[string, PadState]>)("pursuit: %s", (move, press) => { expect([...moves(chase(press).events)].some((m) => m === move || m === "blowup")).toBe(true); }, 30000);
  it.each([["footfire", down("l2")], ["justgo", down("r2")], ["changeup", down("cross")], ["hopstep", flick(1, 0)]] as Array<[string, PadState]>)("locked receiver: %s", (move, press) => {
    const r = drive(input("short", 8), 0, ({ t, since }) => (since < 0 ? [tap(t, 0.3, "circle"), tap(t, 0.5, "circle"), tap(t, 0.7, "circle"), tap(t, 0.9, "l3"), tap(t, 1.05, "l3"), tap(t, 1.6, "cross")].find((x) => x.b) ?? REST : since > 0.05 && since < 0.45 ? press : REST));
    expect(moves(r.events)).toContain(move);
  }, 30000);
  it("answers every menu at the line, on both sides of the ball", () => {
    const seen = (side: 0 | 1, keys: Btn[]) => new Set(drive(input("short", 5), side, ({ t }) => { const n = Math.floor(t / 0.5), k = keys[Math.floor(n / 2)]; return k && t % 0.5 < 0.08 ? down(n % 2 ? "create" : k) : REST; }, { audibles: [{ name: "Dive", plan: buildPlan(call("run")) }], covers: [{ name: "A", plan: input("short", 5).def }], defAudibles: [{ name: "B", plan: input("short", 5).def }], subs: [{ index: 6, text: "Rest him" }], clock: 9 }, 9).states.flatMap((s) => (s.menu ? [s.menu.id] : [])));
    expect([...seen(0, ["l2", "l1", "triangle", "square", "r3", "right"])].sort()).toEqual(["adjust", "audible", "coach", "protect", "subs", "who"]);
    expect([...seen(1, ["l2", "l1", "triangle", "square", "r3", "cross", "r1"])].sort()).toEqual(expect.arrayContaining(["cover", "defadjust", "defaudible", "global"]));
  }, 40000);
});

describe("playing it", () => {
  it("throws where the button says, and hands him the receiver", () => {
    let to = -1;
    const r = drive(input("short", 7), 0, ({ t, since, state }) => {
      if (since < 0) return tap(t, 1, "cross");
      if (state.sheet === "passing" && since > 1.2 && to < 0) to = state.targets[1];
      return tap(since, 1.4, "circle");
    });
    const pass = r.events.find((e) => e.kind === "throw");
    expect(pass?.by).toBe(to);
    expect(r.states.some((s) => s.me === to && s.sheet === "air")).toBe(true);
    expect(r.over).toBe(true);
    expect(r.played!.log.data.length).toBe(r.played!.log.frames * frameSize(22));
  }, 40000);
  it("pumps on a second tap, and throws it away on the right stick", () => {
    const r = drive(input("medium", 9), 0, ({ t, since }) => (since < 0 ? tap(t, 1, "cross") : [tap(since, 1.2, "square"), tap(since, 1.36, "square"), tap(since, 2.3, "r3")].find((x) => x.b) ?? REST));
    expect(r.events.some((e) => e.move === "pumpfake")).toBe(true);
    const out = r.events.find((e) => e.kind === "throw");
    if (!r.events.some((e) => e.kind === "sack")) expect(out && out.by === undefined).toBeTruthy();
  }, 40000);
  it("runs where the stick points, makes his moves, and gets down when asked", () => {
    const r = drive(input("run", 4), 0, ({ t, since, state }) => {
      if (since < 0) return tap(t, 1, "cross");
      if (state.sheet !== "ballcarrier") return REST;
      const p: PadState = { ...REST, ly: 1, b: bit("r2") };
      if (since > 1.6 && since < 1.7) return { ...p, rx: 1 };
      if (since > 2.6 && since < 2.7) return { ...p, b: p.b | bit("square") };
      return p;
    });
    expect(r.states.some((s) => s.sheet === "ballcarrier")).toBe(true);
    expect(r.events.some((e) => e.move === "juke" || e.move === "giveup" || e.kind === "down")).toBe(true);
    expect(r.over).toBe(true);
  }, 40000);
  it("plays defense: switches men, steers one, and hits", () => {
    let men = 0;
    const r = drive(input("run", 6), 1, ({ t, since, state }) => {
      men = Math.max(men, state.me);
      if (since < 0) return tap(t, 1, "circle");
      return { ...REST, ly: -1, b: bit("r2"), ry: Math.floor(since * 3) % 3 === 2 ? 1 : 0 };
    });
    expect(new Set(r.states.map((s) => s.me)).size).toBeGreaterThan(1);
    expect(r.states.every((s) => s.me >= 11)).toBe(true);
    expect(r.snapAt).toBeGreaterThan(1.5);
    expect(r.over).toBe(true);
  }, 40000);
  it("stays with a locked receiver while the quarterback plays for himself", () => {
    const r = drive(input("short", 8), 0, ({ t, since }) => (since < 0 ? [tap(t, 0.3, "circle"), tap(t, 0.5, "circle"), tap(t, 0.7, "circle"), tap(t, 0.9, "l3"), tap(t, 1.05, "l3"), tap(t, 2, "cross")].find((x) => x.b) ?? REST : since < 0.4 ? down("l2") : REST));
    const locked = r.states.filter((s) => s.locked);
    expect(new Set(locked.map((s) => s.me)).size).toBe(1);
    expect(locked[0].me).toBeGreaterThan(5);
    expect(r.events.some((e) => e.move === "footfire")).toBe(true);
    expect(r.events.some((e) => e.kind === "throw" || e.kind === "sack" || e.move === "scramble")).toBe(true);
  }, 40000);
  it("leaves the read on an option play to him", () => {
    const zone = OFF_CATALOG.find((p) => buildPlan(p.call).exchanges.some((e) => e.read && e.kind === "fake") && buildPlan(p.call).passer === null)!;
    const run = (keep: boolean) => drive(snap(buildPlan(zone.call), DEF_CATALOG[0].call, 21), 0, ({ t, since }) => (since < 0 ? tap(t, 0.6, "cross") : keep && since < 1.4 ? down("cross") : REST));
    const [give, keep] = [run(false), run(true)];
    expect(give.states[0].hint).toMatch(/hold/);
    expect(give.events.some((e) => e.kind === "handoff")).toBe(true);
    expect(keep.events.some((e) => e.move === "keep")).toBe(true);
  }, 40000);
  it("brings back a kick", () => {
    const r = drive(kick("kickoff", 3, 35), 1, ({ state }) => (state.sheet === "ballcarrier" ? { ...REST, ly: 1, b: bit("r2") } : REST));
    expect(r.over).toBe(true);
    expect(r.played!.result.outcome).toBeTruthy();
  }, 40000);
  it("leaves the plays nobody touches as they were, and never ends in a broken one", () => {
    for (const [type, seed] of [["deep", 11], ["playaction", 12], ["screen", 13]] as const) {
      const r = drive(input(type, seed), 0, ({ t }) => tap(t, 0.4, "cross"));
      expect(r.over).toBe(true);
      expect(r.played!.log.data.some((x) => !Number.isFinite(x))).toBe(false);
    }
  }, 60000);
});

describe("the camera while you play", () => {
  it("stands where Madden's does with the play art up, and closer without it", async () => {
    const { project, shotAt, trackOf } = await import("../src/games/gridiron/field3d/cameras");
    const p = new LivePlay(J, input("short", 5), false, setup(0));
    p.start();
    for (let i = 0; i < 40; i++) p.step(1 / 60);
    const log = (p as unknown as { f: { film(): Parameters<typeof trackOf>[0] } }).f.film(), losX = 50 * 0.9144, z = 26.67 * 0.9144;
    p.destroy();
    const k = trackOf(log, 1, [losX, z]), aspect = 2000 / 1125;
    /** How far down the picture a yard line is, 0 at the top, 1 at the bottom. */
    const down = (hands: number, yards: number) => (1 - project(shotAt("behind", k, 0.4, { aspect, bottom: 0.065, hands }), [losX + yards * 0.9144, 0, z], aspect)[1]) / 2;
    // Off the picture: the line at 635 of 1125, ten yards behind it near 900, the back of the end zone (13 on) at 490.
    expect(down(1, 0)).toBeCloseTo(635 / 1125, 1);
    expect(down(1, 13)).toBeCloseTo(490 / 1125, 1);
    // Closer: a man on the line is bigger.
    const tall = (hands: number) => { const s = shotAt("behind", k, 0.4, { aspect, bottom: 0.065, hands }); return project(s, [losX, 1.9, z], aspect)[1] - project(s, [losX, 0, z], aspect)[1]; };
    expect(tall(0)).toBeGreaterThan(tall(1) * 1.15);
    // The quarterback is in both.
    for (const h of [0, 1]) expect(down(h, -5)).toBeLessThan(0.93);
  });
});
