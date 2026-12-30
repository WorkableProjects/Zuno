import type { ReactionEvent } from "../../schema";
import type { TutorialsState } from "./schema";

export function tick(_state: TutorialsState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
