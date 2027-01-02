import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "12-tools-equipment";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Tools & Equipment",
  wave: 2,
  status: "scaffold",
  startEra: 1,
};

export type RadialToolId =
  | "hand"
  | "screwdriver"
  | "cable_tester"
  | "thermal_cam"
  | "box_cutter"
  | "auto_wire"
  | "move_furniture";

export interface ToolsEquipmentState {
  activeTool: RadialToolId;
  unlockedTools: RadialToolId[];
}

export function createDefaultToolsEquipmentState(): ToolsEquipmentState {
  return {
    activeTool: "hand",
    unlockedTools: ["hand", "screwdriver", "box_cutter", "move_furniture"],
  };
}
