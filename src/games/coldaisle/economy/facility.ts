/** Power, cooling, plots and campuses. */
import { clamp, costOf, powInt } from "../sim/math";
import type { BodyId, ContinentId, CoolingKind, EraId, FeatureId, PowerKind } from "../types";
import { firstRank, rowCost } from "./eras";
import { UNIT_GROWTH } from "./hardware";

export interface PlantBudget {
  readonly era: EraId;
  readonly feature: FeatureId | null;
  readonly baseCost: number;
  /** Power made, or heat removed, in W by one unit. */
  readonly watts: number;
}
const share = (era: EraId, of: number): number => rowCost(firstRank(era)) * of;

/** A battery makes nothing; its watts are what it can give in an outage. */
export const POWER: Readonly<Record<PowerKind, PlantBudget>> = {
  circuit: { era: 1, feature: null, baseCost: 25, watts: 2_000 },
  substation: { era: 3, feature: null, baseCost: share(3, 0.5), watts: 250_000 },
  battery: { era: 4, feature: "batteryBackup", baseCost: share(4, 0.3), watts: 500_000 },
  solar: { era: 5, feature: "solarFields", baseCost: share(5, 0.8), watts: 4_000_000 },
  wind: { era: 6, feature: null, baseCost: share(6, 0.9), watts: 60_000_000 },
  fossil: { era: 6, feature: null, baseCost: share(6, 0.6), watts: 60_000_000 },
  reactor: { era: 8, feature: "reactors", baseCost: share(8, 1.5), watts: 4_000_000_000 },
  orbital: { era: 10, feature: "orbitLaunch", baseCost: share(10, 0.6), watts: 200_000_000_000 },
};
/** Seconds one battery carries its watts. */
export const BATTERY_S = 600;

/** overhead: extra power per W of heat removed this way. */
export const COOLING: Readonly<Record<CoolingKind, PlantBudget & { readonly overhead: number }>> = {
  fan: { era: 1, feature: null, baseCost: 12, watts: 1_500, overhead: 0.5 },
  containment: { era: 3, feature: "containment", baseCost: share(3, 0.4), watts: 150_000, overhead: 0.25 },
  coolantLoop: { era: 5, feature: "liquidLoops", baseCost: share(5, 0.4), watts: 3_000_000, overhead: 0.12 },
  heatReuse: { era: 7, feature: "heatReuse", baseCost: share(7, 0.6), watts: 80_000_000, overhead: 0.01 },
  immersion: { era: 8, feature: "immersion", baseCost: share(8, 0.4), watts: 2_500_000_000, overhead: 0.04 },
  radiator: { era: 10, feature: "orbitLaunch", baseCost: share(10, 0.3), watts: 120_000_000_000, overhead: 0.02 },
};
export const plantCost = (b: PlantBudget, owned: number, count: number, costMult = 1): number => costOf(b.baseCost * costMult, UNIT_GROWTH, owned, count);

const kinds = <K extends string>(r: Readonly<Record<K, unknown>>): K[] => Object.keys(r) as K[];
export const POWER_KINDS = kinds(POWER);
export const COOLING_KINDS = kinds(COOLING);
/** What the room gives before anything is built, W. */
export const FREE_POWER_W = 600;
export const FREE_COOLING_W = 500;

export function supplyW(units: Readonly<Partial<Record<PowerKind, number>>>, mult = 1): number {
  let w = 0;
  for (const k of POWER_KINDS) if (k !== "battery") w += (units[k] ?? 0) * POWER[k].watts;
  return FREE_POWER_W + w * mult;
}
export function coolingW(units: Readonly<Partial<Record<CoolingKind, number>>>, mult = 1): number {
  let w = 0;
  for (const k of COOLING_KINDS) w += (units[k] ?? 0) * COOLING[k].watts;
  return FREE_COOLING_W + w * mult;
}

