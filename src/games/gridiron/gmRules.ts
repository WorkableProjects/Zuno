/** Serializable rules snapshot. A career stores these; each live game copies them at kickoff. */
export type OvertimeFormat = "sudden-death" | "both-possess" | "college" | "ties";
export type ClockMode = "normal" | "accelerated" | "running";
export type WeatherMode = "dynamic" | "stormy" | "clear" | "rain" | "snow" | "wind" | "dome";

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
  overtimePlayoffs: Exclude<OvertimeFormat, "ties">;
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
  /** How much who a player is shows on the field and off it. */
  personas: "off" | "subtle" | "standard" | "wild";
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
}

export const DEFAULT_RULES: GameRules = {
  quarterMinutes: 15,
  clockMode: "normal",
  playClock: 25,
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
  touchbackSpot: 30,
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
  personas: "standard",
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
};

export const RULE_PRESETS: Record<string, Partial<GameRules>> = {
  "Pro default": {},
  Quick: { quarterMinutes: 5, clockMode: "accelerated", playClock: 20 },
  "Old school": { overtimeRegular: "ties", overtimePlayoffs: "sudden-death", touchbackSpot: 20, challenges: 0, playoffTeams: 8, twoMinuteWarning: true },
  College: { overtimeRegular: "college", overtimePlayoffs: "college", timeoutsPerHalf: 3, challenges: 1, extraPointYards: 3, touchbackSpot: 25 },
  Arcade: { quarterMinutes: 5, clockMode: "running", penalties: false, injuries: 0, fatigue: false, injurySeverity: "light", turnover: 1.25, passing: 1.15, rushing: 1.15, kicking: 1.15 },
  Sim: { quarterMinutes: 15, clockMode: "normal", injuries: 1.25, injurySeverity: "standard", penaltyRate: 1.2, fatigue: true, difficulty: 1.1 },
};

/** Brackets the season knows how to run: 4, 6 or 7 clubs a conference. */
export const PLAYOFF_SIZES = [8, 12, 14] as const;

const num = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const enumValue = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === "string" && allowed.includes(value as T) ? value as T : fallback;
const bool = (value: unknown, fallback: boolean) => typeof value === "boolean" ? value : fallback;

export function validateRules(value?: Partial<GameRules> | null): GameRules {
  const v = value && typeof value === "object" ? value : {};
  const rules: GameRules = {
    quarterMinutes: num(v.quarterMinutes, DEFAULT_RULES.quarterMinutes, 1, 15),
    clockMode: enumValue(v.clockMode, ["normal", "accelerated", "running"], "normal"),
    playClock: num(v.playClock, DEFAULT_RULES.playClock, 10, 60),
    twoMinuteWarning: bool(v.twoMinuteWarning, DEFAULT_RULES.twoMinuteWarning),
    timeoutsPerHalf: Math.round(num(v.timeoutsPerHalf, 3, 0, 10)),
    challenges: Math.round(num(v.challenges, 2, 0, 5)),
    downs: Math.round(num(v.downs, 4, 2, 6)),
    yardsToGain: Math.round(num(v.yardsToGain, 10, 1, 30)),
    overtimeRegular: enumValue(v.overtimeRegular, ["sudden-death", "both-possess", "college", "ties"], "both-possess"),
    // Someone has to go through, so a playoff game can never end level.
    overtimePlayoffs: enumValue(v.overtimePlayoffs, ["sudden-death", "both-possess", "college"], "both-possess"),
    touchdown: num(v.touchdown, 6, 0, 8),
    fieldGoal: num(v.fieldGoal, 3, 0, 6),
    safety: num(v.safety, 2, 0, 4),
    extraPoint: num(v.extraPoint, 1, 0, 3),
    extraPointYards: num(v.extraPointYards, 15, 1, 40),
    twoPointRule: enumValue(v.twoPointRule, ["normal", "from-5", "from-10"], "normal"),
    kickoffSpot: num(v.kickoffSpot, 35, 20, 50),
    touchbackSpot: num(v.touchbackSpot, 30, 20, 35),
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
    weatherMode: enumValue(v.weatherMode, ["dynamic", "stormy", "clear", "rain", "snow", "wind", "dome"], "dynamic"),
    personas: enumValue(v.personas, ["off", "subtle", "standard", "wild"], "standard"),
    turnover: num(v.turnover, 1, 0.5, 1.5),
    passing: num(v.passing, 1, 0.5, 1.5),
    rushing: num(v.rushing, 1, 0.5, 1.5),
    defense: num(v.defense, 1, 0.5, 1.5),
    kicking: num(v.kicking, 1, 0.5, 1.5),
    sacks: num(v.sacks, 1, 0.5, 1.5),
    difficulty: num(v.difficulty, 1, 0.5, 2 * HARDER),
    userOffense: num(v.userOffense, 1, 0.5, 1.5),
    cpuOffense: num(v.cpuOffense, 1, 0.5, 1.5),
    userDefense: num(v.userDefense, 1, 0.5, 1.5),
    cpuDefense: num(v.cpuDefense, 1, 0.5, 1.5),
    homeField: num(v.homeField, 1, 0, 2),
    seasonLength: Math.round(num(v.seasonLength, 18, 14, 18)),
    playoffTeams: PLAYOFF_SIZES.find((n) => n >= num(v.playoffTeams, 14, 8, 14))!,
    salaryCap: bool(v.salaryCap, true),
    salaryCapAmount: num(v.salaryCapAmount, 255, 150, 400),
    salaryCapGrowth: num(v.salaryCapGrowth, 4.5, 0, 12),
    tradeDifficulty: num(v.tradeDifficulty, 1, 0.5, 2),
    rosterSize: Math.round(num(v.rosterSize, 53, 40, 60)),
  };
  return rules;
}

export function rulesPreset(name: string): GameRules {
  return validateRules({ ...DEFAULT_RULES, ...(RULE_PRESETS[name] ?? {}) });
}
/** The preset these rules match exactly, or null once anything has been changed by hand. */
export const presetOf = (r: GameRules): string | null =>
  Object.keys(RULE_PRESETS).find((name) => { const p = rulesPreset(name); return (Object.keys(p) as Array<keyof GameRules>).every((k) => p[k] === r[k]); }) ?? null;

export const quarterSecs = (r: GameRules) => Math.round(r.quarterMinutes * 60);
/** Overtime is a full quarter in the playoffs and two thirds of one before them: 15 and 10 minutes at full length. */
export const overtimeSecs = (r: GameRules, playoff: boolean) => (playoff ? quarterSecs(r) : Math.round((quarterSecs(r) * 2) / 3));
export const overtimeOf = (r: GameRules, playoff: boolean): OvertimeFormat => (playoff ? r.overtimePlayoffs : r.overtimeRegular);

/** The hard setting of the versus page: for one game the league's difficulty counts this many times. */
export const HARDER = 1.7;
export const harder = (r: GameRules): GameRules => ({ ...r, difficulty: r.difficulty * HARDER });

/** How much better or worse than its ratings a side plays, from the sliders. `mine` is the coach's own side, null when neither is. */
export function edge(r: GameRules, side: 0 | 1, mine: 0 | 1 | null, unit: "offense" | "defense", neutral = false): number {
  const own = mine === side;
  const base = unit === "offense" ? (own ? r.userOffense : r.cpuOffense) : (own ? r.userDefense : r.cpuDefense) * r.defense;
  const hard = mine !== null && !own ? 1 + (r.difficulty - 1) * 0.15 : 1;
  const home = side === 0 && !neutral ? 1 + (r.homeField - 1) * 0.04 : 1;
  return base * hard * home;
}
