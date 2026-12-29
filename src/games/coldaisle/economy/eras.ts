/**
 * The anchors of the whole economy, one row per era. Everything else is a curve through these ten points.
 * All of it is invented for play. Tuned with economy/player.ts: see docs/datacentre/economy.md.
 */
import { log10, powInt } from "../sim/math";
import type { EraId, FeatureId, StepId } from "../types";
import { logCurve, logCurveInverse, round3 } from "./curves";

export const ERA_IDS: readonly EraId[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Model size and II that open each era (the design's table). */
export const GATE_PM: readonly number[] = [0.001, 1, 100, 1_000, 10_000, 70_000, 400_000, 2_000_000, 20_000_000, 100_000_000];
export const GATE_II: readonly number[] = [0, 3, 15, 28, 40, 55, 70, 90, 110, 140];

// ── Money and compute ──

export const HARDWARE_ROWS = 40;
export const ROWS_PER_ERA = 4;
export const FIRST_ROW_COST = 15;
/** Each type costs this many times the one before. */
export const ROW_COST_STEP = 8;
/** Seconds one unit of the first type needs to earn its own price at the reference price, before any bonus. */
export const FIRST_PAYBACK_S = 120;
export const PAYBACK_STEP = 1.36;

/** What one TF earns in a second at the reference price. The same in all eras: tokens get cheaper as fast as they get easier to make. */
export const DOLLARS_PER_TF_S = 0.1;

/** rank 1..40. */
export const rowCost = (rank: number): number => FIRST_ROW_COST * powInt(ROW_COST_STEP, rank - 1);
export const rowPaybackS = (rank: number): number => FIRST_PAYBACK_S * powInt(PAYBACK_STEP, rank - 1);
export const rowCompute = (rank: number): number => rowCost(rank) / rowPaybackS(rank) / DOLLARS_PER_TF_S;
export const firstRank = (era: EraId): number => (era - 1) * ROWS_PER_ERA + 1;
export const eraOfRank = (rank: number): EraId => ERA_IDS[Math.min(9, Math.floor((rank - 1) / ROWS_PER_ERA))];

/** Reference price of one token, in dollars, and tokens from one TF-second. Their product is DOLLARS_PER_TF_S. */
export const TOKEN_PRICE: readonly number[] = [0.1, 0.028, 0.0078, 0.0022, 6e-4, 1.7e-4, 4.6e-5, 1.3e-5, 3.6e-6, 1e-6];
export const tokenPrice = (era: EraId): number => TOKEN_PRICE[era - 1];
export const tokensPerTF = (era: EraId): number => DOLLARS_PER_TF_S / tokenPrice(era);
/** Tokens in one request: a letter guess at first, a day of an agent's work at the end. */
export const TOKENS_PER_REQUEST: readonly number[] = [10, 20, 60, 200, 400, 800, 3_000, 10_000, 30_000, 100_000];

/** How many times the era's first row (one unit, no bonus) a company runs when it stands at the gate of the era. */
export const GATE_MULTIPLE: readonly number[] = [60, 5, 12, 20, 150, 500, 1_500, 4_000, 10_000, 25_000];
/** Compute that customers fill at each gate, TF. */
export const GATE_TF: readonly number[] = ERA_IDS.map((e) => round3(rowCompute(firstRank(e)) * GATE_MULTIPLE[e - 1]));

/** Past the last gate: the end of the road, so that the last era does not grow as steeply as the ones before. */
const CURVE_II = [...GATE_II, 170];
const CURVE_TF = [...GATE_TF, GATE_TF[9] * 30];
/** Compute the customers of a model with this II would fill at the reference price, TF. */
export const demandTF = (ii: number): number => logCurve(CURVE_II, CURVE_TF, Math.max(0, ii));
/** The II whose customers would fill this much compute. */
export const iiToSell = (tf: number): number => Math.max(0, logCurveInverse(CURVE_II, CURVE_TF, tf));

// ── Model size ──

/** What the last era grows toward: a model of 1.5 quadrillion parameters. */
export const LAST_PM = 1_500_000_000;
export const LAST_DATA_TB = 4_000_000;
const CURVE_LOG_PM = [...GATE_PM, LAST_PM].map((p) => log10(p));
/** Compute, training bonuses included, that the simulated company has when it trains the opening model of each era; again times the era's first row. */
export const GATE_BUILT: readonly number[] = [1, 3, 6, 12, 300, 4_000, 10_000, 500_000, 5_000_000, 100_000_000];
/** Seconds that training takes with half of it. */
export const GATE_TRAIN_S: readonly number[] = [60, 100, 600, 2_400, 7_200, 25_000, 50_000, 70_000, 100_000, 130_000];
export const TRAIN_SHARE = 0.5;
const GATE_NEED_TF = ERA_IDS.map((e) => rowCompute(firstRank(e)) * GATE_BUILT[e - 1] * TRAIN_SHARE * GATE_TRAIN_S[e - 1]);
const CURVE_NEED_TF = [...GATE_NEED_TF, GATE_NEED_TF[9] * 4];
/** TF-seconds to train a model of this size to its best point. */
export const trainNeedTF = (pM: number): number => logCurve(CURVE_LOG_PM, CURVE_NEED_TF, log10(pM));

/** Clean text a model of this size can learn from, TB. */
export const GATE_DATA_TB: readonly number[] = [1e-6, 2e-4, 0.01, 0.2, 3, 30, 300, 3_000, 40_000, 500_000];
const CURVE_DATA_TB = [...GATE_DATA_TB, LAST_DATA_TB];
export const dataNeedTB = (pM: number): number => logCurve(CURVE_LOG_PM, CURVE_DATA_TB, log10(pM));

// ── What a site must carry by the end of each era ──

export const ERA_NAMES: readonly string[] = [
  "Desk", "Garage", "Server Closet", "Server Room", "Cage", "Data Hall", "Liquid Campus", "Power Plant", "World Grid", "Orbit and beyond",
];

/** First era in which each step can run by itself, null for never (the design's table). */
export const STEP_AUTOMATION: Readonly<Record<StepId, EraId | null>> = {
  market: 6, design: 8, gather: 4, clean: 4, buy: 3, assemble: 3, rack: 5, power: 6, train: 7, evaluate: 5, tune: 8, compress: 7,
  serve: 2, operate: 9, reinvest: null,
};
/** First era in which each step is played by hand. Only 5, 6, 9, 13 and 15 in the first. */
export const STEP_OPENS: Readonly<Record<StepId, EraId>> = {
  buy: 1, assemble: 1, train: 1, serve: 1, reinvest: 1, gather: 2, clean: 2, market: 2, power: 2, design: 2, rack: 3, evaluate: 3,
  tune: 4, compress: 5, operate: 3,
};

/** Features without a group tile open by themselves on reaching the era. */
export const FEATURES_BY_ERA: Readonly<Partial<Record<FeatureId, EraId>>> = { webSearch: 7, videoGeneration: 6, robotics: 9 };

/** Whether the model on the floor opens the era. */
export const gateOpen = (era: EraId, pM: number, ii: number): boolean => pM >= GATE_PM[era - 1] && ii >= GATE_II[era - 1];
