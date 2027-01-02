import type { CustomDesignerState } from "./schema";

export function checkInvariants(state: CustomDesignerState): string[] {
  const seen = new Set<string>();
  const issues: string[] = [];
  for (const bp of state.blueprints) {
    if (seen.has(bp.id)) issues.push(`duplicate blueprint ${bp.id}`);
    seen.add(bp.id);
  }
  return issues;
}
