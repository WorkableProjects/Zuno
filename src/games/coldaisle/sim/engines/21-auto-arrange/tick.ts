import type { ReactionEvent } from "../../schema";
import type { AutoArrangeState } from "./schema";

export function tick(_state: AutoArrangeState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
