import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "22-world-events";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "World Events & News",
  wave: 4,
  status: "scaffold",
  startEra: 1,
};

export interface WorldEventRecord {
  id: string;
  headline: string;
  triggeredAtTick: number;
}

export interface WorldEventsState {
  activeEvents: WorldEventRecord[];
  historyCount: number;
}

export function createDefaultWorldEventsState(): WorldEventsState {
  return {
    activeEvents: [],
    historyCount: 0,
  };
}
