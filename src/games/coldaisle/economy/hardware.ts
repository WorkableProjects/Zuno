/** The 40 bulk types: price, milestones and what one unit adds to each limit. */
import { cap, costOf, maxAffordable, powInt } from "../sim/math";
import type { EraId, HardwareDef } from "../types";
import { power, round3 } from "./curves";
import { GATE_DATA_TB, GATE_PM, HARDWARE_ROWS, LAST_DATA_TB, LAST_PM, eraOfRank, rowCompute, rowCost } from "./eras";
import { SYNC_S, trainGB } from "./size";

export const UNIT_GROWTH = 1.15;
export const MILESTONES: readonly number[] = [25, 50, 100, 150, 200, 300];

/** Doublings from the number owned. */
export function milestoneMult(owned: number): number {
  let n = 0;
  while (n < MILESTONES.length && owned >= MILESTONES[n]) n++;
  return powInt(2, n);
}
/** Units to the next doubling, null past the last. */
export const toNextDouble = (owned: number): number | null => {
  const next = MILESTONES.find((m) => m > owned);
  return next === undefined ? null : next - owned;
};
/** Everything doubles once on reaching each new era. */
export const eraMult = (era: EraId): number => powInt(2, era - 1);

/** costMult: the product of "hardwareCost" effects. */
export const hardwareCost = (rank: number, owned: number, count: number, costMult = 1): number =>
  costOf(rowCost(rank) * costMult, UNIT_GROWTH, owned, count);
export const hardwareAffordable = (rank: number, owned: number, money: number, costMult = 1): number =>
  maxAffordable(rowCost(rank) * costMult, UNIT_GROWTH, owned, money, 10_000);
/** Compute of all units of a type, TF, before company-wide bonuses. */
export const hardwareCompute = (rank: number, owned: number): number => cap(rowCompute(rank) * owned * milestoneMult(owned));

export const HARDWARE_ROLES = ["allround", "storage", "network", "accelerator"] as const;
export type HardwareRole = (typeof HARDWARE_ROLES)[number];
/** How much of each side stat a role brings, against the all-round type. */
export const ROLE_MIX: Readonly<Record<HardwareRole, { memory: number; storage: number; bandwidth: number; watts: number; space: number }>> = {
  allround: { memory: 1, storage: 1, bandwidth: 1, watts: 1, space: 1 },
  storage: { memory: 0.5, storage: 6, bandwidth: 1, watts: 0.6, space: 1 },
  network: { memory: 0.5, storage: 0.5, bandwidth: 6, watts: 0.7, space: 1 },
  accelerator: { memory: 5, storage: 0.5, bandwidth: 1.5, watts: 1.6, space: 2 },
};
/** How many all-round units would hold the opening model of the next era. */
const UNITS_TO_NEXT_GATE = 70;
const FIRST_WATTS = 30;
const WATTS_STEP = 1.7;
/** Floor spaces of one all-round unit, by era. */
export const UNIT_SPACE: readonly number[] = [1, 1, 2, 5, 14, 40, 130, 450, 1_600, 9_000];

export type HardwareBudget = Omit<HardwareDef, "id" | "name" | "flavour"> & { readonly role: HardwareRole };
const budget = (rank: number): HardwareBudget => {
  const era = eraOfRank(rank);
  const role = HARDWARE_ROLES[(rank - 1) % 4];
  const mix = ROLE_MIX[role];
  const pM = era < 10 ? GATE_PM[era] : LAST_PM;
  const tb = era < 10 ? GATE_DATA_TB[era] : LAST_DATA_TB;
  const memory = trainGB(pM) / UNITS_TO_NEXT_GATE;
  return {
    era,
    rank,
    role,
    baseCost: rowCost(rank),
    compute: round3(rowCompute(rank)),
    watts: round3(FIRST_WATTS * power(WATTS_STEP, rank - 1) * mix.watts),
    memoryGB: round3(memory * mix.memory),
    storageTB: round3((tb / UNITS_TO_NEXT_GATE) * 1.3 * mix.storage),
    bandwidth: round3((memory / SYNC_S) * mix.bandwidth),
    space: UNIT_SPACE[era - 1] * mix.space,
  };
};
/** Rank 1..40 in order. The data task adds id, name and flavour to each and changes nothing else. */
export const HARDWARE_BUDGET: readonly HardwareBudget[] = Array.from({ length: HARDWARE_ROWS }, (_, i) => budget(i + 1));
export const hardwareOfEra = (era: EraId): readonly HardwareBudget[] => HARDWARE_BUDGET.filter((h) => h.era === era);
