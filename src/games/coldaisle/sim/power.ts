/**
 * Power, cooling, PUE, room throttling and floor space from economy/facility.ts.
 */
import { PLOT_BY_ID } from "../data";
import { mulOf, type Fold } from "../economy/effects";
import {
  START_SPACE,
  brownout,
  coolingW,
  pue,
  roomThrottle,
  runningCost,
  supplyW,
} from "../economy/facility";
import type { GameState } from "../types";

export interface FacilityMetrics {
  supplyW: number;
  coolingW: number;
  heatW: number;
  drawW: number;
  pue: number;
  brownoutFactor: number;
  throttleFactor: number;
  powerFactor: number;
  runningCostShare: number;
  spaceCap: number;
}

export function totalSpace(state: GameState, effects: Fold): number {
  let space = START_SPACE;
  for (const plotId of state.plots) {
    const plot = PLOT_BY_ID.get(plotId);
    if (plot) space += plot.space;
  }
  return space * mulOf(effects, "space");
}

export function facilityMetrics(
  state: GameState,
  effects: Fold,
  rawWatts: number,
): FacilityMetrics {
  const heatW = rawWatts * mulOf(effects, "heat");
  const coolMult = mulOf(effects, "cooling");
  const cool = coolingW(state.cooling.units, coolMult);
  const p = pue(heatW, state.cooling.units, coolMult);
  const drawW = rawWatts * mulOf(effects, "power") * p;
  const supply = supplyW(state.power.sources, mulOf(effects, "powerSupply"));
  const brownoutFactor = brownout(drawW, supply);
  const throttleFactor = roomThrottle(heatW, cool);
  return {
    supplyW: supply,
    coolingW: cool,
    heatW,
    drawW,
    pue: p,
    brownoutFactor,
    throttleFactor,
    powerFactor: brownoutFactor * throttleFactor,
    runningCostShare: runningCost(p, mulOf(effects, "tokenCost")),
    spaceCap: totalSpace(state, effects),
  };
}
