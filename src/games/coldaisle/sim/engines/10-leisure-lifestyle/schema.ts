import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "10-leisure-lifestyle";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Leisure & Lifestyle",
  wave: 4,
  status: "scaffold",
  startEra: 1,
};

export interface LeisureLifestyleState {
  morale: number;
  ownedItemIds: string[];
}

export function createDefaultLeisureLifestyleState(): LeisureLifestyleState {
  return {
    morale: 75,
    ownedItemIds: [],
  };
}
