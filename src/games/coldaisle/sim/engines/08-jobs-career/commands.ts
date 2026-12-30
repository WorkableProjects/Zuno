import type { CommandResult } from "../../schema";
import type { Era1JobId, JobsCareerState } from "./schema";

export type JobsCareerCommand =
  | { type: "jobs/apply"; jobId: Era1JobId }
  | { type: "jobs/completeShift" };

export function handleCommand(
  state: JobsCareerState,
  cmd: JobsCareerCommand,
): CommandResult<void> {
  if (cmd.type === "jobs/apply") {
    state.currentJob = cmd.jobId;
    return { ok: true, reactions: [{ tier: "meso", type: "jobs/hired", targetId: cmd.jobId }] };
  }
  state.shiftActive = false;
  state.shiftsCompleted += 1;
  return { ok: true, reactions: [{ tier: "micro", type: "jobs/shiftCompleted" }] };
}
