import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "01-life-needs";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Life Needs",
  wave: 2,
  status: "scaffold",
  startEra: 1,
};

export interface LifeNeedsState {
  hydration: number;
  hunger: number;
  hygiene: number;
  sleep: number;
}

export function createDefaultLifeNeedsState(): LifeNeedsState {
  return {
    hydration: 85,
    hunger: 85,
    hygiene: 90,
    sleep: 90,
  };
}
