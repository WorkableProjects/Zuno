/** The model: Intelligence Index, data, training, compression, tuning, skills. */
import { clamp, log10, mix, sqrt } from "../sim/math";
import type { EraId, Precision, SkillId, SkillLevel, TuningAxis } from "../types";
import { pow10, round3 } from "./curves";
import { GATE_DATA_TB, GATE_II, GATE_PM, LAST_DATA_TB, dataNeedTB, trainNeedTF } from "./eras";

// ── Intelligence Index ──

/** II = 10 x log10(1 + pM) x data quality (0.5 to 1.5) x training progress (0 to 1) + research points. */
export const intelligence = (pM: number, dataQuality: number, progress: number, research: number): number =>
  10 * log10(1 + Math.max(0, pM)) * clamp(dataQuality, 0.5, 1.5) * clamp(progress, 0, 1) + research;
export const iiParts = (pM: number, dataQuality: number, progress: number, research: number) => ({
  size: 10 * log10(1 + Math.max(0, pM)), quality: clamp(dataQuality, 0.5, 1.5), progress: clamp(progress, 0, 1), research,
});

// ── Data ──

/** Raw quality (share that is clean), price in seconds of income for a gate's worth, and speed against the crawler. */
export const DATA_SOURCES = {
  crawl: { quality: 0.5, incomeS: 0, speed: 1, licensed: false },
  license: { quality: 0.85, incomeS: 240, speed: 2, licensed: true },
  buy: { quality: 0.7, incomeS: 120, speed: 3, licensed: false },
  make: { quality: 0.8, incomeS: 0, speed: 0.7, licensed: true },
  users: { quality: 0.6, incomeS: 0, speed: 0.4, licensed: false },
} as const;
/** Seconds in which the crawler brings what the next era's opening model needs, by era. */
export const GATHER_S: readonly number[] = [90, 240, 600, 1_500, 6_000, 14_000, 24_000, 36_000, 50_000, 60_000];
export const gatherRate = (era: EraId, source: keyof typeof DATA_SOURCES = "crawl", mult = 1): number =>
  ((era < 10 ? GATE_DATA_TB[era] : LAST_DATA_TB) / GATHER_S[era - 1]) * DATA_SOURCES[source].speed * mult;
/** After a relaunch: data that was held before comes back this many times faster, because the sources are known. */
export const REGATHER = 20;
/** Seconds to clean, for data that took `gatherS` to crawl. The last bit of dirt takes the longest: from 0.5 to 0.9 costs 0.9, to 0.99 costs 9.4. */
export const cleanSeconds = (gatherS: number, from: number, to: number): number => {
  const hard = (q: number): number => 0.1 / (1.01 - clamp(q, 0, 1));
  return to <= from ? 0 : gatherS * (hard(to) - hard(from)) * 1.25;
};
/** 0.5 to 1.5: how clean it is, and whether there is enough of it. */
export const dataQuality = (clean: number, haveTB: number, pM: number): number =>
  clamp((0.5 + clamp(clean, 0, 1)) * clamp(sqrt(haveTB / dataNeedTB(pM)), 0.3, 1), 0.5, 1.5);

// ── Training ──

/** The best moment lies this far either side of the full need; the run's seed decides. */
export const BEST_STOP_SPREAD = 0.12;
/** roll 0..1. */
export const bestStop = (roll: number): number => 1 - BEST_STOP_SPREAD + 2 * BEST_STOP_SPREAD * clamp(roll, 0, 1);
/**
 * done: TF-seconds spent against needed; best: the run's own best stop.
 * Fast at first, flat near the best moment, and past it the model learns the test by heart and gets worse.
 */
export function progressAt(done: number, best = 1): number {
  const x = Math.max(0, done) / best;
  if (x <= 1) return 1 - (1 - x) * (1 - x);
  return Math.max(0.6, 1 - (x - 1) * (x - 1));
}
/** Stopping within this much of the best moment counts as the best moment. */
export const BEST_STOP_WINDOW = 0.03;
export const OVERFIT_FROM = 1.25;
/** What the player sees fall. The score on known text goes on falling after the best stop, the one on new text rises. */
export const trainLoss = (done: number): number => 0.4 + 3.6 / (1 + 7 * Math.max(0, done));
export const testLoss = (done: number, best = 1): number => {
  const x = Math.max(0, done) / best;
  return x <= 1 ? trainLoss(done) + 0.05 : trainLoss(best) + 0.05 + 1.5 * (x - 1) * (x - 1);
};
/** Seconds to the full need. */
export const trainSeconds = (pM: number, computeTF: number, share: number, mult = 1): number =>
  trainNeedTF(pM) / Math.max(1e-9, computeTF * clamp(share, 0, 1) * mult);
/** A crash costs the work since the last checkpoint. One is written by itself at this spacing. */
export const AUTO_CHECKPOINT_SHARE = 0.25;

