import { describe, expect, it } from "vitest";
import { createGame, simulateGame, step, type GameState } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { chooseDefense, chooseFourth, chooseOffense, ep, lastDecisions, suggest, wp, type Tendencies } from "../src/games/gridiron/sim/brain/coach";
import { CORE_OFF, offIndexOf, playKey } from "../src/games/gridiron/sim/brain/coachMemory";
import { averageMatchup, expected } from "../src/games/gridiron/sim/fast/model";
import { mulberry32 } from "../src/games/gridiron/gmRandom";
import { playName } from "../src/games/gridiron/gmPlaybook";
import type { OffCall } from "../src/games/gridiron/gmTypes";
import { versusOld } from "./gridironOldCoach";

/** GRIDIRON_FULL=1 runs the plan's full sample sizes. The everyday run uses smaller ones with the same pass marks. */
const FULL = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.GRIDIRON_FULL;
const TIME = { timeout: FULL ? 1_800_000 : 90_000 };
const L = generateLeague(42);
const pair = (i: number) => ({ home: L.teams[i % 32], away: L.teams[(i * 7 + 3) % 32 === i % 32 ? (i + 1) % 32 : (i * 7 + 3) % 32] });
const open = (i: number, extra: object = {}) => createGame({ ...pair(i), players: L.players, seed: 600 + i, ...extra });
function play(g: GameState, input: (g: GameState) => object = () => ({}), watch?: (g: GameState) => void) {
  let guard = 0;
  while (g.phase !== "final" && guard++ < 2500) { step(g, input(g)); watch?.(g); }
  return g;
}
/** A game stopped at a snap from scrimmage, in a chosen situation. */
function moment(i: number, s: Partial<GameState>): GameState {
  const g = open(i);
  while (g.phase !== "play") step(g);
  Object.assign(g, { running: false, down: 1, dist: 10, ballOn: 40, quarter: 1, clock: 600, ...s });
  return g;
}
const isSnap = (g: GameState) => { const p = g.plays[g.plays.length - 1]; return p?.spec.off && p.spec.def && !p.spec.special && !["kneel", "spike"].includes(p.spec.outcome.kind) ? p : null; };

describe("pass marks", () => {
  it("the new staff beats the old one's calls in at least 58% of equal-roster games", TIME, () => {
    const n = FULL ? 2000 : 120;
    let won = 0;
    for (let i = 0; i < n; i++) { const m = versusOld(L.teams[(i >> 1) % 32], L.players, 40000 + i, (i % 2) as 0 | 1); won += m > 0 ? 1 : m === 0 ? 0.5 : 0; }
    if (FULL) console.log(`new staff won ${((won / n) * 100).toFixed(1)}% of ${n}`);
    expect(won / n).toBeGreaterThanOrEqual(0.58);
  });

  it("calling one play all game gains at least 25% less by the fourth quarter", TIME, () => {
    const plays = FULL ? OFF_CATALOG.filter((p) => p.call.formation !== "Goal Line") : ["inside-zone", "power-o", "mesh", "quick-outs", "dig", "pa-boot", "rb-screen", "four-verticals"].map((id) => OFF_CATALOG.find((p) => p.id === id)!);
    const games = FULL ? 60 : 12;
    let first = 0;
    let last = 0;
    for (const p of plays) {
      const y = [0, 0];
      const k = [0, 0];
      for (let i = 0; i < games; i++) {
        const g = createGame({ ...pair(i), players: L.players, seed: 7000 + i, neutral: true });
        play(g, () => (g.poss === 0 && g.phase === "play" && !g.review && g.down < 4 ? { off: p.call } : {}), () => {
          const r = isSnap(g);
          if (!r || r.poss !== 0 || r.spec.off!.concept !== p.call.concept || r.spec.outcome.kind === "penalty" || (r.quarter !== 1 && r.quarter !== 4)) return;
          const q = r.quarter === 1 ? 0 : 1;
          y[q] += r.spec.outcome.yards;
          k[q]++;
        });
      }
      first += y[0] / k[0] / plays.length;
      last += y[1] / k[1] / plays.length;
      if (FULL) console.log(`${p.name}: ${(y[0] / k[0]).toFixed(2)} -> ${(y[1] / k[1]).toFixed(2)}`);
    }
    if (FULL) console.log(`average ${first.toFixed(2)} -> ${last.toFixed(2)}`);
    expect(last).toBeLessThan(first * 0.75);
  });

  it("takes an obvious fourth down (4+ points of win probability) at least 97% of the time, and no play passes 12% of the calls", TIME, () => {
    let clear = 0;
    let right = 0;
    let most = 0;
    for (let i = 0; i < (FULL ? 1000 : 80); i++) {
      const calls = [new Map<string, number>(), new Map<string, number>()];
      let was: unknown = null;
      const g = play(open(i), undefined, (g) => {
        const f = lastDecisions(g).fourth;
        if (f && f !== was) {
          was = f;
          const order = [...f.scores].sort((a, b) => b - a);
          if (order[0] - order[1] >= 0.04) { clear++; if (f.scores[f.options.indexOf(f.choice)] === order[0]) right++; }
        }
      });
      for (const p of g.plays) if (p.spec.off && p.spec.def && !p.spec.special && !["kneel", "spike"].includes(p.spec.outcome.kind)) { const k = playName(p.spec.off); calls[p.poss].set(k, (calls[p.poss].get(k) ?? 0) + 1); }
      for (const c of calls) { const total = [...c.values()].reduce((a, b) => a + b, 0); most = Math.max(most, Math.max(...c.values()) / total); }
    }
    if (FULL) console.log(`obvious fourth downs ${right} of ${clear}; largest share ${(most * 100).toFixed(1)}%`);
    expect(clear).toBeGreaterThan(20);
    expect(right / clear).toBeGreaterThanOrEqual(0.97);
    expect(most).toBeLessThanOrEqual(0.12);
  });
});

