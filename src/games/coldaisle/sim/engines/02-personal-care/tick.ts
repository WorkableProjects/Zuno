import type { ReactionEvent } from "../../schema";
import type { PersonalCareState } from "./schema";

export function tick(state: PersonalCareState, dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  if (dt <= 0) return [];
  if (state.remainingBuffSeconds > 0) {
    state.remainingBuffSeconds = Math.max(0, state.remainingBuffSeconds - dt);
  }
  return [];
}
