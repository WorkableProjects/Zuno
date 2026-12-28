import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ARCHETYPES, generatePlayer } from "../src/games/gridiron/gmPlayers";
import { rngFor } from "../src/games/gridiron/gmRandom";
import { POSITIONS } from "../src/games/gridiron/gmTypes";
import { ABILITY_LIST, ABILITY_BY_ID, abilitiesFor, startingAbilities, traitFor } from "../src/games/gridiron/sim/abilities/defs";
import { EFFECT_KEYS, EFFECT_MAX, EFFECT_MIN, effectsFor, LOWER_IS_BETTER, strengthAt } from "../src/games/gridiron/sim/abilities/effects";
import { activeTakeover, trackTakeover, type TakeoverState } from "../src/games/gridiron/sim/abilities/takeover";

describe("ability list", () => {
  it("has a deep list with unique ids and names, and enough for every position", () => {
    expect(ABILITY_LIST.length).toBeGreaterThan(200);
    for (const pos of POSITIONS) {
      expect(abilitiesFor(pos, "takeover").length, `${pos} takeovers`).toBeGreaterThanOrEqual(5);
      expect(abilitiesFor(pos, "ability").length, `${pos} abilities`).toBeGreaterThanOrEqual(13);
    }
    expect(new Set(ABILITY_LIST.map((a) => a.id)).size).toBe(ABILITY_LIST.length);
    expect(new Set(ABILITY_LIST.map((a) => a.name)).size).toBe(ABILITY_LIST.length);
  });

  it("gives every position and every archetype a trait of its own", () => {
    for (const pos of POSITIONS) {
      expect(ARCHETYPES[pos].length).toBeGreaterThan(0);
      for (const [archetype] of ARCHETYPES[pos]) {
        const t = traitFor(pos, archetype);
        expect(t.tier).toBe("trait");
        expect(t.when).toBe("always");
        expect(t.pos).toContain(pos);
        expect(t.archetypes, `${pos} ${archetype}`).toContain(archetype);
      }
    }
  });

  it("writes one sentence per ability with a number that matches an effect, and every effect points the helpful way", () => {
    for (const a of ABILITY_LIST) {
      const percents = Object.values(a.effects).map((v) => Math.round(Math.abs(v - 1) * 100));
      const said = [...a.text.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
      expect(said.length, a.id).toBeGreaterThan(0);
      for (const n of said) expect(percents, `${a.id}: ${a.text}`).toContain(n);
      for (const [k, v] of Object.entries(a.effects)) expect(LOWER_IS_BETTER.has(k as never) ? v < 1 : v > 1, `${a.id}.${k}`).toBe(true);
    }
  });

  it("has takeovers with a way to earn and to lose them", () => {
    const list = ABILITY_LIST.filter((a) => a.tier === "takeover");
    expect(list.length).toBeGreaterThanOrEqual(5);
    for (const a of list) {
      expect(a.earn!.count).toBeGreaterThan(0);
      expect(a.lose!.length).toBeGreaterThan(0);
    }
  });

  it("starts Stars with an ability and Superstars with two and a takeover", () => {
    const tiers = (dev: "Normal" | "Star" | "Superstar") => startingAbilities({ id: 5, pos: "QB", archetype: "Gunslinger", dev }).map((id) => ABILITY_BY_ID.get(id)!.tier);
    expect(tiers("Normal")).toEqual(["trait"]);
    expect(tiers("Star")).toEqual(["trait", "ability"]);
    expect(tiers("Superstar")).toEqual(["trait", "ability", "ability", "takeover"]);
    for (const pos of POSITIONS) expect(abilitiesFor(pos, "ability").length, pos).toBeGreaterThan(0);
    const r = rngFor("abil");
    for (let i = 1; i <= 400; i++) {
      const p = generatePlayer(r, { pos: POSITIONS[i % POSITIONS.length], quality: 70, id: i, teamId: null });
      expect(p.abilities!.some((id) => ABILITY_BY_ID.get(id)?.tier === "trait")).toBe(true);
    }
  });
});

describe("effectsFor", () => {
  it("returns every key, neutral by default, and ignores unknown ids", () => {
    const e = effectsFor(["nope"]);
    expect(Object.keys(e).sort()).toEqual([...EFFECT_KEYS].sort());
    expect(Object.values(e).every((v) => v === 1)).toBe(true);
  });

  it("works only in its situation and fades with fatigue", () => {
    expect(effectsFor(["ice_pocket"]).aimPressure).toBe(1);
    expect(effectsFor(["ice_pocket"], { pressured: true }).aimPressure).toBeCloseTo(0.75);
    expect(effectsFor(["ice_pocket"], { pressured: true }, 100).aimPressure).toBeCloseTo(0.875);
    expect(strengthAt(0)).toBe(1);
    expect(strengthAt(500)).toBe(0.5);
  });

  it("caps stacked abilities", () => {
    const stack = Array(8).fill("anchor");
    expect(effectsFor(stack, { contact: true }).anchor).toBe(EFFECT_MAX);
    expect(effectsFor(Array(8).fill("ice_pocket"), { pressured: true }).aimPressure).toBe(EFFECT_MIN);
  });

  it("applies a takeover only while it is active", () => {
    expect(effectsFor(["deep_sight"], { deep: true }).aimDeep).toBe(1);
    expect(effectsFor(["deep_sight"], { deep: true }, 0, "deep_sight").aimDeep).toBeCloseTo(0.7);
    expect(effectsFor(["deep_sight"], {}, 0, "deep_sight").aimDeep).toBe(1);
  });
});

describe("takeovers in a game", () => {
  const qb = { id: 1, abilities: ["planted_feet", "deep_sight"] };
  const run = (stats: Parameters<typeof trackTakeover>[2][]) => {
    let state: TakeoverState = {};
    const events: string[] = [];
    for (const s of stats) {
      const r = trackTakeover(state, qb, s);
      state = r.state;
      if (r.event) events.push(r.event.kind);
    }
    return { state, events };
  };

  it("is earned by two deep completions and lost by two sacks or one interception", () => {
    expect(run(["deepCompletion"]).events).toEqual([]);
    const on = run(["deepCompletion", "deepCompletion"]);
    expect(on.events).toEqual(["earn"]);
    expect(activeTakeover(on.state, 1)).toBe("deep_sight");
    expect(run(["deepCompletion", "deepCompletion", "sacked"]).events).toEqual(["earn"]);
    expect(run(["deepCompletion", "deepCompletion", "sacked", "sacked"]).events).toEqual(["earn", "lose"]);
    const gone = run(["deepCompletion", "deepCompletion", "interceptionThrown"]);
    expect(gone.events).toEqual(["earn", "lose"]);
    expect(activeTakeover(gone.state, 1)).toBeNull();
  });

  it("does not change the state it was given and ignores players without one", () => {
    const state: TakeoverState = {};
    expect(trackTakeover(state, qb, "deepCompletion").state).not.toBe(state);
    expect(state).toEqual({});
    expect(trackTakeover(state, { id: 2, abilities: ["planted_feet"] }, "deepCompletion")).toEqual({ state, event: null });
  });
});

describe("abilities in the 3D plays", () => {
  it("only name effects the simulation really reads", () => {
    const dir = "src/games/gridiron/sim/";
    const code = ["play/football.ts", "play/kick.ts", "physics/body.ts", "physics/stage.ts"].map((f) => readFileSync(dir + f, "utf8")).join("\n") + readFileSync("src/games/gridiron/gmSnap.ts", "utf8");
    const used = new Set(ABILITY_LIST.flatMap((a) => Object.keys(a.effects)));
    for (const k of used) expect(new RegExp(`(?:fx\\(\\w+(?:\\.\\w+)*, |\\bf\\()"${k}"|fx\\??\\.${k}\\b|\\? "${k}"|: "${k}"`).test(code), k).toBe(true);
  });
});

describe("the moments abilities wait for", () => {
  it("knows home from away, the scoreboard, and where the ball is", async () => {
    const { momentOf } = await import("../src/games/gridiron/gmSnap"), { WHENS } = await import("../src/games/gridiron/sim/abilities/more");
    const g = { home: { id: 1 }, away: { id: 2 }, score: [20, 17], down: 3, quarter: 4, clock: 400, weather: "Clear", seed: 4, playoff: true, neutral: false, plays: [{ spec: { special: null, outcome: { yards: 22 } } }], drives: [{ team: 1, result: "Touchdown" }, { team: 0, result: "" }] } as never;
    const m = momentOf(g, { offTeam: 1, los: 50, firstDownAt: 59, off: null } as never, true), d = momentOf(g, { offTeam: 1, los: 50, firstDownAt: 59, off: null } as never, false);
    expect(m).toMatchObject({ home: true, away: false, thirdLong: true, close: true, level: false, midfield: true, playoffs: true, answer: true, momentum: true, goalLine: false, firstDown: false });
    expect(d).toMatchObject({ home: false, away: true, answer: false });
    // Every moment an ability waits for is one the game can tell.
    for (const a of ABILITY_LIST) if (a.when !== "always" && a.when !== "tired") expect(a.when in m, `${a.id} waits for ${a.when}`).toBe(true);
    expect(WHENS.length).toBeGreaterThan(9);
  });
});
