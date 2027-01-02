import type { ReactionEvent } from "../../schema";
import type { OsDevicesState } from "./schema";

export function tick(_state: OsDevicesState, _dt: number, _ctx?: { tick: number }): ReactionEvent[] {
  return [];
}
