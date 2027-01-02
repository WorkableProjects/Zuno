import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "08-jobs-career";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Jobs & Career",
  wave: 2,
  status: "scaffold",
  startEra: 1,
};

export type Era1JobId =
  | "unemployed"
  | "help_desk"
  | "datacenter_tech"
  | "sysadmin"
  | "cloud_engineer";

export interface JobsCareerState {
  currentJob: Era1JobId;
  shiftActive: boolean;
  shiftsCompleted: number;
}

export function createDefaultJobsCareerState(): JobsCareerState {
  return {
    currentJob: "unemployed",
    shiftActive: false,
    shiftsCompleted: 0,
  };
}
