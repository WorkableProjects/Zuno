import type { ReactionEvent } from "../../schema";
import type { AssetAttributionState } from "./schema";

export function tick(_state: AssetAttributionState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
