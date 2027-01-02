import type { BankingCreditState } from "./schema";

export function checkInvariants(state: BankingCreditState): string[] {
  const issues: string[] = [];
  if (state.creditScore < 300 || state.creditScore > 850) {
    issues.push(`creditScore out of bounds: ${state.creditScore}`);
  }
  if (state.creditLimit < 0) issues.push("creditLimit must be >= 0");
  if (state.cardBalance < 0) issues.push("cardBalance must be >= 0");
  if (state.institutionLocked && state.institutionId === null) {
    issues.push("institutionLocked cannot be true when institutionId is null");
  }
  for (const loan of state.loans) {
    if (loan.balance < 0) issues.push(`loan ${loan.id} has negative balance`);
    if (loan.apr < 0) issues.push(`loan ${loan.id} has negative APR`);
  }
  return issues;
}
