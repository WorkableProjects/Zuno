import type { CommandResult } from "../../schema";
import type { OsDevicesState } from "./schema";

export type OsDevicesCommand = {
  type: "os/setTerminal";
  open: boolean;
};

export function handleCommand(
  state: OsDevicesState,
  cmd: OsDevicesCommand,
): CommandResult<void> {
  state.terminalOpen = cmd.open;
  return { ok: true, reactions: [{ tier: "micro", type: "os/terminalToggled" }] };
}
