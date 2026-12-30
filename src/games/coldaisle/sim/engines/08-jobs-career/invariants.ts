import type { JobsCareerState } from "./schema";

export function checkInvariants(state: JobsCareerState): string[] {
  return state.shiftsCompleted < 0 ? ["shiftsCompleted must be >= 0"] : [];
}
