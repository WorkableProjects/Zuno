import type { ReactionEvent } from "../../schema";
import type { PropertiesLivingState } from "./schema";

export function tick(_state: PropertiesLivingState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
