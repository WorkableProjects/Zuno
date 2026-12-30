import type { TrophiesProgressionState } from "./schema";

export function checkInvariants(state: TrophiesProgressionState): string[] {
  const unique = new Set(state.unlockedTrophyIds);
  return unique.size !== state.unlockedTrophyIds.length ? ["duplicate trophy IDs"] : [];
}
