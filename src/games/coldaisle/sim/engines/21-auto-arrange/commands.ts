import type { CommandResult } from "../../schema";
import type { ArrangeStrategy, AutoArrangeState } from "./schema";

export type AutoArrangeCommand = {
  type: "arrange/run";
  strategy: ArrangeStrategy;
};

export function handleCommand(
  state: AutoArrangeState,
  cmd: AutoArrangeCommand,
): CommandResult<void> {
  state.lastStrategy = cmd.strategy;
  state.arrangeCount += 1;
  return { ok: true, reactions: [{ tier: "meso", type: "arrange/completed", targetId: cmd.strategy }] };
}
