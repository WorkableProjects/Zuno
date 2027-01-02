import type { ReactionEvent } from "../../schema";
import type { ToolsEquipmentState } from "./schema";

export function tick(_state: ToolsEquipmentState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
