import type { ReactionEvent } from "../../schema";
import { rngState, type RngState } from "../../rng";
import { advanceShippingQueue, type ShippingLogisticsState } from "./schema";

export interface TickContext {
  tick: number;
  rng?: RngState;
}

export function tick(
  state: ShippingLogisticsState,
  dt: number,
  ctx?: TickContext,
): ReactionEvent[] {
  if (dt <= 0 || state.queue.length === 0) return [];
  const currentTick = ctx?.tick ?? 0;
  const rng = ctx?.rng ?? rngState(currentTick + 104729);
  const res = advanceShippingQueue(state.queue, currentTick, rng);
  state.queue = res.remaining;
  state.deliveredCount += res.delivered.length;
  state.damagedCount += res.delivered.filter((o) => o.damaged).length;
  return res.reactions;
}