it("writes every core play down under its own name", () => {
  CORE_OFF.forEach((p, i) => { const same = CORE_OFF.findIndex((x) => playKey(x.call) === playKey(p.call)); if (same === i) expect(playKey(CORE_OFF[offIndexOf(p.call)].call), p.id).toBe(playKey(p.call)); });
  expect(CORE_OFF[offIndexOf(OFF_CATALOG.find((p) => p.id === "levels")!.call)].id).toBe("levels");
});

describe("what a situation is worth", () => {
  it("points and win probability move the right way", () => {
    for (let x = 10; x < 95; x += 5) expect(ep(1, 10, x + 5 > 90 ? 95 : x + 5)).toBeGreaterThan(ep(1, 10, x) - 0.01);
    expect(ep(1, 10, 50)).toBeGreaterThan(ep(2, 10, 50));
    expect(ep(2, 10, 50)).toBeGreaterThan(ep(3, 10, 50));
    expect(ep(3, 2, 50)).toBeGreaterThan(ep(3, 12, 50));
    expect(wp(0, 1800, 1, 10, 30)).toBeGreaterThan(0.45);
    expect(wp(0, 1800, 1, 10, 30)).toBeLessThan(0.6);
    expect(wp(7, 60, 1, 10, 50)).toBeGreaterThan(0.95);
    expect(wp(-4, 20, 1, 10, 25)).toBeLessThan(0.1);
    expect(wp(-3, 60, 1, 10, 70)).toBeGreaterThan(wp(-4, 60, 1, 10, 70));
    for (let lead = -20; lead < 20; lead++) expect(wp(lead + 1, 900, 1, 10, 40)).toBeGreaterThanOrEqual(wp(lead, 900, 1, 10, 40));
  });

  it("win probability comes true about as often as it says", TIME, () => {
    const bins = Array.from({ length: 5 }, () => ({ n: 0, said: 0, won: 0 }));
    for (let i = 0; i < 160; i++) {
      const g = simulateGame({ ...pair(i), players: L.players, seed: 9100 + i, neutral: true }).state;
      const homeWon = g.score[0] > g.score[1] ? 1 : g.score[0] < g.score[1] ? 0 : 0.5;
      g.plays.forEach((p, j) => {
        if (p.quarter !== 4 || p.down < 1 || p.spec.special) return;
        const s = g.plays[j - 1].score;
        const w = wp(s[p.poss] - s[1 - p.poss], p.clock, p.down, p.dist, p.ballOn);
        const b = bins[Math.min(4, Math.floor(w * 5))];
        b.n++; b.said += w; b.won += p.poss === 0 ? homeWon : 1 - homeWon;
      });
    }
    for (const b of bins) if (b.n > 250) expect(Math.abs(b.said - b.won) / b.n).toBeLessThan(0.13);
  });
});

