import { beforeAll, describe, expect, it } from "vitest";
import { readPad } from "../src/games/gridiron/control/playPad";
import { FILL, FIRM, GOLD, judge, TAP } from "../src/games/gridiron/sim/play/passMeter";
import { bit, isDualSense, padKind, padWords, PadReader, REST, type Btn, type PadState } from "../src/games/gridiron/sim/control/pad";
import { SHEETS } from "../src/games/gridiron/sim/control/scheme";
import { breakOf, buttonsOf, hotKind, hotMenu, hotRoute, restem, shiftDefense, targetsOf } from "../src/games/gridiron/sim/control/menus";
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
  it("plays on an Xbox controller too, with its own names for the same buttons", () => {
    for (const id of ["Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", "Xbox 360 Controller (XInput STANDARD GAMEPAD)", "045e-02ea-Microsoft X-Box One S pad"]) expect(padKind(id)).toBe("xbox");
    expect(padKind("DualSense Wireless Controller")).toBe("ps");
    expect(padKind("Pro Controller")).toBeNull();
    expect(padWords("Option: {l1} pitches it, hold {cross}", "xbox")).toBe("Option: LB pitches it, hold A");
    expect(padWords("Option: {l1} pitches it, hold {cross}", "ps")).toBe("Option: L1 pitches it, hold ✕");
    const pad = (n: number, id: string) => readPad({ id, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === n, value: i === n ? 1 : 0, touched: false })) });
    // View calls the timeout that a touchpad calls.
    expect(pad(8, "Xbox Wireless Controller").b).toBe(bit("touch"));
    expect(pad(8, "DualSense Wireless Controller").b).toBe(bit("create"));
    expect(pad(0, "Xbox Wireless Controller").b).toBe(bit("cross"));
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
  it("has all ten Madden sheets, and one for the kicker", () => {
    expect(SHEETS.map((s) => s.name)).toEqual(["Ballcarrier", "Passing", "Preplay offense", "Preplay defense", "Ball in air", "Defensive engaged", "Defensive pursuit", "Defensive coverage", "Blocking", "Player locked receiver", "Kicking and punting"]);
  });
  it("gives the buttons out from left to right with the backs last", () => {
    const plan = buildPlan(call("short")), list = targetsOf(plan), wide = list.filter((i) => plan.players[i].at.y >= -3);
    expect(list.length).toBeGreaterThan(2);
    expect(wide.map((i) => plan.players[i].at.x)).toEqual(wide.map((i) => plan.players[i].at.x).sort((a, b) => a - b));
  });
  it("gives each receiver the button of where he lines up", () => {
    let four = 0;
    for (const p of OFF_CATALOG.filter((x) => x.call.type !== "run")) {
      const plan = buildPlan(p.call), b = buttonsOf(plan), at = (k: Btn) => [...b].find(([, v]) => v === k)?.[0], x = (i: number) => plan.players[i].at.x;
      const wr = [6, 7, 8, 9, 10].filter((i) => plan.players[i].role === "WR").sort((a, c) => x(a) - x(c)), [left, right] = [wr.filter((i) => x(i) < 0), wr.filter((i) => x(i) >= 0)];
      if (left.length) expect(at("square")).toBe(left[0]);
      if (left.length > 1) expect(at("triangle")).toBe(left[1]);
      if (right.length) expect(at("circle")).toBe(right.at(-1));
      if (right.length > 1) expect(at("cross")).toBe(right.at(-2));
      const te = [6, 7, 8, 9, 10].filter((i) => plan.players[i].role === "TE"), rb = [6, 7, 8, 9, 10].filter((i) => plan.players[i].role === "RB");
      if (te.length) expect(te).toContain(at("l1"));
      if (rb.length) expect(rb).toContain(at("r1"));
      expect(new Set(b.values()).size).toBe(b.size);
      if (left.length === 2 && right.length === 2) four++;
    }
    expect(four).toBeGreaterThan(0);
  });
  it("draws hot routes from where he stands, and moves a line without moving the backs", () => {
    const go = hotRoute({ x: -12, y: 0 }, "slantR");
    expect(go.do === "route" && go.pts.at(-1)!.x).toBeGreaterThan(0);
    const { def } = input("short", 3), was = structuredClone(def);
    shiftDefense(def, "lineL");
    def.players.forEach((p, i) => expect(p.at.x - was.players[i].at.x).toBeCloseTo(["DE", "DT", "NT", "EDGE"].includes(p.role) ? -0.9 : 0));
  });
  it("has the hot routes of each place, on two sheets, toward the ball and away from it", () => {
    for (const kind of ["wide", "slot", "end", "back"] as const) {
      const names = new Set<string>();
      for (const leaf of [0, 1] as const) for (const x of [-12, 12]) {
        const m = hotMenu(kind, x, leaf, "");
        expect(new Set(m.options.map((o) => o.key)).size).toBe(m.options.length);
        for (const o of m.options.filter((y) => y.route && !["stem", "smart", "block"].includes(y.route))) {
          const j = hotRoute({ x, y: kind === "back" ? -5 : 0 }, o.route!);
          names.add(o.text);
          expect(j.do, `${kind} ${o.route}`).toBe("route");
          if (j.do === "route") for (const p of j.pts) expect(Math.abs(p.x), `${kind} ${o.route}`).toBeLessThan(27.5);
          // What is on the key toward the ball goes toward it, and the other key away.
          const end = j.do === "route" ? j.pts.at(-1)!.x - x : 0;
          if (["in", "slant", "drag", "cross", "over"].includes(o.route!)) { expect(Math.sign(end)).toBe(-Math.sign(x)); expect(o.key).toContain(x < 0 ? "right" : "left"); }
        }
      }
      expect(names.size).toBeGreaterThanOrEqual(13);
    }
    const plan = input("short", 3).plan;
    expect(plan.players.slice(6).map((_, k) => hotKind(plan, k + 6))).toContain("wide");
    const out = hotRoute({ x: 12, y: 0 }, "out");
    expect(breakOf(restem(out, 4)) - breakOf(out)).toBe(4);
    expect(breakOf(restem(out, -40))).toBe(1.5);
  });
  it("lights up a hot route by itself, only that one, and lets it go dark", () => {
    const r = drive(input("short", 5), 0, ({ t }) => [tap(t, 0.5, "triangle"), tap(t, 0.8, "circle"), tap(t, 1.2, "down")].find((x) => x.b) ?? REST, {}, 5);
    const man = r.states[0].targets[r.states[0].buttons.indexOf("circle")], lit = r.states.filter((s) => Array.isArray(s.lit)).map((s) => s.lit);
    expect(lit.length).toBeGreaterThan(0);
    for (const l of lit) expect(l).toEqual([man]);
    expect(r.states.at(-1)!.lit).toBeNull();
  }, 20000);
  it("pages through audibles, flips them, and runs the one he picks", () => {
    const [here, there] = [buildPlan(call("run")), buildPlan(call("deep"))], x = there.players.map((p) => p.at.x);
    const audibles = [{ name: "Here", plays: [{ name: "Dive", plan: here }] }, { name: "There", plays: [{ name: "Bomb", plan: there }] }];
    const p = new LivePlay(J, input("short", 5), false, setup(0, { audibles }));
    let state = p.start().bit.state!, plan = there as typeof there | undefined;
    const press = (b: Btn) => { for (const s of [down(b), REST]) { p.pad(s); for (let i = 0; i < 4; i++) { const out = p.step(1 / 60); if (out?.state) state = out.state; if (out?.plan) plan = out.plan; } } };
    press("square");
    expect([state.menu?.page, state.menu?.pages, state.menu?.title]).toEqual([0, 2, "Audible: Here"]);
    press("r1");
    expect(state.menu?.title).toBe("Audible: There");
    press("l2");
    expect(state.menu?.flipped).toBe(true);
    press("cross");
    expect(state.menu).toBeNull();
    expect(state.lit).toBe("all");
    expect(plan!.players.map((q) => Math.round(q.at.x * 10)).sort()).toEqual(x.map((v) => Math.round(-v * 10)).sort());
    p.destroy();
  }, 20000);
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
    ["hurdle", down("triangle")], ["spin", down("circle")], ["stiffarm", down("cross")], ["truck", flick(0, 1)], ["hesitate", flick(0, -1)], ["juke", flick(1, 0)], ["reach", flick(0, 1, ["l2"])], ["showboat", down("cross", "l2")],
  ] as Array<[string, PadState]>)("ballcarrier: %s", (move, press) => { expect(moves(run(press).events)).toContain(move); }, 30000);
  it("gives himself up on two taps of square, as the sheet says, and not on one", () => {
    const taps = (n: number) => { let from = -1; return drive(input("run", 4), 0, ({ t, since, state }) => {
      if (since < 0) return tap(t, 0.6, "cross");
      if (state.sheet !== "ballcarrier" || state.me === 0) return REST;
      if (from < 0) from = since;
      const u = since - from, on = (u > 0.35 && u < 0.43) || (n > 1 && u > 0.55 && u < 0.63);
      return on ? { ...down("square"), ly: 1 } : { ...REST, ly: 1 };
    }); };
    expect(moves(taps(2).events)).toContain("giveup");
    expect(moves(taps(1).events)).not.toContain("giveup");
  }, 30000);
  it("goes higher and further the longer triangle or square is held", () => {
    const held = (b: "triangle" | "square", secs: number) => {
      let from = -1;
      return moves0(drive(input("run", 4), 0, ({ t, since, state }) => {
        if (since < 0) return tap(t, 0.6, "cross");
        if (state.sheet !== "ballcarrier" || state.me === 0) return REST;
        if (from < 0) from = since;
        const u = since - from;
        return u > 0.35 && u < 0.35 + secs ? { ...down(b), ly: 1 } : { ...REST, ly: 1 };
      }).events, b === "triangle" ? "hurdle" : "dive");
    };
    for (const b of ["triangle", "square"] as const) {
      const short = held(b, b === "triangle" ? 0.08 : 0.24), long = held(b, 0.8);
      expect(short, b).toBeDefined();
      expect(short!.value ?? 0, b).toBeLessThan(0.3);
      expect(long!.value, b).toBe(1);
    }
  }, 60000);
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
    // The man he had when he was in it: once the ball is away he may be given another.
    const r = rush(press), me = r.states.find((s) => s.sheet === "engaged")!.me;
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
    const seen = (side: 0 | 1, keys: Btn[]) => new Set(drive(input("short", 5), side, ({ t }) => { const n = Math.floor(t / 0.5), k = keys[Math.floor(n / 2)]; return k && t % 0.5 < 0.08 ? down(n % 2 ? "create" : k) : REST; }, { audibles: [{ name: "Here", plays: [{ name: "Dive", plan: buildPlan(call("run")) }] }], covers: [{ name: "A", plays: [{ name: "A", plan: input("short", 5).def }] }], defAudibles: [{ name: "B", plays: [{ name: "B", plan: input("short", 5).def }] }], subs: [{ index: 6, text: "Rest him" }], clock: 9 }, 9).states.flatMap((s) => (s.menu ? [s.menu.id] : [])));
    expect([...seen(0, ["l2", "l1", "triangle", "square", "r3", "right"])].sort()).toEqual(["adjust", "audible", "coach", "protect", "subs", "who"]);
    expect([...seen(1, ["l2", "l1", "triangle", "square", "r3", "cross", "r1"])].sort()).toEqual(expect.arrayContaining(["cover", "defadjust", "defaudible", "global"]));
  }, 40000);
});

