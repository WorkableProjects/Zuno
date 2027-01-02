import type { ReactionEvent } from "../../schema";
import { clamp } from "../../math";
import type { LifeNeedsState } from "./schema";

export interface TickContext {
  tick: number;
}

export function tick(state: LifeNeedsState, dt: number, _ctx?: TickContext): ReactionEvent[] {
  if (dt <= 0) return [];
  state.hydration = clamp(state.hydration - dt * 0.01, 0, 100);
  state.hunger = clamp(state.hunger - dt * 0.008, 0, 100);
  state.hygiene = clamp(state.hygiene - dt * 0.004, 0, 100);
  state.sleep = clamp(state.sleep - dt * 0.006, 0, 100);
  return [];
}
