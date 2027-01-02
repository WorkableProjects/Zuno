import type { CommandResult } from "../../schema";
import type { AssetAttributionEntry, AssetAttributionState } from "./schema";

export type AssetAttributionCommand = {
  type: "credits/register";
  entry: AssetAttributionEntry;
};

export function handleCommand(
  state: AssetAttributionState,
  cmd: AssetAttributionCommand,
): CommandResult<void> {
  state.entries.push(cmd.entry);
  return { ok: true, reactions: [{ tier: "micro", type: "credits/registered", targetId: cmd.entry.assetId }] };
}