describe("the coordinators", () => {
  it("record options, scores, the choice and a reason, and put the reason on the play", () => {
    const g = open(3);
    let snaps = 0;
    play(g, undefined, () => {
      const p = isSnap(g);
      if (!p || p !== g.plays[g.plays.length - 1]) return;
      snaps++;
      expect(p.spec.why?.off, p.text).toMatch(/^[A-Z0-9].{8,}[.)]$/);
      expect(p.spec.why?.def, p.text).toMatch(/^[A-Z0-9].{8,}[.)]$/);
      const { off, def } = lastDecisions(g);
      for (const c of [off!, def!]) {
        expect(c.scores).toHaveLength(c.options.length);
        expect(c.options).toContain(c.choice);
      }
      expect(off!.options).toHaveLength(OFF_CATALOG.length);
      expect(def!.options).toHaveLength(DEF_CATALOG.length);
    });
    expect(snaps).toBeGreaterThan(80);
  });

  it("the defense is shown the look and not the call", () => {
    // Every play from one look gets exactly the same answer.
    const look = OFF_CATALOG.filter((p) => p.call.formation === "Shotgun" && p.call.personnel === "11");
    expect(look.length).toBeGreaterThan(5);
    const answers = look.map((p) => {
      const g = moment(5, {});
      step(g, { off: { ...p.call, side: 1 } });
      return lastDecisions(g).def!.scores;
    });
    for (const a of answers) expect(a).toEqual(answers[0]);
  });

  it("the defense learns: the same look and down again and again brings a better answer", TIME, () => {
    // What each call should gain against the defenses it is met with, early and late. A run, a man beater and a zone beater.
    let early = 0;
    let late = 0;
    for (const id of ["inside-zone", "mesh", "flood"]) {
      const call: OffCall = OFF_CATALOG.find((p) => p.id === id)!.call;
      const met: [number[], number[]] = [[], []];
      for (let i = 0; i < 24; i++) {
        const g = open(20 + i, { neutral: true });
        play(g, () => (g.poss === 0 && g.phase === "play" && !g.review && g.down < 4 ? { off: call } : {}), () => {
          const p = isSnap(g);
          if (!p || p.poss !== 0 || p.down !== 1 || p.dist !== 10 || p.ballOn > 75 || p.quarter > 3) return;
          const seen = g.plays.filter((q) => q.poss === 0 && q.spec.off?.concept === call.concept).length;
          if (seen > 2 && seen < 12) return;
          met[seen <= 2 ? 0 : 1].push(expected(call, p.spec.def!, averageMatchup(call.personnel, p.spec.def!.pkg)).yards);
        });
      }
      const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
      expect(met[0].length).toBeGreaterThan(15);
      expect(met[1].length).toBeGreaterThan(40);
      early += mean(met[0]) / 3;
      late += mean(met[1]) / 3;
    }
    expect(late).toBeLessThan(early - 0.4);
  });

  it("uses tendencies when they are supplied, and works without them", () => {
    const share = (t?: Tendencies) => {
      let run = 0;
      let love = 0;
      let n = 0;
      for (let i = 0; i < 14; i++) for (const p of play(open(i, t ? { tendencies: [t, t] } : {})).plays) {
        if (!p.spec.off || p.spec.special) continue;
        n++;
        if (p.spec.off.type === "run") run++;
        if (p.spec.off.concept === "Trap") love++;
      }
      return { run: run / n, love: love / n };
    };
    const plain = share();
    expect(share({ passLean: -1 }).run).toBeGreaterThan(plain.run + 0.04);
    expect(share({ passLean: 1 }).run).toBeLessThan(plain.run - 0.04);
    expect(share({ favourites: { Trap: 1 } }).love).toBeGreaterThan(plain.love * 1.5);
  });

  it("weather and the game plan reach the coordinators", () => {
    const deep = (weather: "Clear" | "Snow") => {
      let k = 0;
      for (let i = 0; i < 60; i++) {
        const g = moment(i, {});
        g.weather = weather;
        const r = mulberry32(i);
        for (let j = 0; j < 12; j++) if (chooseOffense(g, r).call.type === "deep") k++;
      }
      return k;
    };
    expect(deep("Snow")).toBeLessThan(deep("Clear"));
    const heat = (blitz: number) => {
      let k = 0;
      for (let i = 0; i < 20; i++) {
        const g = moment(i, {});
        const side = g.poss === 0 ? "away" : "home";
        g[side] = { ...g[side], plan: { ...g[side].plan, blitz } };
        const r = mulberry32(i);
        for (let j = 0; j < 20; j++) if (chooseDefense(g, { formation: "Shotgun", personnel: "11" }, r).call.call === "Blitz") k++;
      }
      return k;
    };
    expect(heat(90)).toBeGreaterThan(heat(5) * 1.5);
  });
});

