import type { CommandResult } from "../../schema";
import type { TrophiesProgressionState } from "./schema";

export type TrophiesProgressionCommand =
  | { type: "trophies/unlock"; trophyId: string }
  | { type: "trophies/markGodMode" };

export function handleCommand(
  state: TrophiesProgressionState,
  cmd: TrophiesProgressionCommand,
): CommandResult<void> {
  if (cmd.type === "trophies/markGodMode") {
    state.godModeUsed = true;
    return { ok: true, reactions: [{ tier: "micro", type: "trophies/godModeMarked" }] };
  }
  if (!state.unlockedTrophyIds.includes(cmd.trophyId)) {
    state.unlockedTrophyIds.push(cmd.trophyId);
  }
  return { ok: true, reactions: [{ tier: "macro", type: "trophies/unlocked", targetId: cmd.trophyId }] };
}
