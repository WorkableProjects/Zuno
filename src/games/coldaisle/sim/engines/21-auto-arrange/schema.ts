import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "21-auto-arrange";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Auto-Arrange",
  wave: 3,
  status: "scaffold",
  startEra: 1,
};

export type ArrangeStrategy = "compact" | "airflow" | "cable_short";

export interface AutoArrangeState {
  lastStrategy: ArrangeStrategy | null;
  arrangeCount: number;
}

export function createDefaultAutoArrangeState(): AutoArrangeState {
  return {
    lastStrategy: null,
    arrangeCount: 0,
  };
}
