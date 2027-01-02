import type { ShippingLogisticsState } from "./schema";

export function checkInvariants(state: ShippingLogisticsState): string[] {
  const issues: string[] = [];
  if (state.deliveredCount < 0) issues.push("deliveredCount must be >= 0");
  if (state.damagedCount < 0 || state.damagedCount > state.deliveredCount) {
    issues.push("damagedCount must be in 0..deliveredCount");
  }
  for (const order of state.queue) {
    if (order.cargoWeightKg < 0) issues.push(`order ${order.id} has negative weight`);
    if (order.etaTick < order.orderedAtTick) {
      issues.push(`order ${order.id} etaTick precedes orderedAtTick`);
    }
  }
  return issues;
}
