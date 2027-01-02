import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "11-vehicles-fleet";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Vehicles & Fleet",
  wave: 4,
  status: "scaffold",
  startEra: 2,
};

export interface VehiclesFleetState {
  activeVehicleId: string | null;
  ownedVehicleIds: string[];
}

export function createDefaultVehiclesFleetState(): VehiclesFleetState {
  return {
    activeVehicleId: null,
    ownedVehicleIds: [],
  };
}
