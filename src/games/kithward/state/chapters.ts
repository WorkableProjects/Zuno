import { chapterById, CHAPTERS, type ChapterDef } from "../data/chapters";
import { setFlag, type KwSave } from "./save";

export type ChapterState = "current" | "done" | "open" | "locked" | "soon";

/** Where a save stands with each chapter. */
export function chapterState(s: KwSave, c: ChapterDef): ChapterState {
  if (c.id === s.chapter) return "current";
  if (c.id < s.chapter) return "done";
  if (c.id > s.chapter + 1) return "locked";
  const prev = chapterById(s.chapter);
  const finishedPrev = !c.unlock || s.flags.includes(c.unlock);
  if (!finishedPrev || !prev) return "locked";
  return c.ready ? "open" : "soon";
}

/** The next chapter a save could continue into, if any. */
export const nextChapter = (s: KwSave): ChapterDef | undefined => CHAPTERS.find((c) => c.id === s.chapter + 1);

/**
 * Continues a save into the next chapter. Everything the player owns carries over; only the place and chapter change.
 * Returns an error string instead of throwing.
 */
export function continueToChapter(s: KwSave, id: number): string | null {
  const c = chapterById(id);
  if (!c) return "That chapter doesn't exist.";
  const st = chapterState(s, c);
  if (st === "locked") return `Finish Chapter ${s.chapter} first.`;
  if (st === "soon") return `Chapter ${c.id} isn't out yet. Your save will carry over when it is.`;
  if (st !== "open") return "You're already past that chapter.";
  s.chapter = c.id;
  s.area = c.start.area;
  s.pos = [...c.start.pos];
  s.facing = c.start.facing;
  setFlag(s, `chapter.${c.id}.started`);
  return null;
}
