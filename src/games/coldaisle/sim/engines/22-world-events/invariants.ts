import type { WorldEventsState } from "./schema";

export function checkInvariants(state: WorldEventsState): string[] {
  return state.historyCount < state.activeEvents.length ? ["historyCount < activeEvents.length"] : [];
}
