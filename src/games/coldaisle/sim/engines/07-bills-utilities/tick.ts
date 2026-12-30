import type { ReactionEvent } from "../../schema";
import type { BillsUtilitiesState } from "./schema";

export interface TickContext {
  tick: number;
  itWatts?: number;
  pue?: number;
}

export function tick(
  state: BillsUtilitiesState,
  dt: number,
  ctx?: TickContext,
): ReactionEvent[] {
  if (dt <= 0) return [];
  const reactions: ReactionEvent[] = [];
  if (ctx?.itWatts && ctx?.pue && !state.shutoffActive) {
    const hours = dt / 3600;
    state.accruedKwh += (ctx.itWatts * ctx.pue * hours) / 1000;
  }
  const currentTick = ctx?.tick ?? 0;
  for (const bill of state.bills) {
    if (bill.status === "current" && currentTick > bill.dueTick) {
      bill.status = "notice";
      reactions.push({ tier: "meso", type: "bills/notice", targetId: bill.id });
    }
  }
  return reactions;
}
