import type { GameState } from "../types";
import { computeLimits } from "./limits";
import { currentII } from "./model";
import { facilityMetrics } from "./power";
import { allServersTotals } from "./servers";
import { servingMetrics } from "./serving";
import { computeEffects } from "./effects";
import { hardwareTotals } from "./fleet";
import { iiToSell } from "../economy/eras";
import { totalDataTB } from "./data";

/** One consistent set of live company metrics for simulation and presentation. */
export function companyNow(state: GameState) {
  const effects = computeEffects(state);
  const servers = allServersTotals(state);
  const hardware = hardwareTotals(state);
  const raw = {
    computeTF: servers.computeTF + hardware.computeTF,
    trainTF: servers.trainTF + hardware.computeTF,
    memoryGB: servers.memoryGB + hardware.memoryGB,
    storageTB: servers.storageTB + hardware.storageTB,
    bandwidth: servers.bandwidth + hardware.bandwidth,
    watts: servers.watts + hardware.watts,
    space: servers.space + hardware.space,
  };
  const facility = facilityMetrics(state, effects, raw.watts);
  const computeTF = raw.computeTF * facility.powerFactor;
  const trainTF = raw.trainTF * facility.powerFactor;
  const ii = currentII(state, effects);
  const serving = servingMetrics(state, effects, computeTF, raw.bandwidth, ii, facility.runningCostShare);
  const limits = computeLimits(state, {
    ii,
    pull: serving.pull,
    servingTF: serving.servingTF,
    demandTF: serving.demandTF,
    iiToSellFn: iiToSell,
    memoryGB: raw.memoryGB,
    storageTB: raw.storageTB,
    bandwidth: raw.bandwidth,
    dataTB: totalDataTB(state),
    drawW: facility.drawW,
    supplyW: facility.supplyW,
    heatW: facility.heatW,
    coolingW: facility.coolingW,
    spaceUsed: raw.space,
    spaceCap: facility.spaceCap,
  });
  return { effects, servers, hardware, raw, facility, computeTF, trainTF, ii, serving, limits };
}