describe("playing it", () => {
  it("throws where the button says, and hands him the receiver", () => {
    let to = -1;
    const r = drive(input("short", 7), 0, ({ t, since, state }) => {
      if (since < 0) return tap(t, 1, "cross");
      if (state.sheet === "passing" && since > 1.2 && to < 0) to = state.targets[state.buttons.indexOf("circle")];
      return tap(since, 1.4, "circle");
    });
    const pass = r.events.find((e) => e.kind === "throw");
    expect(pass?.by).toBe(to);
    expect(r.states.some((s) => s.me === to && s.sheet === "air")).toBe(true);
    expect(r.over).toBe(true);
    expect(r.played!.log.data.length).toBe(r.played!.log.frames * frameSize(22));
  }, 40000);
  it("throws to the tight end on a tap of L1, and high to another when it is held", () => {
    const plan = OFF_CATALOG.map((p) => p.call).find((c) => { const q = buildPlan(c), b = [...buttonsOf(q)]; return c.type === "short" && b.some(([i, k]) => k === "l1" && q.players[i].role === "TE" && q.players[i].job.do === "route") && b.some(([, k]) => k === "square"); })!;
    const inp = () => snap(buildPlan(plan), DEF_CATALOG.find((d) => d.call.pkg === "Nickel")!.call, 7);
    const throwTo = (hands: (since: number) => PadState) => { const r = drive(inp(), 0, ({ t, since }) => (since < 0 ? tap(t, 0.6, "cross") : hands(since))); return [r.events.find((e) => e.kind === "throw")?.by, r.states[0]] as const; };
    const [te, s] = throwTo((u) => tap(u, 1.4, "l1"));
    expect(te).toBe(s.targets[s.buttons.indexOf("l1")]);
    const [other, s2] = throwTo((u) => (u > 1.4 && u < 1.6 ? down("l1") : u >= 1.6 && u < 1.7 ? down("l1", "square") : REST));
    expect(other).toBe(s2.targets[s2.buttons.indexOf("square")]);
  }, 40000);
  it("lofts a tap and fires a held one", () => {
    const pass = (held: number) => {
      let from = -1, top = 0;
      const p = new LivePlay(J, input("medium", 23), false, setup(0)), f = (p as unknown as { f: { ball: { pos: number[]; mode: string } } }).f;
      let speed = 0;
      p.start();
      for (let t = 0, at = -1; t < 9 && !p.over; t += 1 / 60) {
        p.pad(at < 0 ? tap(t, 0.2, "cross") : t - at > 1.6 && t - at < 1.6 + held ? down("circle") : REST);
        const b = p.step(1 / 60);
        if (b && b.snap >= 0 && at < 0) at = t;
        for (const e of b?.events ?? []) if (e.kind === "throw") { from = t; speed = e.value ?? 0; }
        if (from >= 0 && t - from < 2.2 && f.ball.mode === "air") top = Math.max(top, f.ball.pos[1]);
      }
      p.destroy();
      return { top, speed };
    };
    // A tap goes up over people; held down it comes on a line and as hard as he can.
    const [lob, touch, bullet] = [0.07, ((TAP + FIRM) / 2) * FILL, 1].map(pass);
    expect(lob.top).toBeGreaterThan(bullet.top * 1.4);
    expect(bullet.speed).toBeGreaterThan(touch.speed);
    expect(bullet.speed).toBeGreaterThan(lob.speed);
  }, 40000);
  it("gives a lob for a tap and a bullet for a hold, and never a miss for either", () => {
    expect(judge(0.05, 0.1)).toEqual({ pass: 0, power: 0, said: "Lob" });
    expect(judge(TAP + 0.05, 0.1)).toMatchObject({ pass: 1, said: "Touch pass" });
    expect(judge(GOLD, 0.1)).toEqual({ pass: 2, power: 1, said: "Perfect bullet" });
    expect(judge(1, 0.1)).toEqual({ pass: 2, power: 1, said: "Bullet" });
    // The longer it is held the harder it goes, all the way up.
    let was = -1;
    for (let m = 0; m <= 1; m += 0.05) { const { power } = judge(m, 0.1); expect(power).toBeGreaterThanOrEqual(was); was = power; }
  });
  it("an open man keeps running his route when the thumb that moved the quarterback is still over, and catches it", () => {
    let caught = 0, thrown = 0;
    for (const seed of [3, 7, 11, 15, 23, 31]) {
      const p = new LivePlay(J, input("short", seed), false, setup(0)), f = (p as unknown as { f: { openness(from: number[], r: number): { sep: number }; players: Array<{ com: number[] }> } }).f;
      let t = 0, at = -1, press = -1, key: Btn = "cross", state = p.start().bit.state!, got = false, sent = false;
      while (!p.over && t < 12) {
        t += 1 / 60;
        if (at >= 0 && press < 0 && t - at > 1.3 && state.sheet === "passing") { const best = [...state.targets].map((r) => ({ r, sep: f.openness(f.players[state.me].com, r).sep })).sort((a, b) => b.sep - a.sep)[0]; if (best.sep > 2.5) { press = t; key = state.buttons[state.targets.indexOf(best.r)]; } }
        const moving = at >= 0 && t - at > 0.9 && t - at < 3.2 ? { lx: -0.8, ly: 0.2 } : {};
        p.pad(at < 0 ? tap(t, 0.3, "cross") : { ...REST, ...moving, b: press >= 0 && t - press < GOLD * FILL ? bit(key) : 0 });
        const b = p.step(1 / 60);
        if (b?.state) state = b.state;
        if (b && b.snap >= 0 && at < 0) at = t;
        for (const e of b?.events ?? []) { if (e.kind === "throw") sent = true; if (e.kind === "catch" && sent) got = true; }
      }
      p.destroy();
      if (sent) { thrown++; if (got) caught++; }
    }
    expect(thrown).toBeGreaterThan(3);
    expect(caught / thrown).toBeGreaterThan(0.6);
  }, 60000);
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
    // The close one is closer still, with the quarterback and the back beside him in the picture.
    const near = (tightHands: boolean, yards: number) => { const s = shotAt("behind", k, 0.4, { aspect, bottom: 0.065, hands: 0, tightHands }), x = losX + yards * 0.9144; return project(s, [x, 1.9, z], aspect)[1] - project(s, [x, 0, z], aspect)[1]; };
    expect(near(true, -5)).toBeGreaterThan(near(false, -5) * 1.2);
    const close = shotAt("behind", k, 0.4, { aspect, bottom: 0.065, hands: 0, tightHands: true });
    expect((1 - project(close, [losX - 6 * 0.9144, 0, z], aspect)[1]) / 2).toBeLessThan(0.93);
    // A receiver out of sight keeps his button in the picture, on his own side; one in sight keeps it over his head.
    const { pullIn } = await import("../src/games/gridiron/field3d/floats");
    for (const side of [-1, 1]) {
      const at: [number, number, number] = [losX, 2.55, z + side * 24], [dx, dz] = pullIn(at, close, aspect), seen = project(close, [at[0] + dx, at[1], at[2] + dz], aspect)[0];
      expect(Math.abs(project(close, at, aspect)[0])).toBeGreaterThan(1);
      expect(Math.abs(seen)).toBeLessThan(0.98);
      expect(Math.sign(seen)).toBe(Math.sign(project(close, at, aspect)[0]));
    }
    expect(pullIn([losX, 2.55, z + 3], close, aspect).map(Math.abs)).toEqual([0, 0]);
    // The quarterback is in both.
    for (const h of [0, 1]) expect(down(h, -5)).toBeLessThan(0.93);
  });
});

