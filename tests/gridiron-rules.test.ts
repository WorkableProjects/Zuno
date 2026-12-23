import { describe, expect, it } from "vitest";
import { advance, newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, simulateGame } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { migrateCareer, exportCareerText, importCareerText } from "../src/games/gridiron/gmSave";
import { DEFAULT_RULES, overtimeSecs, presetOf, quarterSecs, RULE_PRESETS, rulesPreset, validateRules, type GameRules } from "../src/games/gridiron/gmRules";

describe("Gridiron GM rules", () => {
  it("validates and clamps a JSON rules object", () => {
    const r = validateRules({
      quarterMinutes: 999,
      downs: -4,
      yardsToGain: 100,
      overtimeRegular: "unknown",
      penalties: "yes",
      injuries: Number.NaN,
    } as never);
    expect(r.quarterMinutes).toBe(15);
    expect(r.downs).toBe(2);
    expect(r.yardsToGain).toBe(30);
    expect(r.overtimeRegular).toBe("both-possess");
    expect(r.penalties).toBe(true);
    expect(r.injuries).toBe(1);
  });

  it("old saves load with Pro defaults and exports round-trip", () => {
    const old = newCareer({ seed: 71, teamId: 3, coachName: "Legacy", slot: 1 });
    delete (old as { rules?: unknown }).rules;
    const migrated = migrateCareer(JSON.parse(JSON.stringify(old)));
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.career.rules).toEqual(DEFAULT_RULES);
    const text = exportCareerText(migrated.career);
    const imported = importCareerText(text);
    expect(imported.ok).toBe(true);
  });

  it("default rules reproduce fixed-seed quick simulation", () => {
    const league = generateLeague(42);
    const input = { home: league.teams[0], away: league.teams[1], players: league.players, seed: 1234, rules: DEFAULT_RULES };
    const a = simulateGame(input).result;
    const b = simulateGame({ ...input, rules: validateRules(undefined) }).result;
    expect(a.score).toEqual(b.score);
    expect(a.team).toEqual(b.team);
  });

  it("quarter length, downs, scoring, kicks and clock settings reach live state", () => {
    const league = generateLeague(42);
    const rules = validateRules({
      quarterMinutes: 5,
      clockMode: "running",
      playClock: 20,
      downs: 3,
      yardsToGain: 8,
      touchdown: 7,
      fieldGoal: 4,
      safety: 1,
      extraPoint: 2,
      kickoffSpot: 40,
      touchbackSpot: 30,
      noKickoff: true,
      penalties: false,
      weatherMode: "snow",
    });
    const g = createGame({ home: league.teams[0], away: league.teams[1], players: league.players, seed: 8, rules });
    expect(g.clock).toBe(300);
    expect(g.down).toBe(1);
    expect(g.dist).toBe(8);
    expect(g.rules.playClock).toBe(20);
    expect(g.rules.touchdown).toBe(7);
    expect(g.rules.noKickoff).toBe(true);
    expect(g.weather).toBe("Snow");
  });

  it("named presets stay clamped and extreme combinations do not create NaN", () => {
    for (const name of Object.keys(RULE_PRESETS)) {
      const r = rulesPreset(name);
      const g = r;
      expect(Number.isFinite(g.quarterMinutes)).toBe(true);
      expect(Number.isFinite(g.passing)).toBe(true);
      expect(Number.isFinite(g.salaryCapAmount)).toBe(true);
      const extreme = validateRules({ quarterMinutes: 1, downs: 2, yardsToGain: 30, passing: 1.5, rushing: 0.5, defense: 1.5, sacks: 1.5, injuries: 3, penaltyRate: 3 });
      expect(Object.values(extreme).every((v) => typeof v === "number" ? Number.isFinite(v) : true)).toBe(true);
    }
  });

  it("standard rules are the game as it was: clocks, spots and presets", () => {
    expect([quarterSecs(DEFAULT_RULES), overtimeSecs(DEFAULT_RULES, false), overtimeSecs(DEFAULT_RULES, true)]).toEqual([900, 600, 900]);
    expect([DEFAULT_RULES.touchbackSpot, DEFAULT_RULES.kickoffSpot, DEFAULT_RULES.playClock]).toEqual([30, 35, 25]);
    expect(rulesPreset("Pro default")).toEqual(DEFAULT_RULES);
    expect(presetOf(rulesPreset("Arcade"))).toBe("Arcade");
    expect(presetOf({ ...DEFAULT_RULES, downs: 3 })).toBeNull();
  });

  const L = generateLeague(42);
  const run = (rules: Partial<GameRules>, n = 60, mine: 0 | 1 | null = null) => {
    const t = { plays: 0, pts: 0, home: 0, away: 0, sacks: 0, pass: 0, rush: 0, to: 0, pen: 0, inj: 0, weeks: 0, ties: 0, awayPen: 0, fg: 0 };
    for (let i = 0; i < n; i++) {
      const { result: r, state } = simulateGame({ home: L.teams[i % 32], away: L.teams[(i * 5 + 9) % 32 === i % 32 ? (i + 1) % 32 : (i * 5 + 9) % 32], players: L.players, seed: 500 + i, rules: validateRules(rules), mine });
      t.plays += state.plays.length; t.pts += r.score[0] + r.score[1]; t.home += r.score[0]; t.away += r.score[1];
      t.ties += Number(r.score[0] === r.score[1]);
      for (const x of r.team) { t.sacks += x.sacks; t.pass += x.passYds; t.rush += x.rushYds; t.to += x.turnovers; t.pen += x.penalties; }
      for (const s of Object.values(r.players)) t.fg += s.fgm;
      t.inj += r.injuries.length; t.weeks += r.injuries.reduce((s, x) => s + x.weeks, 0);
      expect(r.score.every(Number.isFinite)).toBe(true);
      expect(state.plays.every((p) => Number.isInteger(p.clock) && p.clock >= 0)).toBe(true);
    }
    return t;
  };
  const base = run({});

  it("each slider moves the game the way it says", { timeout: 120000 }, () => {
    expect(run({ sacks: 1.5 }).sacks).toBeGreaterThan(base.sacks * 1.2);
    expect(run({ sacks: 0.5 }).sacks).toBeLessThan(base.sacks * 0.8);
    expect(run({ passing: 1.2 }).pass).toBeGreaterThan(base.pass * 1.05);
    expect(run({ rushing: 1.4 }).rush).toBeGreaterThan(base.rush * 1.15);
    expect(run({ defense: 1.4 }).pts).toBeLessThan(base.pts * 0.9);
    expect(run({ turnover: 1.5 }).to).toBeGreaterThan(base.to * 1.1);
    expect(run({ penalties: false }).pen).toBe(0);
    expect(run({ penaltyRate: 2 }).pen).toBeGreaterThan(base.pen * 1.5);
    expect(run({ injuries: 0 }).inj).toBe(0);
    expect(run({ injurySeverity: "severe" }).weeks).toBeGreaterThan(run({ injurySeverity: "light" }).weeks);
    const easy = run({ difficulty: 0.5 }, 60, 0), hard = run({ difficulty: 2 }, 60, 0);
    expect(hard.away - hard.home).toBeGreaterThan(easy.away - easy.home);
    expect(run({ userOffense: 1.4 }, 60, 0).home).toBeGreaterThan(base.home);
    const loud = run({ homeField: 2 }), flat = run({ homeField: 0 });
    expect(loud.home - loud.away).toBeGreaterThan(flat.home - flat.away);
  });

  it("clock and overtime rules hold", { timeout: 120000 }, () => {
    const short = run({ quarterMinutes: 5 });
    expect(short.plays / base.plays).toBeGreaterThan(0.28);
    expect(short.plays / base.plays).toBeLessThan(0.45);
    expect(run({ clockMode: "running" }).plays).toBeLessThan(base.plays);
    // Only about one game in ten is level after four quarters, so it takes a few hundred to compare them.
    expect(run({ quarterMinutes: 3, overtimeRegular: "ties" }, 240).ties).toBeGreaterThan(run({ quarterMinutes: 3, overtimeRegular: "sudden-death" }, 240).ties);
    expect(validateRules({ overtimePlayoffs: "ties" } as never).overtimePlayoffs).toBe("both-possess");
  });

  it("odd leagues still finish their games", { timeout: 120000 }, () => {
    for (const r of [{ downs: 2, yardsToGain: 20 }, { downs: 6, yardsToGain: 5 }, { noKickoff: true, quarterMinutes: 1 }, { timeoutsPerHalf: 0, challenges: 0, twoMinuteWarning: false }, { passing: 0.5, rushing: 0.5, sacks: 1.5, turnover: 1.5, defense: 1.5 }, { twoPointRule: "from-10" as const, extraPointYards: 35, onsideKicks: false }]) run(r, 12);
  });

  it("every playoff field and a short season run through to the next year", { timeout: 240000 }, () => {
    for (const [playoffTeams, games] of [[8, 7], [12, 11], [14, 13]]) {
      const c = newCareer({ seed: 77, teamId: 0, coachName: "x", slot: 1, rules: validateRules({ seasonLength: 14, playoffTeams, quarterMinutes: 5 }) });
      let n = 0;
      let played = 0;
      while (c.year === 2026 || c.phase !== "regular") {
        advance(c);
        if (c.phase === "resign" && !played) played = c.schedule.filter((g) => g.round && g.result).length;
        expect(++n).toBeLessThan(60);
      }
      expect(played).toBe(games);
      expect(c.history[0].champion).not.toBeNull();
      expect(Math.max(...c.schedule.map((g) => g.week))).toBe(14);
    }
  });
});
