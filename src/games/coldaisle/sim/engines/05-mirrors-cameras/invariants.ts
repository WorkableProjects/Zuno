import type { MirrorsCamerasState } from "./schema";

export function checkInvariants(state: MirrorsCamerasState): string[] {
  return state.photoCount < 0 ? ["photoCount must be >= 0"] : [];
}