describe("locked to one man", () => {
  it("plays the other twenty-one exactly as it always does", () => {
    // The same hands on the same play, once as a coach's game with a controller and once as a life in Road to Glory.
    const hands = ({ t, since, state }: { t: number; since: number; state: NonNullable<LiveBit["state"]> }): PadState => ({ ...REST, b: since < 0 ? (t > 0.4 && t < 0.5 ? bit("cross") : 0) : since > 1.5 && since < 1.8 && state.sheet === "passing" ? bit("cross") : 0 });
    for (const [type, seed] of [["short", 5], ["medium", 9], ["deep", 14]] as const) {
      const film = (more: Partial<LiveSetup>) => {
        const p = new LivePlay(J, input(type, seed), false, setup(0, more));
        let state = p.start().bit.state!, at = -1, t = 0;
        // After the throw a coach's game hands him the receiver, and a locked one does not. Until then nothing may differ.
        let gone = false;
        while (!p.over && !gone && t < 16) { t += 1 / 60; p.pad(hands({ t, since: at < 0 ? -1 : t - at, state })); const b = p.step(1 / 60); if (b?.state) state = b.state; if (b && b.snap >= 0 && at < 0) at = t; gone = !!b?.events.some((e) => e.kind === "throw"); }
        expect(gone).toBe(true);
        const log = (p as unknown as { f: { film(): { data: Float32Array; frames: number } } }).f.film(), out = { data: [...log.data], frames: log.frames };
        p.destroy();
        return out;
      };
      const free = film({}), locked = film({ lock: 0 });
      expect(locked.frames).toBe(free.frames);
      expect(locked.data).toEqual(free.data);
    }
  }, 90000);
});

