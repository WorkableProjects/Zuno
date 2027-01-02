import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "09-properties-living";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Properties & Living",
  wave: 3,
  status: "scaffold",
  startEra: 1,
};

export interface PropertiesLivingState {
  activePropertyId: string;
  ownedPropertyIds: string[];
  stateCode: string;
}

export function createDefaultPropertiesLivingState(): PropertiesLivingState {
  return {
    activePropertyId: "garage-ca-01",
    ownedPropertyIds: ["garage-ca-01"],
    stateCode: "CA",
  };
}
