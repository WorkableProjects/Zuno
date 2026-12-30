import type { CommandResult } from "../../schema";
import { clamp } from "../../math";
import type { LifeNeedsState } from "./schema";

export type LifeNeedsCommand = {
  type: "life/restore";
  need: keyof LifeNeedsState;
  amount: number;
};

export function handleCommand(
  state: LifeNeedsState,
  cmd: LifeNeedsCommand,
): CommandResult<void> {
  if (cmd.amount <= 0) {
    return { ok: false, reasonCode: "INVALID_ARG", userMessage: "amount must be > 0", reactions: [] };
  }
  state[cmd.need] = clamp(state[cmd.need] + cmd.amount, 0, 100);
  return { ok: true, reactions: [{ tier: "micro", type: "life/restored", targetId: cmd.need }] };
}
