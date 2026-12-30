import type { ReactionEvent } from "../../schema";
import type { CharacterState } from "./schema";

export function tick(_state: CharacterState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
