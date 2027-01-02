import type { CommandResult } from "../../schema";
import type { TutorialsState } from "./schema";

export type TutorialsCommand =
  | { type: "tutorial/completeStep"; stepId: string }
  | { type: "tutorial/requestSkip" }
  | { type: "tutorial/confirmSkip" }
  | { type: "tutorial/cancelSkip" };

/** Enforces an ask-before-skip gate before skipping tutorials. */
export function handleCommand(
  state: TutorialsState,
  cmd: TutorialsCommand,
): CommandResult<void> {
  switch (cmd.type) {
    case "tutorial/completeStep":
      if (!state.completedStepIds.includes(cmd.stepId)) state.completedStepIds.push(cmd.stepId);
      return { ok: true, reactions: [{ tier: "micro", type: "tutorial/stepCompleted", targetId: cmd.stepId }] };
    case "tutorial/requestSkip":
      state.skipRequested = true;
      return { ok: true, reactions: [{ tier: "micro", type: "tutorial/skipPrompted" }] };
    case "tutorial/confirmSkip":
      if (!state.skipRequested) {
        return {
          ok: false,
          reasonCode: "NOT_READY",
          userMessage: "must ask before skipping tutorial",
          reactions: [],
        };
      }
      state.skipConfirmed = true;
      state.skipped = true;
      return { ok: true, reactions: [{ tier: "micro", type: "tutorial/skipped" }] };
    case "tutorial/cancelSkip":
      state.skipRequested = false;
      return { ok: true, reactions: [{ tier: "micro", type: "tutorial/skipCancelled" }] };
  }
}
