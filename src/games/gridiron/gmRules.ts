/** Serializable rules snapshot. A career stores these; each live game copies them at kickoff. */
export type OvertimeFormat = "sudden-death" | "both-possess" | "college" | "ties";
export type ClockMode = "normal" | "accelerated" | "running";
export type WeatherMode = "dynamic" | "clear" | "rain" | "snow" | "wind" | "dome";

export interface GameRules {
  quarterMinutes: number;
  clockMode: ClockMode;
  playClock: number;
  twoMinuteWarning: boolean;
  timeoutsPerHalf: number;
  challenges: number;
  downs: number;
  yardsToGain: number;
  overtimeRegular: OvertimeFormat;
  overtimePlayoffs: OvertimeFormat;
  touchdown: number;
  fieldGoal: number;
  safety: number;
  extraPoint: number;
  extraPointYards: number;
  twoPointRule: "normal" | "from-5" | "from-10";
  kickoffSpot: number;
  touchbackSpot: number;
  onsideKicks: boolean;
  noKickoff: boolean;
  penalties: boolean;
  penaltyRate: number;
  holding: boolean;
  falseStart: boolean;
  passInterference: boolean;
  roughing: boolean;
  injuries: number;
  injurySeverity: "standard" | "light" | "severe";
  fatigue: boolean;
  weatherMode: WeatherMode;
  turnover: number;
  passing: number;
  rushing: number;
  defense: number;
  kicking: number;
  sacks: number;
  difficulty: number;
  userOffense: number;
  cpuOffense: number;
  userDefense: number;
  cpuDefense: number;
  homeField: number;
  seasonLength: number;
  playoffTeams: number;
  salaryCap: boolean;
  salaryCapAmount: number;
  salaryCapGrowth: number;
  tradeDifficulty: number;
  rosterSize: number;
  // Kept for compatibility with the first rules draft.
  runningClock: boolean;
  overtime: OvertimeFormat;
  penaltyProfile: "off" | "standard" | "strict";
  injuryFrequency: number;
}

export const DEFAULT_RULES: GameRules = {
  quarterMinutes: 15,
  clockMode: "normal",
  playClock: 40,
  twoMinuteWarning: true,
  timeoutsPerHalf: 3,
  challenges: 2,
  downs: 4,
  yardsToGain: 10,
  overtimeRegular: "both-possess",
  overtimePlayoffs: "both-possess",
  touchdown: 6,
  fieldGoal: 3,
  safety: 2,
  extraPoint: 1,
  extraPointYards: 15,
  twoPointRule: "normal",
  kickoffSpot: 35,
  touchbackSpot: 25,
  onsideKicks: true,
  noKickoff: false,
  penalties: true,
  penaltyRate: 1,
  holding: true,
  falseStart: true,
  passInterference: true,
  roughing: true,
  injuries: 1,
  injurySeverity: "standard",
  fatigue: true,
  weatherMode: "dynamic",
  turnover: 1,
  passing: 1,
  rushing: 1,
  defense: 1,
  kicking: 1,
  sacks: 1,
  difficulty: 1,
  userOffense: 1,
  cpuOffense: 1,
  userDefense: 1,
  cpuDefense: 1,
  homeField: 1,
  seasonLength: 18,
  playoffTeams: 14,
  salaryCap: true,
  salaryCapAmount: 255,
  salaryCapGrowth: 4.5,
  tradeDifficulty: 1,
  rosterSize: 53,
  runningClock: true,
  overtime: "both-possess",
  penaltyProfile: "standard",
  injuryFrequency: 1,
};

export const RULE_PRESETS: Record<string, Partial<GameRules>> = {
  "Pro default": {},
  Quick: { quarterMinutes: 5, clockMode: "accelerated", playClock: 25, seasonLength: 18 },
  "College-style": { overtimeRegular: "college", overtimePlayoffs: "college", downs: 4, yardsToGain: 10 },
  Arcade: { quarterMinutes: 5, clockMode: "running", penalties: false, injuries: 0, fatigue: false, injurySeverity: "light", turnover: 1.25, passing: 1.15, rushing: 1.15, kicking: 1.15 },
  Sim: { quarterMinutes: 15, clockMode: "normal", injuries: 1.25, injurySeverity: "standard", penaltyRate: 1.2, fatigue: true, difficulty: 1.1 },
};

const num = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const enumValue = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === "string" && allowed.includes(value as T) ? value as T : fallback;
const bool = (value: unknown, fallback: boolean) => typeof value === "boolean" ? value : fallback;

