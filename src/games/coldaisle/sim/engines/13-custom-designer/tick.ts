import type { ReactionEvent } from "../../schema";
import type { CustomDesignerState } from "./schema";

export function tick(_state: CustomDesignerState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
