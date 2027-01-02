import type { ToolsEquipmentState } from "./schema";

export function checkInvariants(state: ToolsEquipmentState): string[] {
  return state.unlockedTools.includes(state.activeTool) ? [] : ["activeTool must be unlocked"];
}
