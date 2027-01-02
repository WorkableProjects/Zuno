import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "02-personal-care";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Personal Care",
  wave: 2,
  status: "scaffold",
  startEra: 1,
};

export interface PersonalCareState {
  /** Grooming buff percentage (5 to 20% when active, 0 when unset). */
  groomingBuffPct: number;
  remainingBuffSeconds: number;
}

export function createDefaultPersonalCareState(): PersonalCareState {
  return {
    groomingBuffPct: 5,
    remainingBuffSeconds: 0,
  };
}
