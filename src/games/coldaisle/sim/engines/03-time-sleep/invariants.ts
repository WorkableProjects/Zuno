import type { TimeSleepState } from "./schema";

export function checkInvariants(state: TimeSleepState): string[] {
  const issues: string[] = [];
  if (state.day < 1) issues.push("day must be >= 1");
  if (state.minuteOfDay < 0 || state.minuteOfDay >= 1440) {
    issues.push(`minuteOfDay out of range (${state.minuteOfDay})`);
  }
  return issues;
}
