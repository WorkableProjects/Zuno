import type { PersonalCareState } from "./schema";

export function checkInvariants(state: PersonalCareState): string[] {
  const issues: string[] = [];
  if (state.groomingBuffPct !== 0 && (state.groomingBuffPct < 5 || state.groomingBuffPct > 20)) {
    issues.push(`groomingBuffPct must be 0 or in 5..20 (${state.groomingBuffPct})`);
  }
  if (state.remainingBuffSeconds < 0) issues.push("remainingBuffSeconds must be >= 0");
  return issues;
}
