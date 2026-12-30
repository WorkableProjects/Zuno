import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "13-custom-designer";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Custom Hardware Designer",
  wave: 4,
  status: "scaffold",
  startEra: 3,
};

export interface CustomBlueprint {
  id: string;
  name: string;
  kind: "chip" | "board" | "chassis";
}

export interface CustomDesignerState {
  blueprints: CustomBlueprint[];
}

export function createDefaultCustomDesignerState(): CustomDesignerState {
  return {
    blueprints: [],
  };
}
