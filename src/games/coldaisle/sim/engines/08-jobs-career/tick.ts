import type { ReactionEvent } from "../../schema";
import type { JobsCareerState } from "./schema";

export function tick(_state: JobsCareerState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
