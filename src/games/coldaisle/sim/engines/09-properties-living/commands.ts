import type { CommandResult } from "../../schema";
import type { PropertiesLivingState } from "./schema";

export type PropertiesLivingCommand = {
  type: "property/acquire";
  propertyId: string;
};

export function handleCommand(
  state: PropertiesLivingState,
  cmd: PropertiesLivingCommand,
): CommandResult<void> {
  if (!state.ownedPropertyIds.includes(cmd.propertyId)) {
    state.ownedPropertyIds.push(cmd.propertyId);
  }
  state.activePropertyId = cmd.propertyId;
  return { ok: true, reactions: [{ tier: "macro", type: "property/acquired", targetId: cmd.propertyId }] };
}
