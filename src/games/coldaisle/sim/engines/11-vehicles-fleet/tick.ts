import type { ReactionEvent } from "../../schema";
import type { VehiclesFleetState } from "./schema";

export function tick(_state: VehiclesFleetState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
