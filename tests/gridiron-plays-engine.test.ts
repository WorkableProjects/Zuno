import { describe, expect, it } from "vitest";
import { newCareer, playOut } from "../src/games/gridiron/gmCareer";
import { callTimeout, createGame, type GameState, type PlayRecord } from "../src/games/gridiron/gmEngine";
import { composureOf, formWord, judge, kickNerve, mondayWord, nerveOf, playEdge, playsAfterGame, playsAfterWeek, pressure } from "../src/games/gridiron/gmPlays";
import { ABILITY_BY_ID, ABILITY_LIST, abilityOf } from "../src/games/gridiron/sim/abilities/defs";
import { effectsFor } from "../src/games/gridiron/sim/abilities/effects";
import { activeTakeover, trackTakeover, type TakeoverState } from "../src/games/gridiron/sim/abilities/takeover";
import { fitOf, nextTier, refit, STYLES, styleOf, tierOf, tierUp } from "../src/games/gridiron/sim/abilities/tiers";
import type { GameResult, Player } from "../src/games/gridiron/gmTypes";

const fresh = () => newCareer({ seed: 11, teamId: 3, coachName: "T", slot: 1 });
const c = fresh(), g0 = c.schedule[0], out = playOut(c, g0);
const game = (): GameState => createGame({ home: c.teams[g0.home], away: c.teams[g0.away], players: c.players, seed: 4, playoff: false, week: 1, rules: c.rules });
const qbOf = (t: number) => Object.values(c.players).find((p) => p.teamId === t && p.pos === "QB")!;

describe("PLAYS: what a snap was worth", () => {
  it("marks the plays people talk about, and not the rest", () => {
    const marks = out.state.plays.filter((r) => r.mark), share = marks.length / out.state.plays.length;
    expect(share).toBeGreaterThan(0.06);
    expect(share).toBeLessThan(0.4);
    for (const r of out.state.plays) if (r.spec.outcome.defTouchdown || (r.spec.outcome.touchdown && !r.spec.special && r.spec.outcome.kind !== "penalty")) expect(r.mark, r.text).toBeTruthy();
    for (const r of marks) { expect(r.mark!.word.length).toBeGreaterThan(2); expect(r.mark!.worth).toBeGreaterThanOrEqual(0.33); }
  });
  it("gives the man who jumped to throw it more than the same yards from the pocket", () => {
    const r = out.state.plays.find((x) => x.spec.outcome.kind === "complete" && x.spec.outcome.yards >= 8 && x.poss === 0)!;
    const as = (move?: string) => judge({ ...r, blows: undefined, spec: { ...r.spec, move } } as PlayRecord, { pressed: 0, before: [0, 0], playoff: false });
    const wild = as("jumpthrow")!;
    expect(wild.who).toBe(r.spec.offPlayers[r.spec.outcome.passerIdx ?? 0].id);
    expect(wild.worth).toBeGreaterThan(as()?.worth ?? 0);
  });
  it("lets the clock get to people, the nervous ones first", () => {
    const g = game(), p = qbOf(g.home.id);
    Object.assign(g, { quarter: 1, clock: 900, score: [0, 0] });
    const early = composureOf(g, p.id);
    Object.assign(g, { quarter: 4, clock: 20 });
    expect(pressure(g)).toBeGreaterThan(0.9);
    const was = { clutch: p.clutch, persona: p.persona };
    const drop = (clutch: number, persona: Player["persona"]) => { Object.assign(p, { clutch, persona }); const late = composureOf(g, p.id); return nerveOf(p) - late; };
    expect(composureOf(g, p.id)).toBeLessThan(early);
    expect(drop(20, ["Short fuse"])).toBeGreaterThan(drop(95, ["Ice cold"]) + 8);
    Object.assign(p, was, {});
    Object.assign(g, { score: [35, 0] });
    expect(pressure(g)).toBe(0);
    expect(Math.abs(playEdge(g, p.id))).toBeLessThanOrEqual(0.12);
  });
  it("lets you ice a kicker, once, and only from the other sideline", () => {
    const g = game(), k = Object.values(c.players).find((p) => p.teamId === g.home.id && p.pos === "K")!;
    Object.assign(g, { quarter: 4, clock: 5, score: [20, 21], poss: 0 });
    const calm = kickNerve(g, 0, k).by;
    callTimeout(g, 0);
    expect(kickNerve(g, 0, k)).toEqual({ by: calm, iced: false });
    callTimeout(g, 1);
    const cold = kickNerve(g, 0, k);
    expect(cold.iced).toBe(true);
    expect(cold.by).toBeLessThan(calm);
    expect(kickNerve(g, 0, k).by).toBe(cold.by);
  });
});

