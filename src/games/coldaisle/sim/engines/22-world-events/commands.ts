import type { CommandResult } from "../../schema";
import type { WorldEventRecord, WorldEventsState } from "./schema";

export type WorldEventsCommand = {
  type: "events/push";
  event: WorldEventRecord;
};

export function handleCommand(
  state: WorldEventsState,
  cmd: WorldEventsCommand,
): CommandResult<void> {
  state.activeEvents.push(cmd.event);
  state.historyCount += 1;
  return { ok: true, reactions: [{ tier: "macro", type: "events/triggered", targetId: cmd.event.id }] };
}
