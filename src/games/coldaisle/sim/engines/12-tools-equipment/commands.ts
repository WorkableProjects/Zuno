import type { CommandResult } from "../../schema";
import type { RadialToolId, ToolsEquipmentState } from "./schema";

export type ToolsEquipmentCommand =
  | { type: "tools/equip"; toolId: RadialToolId }
  | { type: "tools/unlock"; toolId: RadialToolId };

export function handleCommand(
  state: ToolsEquipmentState,
  cmd: ToolsEquipmentCommand,
): CommandResult<void> {
  if (cmd.type === "tools/unlock") {
    if (!state.unlockedTools.includes(cmd.toolId)) state.unlockedTools.push(cmd.toolId);
    return { ok: true, reactions: [{ tier: "micro", type: "tools/unlocked", targetId: cmd.toolId }] };
  }
  if (!state.unlockedTools.includes(cmd.toolId)) {
    return { ok: false, reasonCode: "NOT_READY", userMessage: `tool ${cmd.toolId} locked`, reactions: [] };
  }
  state.activeTool = cmd.toolId;
  return { ok: true, reactions: [{ tier: "micro", type: "tools/equipped", targetId: cmd.toolId }] };
}