describe("PLAYS: the season", () => {
  const play = (n: number, wins: (i: number) => boolean) => {
    const c = fresh(), team = 3, mine = c.schedule.filter((x) => x.home === team || x.away === team).sort((a, b) => a.week - b.week).slice(0, n);
    const forms: number[] = [], after = [];
    mine.forEach((g, i) => {
      const score: [number, number] = (g.home === team) === wins(i) ? [24, 13] : [13, 24];
      g.result = { score, plays: {} } as unknown as GameResult;
      after.push(playsAfterGame(c, g, g.result).find((x) => x.team === team)!);
      const men = Object.values(c.players).filter((p) => p.teamId === team);
      forms.push(men.reduce((s, p) => s + (p.form ?? 0), 0) / men.length);
      if (i < n - 1) playsAfterWeek(c);
    });
    return { forms, last: after.pop()! };
  };
  it("breaks a team that loses five in a row, and one win gives a lot of it back", () => {
    const five = play(5, () => false);
    expect(five.last.run).toBe(-5);
    expect(five.forms[4]).toBeLessThan(-28);
    expect(formWord(five.forms[4])[0]).toBe("Shaken");
    expect(mondayWord(five.last, "They")!.title).toMatch(/broken/i);
    const six = play(6, (i) => i === 5);
    expect(six.forms[5]).toBeGreaterThan(six.forms[4] + 18);
    expect(mondayWord(six.last, "They")!.body).toMatch(/even better/);
  });
  it("makes abilities better for those who keep making plays, never on the Road to Glory", () => {
    const run = (road: boolean) => {
      const c = fresh(), g = c.schedule[0], p = Object.values(c.players).find((x) => x.teamId === g.home && x.pos === "QB")!;
      c.road = road;
      p.abilities = ["field_general", ABILITY_LIST.find((a) => a.tier === "ability" && a.pos.includes("QB"))!.id].filter((x) => abilityOf(x));
      for (let i = 0; i < 12; i++) { g.result = { score: [20, 10], plays: { [p.id]: 3 } } as unknown as GameResult; playsAfterGame(c, g, g.result); }
      return Math.max(...p.abilities.map(tierOf));
    };
    expect(run(false)).toBe(4);
    expect(run(true)).toBe(1);
  });
});

describe("abilities that fit, and takeovers", () => {
  it("has a style with a real takeover for every position, picked by ratings", () => {
    for (const [pos, list] of Object.entries(STYLES)) for (const s of list) { const a = ABILITY_BY_ID.get(s.takeover); expect(a?.tier, s.takeover).toBe("takeover"); expect(a!.pos, `${pos} ${s.takeover}`).toContain(pos); }
    const rb = Object.values(c.players).find((p) => p.pos === "RB")!, as = (a: object) => styleOf({ pos: "RB", attrs: { ...rb.attrs, ...a } }).id;
    expect([as({ spd: 97, agi: 97, str: 55, bcv: 70 }), as({ spd: 70, agi: 68, str: 96, bcv: 90 }), as({ spd: 84, agi: 84, str: 78, bcv: 84 })]).toEqual(["agility", "power", "balanced"]);
  });
  it("goes from bronze to platinum, each better than the last", () => {
    const a = ABILITY_LIST.find((x) => x.tier === "ability" && x.when === "always")!, k = Object.keys(a.effects)[0] as keyof typeof a.effects;
    const by = [a.id, `${a.id}@2`, `${a.id}@3`, `${a.id}@4`].map((id) => Math.abs(abilityOf(id)!.effects[k]! - 1));
    expect([...by].sort((x, y) => x - y)).toEqual(by);
    expect(new Set(by).size).toBe(4);
    const p = { abilities: [a.id], attrs: Object.values(c.players)[0].attrs };
    for (let i = 0; i < 3; i++) tierUp(p, nextTier(p)!.id);
    expect(p.abilities).toEqual([`${a.id}@4`]);
    expect(nextTier(p)).toBeNull();
  });
  it("fits abilities to strengths without taking any away", () => {
    for (const p of Object.values(c.players).slice(0, 300)) {
      const q = { pos: p.pos, attrs: p.attrs, abilities: [...(p.abilities ?? [])] }, sum = (l: string[]) => l.reduce((n, id) => n + (abilityOf(id)!.tier === "ability" ? fitOf(abilityOf(id)!, p.attrs) : 0), 0), was = sum(q.abilities);
      refit(q, ABILITY_LIST);
      expect(q.abilities.length).toBe(p.abilities!.length);
      expect(new Set(q.abilities).size).toBe(q.abilities.length);
      expect(sum(q.abilities)).toBeGreaterThanOrEqual(was - 0.001);
    }
  });
  it("has a maximum that is worth twice the standard one", () => {
    const t = ABILITY_BY_ID.get("daylight")!, p = { id: 1, abilities: ["daylight"] };
    let s: TakeoverState = {};
    const feed = () => { for (let i = 0; i < t.earn!.count; i++) s = trackTakeover(s, p, t.earn!.stat).state; };
    feed();
    expect(activeTakeover(s, 1)).toBe("daylight");
    feed();
    expect(activeTakeover(s, 1)).toBe("daylight!");
    const one = effectsFor(p.abilities, {}, 0, "daylight").vision, two = effectsFor(p.abilities, {}, 0, "daylight!").vision;
    expect(two - 1).toBeCloseTo(2 * (one - 1), 5);
  });
});
