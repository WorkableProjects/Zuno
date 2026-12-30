import type { AssetAttributionState } from "./schema";

export function checkInvariants(state: AssetAttributionState): string[] {
  const seen = new Set<string>();
  const issues: string[] = [];
  for (const e of state.entries) {
    if (seen.has(e.assetId)) issues.push(`duplicate assetId ${e.assetId}`);
    seen.add(e.assetId);
  }
  return issues;
}
