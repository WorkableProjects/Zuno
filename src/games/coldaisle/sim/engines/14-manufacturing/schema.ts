import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "14-manufacturing";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Manufacturing & Fabs",
  wave: 5,
  status: "scaffold",
  startEra: 4,
};

export interface ManufacturingState {
  activeLines: number;
  queuedUnits: number;
  producedUnits: number;
}

export function createDefaultManufacturingState(): ManufacturingState {
  return {
    activeLines: 0,
    queuedUnits: 0,
    producedUnits: 0,
  };
}
