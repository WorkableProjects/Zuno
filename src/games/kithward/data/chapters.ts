import type { Dir } from "./types";

/**
 * Chapters (ROADMAP "Chapters"). Each later chapter continues from a finished earlier save: party, Commons,
 * Fieldbook, bag, coins, seals and flags carry over. A chapter whose content isn't shipped has `ready: false`.
 */
export interface ChapterDef {
  id: number;
  title: string;
  /** Story flag that unlocks it (null = always open). */
  unlock: string | null;
  start: { area: string; pos: [number, number]; facing: Dir };
  ready: boolean;
  blurb: string;
}

export const CHAPTERS: ChapterDef[] = [
  { id: 1, title: "Hollowvale", unlock: null, start: { area: "brookfield", pos: [4, 4], facing: "down" }, ready: true, blurb: "Relight the five Waystones of Hollowvale." },
  { id: 2, title: "Beyond the Ridge", unlock: "story.finale", start: { area: "saltreach", pos: [11, 5], facing: "down" }, ready: false, blurb: "New shores past Saltreach. Coming in a later update; your save will carry over." },
];
export const LATEST_CHAPTER = Math.max(...CHAPTERS.filter((c) => c.ready).map((c) => c.id));
export const chapterById = (id: number) => CHAPTERS.find((c) => c.id === id);
