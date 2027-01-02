import type { StaffSocialState } from "./schema";

export function checkInvariants(state: StaffSocialState): string[] {
  const issues: string[] = [];
  for (const s of state.staff) {
    if (s.morale < 0 || s.morale > 100) issues.push(`staff ${s.id} morale out of bounds`);
  }
  return issues;
}
