import type { CharacterState } from "./schema";

export function checkInvariants(state: CharacterState): string[] {
  const issues: string[] = [];
  if (state.sex !== "M" && state.sex !== "F") issues.push("invalid sex");
  return issues;
}
