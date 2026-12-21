/**
 * The Act 7 market bubble (PLAN.md §8.4) as a pure state machine. Phase changes are the only place the market
 * changes shape. The engine owns the position's cash effects; this module only moves the index and phase.
 */
import type { MarketPhase } from "./upCommands";
import type { Rng } from "./upRng";
import type { MarketState } from "./upTypes";

export const PHASE_GROWTH: Record<MarketPhase, number> = { accumulate: 0.02, hype: 0.05, peak: 0.01, crash: 0, cooldown: 0 };
export const PHASE_LABEL: Record<MarketPhase, string> = { accumulate: "Quiet", hype: "Hype", peak: "Peak", crash: "Crash", cooldown: "Reset" };
export const PEAK_MAX_S = 45;
export const COOLDOWN_S = 10;
export const CRASH_DROP = 1.0;

export const drawPeak = (rng: Rng, ngPlus: boolean) => (ngPlus ? rng.range(3.5, 6.0) : rng.range(2.5, 4.0));

export function newMarket(rng: Rng, ngPlus: boolean, tick: number): MarketState {
  return { phase: "accumulate", index: 1, peakTarget: drawPeak(rng, ngPlus), position: 0, lastLiquidatedValue: 0, phaseStartedTick: tick };
}

function phaseFor(index: number, peakTarget: number): MarketPhase {
  if (index >= peakTarget) return "crash";
  if (index >= 0.8 * peakTarget) return "peak";
  if (index >= 0.35 * peakTarget) return "hype";
  return "accumulate";
}

export interface MarketStepResult {
  market: MarketState;
  /** Phases entered during this step, in order. */
  entered: MarketPhase[];
  /** True when a crash happened this step (the engine settles the position). */
  crashed: boolean;
}

/**
 * Advances the market by dtS seconds ending at `tick`. Pure apart from drawing from `rng`
 * (one draw per new cycle). A crash is a one-shot: the index drops, then `cooldown` starts at once.
 */
export function stepMarket(m0: MarketState, dtS: number, tick: number, rng: Rng, ngPlus: boolean): MarketStepResult {
  const m = { ...m0 };
  const entered: MarketPhase[] = [];
  let crashed = false;
  const enter = (p: MarketPhase) => {
    m.phase = p;
    m.phaseStartedTick = tick;
    entered.push(p);
  };
  if (m.phase === "cooldown") {
    if ((tick - m.phaseStartedTick) / 10 >= COOLDOWN_S) {
      m.index = 1;
      m.peakTarget = drawPeak(rng, ngPlus);
      enter("accumulate");
    }
    return { market: m, entered, crashed };
  }
  if (m.phase === "crash") {
    enter("cooldown");
    return { market: m, entered, crashed };
  }
  m.index += PHASE_GROWTH[m.phase] * dtS;
  const inPeakTooLong = m.phase === "peak" && (tick - m.phaseStartedTick) / 10 >= PEAK_MAX_S;
  const next = inPeakTooLong ? "crash" : phaseFor(m.index, m.peakTarget);
  if (next !== m.phase) {
    if (next === "crash") {
      m.index = Math.max(1, m.index - CRASH_DROP);
      crashed = true;
      enter("crash");
      enter("cooldown");
    } else enter(next);
  }
  return { market: m, entered, crashed };
}

/** True while Act 7 income is held as a position rather than paid as cash. */
export const holding = (m: MarketState) => m.index > 1 && (m.phase === "accumulate" || m.phase === "hype" || m.phase === "peak");

export const equityFor = (liquidatedValue: number, base: number) => Math.floor(Math.sqrt(Math.max(0, liquidatedValue) / base));
