import type { CommandResult } from "../../schema";
import type { ManufacturingState } from "./schema";

export type ManufacturingCommand = {
  type: "mfg/queue";
  units: number;
};

export function handleCommand(
  state: ManufacturingState,
  cmd: ManufacturingCommand,
): CommandResult<void> {
  if (cmd.units <= 0) {
    return { ok: false, reasonCode: "INVALID_ARG", userMessage: "units must be > 0", reactions: [] };
  }
  state.queuedUnits += cmd.units;
  return { ok: true, reactions: [{ tier: "meso", type: "mfg/queued" }] };
}
