import { dialogueById, type DialogueNode } from "../data/dialogue";
import type { KwSave } from "../state/save";

/** Evaluates a condition: "flag", "!flag", "party>=N" or "!party>=N". */
export function holds(s: KwSave, cond: string): boolean {
  if (cond.startsWith("!")) return !holds(s, cond.slice(1));
  const m = /^party>=(\d+)$/.exec(cond);
  if (m) return s.party.length >= Number(m[1]);
  return s.flags.includes(cond);
}

/** Follows variants until a node has none that apply (max depth 8). */
export function resolveNode(s: KwSave, id: string): DialogueNode | null {
  let node = dialogueById(id) ?? null;
  for (let i = 0; node && node.alt && i < 8; i++) {
    const hit = node.alt.find((a) => holds(s, a.when));
    if (!hit) break;
    node = dialogueById(hit.node) ?? node;
  }
  return node;
}
