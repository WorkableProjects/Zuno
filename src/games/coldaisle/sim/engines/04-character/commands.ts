import type { CommandResult } from "../../schema";
import type { CharacterSex, CharacterState } from "./schema";

export type CharacterCommand = {
  type: "character/update";
  name?: string;
  sex?: CharacterSex;
  companyName?: string;
  backstoryId?: string;
};

export function handleCommand(
  state: CharacterState,
  cmd: CharacterCommand,
): CommandResult<void> {
  if (cmd.name !== undefined) state.name = cmd.name.trim();
  if (cmd.sex !== undefined) state.sex = cmd.sex;
  if (cmd.companyName !== undefined) state.companyName = cmd.companyName.trim();
  if (cmd.backstoryId !== undefined) state.backstoryId = cmd.backstoryId;
  return { ok: true, reactions: [{ tier: "micro", type: "character/updated" }] };
}
