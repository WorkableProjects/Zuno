/** Dialogue nodes (CONTENT_GUIDE "Dialogue"). Boxes are ≤ 3 lines × 38 chars. */
export type DialogueAction = "heal" | "starter" | `battle:${string}` | `join:${string}` | "shop";
export interface DialogueNode {
  id: string;
  speaker?: string;
  text: string[];
  /** First matching variant replaces this node (flag set, or "!flag" for not set, or "party>=N"). */
  alt?: Array<{ when: string; node: string }>;
  choices?: Array<{ label: string; next: string }>;
  sets?: string[];
  action?: DialogueAction;
  next?: string;
}
