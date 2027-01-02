/**
 * Computes all ten limits from economy/limits.ts and identifies the tightest one.
 */
import { dataNeedTB } from "../economy/eras";
import { shareOf, tightest as pickTightest, type Limits } from "../economy/limits";
import { TRUST_WANTED } from "../economy/market";
import { checkpointTB, serveSync, syncNeed, trainGB } from "../economy/size";
import type { GameState, LimitId } from "../types";
import type { LimitView } from "./api";

export interface LimitInputs {
  ii: number;
  pull: number;
  servingTF: number;
  demandTF: number;
  iiToSellFn: (tf: number) => number;
  memoryGB: number;
  storageTB: number;
  bandwidth: number;
  dataTB: number;
  drawW: number;
  supplyW: number;
  heatW: number;
  coolingW: number;
  spaceUsed: number;
  spaceCap: number;
}

export function computeLimits(
  state: GameState,
  input: LimitInputs,
): { limits: Record<LimitId, LimitView>; tightest: LimitId } {
  const designPM = state.training ? state.training.pM : state.model.designPM ?? state.model.pM;
  const plannedData = dataNeedTB(designPM);
  const stored = Math.max(input.dataTB, plannedData) + checkpointTB(Math.max(designPM, state.model.pM));
  const raw: Limits = {
    intelligence: {
      used: input.iiToSellFn(input.servingTF / Math.max(1e-9, input.pull)),
      cap: Math.max(0.5, input.ii),
    },
    compute: {
      used: Math.min(input.servingTF, input.demandTF),
      cap: input.servingTF,
    },
    memory: {
      used: trainGB(designPM),
      cap: input.memoryGB,
    },
    storage: {
      used: stored,
      cap: input.storageTB,
    },
    bandwidth: {
      used: Math.max(serveSync(state.model.pM, state.model.precision), syncNeed(designPM)),
      cap: input.bandwidth,
    },
    data: {
      // Text only holds a model back that is drawn or being trained.
      used: state.training || state.model.designPM !== undefined ? plannedData : 0,
      cap: input.dataTB,
    },
    power: {
      used: input.drawW,
      cap: input.supplyW,
    },
    cooling: {
      used: input.heatW,
      cap: input.coolingW,
    },
    space: {
      used: input.spaceUsed,
      cap: input.spaceCap,
    },
    trust: {
      used: TRUST_WANTED[state.era - 1],
      cap: Math.max(1, state.trust.score),
    },
  };
  const tight = pickTightest(raw);
  const limits = {} as Record<LimitId, LimitView>;
  for (const id of Object.keys(raw) as LimitId[]) {
    limits[id] = {
      id,
      used: raw[id].used,
      cap: raw[id].cap,
      share: shareOf(raw[id]),
    };
  }
  return { limits, tightest: tight };
}
