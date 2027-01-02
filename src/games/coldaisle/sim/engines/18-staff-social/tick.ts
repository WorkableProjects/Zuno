import type { ReactionEvent } from "../../schema";
import type { StaffSocialState } from "./schema";

export function tick(_state: StaffSocialState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
