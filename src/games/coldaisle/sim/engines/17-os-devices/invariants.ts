import type { OsDevicesState } from "./schema";

export function checkInvariants(state: OsDevicesState): string[] {
  return state.activeDeviceId.length === 0 ? ["activeDeviceId must be non-empty"] : [];
}
