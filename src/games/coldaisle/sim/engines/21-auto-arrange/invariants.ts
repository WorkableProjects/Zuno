import type { AutoArrangeState } from "./schema";

export function checkInvariants(state: AutoArrangeState): string[] {
  return state.arrangeCount < 0 ? ["arrangeCount must be >= 0"] : [];
}
