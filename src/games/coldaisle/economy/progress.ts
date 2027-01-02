/** Research, the three resets, and time away. */
import { clamp, floorSafe, log10, sqrt } from "../sim/math";
import type { Effect, EraId, StatId } from "../types";
import { round3 } from "./curves";
import { ERA_IDS } from "./eras";

// ── Research points ──

export const RESEARCH_BASE = 0.06;
/** Points per second while the company runs, open tab or not. Smarter models bring more. */
export const researchPerS = (ii: number, mult = 1): number => RESEARCH_BASE * (1 + ii / 12) * mult;
/** Points for finishing a training run or a contract, in seconds of the usual flow. */
export const RESEARCH_BONUS_S = { training: 240, contract: 60, benchmark: 120 } as const;

export interface ResearchBudget {
  readonly era: EraId;
  readonly index: 0 | 1 | 2 | 3;
  readonly cost: number;
  readonly effects: readonly Effect[];
  readonly tag: "batching" | "attention" | "oneStep" | "quantize" | "distill" | "moe" | null;
}
/** II points that the four rows of an era bring together. 32 in all. */
export const RESEARCH_II: readonly number[] = [1, 1, 1, 1, 2, 3, 4, 5, 6, 8];
export const RESEARCH_COST: readonly number[] = [8, 30, 90, 250, 600, 1_400, 3_200, 7_000, 15_000, 30_000];
const SIDE: readonly StatId[] = ["serveSpeed", "trainSpeed", "dataRate", "demand"];
const TAGS: Readonly<Partial<Record<`${EraId}.${number}`, ResearchBudget["tag"]>>> = {
  "1.0": "batching", "4.0": "attention", "5.0": "quantize", "6.0": "distill", "7.0": "moe", "8.0": "oneStep",
};
/** Four rows an era. All give a quarter of the era's II; each also helps one stat by a tenth. Costs rise over the four. */
export const RESEARCH_BUDGET: readonly ResearchBudget[] = ERA_IDS.flatMap((era) =>
  ([0, 1, 2, 3] as const).map((index) => ({
    era,
    index,
    cost: round3(RESEARCH_COST[era - 1] * [0.6, 0.8, 1.1, 1.5][index]),
    effects: [
      { stat: "iiBonus", op: "add", value: RESEARCH_II[era - 1] / 4 },
      { stat: SIDE[index], op: "mul", value: 1.1 },
    ] as const,
    tag: TAGS[`${era}.${index}`] ?? null,
  })),
);

// ── Release: new model, keeps Weights ──

export const WEIGHTS_K = 2;
export const WEIGHTS_THRESHOLD = 1e12;
/** Weights that all tokens ever made are worth: floor(k x sqrt(lifetime tokens / threshold)). */
export const weightsFor = (lifetimeTokens: number): number => floorSafe(WEIGHTS_K * sqrt(lifetimeTokens / WEIGHTS_THRESHOLD));
/** gainMult: "weightsGain" effects. Only what is not banked yet is paid. */
export const weightsGain = (lifetimeTokens: number, banked: number, gainMult = 1): number => Math.max(0, floorSafe(weightsFor(lifetimeTokens) * gainMult) - banked);
/** A release has to bring at least a five-hundredth of what is banked: with full halls that is a quarter of an hour to an hour of work. */
export const RELEASE_STEP = 0.002;
export const canRelease = (gain: number, banked: number): boolean => gain >= Math.max(1, banked * RELEASE_STEP);
/** All output. Grows with the digits of the number, not with the number. */
export const weightsMult = (weights: number): number => {
  const d = log10(1 + weights);
  return 1 + 0.08 * d * d;
};
/** Every tenth release starts a new model family, and so does each relaunch and each paradigm. */
export const families = (releases: number, relaunches: number, paradigms: number): number =>
  releases + relaunches + paradigms === 0 ? 0 : 1 + Math.floor(releases / 10) + relaunches + paradigms;

// ── Relaunch: new company, keeps Patents ──

export const RELAUNCH_ERA: EraId = 7;
export const PATENT_THRESHOLD = 1e18;
/** Patents that all money ever earned is worth: 2 x eighth root of (money / threshold). */
export const patentsFor = (lifetimeMoney: number): number => floorSafe(2 * sqrt(sqrt(sqrt(lifetimeMoney / PATENT_THRESHOLD))));
export const patentsGain = (lifetimeMoney: number, banked: number): number => Math.max(0, patentsFor(lifetimeMoney) - banked);
/** At least 5, and half of what is banked. */
export const canRelaunch = (era: EraId, gain: number, banked: number): boolean => era >= RELAUNCH_ERA && gain >= Math.max(5, banked * 0.5);
export const patentsMult = (patents: number): number => 1 + 0.15 * sqrt(patents);

// ── Paradigm Shift: new architecture, keeps Insights and changes rules ──

export const PARADIGM_II = 140;
/** 1, and one more for every 5 II above the gate, up to 3 at once. */
export const insightsGain = (era: EraId, ii: number): number => (era < 10 || ii < PARADIGM_II ? 0 : Math.min(3, 1 + Math.floor((ii - PARADIGM_II) / 5)));
export const insightsMult = (insights: number): number => 1 + 0.5 * insights;
export interface ParadigmBudget {
  readonly name: string;
  readonly effects: readonly Effect[];
}
/** The rule each shift changes, in order. After the last one shifts bring Insights only. */
export const PARADIGMS: readonly ParadigmBudget[] = [
  { name: "Sparse thinking", effects: [{ stat: "trainSpeed", op: "mul", value: 2 }, { stat: "memory", op: "mul", value: 1.5 }] },
  { name: "Endless context", effects: [{ stat: "contextLength", op: "mul", value: 4 }, { stat: "demand", op: "mul", value: 2 }] },
  { name: "Cold compute", effects: [{ stat: "heat", op: "mul", value: 0.5 }, { stat: "clock", op: "mul", value: 1.2 }] },
  { name: "Learns while it works", effects: [{ stat: "dataRate", op: "mul", value: 3 }, { stat: "iiBonus", op: "add", value: 5 }] },
];

/** What each reset takes. Everything not named stays: tiles, features, research, hand-built servers, blueprints, trophies. */
export const RESET_TAKES = {
  release: ["money", "hardware", "fleet"],
  relaunch: ["money", "hardware", "fleet", "era", "plots", "campuses", "power", "cooling", "datasets", "model"],
  paradigm: ["money", "hardware", "fleet", "era", "plots", "campuses", "power", "cooling", "datasets", "model"],
} as const;
/** After a release the released model goes on answering. The new one starts with this many seconds of the old income. */
export const RELEASE_START_S = 5;
export const START_MONEY = 12;

// ── Time away ──

export const OFFLINE_CAP_H = 8;
export const offlineCapS = (extraHours: number): number => (OFFLINE_CAP_H + Math.max(0, extraHours)) * 3_600;
/** Income while away against income with the tab open. */
export const OFFLINE_RATE = 0.8;
export const paidOffline = (seconds: number, extraHours: number): number => clamp(seconds, 0, offlineCapS(extraHours));
