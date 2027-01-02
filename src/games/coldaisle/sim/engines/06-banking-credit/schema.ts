import type { EngineId, EngineManifestEntry } from "../../schema";
import { clamp } from "../../math";

export const ENGINE_ID: EngineId = "06-banking-credit";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Banking, Credit & Loans",
  wave: 1,
  status: "locked-math",
  startEra: 1,
};

export type InstitutionId =
  | "community_credit_union"
  | "national_megabank"
  | "tech_online_bank"
  | "startup_venture_bank";

export type LoanType = "personal" | "equipment" | "auto" | "mortgage" | "factory_bond";

export interface InstitutionSpec {
  readonly id: InstitutionId;
  readonly label: string;
  /** APR offset relative to base rate (percentage points). */
  readonly aprOffset: number;
  readonly gracePeriodDays: number;
  readonly cashbackPct: number;
  readonly checkingApyPct: number;
  readonly creditLimitBase: number;
  readonly minCreditScore: number;
}

export const BANK_INSTITUTIONS: Readonly<Record<InstitutionId, InstitutionSpec>> = {
  community_credit_union: {
    id: "community_credit_union",
    label: "Community Credit Union",
    aprOffset: -1.5,
    gracePeriodDays: 28,
    cashbackPct: 1.5,
    checkingApyPct: 1.2,
    creditLimitBase: 10000,
    minCreditScore: 580,
  },
  national_megabank: {
    id: "national_megabank",
    label: "National Megabank",
    aprOffset: 0.75,
    gracePeriodDays: 21,
    cashbackPct: 2.0,
    checkingApyPct: 0.05,
    creditLimitBase: 25000,
    minCreditScore: 640,
  },
  tech_online_bank: {
    id: "tech_online_bank",
    label: "Tech Online Bank",
    aprOffset: -0.25,
    gracePeriodDays: 25,
    cashbackPct: 2.5,
    checkingApyPct: 4.1,
    creditLimitBase: 18000,
    minCreditScore: 620,
  },
  startup_venture_bank: {
    id: "startup_venture_bank",
    label: "Startup Venture Bank",
    aprOffset: 1.5,
    gracePeriodDays: 30,
    cashbackPct: 3.0,
    checkingApyPct: 3.5,
    creditLimitBase: 100000,
    minCreditScore: 700,
  },
};

const LOAN_BASE_APR: Readonly<Record<LoanType, number>> = {
  personal: 11.5,
  equipment: 8.25,
  auto: 6.9,
  mortgage: 6.45,
  factory_bond: 5.8,
};

export interface LoanRecord {
  id: string;
  type: LoanType;
  principal: number;
  balance: number;
  apr: number;
  termMonths: number;
  missedPayments: number;
}

export interface BankingCreditState {
  institutionId: InstitutionId | null;
  institutionLocked: boolean;
  creditScore: number;
  creditLimit: number;
  cardBalance: number;
  checkingBalance: number;
  loans: LoanRecord[];
  nextLoanSeq: number;
}

export function clampCreditScore(score: number): number {
  return Math.round(clamp(score, 300, 850));
}

export interface UtilizationStatus {
  ratio: number;
  warning: boolean;
  scoreHit: boolean;
}

/**
 * Credit utilization: > 0.30 warns, > 0.80 triggers a credit score hit.
 */
export function calculateUtilization(balance: number, limit: number): UtilizationStatus {
  if (limit <= 0) {
    return { ratio: balance > 0 ? 1 : 0, warning: balance > 0, scoreHit: balance > 0 };
  }
  const ratio = clamp(balance / limit, 0, 10);
  return {
    ratio,
    warning: ratio > 0.3,
    scoreHit: ratio > 0.8,
  };
}

/** Deterministic APR calculation based on institution, credit score, and loan type. */
export function calculateLoanApr(
  institution: InstitutionId,
  creditScore: number,
  loanType: LoanType,
): number {
  const spec = BANK_INSTITUTIONS[institution];
  const score = clampCreditScore(creditScore);
  // 850 -> -1.5%, 650 -> +0.5%, 300 -> +4.0%
  const scoreAdj = (700 - score) * 0.01;
  const apr = LOAN_BASE_APR[loanType] + spec.aprOffset + scoreAdj;
  return clamp(Math.round(apr * 100) / 100, 1.5, 36.0);
}

export function createDefaultBankingCreditState(): BankingCreditState {
  return {
    institutionId: null,
    institutionLocked: false,
    creditScore: 670,
    creditLimit: 2500,
    cardBalance: 0,
    checkingBalance: 0,
    loans: [],
    nextLoanSeq: 1,
  };
}
