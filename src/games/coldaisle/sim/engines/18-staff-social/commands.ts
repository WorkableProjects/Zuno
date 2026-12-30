import type { CommandResult } from "../../schema";
import type { StaffMember, StaffSocialState } from "./schema";

export type StaffSocialCommand = {
  type: "staff/hire";
  member: StaffMember;
};

export function handleCommand(
  state: StaffSocialState,
  cmd: StaffSocialCommand,
): CommandResult<void> {
  state.staff.push(cmd.member);
  return { ok: true, reactions: [{ tier: "meso", type: "staff/hired", targetId: cmd.member.id }] };
}
