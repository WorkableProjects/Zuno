import type { ReactionEvent } from "../../schema";
import { calculateUtilization, clampCreditScore, type BankingCreditState } from "./schema";

export interface TickContext {
  tick: number;
  statementClose?: boolean;
}

export function tick(
  state: BankingCreditState,
  dt: number,
  ctx?: TickContext,
): ReactionEvent[] {
  if (dt <= 0 || !ctx?.statementClose) return [];
  const util = calculateUtilization(state.cardBalance, state.creditLimit);
  if (util.scoreHit) {
    state.creditScore = clampCreditScore(state.creditScore - 15);
    return [{ tier: "fault", type: "bank/utilizationHit", badgeText: "Utilization > 80%" }];
  }
  if (util.warning) {
    return [{ tier: "meso", type: "bank/utilizationWarning", badgeText: "Utilization > 30%" }];
  }
  return [];
}