describe("suggestions", () => {
  it("offers the best calls for either side with an honest estimate and a reason", () => {
    for (const down of [1, 2, 3]) {
      const g = moment(4, { down, dist: down === 3 ? 7 : 10 });
      for (const side of [g.poss, (1 - g.poss) as 0 | 1] as const) {
        const list = suggest(g, side, 5);
        expect(list).toHaveLength(5);
        expect(new Set(list.map((s) => s.id)).size).toBe(5);
        for (let i = 1; i < 5; i++) expect(list[i].score).toBeLessThanOrEqual(list[i - 1].score);
        for (const s of list) {
          expect(s.success).toBeGreaterThan(0.1);
          expect(s.success).toBeLessThan(0.95);
          expect(s.why.length).toBeGreaterThan(10);
          expect(side === g.poss ? "concept" in s.call : "shell" in s.call).toBe(true);
        }
      }
    }
  });

  it("looking at them never changes the game", () => {
    const run = (peek: boolean) => {
      const g = open(12);
      play(g, () => { if (peek && g.phase === "play" && !g.review) { suggest(g, 0, 4); suggest(g, 1, 4); if (g.down === 4) chooseFourth(g); } return {}; });
      return g.plays.map((p) => p.text);
    };
    expect(run(true)).toEqual(run(false));
  });

  it("nothing a staff remembers leaks into copies or saves of a game", () => {
    const g = play(open(2));
    expect(Object.keys({ ...g })).toEqual(Object.keys(g));
    expect(Object.getOwnPropertySymbols({ ...g })).toHaveLength(0);
  });
});

describe("game management", () => {
  it("fourth downs", () => {
    const pick = (s: Partial<GameState>) => chooseFourth(moment(1, { down: 4, ...s })).choice;
    expect(pick({ dist: 12, ballOn: 25 })).toBe("punt");
    expect(pick({ dist: 1, ballOn: 98 })).toBe("go");
    const late = moment(1, { down: 4, dist: 6, ballOn: 75, quarter: 4, clock: 8 });
    late.score = late.poss === 0 ? [20, 21] : [21, 20];
    expect(chooseFourth(late).choice).toBe("fg");
    late.score = late.poss === 0 ? [17, 21] : [21, 17];
    expect(chooseFourth(late).choice).toBe("go");
  });

  it("never tries a kick nobody could make, and challenges by the evidence", TIME, () => {
    let sure = 0, sureN = 0, thin = 0, thinN = 0;
    for (let i = 0; i < 120; i++) {
      const g = open(i);
      let guard = 0;
      while (g.phase !== "final" && guard++ < 2500) {
        const close = g.review?.close;
        const p = step(g);
        if (p?.spec.special === "fg") expect(p.spec.outcome.kickDistance).toBeLessThanOrEqual(68);
        if (!close) continue;
        const went = lastDecisions(g).challenge!.choice === "challenge" ? 1 : 0;
        if (close.overturn > 0.65) { sure += went; sureN++; } else if (close.overturn < 0.25) { thin += went; thinN++; }
      }
    }
    expect(sureN).toBeGreaterThan(10);
    expect(thinN).toBeGreaterThan(10);
    expect(sure / sureN).toBeGreaterThan(thin / thinN + 0.25);
  });
});
