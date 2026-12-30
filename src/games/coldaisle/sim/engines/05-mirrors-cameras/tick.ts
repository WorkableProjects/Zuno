import type { ReactionEvent } from "../../schema";
import type { MirrorsCamerasState } from "./schema";

export function tick(_state: MirrorsCamerasState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
