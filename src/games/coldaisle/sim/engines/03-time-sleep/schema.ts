import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "03-time-sleep";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Time & Sleep",
  wave: 2,
  status: "scaffold",
  startEra: 1,
};

export interface TimeSleepState {
  day: number;
  minuteOfDay: number;
  sleeping: boolean;
}

export function createDefaultTimeSleepState(): TimeSleepState {
  return {
    day: 1,
    minuteOfDay: 480, // 08:00
    sleeping: false,
  };
}
