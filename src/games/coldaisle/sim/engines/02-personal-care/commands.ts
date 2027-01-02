import type { CommandResult } from "../../schema";
import { clamp } from "../../math";
import type { PersonalCareState } from "./schema";

export type PersonalCareCommand = {
  type: "care/groom";
  buffPct: number;
  durationSeconds: number;
};

export function handleCommand(
  state: PersonalCareState,
  cmd: PersonalCareCommand,
): CommandResult<void> {
  state.groomingBuffPct = clamp(cmd.buffPct, 5, 20);
  state.remainingBuffSeconds = Math.max(0, cmd.durationSeconds);
  return { ok: true, reactions: [{ tier: "micro", type: "care/groomed" }] };
}
