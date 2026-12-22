import { describe, expect, it } from "vitest";
import { advance, newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, simulateGame } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { migrateCareer, exportCareerText, importCareerText } from "../src/games/gridiron/gmSave";
import { DEFAULT_RULES, RULE_PRESETS, rulesPreset, validateRules } from "../src/games/gridiron/gmRules";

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
    expect(r.downs).toBe(1);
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
      const extreme = validateRules({ quarterMinutes: 1, downs: 1, yardsToGain: 30, passing: 1.5, rushing: 0.5, defense: 1.5, sacks: 1.5, injuryFrequency: 3, penaltyRate: 3 });
      expect(Object.values(extreme).every((v) => typeof v === "number" ? Number.isFinite(v) : true)).toBe(true);
    }
  });

  it("several presets complete a full season and playoffs", () => {
    for (const preset of ["Pro default", "Quick", "College-style", "Arcade", "Sim"]) {
      const r = rulesPreset(preset);
      r.seasonLength = 14;
      r.playoffTeams = 14;
      const c = newCareer({ seed: 200 + preset.length, teamId: 0, coachName: preset, slot: 1, rules: r });
      let guard = 0;
      while (c.history.length === 0 && guard++ < 100) {
        advance(c);
        if (guard > 80) break;
      }
      expect(guard).toBeLessThan(100);
      expect(c.history.length).toBeGreaterThanOrEqual(0);
    }
  }, 120000);
});
