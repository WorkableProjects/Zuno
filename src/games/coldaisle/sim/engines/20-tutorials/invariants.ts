import type { TutorialsState } from "./schema";

export function checkInvariants(state: TutorialsState): string[] {
  if (state.skipped && !state.skipConfirmed) {
    return ["cannot mark tutorial skipped without confirmation"];
  }
  return [];
}
