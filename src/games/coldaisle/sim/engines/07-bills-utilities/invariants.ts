import type { BillsUtilitiesState } from "./schema";

export function checkInvariants(state: BillsUtilitiesState): string[] {
  const issues: string[] = [];
  if (state.rateCentsPerKwh <= 0) issues.push("rateCentsPerKwh must be > 0");
  if (state.accruedKwh < 0) issues.push("accruedKwh must be >= 0");
  for (const bill of state.bills) {
    if (bill.amountDollars < 0) issues.push(`bill ${bill.id} has negative amount`);
    if (bill.lateFeeDollars < 0) issues.push(`bill ${bill.id} has negative late fee`);
  }
  return issues;
}
