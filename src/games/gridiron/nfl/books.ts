/** How each NFL club really plays: what it is known for and what it leans on, from 2026 play-by-play and charting (nfl/books.json). */
import BOOKS from "./books.json";

export interface TeamBook {
  /** Plays and calls it is known for, by id. */
  off: string[]; def: string[];
  /** Times the league's average for a kind of play, a formation; shares for coverages. */
  lean: Record<string, number>; form: Record<string, number>; shell: Record<string, number>;
  known: string[];
  plan: number[];
}
export const bookFor = (t: { nfl?: boolean; abbr: string }): TeamBook | undefined => (t.nfl ? (BOOKS as unknown as Record<string, TeamBook>)[t.abbr] : undefined);
