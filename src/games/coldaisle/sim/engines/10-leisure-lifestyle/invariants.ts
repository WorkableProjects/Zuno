import type { LeisureLifestyleState } from "./schema";

export function checkInvariants(state: LeisureLifestyleState): string[] {
  return state.morale < 0 || state.morale > 100 ? [`morale out of range (${state.morale})`] : [];
}
