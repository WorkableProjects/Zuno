/**
 * Single place where tree tiles, research, eras and paradigms fold into stat multipliers and sums.
 */
import { ERAS, NODE_BY_ID, RESEARCH_BY_ID } from "../data";
import { emptyFold, fold, type Fold } from "../economy/effects";
import { PARADIGMS } from "../economy/progress";
import type { GameState } from "../types";

export function computeEffects(state: GameState): Fold {
  const out = emptyFold();
  for (const id of state.tree.owned) {
    const node = NODE_BY_ID.get(id);
    if (node) fold(out, node.effects);
  }
  for (const id of state.research) {
    const row = RESEARCH_BY_ID.get(id);
    if (row) fold(out, row.effects);
  }
  for (const era of ERAS) {
    if (era.id <= state.era) fold(out, era.effects);
  }
  const shifts = Math.min(state.resets.paradigms, PARADIGMS.length);
  for (let i = 0; i < shifts; i++) {
    fold(out, PARADIGMS[i].effects);
  }
  return out;
}
