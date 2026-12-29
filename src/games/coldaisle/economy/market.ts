/** Customers: price, demand, queue, surges, contracts and trust. */
import { clamp, sqrt } from "../sim/math";
import type { EraId } from "../types";
import { round3 } from "./curves";
import { DOLLARS_PER_TF_S, ERA_IDS, GATE_II, GATE_TF, TOKENS_PER_REQUEST, demandTF, tokensPerTF } from "./eras";

// ── Price ──

/** The asking price may be this far from the reference, down and up. */
export const PRICE_MIN = 0.5;
export const PRICE_MAX = 2;
/** Customers at a price, against the reference: double the price, a quarter of the customers. */
export const priceDemand = (price: number): number => {
  const p = clamp(price, PRICE_MIN, PRICE_MAX);
  return 1 / (p * p);
};
/** The price that sells all of `supply` when `demand` wait at the reference price. */
export const bestPrice = (supply: number, demand: number): number => clamp(sqrt(demand / Math.max(1e-300, supply)), PRICE_MIN, PRICE_MAX);

export interface Sales {
  /** Compute sold, TF. */
  readonly soldTF: number;
  readonly dollarsPerS: number;
  readonly tokensPerS: number;
  readonly requestsPerS: number;
  /** Compute's worth of customers that found no room, TF. */
  readonly turnedAwayTF: number;
}
/** supply and demand in TF, demand at the reference price. priceMult: the "tokenPrice" effects. */
export function sell(supplyTF: number, demand: number, price: number, era: EraId, priceMult = 1): Sales {
  const p = clamp(price, PRICE_MIN, PRICE_MAX);
  const wanted = demand * priceDemand(p);
  const soldTF = Math.min(supplyTF, wanted);
  const tokensPerS = soldTF * tokensPerTF(era);
  return {
    soldTF,
    dollarsPerS: soldTF * p * DOLLARS_PER_TF_S * priceMult,
    tokensPerS,
    requestsPerS: tokensPerS / TOKENS_PER_REQUEST[era - 1],
    turnedAwayTF: Math.max(0, wanted - soldTF),
  };
}

// ── Queue ──

/** Seconds of full work that may wait before people are turned away. */
export const QUEUE_S = 20;
/** Wait in seconds. Above PATIENCE_S people leave and trust falls. */
export const queueWait = (queued: number, servedPerS: number): number => queued / Math.max(1e-300, servedPerS);
export const PATIENCE_S = 12;

// ── Trust ──

/** Trust that customers of each era expect, 0..100. */
export const TRUST_WANTED: readonly number[] = [5, 12, 20, 30, 40, 50, 60, 70, 78, 86];
export const START_TRUST = 10;
/** Demand left when trust is short, never nothing; more than enough brings a little. */
export const trustDemand = (score: number, era: EraId): number => {
  const x = clamp(score / TRUST_WANTED[era - 1], 0.25, 1.25);
  return x * x;
};
/** Each move closes this share of the distance to 100, or takes this many points. */
export const TRUST_MOVES = { contract: 0.012, enterprise: 0.025, safetyTest: 0.09, honestHour: 0.01, brokenContract: -4, leak: -15, misleading: -0.15, turnedAwayMinute: -0.02, incident: -1 } as const;
export const moveTrust = (score: number, by: number): number => clamp(by >= 0 ? score + (100 - score) * by : score + by, 0, 100);
/** Customers forget: trust sinks a point in four hours, but never below what a new company starts with. */
export const TRUST_FADE_PER_S = 0.25 / 3_600;
export const trustFades = (score: number, seconds: number): number => (score <= START_TRUST ? score : Math.max(START_TRUST, score - TRUST_FADE_PER_S * seconds));
/** A safety test takes all training compute for this share of the last run's need. */
export const SAFETY_TEST_SHARE = 0.06;

// ── Surges and forecasts, only while somebody plays ──

export const SURGE = { everyS: [300, 720], lastsS: 40, demand: 3, perfectBonusS: 45 } as const;
/** A good forecast pays this many seconds of income, a bad one costs nothing but the chance. */
export const FORECAST = { everyS: 900, options: 3, winS: 90 } as const;
/** One prompt served by hand: a dollar at first, later this many seconds of income. */
export const handServe = (dollarsPerS: number): number => Math.max(1, dollarsPerS * 0.5);
/** One letter guessed by hand in the first era. */
export const PREDICT_DOLLARS = 0.5;

// ── Contracts ──

/** A contract is sold compute at a better price. It takes this share of the machines while it runs. */
export const CONTRACT_COMPUTE_SHARE = 0.3;
export const CONTRACT = {
  normal: { payMultiple: 2.2, workS: [180, 480], slack: 2.5, offers: 3 },
  enterprise: { payMultiple: 3.5, workS: [600, 1_800], slack: 2, offers: 1 },
} as const;
/** Requests of a contract that keeps `computeTF` x the contract share busy for workS. The market sizes offers to what the company can serve. */
export const contractRequests = (computeTF: number, workS: number, era: EraId): number =>
  Math.max(1, Math.floor((computeTF * CONTRACT_COMPUTE_SHARE * workS * tokensPerTF(era)) / TOKENS_PER_REQUEST[era - 1]));
export const contractPay = (requests: number, era: EraId, enterprise: boolean, payMult = 1): number =>
  ((requests * TOKENS_PER_REQUEST[era - 1]) / tokensPerTF(era)) * DOLLARS_PER_TF_S * CONTRACT[enterprise ? "enterprise" : "normal"].payMultiple * payMult;

export interface ContractBudget {
  readonly era: EraId;
  readonly enterprise: boolean;
  readonly ii: readonly [number, number];
  readonly requests: readonly [number, number];
  readonly pay: readonly [number, number];
  readonly deadlineS: readonly [number, number];
  /** Trust it brings, as a share of the distance to 100. */
  readonly trust: number;
  /** Highest skill level a contract of the era may ask for. */
  readonly skillLevel: number;
}
const contractRow = (era: EraId, enterprise: boolean): ContractBudget => {
  const c = CONTRACT[enterprise ? "enterprise" : "normal"];
  const lo = GATE_TF[era - 1];
  const hi = era < 10 ? GATE_TF[era] : demandTF(155);
  const requests = [contractRequests(lo, c.workS[0], era), contractRequests(hi, c.workS[1], era)] as const;
  return {
    era,
    enterprise,
    ii: [Math.floor(GATE_II[era - 1] * 0.95), era < 10 ? Math.floor(GATE_II[era] * 0.95) : 155],
    requests: [round3(requests[0]), round3(requests[1])],
    pay: [round3(contractPay(requests[0], era, enterprise)), round3(contractPay(requests[1], era, enterprise))],
    deadlineS: [c.workS[0] * c.slack, c.workS[1] * c.slack],
    trust: enterprise ? TRUST_MOVES.enterprise : TRUST_MOVES.contract,
    skillLevel: clamp(era - 2, 0, 5),
  };
};
/** Two rows an era; enterprise from era 5, where its feature goes on sale. */
export const CONTRACT_BUDGET: readonly ContractBudget[] = ERA_IDS.flatMap((e) => (e < 5 ? [contractRow(e, false)] : [contractRow(e, false), contractRow(e, true)]));

/** Best II of the other labs: a little ahead at the start of an era, behind at its end. */
export const rivalII = (era: EraId): number => (era < 10 ? GATE_II[era - 1] * 0.7 + GATE_II[era] * 0.3 : 150);
