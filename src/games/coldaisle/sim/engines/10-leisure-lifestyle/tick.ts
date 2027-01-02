import type { ReactionEvent } from "../../schema";
import type { LeisureLifestyleState } from "./schema";

export function tick(_state: LeisureLifestyleState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
