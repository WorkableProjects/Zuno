import type { VehiclesFleetState } from "./schema";

export function checkInvariants(state: VehiclesFleetState): string[] {
  if (state.activeVehicleId && !state.ownedVehicleIds.includes(state.activeVehicleId)) {
    return ["activeVehicleId is not owned"];
  }
  return [];
}
