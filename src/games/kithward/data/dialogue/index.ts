import { SLICE_DIALOGUE } from "./slice";
import type { DialogueNode } from "./types";

export const DIALOGUE: DialogueNode[] = [...SLICE_DIALOGUE];
const byId = new Map(DIALOGUE.map((d) => [d.id, d]));
export const dialogueById = (id: string): DialogueNode | undefined => byId.get(id);
export type { DialogueNode } from "./types";
