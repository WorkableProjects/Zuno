import type { ReactionEvent } from "../../schema";
import type { TrophiesProgressionState } from "./schema";

export function tick(_state: TrophiesProgressionState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
