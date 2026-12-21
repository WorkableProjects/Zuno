/**
 * UPCYCLE save shape (PLAN.md Appendix A). Fields below the "engine bookkeeping" line are additions the
 * appendix leaves implicit: they make `step` pure and resumable (rate-limit windows, the previous tick's
 * rates for cross-floor terms, overheat locks) and give the Credits screen its totals.
 */
import type { MarketPhase } from "./upCommands";
import type { ResourceId } from "./upData";

export interface IndustryState {
  owned: number;
  unlocked: boolean;
  automated: boolean; // true when bots.haul is assigned
  bots: { haul: boolean; feeder: boolean; sorter: boolean };
  streak: number;
  bestQuality: number; // 0..1
  // ---- Phase 6 manual progression (save format 2) ----
  /** Floor level, earned only by manual play. No maximum. */
  level: number;
  /** XP toward the next level. */
  xp: number;
  /** The ceiling the floor's Haul bot was last tuned to (units it runs). 0 when not automated. */
  tunedCeiling: number;
  /** Upgrade ranks bought with level points (one point per level). No maximum. */
  upgrades: { precision: number; yield: number; drive: number };
}

export interface MarketState {
  phase: MarketPhase;
  index: number;
  peakTarget: number;
  position: number;
  lastLiquidatedValue: number;
  phaseStartedTick: number;
}

export interface AnomalyState {
  nextSpawnTick: number;
  active: Array<{ id: string; spawnTick: number; multiple: number; expiresTick: number }>;
}

export interface UpStats {
  manualActions: number;
  anomaliesClaimed: number;
  liquidations: number;
  crashes: number;
  offlineSeconds: number;
  /** Tick at which each Act was first unlocked, keyed "1".."10", plus "finale". */
  actReachedTick: Record<string, number>;
}

export interface UpSave {
  saveVersion: number;
  slotId: 1 | 2 | 3;
  createdAt: string;
  lastSavedAt: string;
  tick: number;

  currency: number;
  lifetimeEarnings: number;
  peakIncomePerSec: number;

  currentAct: number;
  unlockedActs: number;
  clearedActs: number[];

  industries: Record<string, IndustryState>;
  resources: Record<ResourceId, number>;
  meters: { hype: number; purity: number; power: number; heat: number };

  equity: number;
  legacyTools: Record<string, number>;
  constellationNodes: string[];
  constellationPoints: number;

  market: MarketState;
  anomalies: AnomalyState;
  compressedActs: number[];
  ngPlus: { count: number; smuggledTools: Record<string, number>; modifiers: string[] };

  rngState: number;
  microMilestoneCursor: number;

  // ---- engine bookkeeping (additions) ----
  /** Last tick any manual action landed (Hype decay waits 2 s after it). */
  lastManualTick: number;
  /** Last manual tick per floor, for streak windows. */
  lastActionTick: Record<string, number>;
  /** Manual rate-limit window per floor: [second index, actions in that second]. */
  manualWindow: Record<string, [number, number]>;
  /** Overheat locks: floor id -> tick the lock ends. */
  locks: Record<string, number>;
  /** Settled per-floor income ($/s) from the previous tick; every cross-floor term reads this (§8.0). */
  prevTickRates: Record<string, number>;
  /** Pocket Crane: [10-minute cycle index, anomalies auto-claimed in it]. */
  craneWindow: [number, number];
  finished: boolean;
  stats: UpStats;
  /** Time speed (1, 2, 5, 10 or 100). Faster time pays less: every profit is multiplied by speedPenalty. */
  timeScale: number;
}
