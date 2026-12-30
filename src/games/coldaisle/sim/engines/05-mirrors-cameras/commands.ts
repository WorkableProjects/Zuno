import type { CommandResult } from "../../schema";
import type { MirrorsCamerasState } from "./schema";

export type MirrorsCamerasCommand =
  | { type: "camera/select"; cameraId: string }
  | { type: "camera/capture" };

export function handleCommand(
  state: MirrorsCamerasState,
  cmd: MirrorsCamerasCommand,
): CommandResult<void> {
  if (cmd.type === "camera/select") {
    state.activeCameraId = cmd.cameraId;
    return { ok: true, reactions: [{ tier: "micro", type: "camera/selected", targetId: cmd.cameraId }] };
  }
  state.photoCount += 1;
  return { ok: true, reactions: [{ tier: "micro", type: "camera/captured" }] };
}
