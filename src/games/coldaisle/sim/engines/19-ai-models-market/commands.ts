import type { CommandResult } from "../../schema";
import type { AiModelsMarketState } from "./schema";

export type AiModelsMarketCommand =
  | { type: "models/select"; modelId: string }
  | { type: "models/addResearch"; points: number };

export function handleCommand(
  state: AiModelsMarketState,
  cmd: AiModelsMarketCommand,
): CommandResult<void> {
  if (cmd.type === "models/select") {
    state.activeModelId = cmd.modelId;
    return { ok: true, reactions: [{ tier: "micro", type: "models/selected", targetId: cmd.modelId }] };
  }
  if (cmd.points < 0) {
    return { ok: false, reasonCode: "INVALID_ARG", userMessage: "points must be >= 0", reactions: [] };
  }
  state.researchPoints += cmd.points;
  return { ok: true, reactions: [{ tier: "micro", type: "models/researchAdded" }] };
}
