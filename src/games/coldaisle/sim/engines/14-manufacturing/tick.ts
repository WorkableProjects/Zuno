import type { ReactionEvent } from "../../schema";
import type { ManufacturingState } from "./schema";

export function tick(_state: ManufacturingState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
