import type { AiModelsMarketState } from "./schema";

export function checkInvariants(state: AiModelsMarketState): string[] {
  return state.researchPoints < 0 ? ["researchPoints must be >= 0"] : [];
}
