import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "05-mirrors-cameras";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Mirrors & Cameras",
  wave: 3,
  status: "scaffold",
  startEra: 1,
};

export interface MirrorsCamerasState {
  activeCameraId: string;
  mirrorEnabled: boolean;
  photoCount: number;
}

export function createDefaultMirrorsCamerasState(): MirrorsCamerasState {
  return {
    activeCameraId: "first-person",
    mirrorEnabled: false,
    photoCount: 0,
  };
}
