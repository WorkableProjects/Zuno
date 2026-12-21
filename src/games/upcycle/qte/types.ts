/** Contract between the play shell and the QTE overlay (PLAN.md Phase 6). */
import type { QteDef } from "../upData";
import type { MinigameInput } from "../minigames/types";

export interface QteProps {
  qte: QteDef;
  /** The floor's accent colour. */
  accent: string;
  reducedMotion: boolean;
  /** Timing assist 0–3 (PLAN.md §12): 1 and 2 give more time, 3 auto-completes holds. */
  assist: 0 | 1 | 2 | 3;
  /** Keyboard from the shell's global map. Shift is reported here because click_hold needs it. */
  input: MinigameInput & { shiftHeld: boolean; keyPresses: { key: string; n: number } };
  /** Called exactly once: true on success, false on failure or timeout. */
  onDone: (success: boolean) => void;
}