/** Cables and transformers. */
export const LOSS = 0.01;
/** Thriftiest first: the plant that costs the least power takes the heat first. */
const THRIFTY = [...COOLING_KINDS].sort((a, b) => COOLING[a].overhead - COOLING[b].overhead);
/** PUE: all power drawn against what the machines use. 1.0 is perfect. */
export function pue(heatW: number, units: Readonly<Partial<Record<CoolingKind, number>>>, mult = 1): number {
  if (heatW <= 0) return 1 + LOSS;
  let left = Math.max(0, heatW - FREE_COOLING_W);
  let extra = 0;
  for (const k of THRIFTY) {
    const takes = Math.min(left, (units[k] ?? 0) * COOLING[k].watts * mult);
    extra += takes * COOLING[k].overhead;
    left -= takes;
  }
  return 1 + LOSS + (extra + left * COOLING.fan.overhead) / heatW;
}
/** Share of the revenue that power and upkeep eat, for a PUE. */
export const RUNNING_COST = 0.1;
export const runningCost = (p: number, costMult = 1): number => clamp(RUNNING_COST * p * costMult, 0, 0.5);

/** Speed left when the room is short of power or cooling. A little over is a warning, not a stop. */
export const brownout = (drawW: number, supply: number): number => (drawW <= supply ? 1 : clamp(supply / drawW, 0, 1));
export const roomThrottle = (heatW: number, cooling: number): number => (heatW <= cooling ? 1 : clamp(1 - 1.5 * (heatW / cooling - 1), 0.25, 1));

// ── Space ──

export const START_SPACE = 24;
/** Plots that go on sale in each era; 80 in all. */
export const PLOTS_PER_ERA: readonly number[] = [3, 4, 5, 6, 8, 10, 10, 10, 12, 12];
/** Floor spaces of one plot, by era. */
export const PLOT_SPACE: readonly number[] = [24, 30, 60, 150, 350, 900, 3_000, 10_000, 35_000, 250_000];
/** First price against the era's first bulk type, and growth from plot to plot inside the era. */
export const PLOT_PRICE_SHARE = 1.5;
export const PLOT_GROWTH = 1.9;

export interface CampusBudget {
  readonly era: EraId;
  readonly body: BodyId;
  readonly continent: ContinentId | null;
  readonly price: number;
}
/** In the order they open. The first is home. */
export const CAMPUS_BUDGET: readonly CampusBudget[] = [
  { era: 1, body: "earth", continent: "northAmerica", price: 0 },
  { era: 6, body: "earth", continent: "europe", price: share(6, 3) },
  { era: 7, body: "earth", continent: "asia", price: share(7, 3) },
  { era: 7, body: "earth", continent: "southAmerica", price: share(7, 30) },
  { era: 8, body: "earth", continent: "africa", price: share(8, 3) },
  { era: 8, body: "earth", continent: "oceania", price: share(8, 30) },
  { era: 9, body: "earth", continent: "antarctica", price: share(9, 3) },
  { era: 10, body: "orbit", continent: null, price: share(10, 3) },
  { era: 10, body: "moon", continent: null, price: share(10, 40) },
  { era: 10, body: "sun", continent: null, price: share(10, 500) },
];
export interface PlotBudget {
  readonly era: EraId;
  readonly price: number;
  readonly space: number;
  /** Index into CAMPUS_BUDGET. */
  readonly campus: number;
}
const plotsOf = (era: EraId): PlotBudget[] => {
  const here = CAMPUS_BUDGET.map((c, i) => ({ c, i })).filter(({ c }) => c.era === era).map(({ i }) => i);
  const count = PLOTS_PER_ERA[era - 1];
  // Eras that open campuses put their plots there, in even runs; the others go on at home, the World Grid on the last continent.
  return Array.from({ length: count }, (_, n) => ({
    era,
    price: rowCost(firstRank(era)) * PLOT_PRICE_SHARE * powInt(PLOT_GROWTH, n),
    space: PLOT_SPACE[era - 1],
    campus: here.length ? here[Math.floor((n * here.length) / count)] : 0,
  }));
};
/** All 80 in the order a player meets them. */
export const PLOT_BUDGET: readonly PlotBudget[] = ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const).flatMap(plotsOf);