export function validateRules(value?: Partial<GameRules> | null): GameRules {
  const v = value && typeof value === "object" ? value : {};
  const runningClock = bool(v.runningClock, DEFAULT_RULES.runningClock);
  const baseClock = runningClock ? "normal" : "normal";
  const rules: GameRules = {
    quarterMinutes: num(v.quarterMinutes, DEFAULT_RULES.quarterMinutes, 1, 15),
    clockMode: enumValue(v.clockMode, ["normal", "accelerated", "running"], baseClock),
    playClock: num(v.playClock, DEFAULT_RULES.playClock, 10, 60),
    twoMinuteWarning: bool(v.twoMinuteWarning, DEFAULT_RULES.twoMinuteWarning),
    timeoutsPerHalf: Math.round(num(v.timeoutsPerHalf, 3, 0, 10)),
    challenges: Math.round(num(v.challenges, 2, 0, 5)),
    downs: Math.round(num(v.downs, 4, 1, 6)),
    yardsToGain: Math.round(num(v.yardsToGain, 10, 1, 30)),
    overtimeRegular: enumValue(v.overtimeRegular, ["sudden-death", "both-possess", "college", "ties"], enumValue(v.overtime, ["sudden-death", "both-possess", "college", "ties"], "both-possess")),
    overtimePlayoffs: enumValue(v.overtimePlayoffs, ["sudden-death", "both-possess", "college", "ties"], "both-possess"),
    touchdown: num(v.touchdown, 6, 0, 8),
    fieldGoal: num(v.fieldGoal, 3, 0, 6),
    safety: num(v.safety, 2, 0, 4),
    extraPoint: num(v.extraPoint, 1, 0, 3),
    extraPointYards: num(v.extraPointYards, 15, 1, 40),
    twoPointRule: enumValue(v.twoPointRule, ["normal", "from-5", "from-10"], "normal"),
    kickoffSpot: num(v.kickoffSpot, 35, 20, 50),
    touchbackSpot: num(v.touchbackSpot, 25, 20, 35),
    onsideKicks: bool(v.onsideKicks, true),
    noKickoff: bool(v.noKickoff, false),
    penalties: bool(v.penalties, true),
    penaltyRate: num(v.penaltyRate, 1, 0, 3),
    holding: bool(v.holding, true),
    falseStart: bool(v.falseStart, true),
    passInterference: bool(v.passInterference, true),
    roughing: bool(v.roughing, true),
    injuries: num(v.injuries, 1, 0, 3),
    injurySeverity: enumValue(v.injurySeverity, ["standard", "light", "severe"], "standard"),
    fatigue: bool(v.fatigue, true),
    weatherMode: enumValue(v.weatherMode, ["dynamic", "clear", "rain", "snow", "wind", "dome"], "dynamic"),
    turnover: num(v.turnover, 1, 0.5, 1.5),
    passing: num(v.passing, 1, 0.5, 1.5),
    rushing: num(v.rushing, 1, 0.5, 1.5),
    defense: num(v.defense, 1, 0.5, 1.5),
    kicking: num(v.kicking, 1, 0.5, 1.5),
    sacks: num(v.sacks, 1, 0.5, 1.5),
    difficulty: num(v.difficulty, 1, 0.5, 2),
    userOffense: num(v.userOffense, 1, 0.5, 1.5),
    cpuOffense: num(v.cpuOffense, 1, 0.5, 1.5),
    userDefense: num(v.userDefense, 1, 0.5, 1.5),
    cpuDefense: num(v.cpuDefense, 1, 0.5, 1.5),
    homeField: num(v.homeField, 1, 0, 2),
    seasonLength: Math.round(num(v.seasonLength, 18, 14, 18)),
    playoffTeams: Math.round(num(v.playoffTeams, 14, 4, 14)),
    salaryCap: bool(v.salaryCap, true),
    salaryCapAmount: num(v.salaryCapAmount, 255, 150, 400),
    salaryCapGrowth: num(v.salaryCapGrowth, 4.5, 0, 12),
    tradeDifficulty: num(v.tradeDifficulty, 1, 0.5, 2),
    rosterSize: Math.round(num(v.rosterSize, 53, 40, 60)),
    runningClock,
    overtime: enumValue(v.overtime, ["sudden-death", "both-possess", "college", "ties"], "both-possess"),
    penaltyProfile: enumValue(v.penaltyProfile, ["off", "standard", "strict"], v.penalties === false ? "off" : "standard"),
    injuryFrequency: num(v.injuryFrequency, 1, 0, 3),
  };
  if (rules.overtimeRegular === "ties") rules.overtimeRegular = "ties";
  if (rules.overtimePlayoffs === "ties") rules.overtimePlayoffs = "ties";
  return rules;
}

export function rulesPreset(name: string, base: GameRules = DEFAULT_RULES): GameRules {
  return validateRules({ ...base, ...(RULE_PRESETS[name] ?? {}) });
}
