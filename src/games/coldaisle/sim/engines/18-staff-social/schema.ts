import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "18-staff-social";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Staff & Social",
  wave: 4,
  status: "scaffold",
  startEra: 2,
};

export interface StaffMember {
  id: string;
  role: string;
  morale: number;
}

export interface StaffSocialState {
  staff: StaffMember[];
  reputation: number;
}

export function createDefaultStaffSocialState(): StaffSocialState {
  return {
    staff: [],
    reputation: 0,
  };
}
