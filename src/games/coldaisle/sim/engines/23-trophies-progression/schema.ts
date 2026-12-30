import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "23-trophies-progression";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Trophies & Progression",
  wave: 5,
  status: "scaffold",
  startEra: 1,
};

export interface TrophiesProgressionState {
  unlockedTrophyIds: string[];
  godModeUsed: boolean;
}

export function createDefaultTrophiesProgressionState(): TrophiesProgressionState {
  return {
    unlockedTrophyIds: [],
    godModeUsed: false,
  };
}