describe("nobody goes down by himself", () => {
  type Inside = { snapDone: boolean; whistleAt: number; t: number; felt: number; gaveUp: boolean; carrier: number; facts: { end: string; fumble?: unknown }; players: Array<{ id: number; com: number[] }> };
  it("lets a runner go on until somebody has him, and does not take the button that caught the ball for giving up", () => {
    let runs = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const p = new LivePlay(J, input("run", seed), false, setup(0)), g = (p as unknown as { game: Inside }).game ?? (Object.values(p).find((x) => (x as Inside)?.players?.length === 22) as Inside);
      p.start();
      let t = 0, since = -1;
      while (!p.over && t < 25) {
        t += 1 / 60;
        if (g.snapDone && since < 0) since = t;
        // Square is down through the handoff and let go just after it: that press was not for the runner.
        const held = since >= 0 && t - since < 0.75, ran = { ...REST, ly: -1, lx: Math.sin(t * 1.7 + seed) * 0.7, r2: 1 };
        p.pad(t > 0.4 && t < 0.47 ? down("cross") : since < 0 ? REST : held ? { ...ran, ...down("square"), ly: -1 } : ran);
        const was = g.whistleAt;
        p.step(1 / 60);
        if (was < 0 && g.whistleAt >= 0 && g.facts.end === "tackle" && g.carrier > 0) { runs++; expect(g.gaveUp, `seed ${seed}`).toBe(false); expect(g.facts.fumble || g.t - g.felt < 2, `seed ${seed}`).toBeTruthy(); }
      }
      p.destroy();
    }
    expect(runs).toBeGreaterThan(1);
  }, 60_000);
});
/** The first move of a kind, as it was written down. */
function moves0<T extends { kind: string; move?: string; value?: number }>(events: readonly T[], move: string): T | undefined { return events.find((e) => e.kind === "move" && e.move === move); }
