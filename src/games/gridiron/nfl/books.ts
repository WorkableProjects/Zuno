/** How each NFL club really plays: what it is known for and what it leans on, from 2026 play-by-play and charting (nfl/books.json). */
import BOOKS from "./books.json";
import { OFF_CATALOG, TRICK_CATALOG } from "../gmPlayCatalog";
import { hashSeed } from "../gmRandom";

export interface TeamBook {
  /** Plays and calls it is known for, by id. */
  off: string[]; def: string[];
  /** Times the league's average for a kind of play, a formation; shares for coverages. */
  lean: Record<string, number>; form: Record<string, number>; shell: Record<string, number>;
  known: string[];
  plan: number[];
}
/**
 * The rest of a club's book: from everything in the catalogue, what fits how it leans and lines up, and a few trick plays of its own. The
 * same club always has the same ones, no look or idea takes over, and what many others would pick counts for less, so no two books are alike.
 */
function deeper(abbr: string, b: TeamBook): TeamBook {
  const have = new Set(b.off), count: Record<string, number> = {}, off = [...b.off];
  const luck = (id: string) => hashSeed("book", `${abbr}/${id}`) / 4294967296;
  const list = OFF_CATALOG.filter((p) => p.id.startsWith("bk-") && !have.has(p.id)).map((p) => ({ p, s: (b.lean[p.group] ?? 1) * 0.5 + (b.form[p.call.formation] ?? 1) * 0.35 + luck(p.id) * 1.5 })).sort((x, y) => y.s - x.s || (x.p.id < y.p.id ? -1 : 1));
  for (const { p } of list) {
    if (off.length >= b.off.length + 60) break;
    if ((count[p.call.concept] ?? 0) >= 2 || (count[`g${p.group}`] ?? 0) >= 13 || (count[`f${p.call.formation}`] ?? 0) >= 28) continue;
    for (const k of [p.call.concept, `g${p.group}`, `f${p.call.formation}`]) count[k] = (count[k] ?? 0) + 1;
    off.push(p.id);
  }
  const tricks = TRICK_CATALOG.filter((t) => !have.has(t.id) && !/punt|field-goal|kneel|spike|gasp/.test(t.id)).sort((x, y) => luck(y.id) - luck(x.id)).slice(0, 5 + Math.round(3 * Math.min(1.5, b.lean.Trick ?? 1)));
  return { ...b, off: [...off, ...tricks.map((t) => t.id)] };
}
const deep = new Map<string, TeamBook>();
export const bookFor = (t: { nfl?: boolean; abbr: string }): TeamBook | undefined => {
  if (!t.nfl) return undefined;
  const own = (BOOKS as unknown as Record<string, TeamBook>)[t.abbr];
  if (own && !deep.has(t.abbr)) deep.set(t.abbr, deeper(t.abbr, own));
  return deep.get(t.abbr);
};
