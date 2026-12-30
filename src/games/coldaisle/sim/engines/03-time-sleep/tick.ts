import type { ReactionEvent } from "../../schema";
import type { TimeSleepState } from "./schema";

export function tick(state: TimeSleepState, dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  if (dt <= 0) return [];
  const total = state.minuteOfDay + dt / 60;
  state.day += Math.floor(total / 1440);
  state.minuteOfDay = total % 1440;
  return [];
}
