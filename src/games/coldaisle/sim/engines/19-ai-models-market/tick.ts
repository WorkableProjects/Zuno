import type { ReactionEvent } from "../../schema";
import type { AiModelsMarketState } from "./schema";

export function tick(_state: AiModelsMarketState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
