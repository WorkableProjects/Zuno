import type { CommandResult } from "../../schema";
import {
  BANK_INSTITUTIONS,
  calculateLoanApr,
  clampCreditScore,
  type BankingCreditState,
  type InstitutionId,
  type LoanRecord,
  type LoanType,
} from "./schema";

export type BankingCreditCommand =
  | { type: "bank/selectInstitution"; institutionId: InstitutionId }
  | { type: "bank/chargeCard"; amount: number }
  | { type: "bank/payCard"; amount: number }
  | { type: "bank/takeLoan"; loanType: LoanType; principal: number; termMonths: number }
  | { type: "bank/adjustCreditScore"; delta: number };

export function handleCommand(
  state: BankingCreditState,
  cmd: BankingCreditCommand,
): CommandResult<LoanRecord | void> {
  switch (cmd.type) {
    case "bank/selectInstitution": {
      if (state.institutionLocked) {
        return {
          ok: false,
          reasonCode: "ALREADY_EXISTS",
          userMessage: `institution permanently locked to ${state.institutionId}`,
          reactions: [
            {
              tier: "fault",
              type: "bank/lockRefused",
              targetId: state.institutionId ?? undefined,
            },
          ],
        };
      }
      const spec = BANK_INSTITUTIONS[cmd.institutionId];
      state.institutionId = cmd.institutionId;
      state.institutionLocked = true;
      state.creditLimit = spec.creditLimitBase;
      return {
        ok: true,
        reactions: [
          {
            tier: "macro",
            type: "bank/institutionLocked",
            targetId: cmd.institutionId,
            badgeText: spec.label,
          },
        ],
      };
    }
    case "bank/chargeCard": {
      if (cmd.amount <= 0) {
        return { ok: false, reasonCode: "INVALID_ARG", userMessage: "amount must be > 0", reactions: [] };
      }
      if (state.cardBalance + cmd.amount > state.creditLimit) {
        return {
          ok: false,
          reasonCode: "NO_FUNDS",
          userMessage: "credit limit exceeded",
          reactions: [{ tier: "fault", type: "bank/cardDeclined" }],
        };
      }
      state.cardBalance += cmd.amount;
      return { ok: true, reactions: [{ tier: "micro", type: "bank/cardCharged" }] };
    }
    case "bank/payCard": {
      if (cmd.amount <= 0) {
        return { ok: false, reasonCode: "INVALID_ARG", userMessage: "amount must be > 0", reactions: [] };
      }
      const paid = Math.min(cmd.amount, state.cardBalance);
      state.cardBalance -= paid;
      return { ok: true, reactions: [{ tier: "micro", type: "bank/cardPaid" }] };
    }
    case "bank/takeLoan": {
      if (!state.institutionId) {
        return {
          ok: false,
          reasonCode: "NOT_READY",
          userMessage: "select a banking institution first",
          reactions: [],
        };
      }
      if (cmd.principal <= 0 || cmd.termMonths <= 0) {
        return {
          ok: false,
          reasonCode: "INVALID_ARG",
          userMessage: "principal and termMonths must be > 0",
          reactions: [],
        };
      }
      const spec = BANK_INSTITUTIONS[state.institutionId];
      if (state.creditScore < spec.minCreditScore) {
        return {
          ok: false,
          reasonCode: "LOW_CREDIT_SCORE",
          userMessage: `requires credit score >= ${spec.minCreditScore}`,
          reactions: [{ tier: "fault", type: "bank/loanDenied" }],
        };
      }
      const loan: LoanRecord = {
        id: `loan-${state.nextLoanSeq}`,
        type: cmd.loanType,
        principal: cmd.principal,
        balance: cmd.principal,
        apr: calculateLoanApr(state.institutionId, state.creditScore, cmd.loanType),
        termMonths: cmd.termMonths,
        missedPayments: 0,
      };
      state.nextLoanSeq += 1;
      state.loans.push(loan);
      return {
        ok: true,
        data: loan,
        reactions: [{ tier: "macro", type: "bank/loanIssued", targetId: loan.id }],
      };
    }
    case "bank/adjustCreditScore": {
      state.creditScore = clampCreditScore(state.creditScore + cmd.delta);
      return { ok: true, reactions: [{ tier: "micro", type: "bank/scoreUpdated" }] };
    }
  }
}
