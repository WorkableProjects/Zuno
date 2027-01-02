import type { EngineId, EngineManifestEntry } from "../../schema";

export const ENGINE_ID: EngineId = "07-bills-utilities";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Bills & Utilities",
  wave: 1,
  status: "locked-math",
  startEra: 1,
};

/** 2026 industrial/commercial electricity rates in cents per kWh. */
export const US_STATE_ENERGY_RATES_2026: Readonly<Record<string, number>> = {
  CA: 19.88,
  US_AVG: 8.89,
  NM: 5.41,
  TX: 6.65,
  VA: 10.08,
  HI: 37.26,
};

export type BillStatus = "current" | "notice" | "late_fee" | "throttled" | "shutoff";

export interface RecurringBill {
  id: string;
  label: string;
  amountDollars: number;
  dueTick: number;
  status: BillStatus;
  lateFeeDollars: number;
}

export interface BillsUtilitiesState {
  activeStateCode: string;
  rateCentsPerKwh: number;
  accruedKwh: number;
  bills: RecurringBill[];
  shutoffActive: boolean;
}

/**
 * Computes electricity bill in dollars:
 * kWh = (itWatts * pue / 1000) * hours
 * dollars = kWh * (rateCentsPerKwh / 100)
 */
export function electricBillDollars(
  itWatts: number,
  pue: number,
  hours: number,
  rateCentsPerKwh = US_STATE_ENERGY_RATES_2026.CA,
): number {
  if (itWatts <= 0 || pue <= 0 || hours <= 0 || rateCentsPerKwh <= 0) return 0;
  const kwh = (itWatts * pue * hours) / 1000;
  return (kwh * rateCentsPerKwh) / 100;
}

export function createDefaultBillsUtilitiesState(): BillsUtilitiesState {
  return {
    activeStateCode: "CA",
    rateCentsPerKwh: US_STATE_ENERGY_RATES_2026.CA,
    accruedKwh: 0,
    bills: [],
    shutoffActive: false,
  };
}
