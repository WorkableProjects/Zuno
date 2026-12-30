import type { ManufacturingState } from "./schema";

export function checkInvariants(state: ManufacturingState): string[] {
  const issues: string[] = [];
  if (state.activeLines < 0) issues.push("activeLines must be >= 0");
  if (state.queuedUnits < 0) issues.push("queuedUnits must be >= 0");
  if (state.producedUnits < 0) issues.push("producedUnits must be >= 0");
  return issues;
}
