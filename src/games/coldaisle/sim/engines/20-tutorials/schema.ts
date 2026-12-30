import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "20-tutorials";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Tutorials & Onboarding",
  wave: 2,
  status: "scaffold",
  startEra: 1,
};

export interface TutorialsState {
  completedStepIds: string[];
  skipRequested: boolean;
  skipConfirmed: boolean;
  skipped: boolean;
}

export function createDefaultTutorialsState(): TutorialsState {
  return {
    completedStepIds: [],
    skipRequested: false,
    skipConfirmed: false,
    skipped: false,
  };
}
