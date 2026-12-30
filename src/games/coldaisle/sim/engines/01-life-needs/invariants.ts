import type { LifeNeedsState } from "./schema";

export function checkInvariants(state: LifeNeedsState): string[] {
  const issues: string[] = [];
  for (const key of ["hydration", "hunger", "hygiene", "sleep"] as const) {
    const val = state[key];
    if (val < 0 || val > 100) issues.push(`${key} out of range 0..100 (${val})`);
  }
  return issues;
}
