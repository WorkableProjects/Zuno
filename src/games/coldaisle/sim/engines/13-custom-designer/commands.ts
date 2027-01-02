import type { CommandResult } from "../../schema";
import type { CustomBlueprint, CustomDesignerState } from "./schema";

export type CustomDesignerCommand = {
  type: "designer/saveBlueprint";
  blueprint: CustomBlueprint;
};

export function handleCommand(
  state: CustomDesignerState,
  cmd: CustomDesignerCommand,
): CommandResult<void> {
  state.blueprints.push(cmd.blueprint);
  return { ok: true, reactions: [{ tier: "meso", type: "designer/saved", targetId: cmd.blueprint.id }] };
}
