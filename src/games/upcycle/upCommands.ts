/**
 * UPCYCLE command and event unions (PLAN.md Appendix A).
 * Additions beyond the appendix, needed by §8.8 and the shell: `compressAct` (Act 10 compression is a player
 * action) and `selectAct` (the focused Act is saved, and manual play is limited to it without Cosmic Tongs).
 * Phase 6 adds `retuneFloor` (re-tune an automated floor's bots to its current ceiling) and
 * `buyFloorUpgrade` (spend a level point on Precision, Yield or Drive).
 */
export type UpgradeTrack = "precision" | "yield" | "drive";
export type BuyMode = 1 | 10 | 100 | "max";
export type MarketPhase = "accumulate" | "hype" | "peak" | "crash" | "cooldown";

export type UpCommand =
  | { type: "manualAction"; tick: number; industryId: string; quality: number; meta?: { heatRun?: number; hitStop?: boolean; overheat?: boolean; assist?: boolean; qte?: "success" | "fail" } }
  | { type: "buyFloor"; industryId: string; mode: BuyMode }
  | { type: "assignBot"; industryId: string; bot: "haul" | "feeder" | "sorter" }
  | { type: "buyLegacyTool"; toolId: string }
  | { type: "buyConstellation"; nodeId: string }
  | { type: "liquidateMarket" }
  | { type: "triggerUniversalLiquidation" }
  | { type: "claimAnomaly"; anomalyId: string }
  | { type: "startNgPlus" }
  | { type: "compressAct"; act: number }
  | { type: "selectAct"; act: number }
  | { type: "retuneFloor"; industryId: string }
  | { type: "buyFloorUpgrade"; industryId: string; track: UpgradeTrack }
  | { type: "setTimeScale"; scale: number };

export type UpEvent =
  | { type: "income"; amount: number; sourceId: string }
  | { type: "milestone"; id: string }
  | { type: "rateLimited"; industryId: string }
  | { type: "marketPhase"; phase: MarketPhase }
  | { type: "anomalySpawned"; id: string }
  | { type: "warning"; message: string };

export const COMMAND_TYPES: readonly UpCommand["type"][] = [
  "manualAction", "buyFloor", "assignBot", "buyLegacyTool", "buyConstellation", "liquidateMarket",
  "triggerUniversalLiquidation", "claimAnomaly", "startNgPlus", "compressAct", "selectAct", "retuneFloor", "buyFloorUpgrade", "setTimeScale",
];
export const EVENT_TYPES: readonly UpEvent["type"][] = ["income", "milestone", "rateLimited", "marketPhase", "anomalySpawned", "warning"];
