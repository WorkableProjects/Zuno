import type { PropertiesLivingState } from "./schema";

export function checkInvariants(state: PropertiesLivingState): string[] {
  return state.ownedPropertyIds.length === 0 ? ["must own at least one property"] : [];
}
