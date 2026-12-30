import type { CommandResult } from "../../schema";
import type { TimeSleepState } from "./schema";

export type TimeSleepCommand =
  | { type: "time/setSleeping"; sleeping: boolean }
  | { type: "time/advanceMinutes"; minutes: number };

export function handleCommand(
  state: TimeSleepState,
  cmd: TimeSleepCommand,
): CommandResult<void> {
  if (cmd.type === "time/setSleeping") {
    state.sleeping = cmd.sleeping;
    return { ok: true, reactions: [{ tier: "micro", type: "time/sleepToggled" }] };
  }
  if (cmd.minutes < 0) {
    return { ok: false, reasonCode: "INVALID_ARG", userMessage: "minutes must be >= 0", reactions: [] };
  }
  const total = state.minuteOfDay + cmd.minutes;
  state.day += Math.floor(total / 1440);
  state.minuteOfDay = total % 1440;
  return { ok: true, reactions: [{ tier: "micro", type: "time/advanced" }] };
}
