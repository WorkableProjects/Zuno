import type { CommandResult } from "../../schema";
import { clamp } from "../../math";
import type { LeisureLifestyleState } from "./schema";

export type LeisureLifestyleCommand = {
  type: "leisure/enjoy";
  itemId: string;
  moraleGain: number;
};

export function handleCommand(
  state: LeisureLifestyleState,
  cmd: LeisureLifestyleCommand,
): CommandResult<void> {
  state.morale = clamp(state.morale + cmd.moraleGain, 0, 100);
  return { ok: true, reactions: [{ tier: "micro", type: "leisure/enjoyed", targetId: cmd.itemId }] };
}
