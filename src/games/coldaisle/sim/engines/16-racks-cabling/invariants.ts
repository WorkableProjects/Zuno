import { EIA_RACK_SPECS, type RacksCablingState } from "./schema";

export function checkInvariants(state: RacksCablingState): string[] {
  const issues: string[] = [];
  if (state.totalItWatts < 0) issues.push("totalItWatts must be >= 0");
  if (state.totalFacilityWatts < state.totalItWatts) {
    issues.push("totalFacilityWatts must be >= totalItWatts");
  }
  for (const rack of state.racks) {
    const spec = EIA_RACK_SPECS[rack.specId];
    if (rack.usedU < 0 || rack.usedU > spec.slotsU) {
      issues.push(`rack ${rack.id} usedU out of bounds (${rack.usedU}/${spec.slotsU})`);
    }
    if (rack.currentDrawWatts < 0) {
      issues.push(`rack ${rack.id} currentDrawWatts must be >= 0`);
    }
    if (rack.continuousLimitWatts <= 0 || rack.peakTripWatts < rack.continuousLimitWatts) {
      issues.push(`rack ${rack.id} breaker limits invalid`);
    }
  }
  return issues;
}
