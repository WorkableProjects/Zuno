import type { ReactionEvent } from "../../schema";
import type { WorldEventsState } from "./schema";

export function tick(_state: WorldEventsState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