// ── Compression ──

export const PRECISION: Readonly<Record<Precision, { readonly speed: number; readonly keepsII: number }>> = {
  16: { speed: 1, keepsII: 1 },
  8: { speed: 1.5, keepsII: 0.99 },
  4: { speed: 2.1, keepsII: 0.95 },
  2: { speed: 2.8, keepsII: 0.86 },
};
/** Speed skill level IV or more halves a model with nothing lost. */
export const quantizeKeeps = (p: Precision, speedLevel: SkillLevel): number => (p === 8 && speedLevel >= 4 ? 1 : PRECISION[p].keepsII);
/** A small model taught by a large one keeps this share of the gap in II between them. */
export const DISTILL_KEEPS = 0.5;
export const distilledII = (ownII: number, teacherII: number): number => (teacherII > ownII ? mix(ownII, teacherII, DISTILL_KEEPS) : ownII);
/** Answers per TF against a tiny model: big models are slower. */
export const sizeSpeed = (pM: number, precision: Precision = 16): number => PRECISION[precision].speed / (1 + 0.1 * log10(1 + Math.max(0, pM)));

// ── Tuning: every axis helps one thing and costs another ──

export interface TuningEffect {
  /** Multipliers. */
  readonly demand: number;
  readonly speed: number;
  /** Chance that an answer misleads, 0..1. */
  readonly misleading: number;
  /** Trust per hour. */
  readonly trust: number;
}
export function tuningEffect(t: Readonly<Record<TuningAxis, number>>): TuningEffect {
  const h = clamp(t.helpfulness, 0, 1);
  const o = clamp(t.honesty, 0, 1);
  const c = clamp(t.caution, 0, 1);
  const w = clamp(t.warmth, 0, 1);
  return {
    demand: (0.9 + 0.25 * h) * (1.05 - 0.1 * o) * (1.1 - 0.2 * c) * (0.95 + 0.1 * w),
    speed: 1.05 - 0.1 * w,
    misleading: clamp(0.08 + 0.06 * h - 0.09 * o - 0.05 * c, 0, 1),
    trust: 1.5 * o + 1 * c - 1 * h,
  };
}

// ── Skills ──

/** Era in which each skill can first be trained. */
export const SKILL_ERA: Readonly<Record<SkillId, EraId>> = {
  chat: 3, translation: 4, code: 4, files: 4, safety: 4, speed: 5, vision: 5, imageGen: 5, voice: 6, audio: 6, video: 6, music: 6,
  math: 5, reasoning: 7, webSearch: 7, memory: 7, science: 8, tools: 7, computerUse: 8, agents: 8, robotics: 9, worldModels: 9,
};
export const SKILL_IDS = Object.keys(SKILL_ERA) as SkillId[];
/** II above the gate of the skill's era, for levels I to V. */
export const SKILL_II_STEPS: readonly number[] = [0, 9, 19, 30, 42];
export const SKILL_II_MAX = 150;
export interface SkillBudget {
  readonly ii: number;
  readonly dataTB: number;
  /** TF-seconds. */
  readonly compute: number;
}
/** level 1..5. A level costs a share of the training of a full model with that II. */
export function skillNeed(skill: SkillId, level: number): SkillBudget {
  const ii = Math.min(SKILL_II_MAX, GATE_II[SKILL_ERA[skill] - 1] + SKILL_II_STEPS[level - 1]);
  const pM = sizeForII(ii);
  return { ii, dataTB: round3(dataNeedTB(pM) * 0.04 * level), compute: round3(trainNeedTF(pM) * 0.08 * level) };
}
const GATE_LOG = GATE_PM.map((p) => log10(p));
/** Straight between the gates: the size a well-run company has at this II. */
export function sizeForII(ii: number): number {
  let i = 0;
  while (i < GATE_II.length - 2 && ii >= GATE_II[i + 1]) i++;
  const from = GATE_LOG[i];
  const to = GATE_LOG[i + 1];
  return pow10(from + ((to - from) * (ii - GATE_II[i])) / (GATE_II[i + 1] - GATE_II[i]));
}
/** More customers for each level of any skill. */
export const SKILL_DEMAND = 0.02;
export const skillDemand = (levels: number): number => 1 + SKILL_DEMAND * levels;
/** Tokens the model can read at once, for the Memory skill and the "contextLength" effects. */
export const contextTokens = (era: EraId, memoryLevel: SkillLevel, mult = 1): number =>
  Math.floor([16, 64, 256, 2_048, 8_192, 16_384, 32_768, 65_536, 131_072, 262_144][era - 1] * [1, 1.5, 2, 3, 5, 8][memoryLevel] * mult);
/** Helpers one job can use, for the Agents skill. */
export const AGENTS_BY_LEVEL: readonly number[] = [0, 2, 8, 25, 60, 120];
