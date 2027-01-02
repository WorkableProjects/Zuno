import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "17-os-devices";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "OS & Devices",
  wave: 3,
  status: "scaffold",
  startEra: 1,
};

export interface OsDevicesState {
  activeDeviceId: string;
  installedOsVersion: string;
  terminalOpen: boolean;
}

export function createDefaultOsDevicesState(): OsDevicesState {
  return {
    activeDeviceId: "workstation-01",
    installedOsVersion: "ColdOS 1.0",
    terminalOpen: false,
  };
}
