/**
 * Contract between the play shell and the minigames (PLAN.md Appendix B, §13 engine rules).
 * A minigame judges timing and draws feedback at 60 fps in the view; its result leaves as onAction,
 * which the shell turns into a queued `manualAction` command for the next 10 Hz tick.
 */
import type { IndustryDef } from "../upData";

export interface MinigameResult {
  /** 0..1: how well the action was done. */
  quality: number;
  meta?: { heatRun?: number; overheat?: boolean; hitStop?: boolean; assist?: boolean; qte?: "success" | "fail" };
}

/** Keyboard state from the shell's global keyboard map. Counters only ever increase; react to changes. */
export interface MinigameInput {
  /** Space is currently held. */
  spaceHeld: boolean;
  /** Increments on every Space keydown (not repeats). */
  spacePresses: number;
  /** Increments on every Enter keydown. */
  enterPresses: number;
  /** Last arrow pressed and a counter that increments on every arrow keydown. */
  arrow: { dir: "up" | "down" | "left" | "right" | null; presses: number };
}

export interface MinigameProps {
  industry: IndustryDef;
  /** The current Act's accent colour (hex). */
  accent: string;
  /** True while the floor is locked (overheat) or an overlay is open: ignore input, keep drawing. */
  disabled: boolean;
  reducedMotion: boolean;
  /** Timing assist (PLAN.md §12): 0 off, 1 wider band ×1.5, 2 slower ×0.5, 3 hold-to-auto-hit. */
  assist: 0 | 1 | 2 | 3;
  input: MinigameInput;
  onAction: (r: MinigameResult) => void;
  /** Floor upgrade ranks (Phase 6). Precision widens every timing window/band by 10% per rank, capped at ×2. */
  skill?: { precision: number };
}

/** The window/band multiplier a minigame applies for its Precision rank. */
export const precisionMult = (skill?: { precision: number }) => Math.min(2, 1 + 0.1 * Math.max(0, skill?.precision ?? 0));
