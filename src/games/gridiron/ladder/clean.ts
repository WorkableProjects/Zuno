/** The way up as it comes out of a save file. Nothing in one is trusted: what does not make sense is dropped, and lists that must be whole are made again. */
import type { Career } from "../gmTypes";
import { COLLEGES } from "../rtg/schools";
import { COUNT, LEVELS, openLadder, type Ladder, type Side } from "./sides";

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const nums = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(num);
const pair = (v: unknown): v is [string, string] => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x));
const wholeSide = (x: unknown, n: number): x is Side => isObj(x) && num(x.week) && nums(x.p, n) && nums(x.r, n) && nums(x.w, n) && nums(x.l, n) && Array.isArray(x.stars) && Array.isArray(x.champs);
const okStar = (s: unknown, n: number) => isObj(s) && num(s.id) && typeof s.first === "string" && typeof s.last === "string" && typeof s.pos === "string" && num(s.age) && num(s.yrs) && num(s.ovr) && num(s.pot) && num(s.team) && s.team >= 0 && s.team < n && (s.past === undefined || (Array.isArray(s.past) && s.past.every((r) => nums(r, 7))));

function whole(raw: unknown): raw is Ladder {
  if (!isObj(raw) || raw.v !== 1 || !isObj(raw.sides) || !Array.isArray(raw.county) || raw.county.length !== COUNT.hs) return false;
  if (!raw.county.every((s) => isObj(s) && typeof s.name === "string" && typeof s.mascot === "string" && typeof s.abbr === "string" && pair(s.colors) && num(s.stars))) return false;
  return LEVELS.every((k) => wholeSide((raw.sides as Record<string, unknown>)[k], COUNT[k]));
}
/** Puts right what a loaded career says about schools and the other leagues. A career without any of it is left as it was. */
export function cleanLadder(c: Career) {
  if (c.level !== undefined && c.level !== "hs" && c.level !== "college") delete c.level;
  if (c.level === "college" && !c.teams.every((t) => num(t.school) && COLLEGES[t.school])) c.teams.forEach((t, i) => { t.school = i; });
  if (c.ladder === undefined && !c.level) return;
  if (!whole(c.ladder)) {
    if (!c.level) { delete c.ladder; return; }
    c.ladder = openLadder({ seed: c.seed, pro: "zuno", rep: 30, take: () => c.nextId++ });
  }
  const l = c.ladder!;
  l.pro = l.pro === "nfl" ? "nfl" : "zuno";
  if (l.clubs && !(Array.isArray(l.clubs) && l.clubs.length === 32 && l.clubs.every((t) => isObj(t) && typeof t.city === "string" && typeof t.name === "string" && typeof t.abbr === "string" && pair(t.colors)))) delete l.clubs;
  l.rep = num(l.rep) ? Math.max(0, Math.min(100, l.rep)) : 30;
  if (l.was !== undefined && !num(l.was)) delete l.was;
  for (const k of LEVELS) {
    const x = l.sides[k];
    x.done = x.done === true;
    x.stars = x.stars.filter((s) => okStar(s, COUNT[k]));
    x.champs = x.champs.filter((h) => isObj(h) && num(h.year) && num(h.team) && h.team >= 0 && h.team < COUNT[k] && num(h.over) && h.over >= 0 && h.over < COUNT[k] && nums(h.score, 2));
  }
  l.book = (Array.isArray(l.book) ? l.book : []).filter((b) => isObj(b) && num(b.year) && LEVELS.includes(b.level) && num(b.team) && typeof b.name === "string" && pair(b.colors) && num(b.w) && num(b.l) && num(b.t) && typeof b.finish === "string");
  l.offers = (Array.isArray(l.offers) ? l.offers : []).filter((o) => isObj(o) && LEVELS.includes(o.level) && num(o.team) && o.team >= 0 && o.team < COUNT[o.level] && typeof o.why === "string");
  l.gone = (Array.isArray(l.gone) ? l.gone : []).filter((g) => isObj(g) && num(g.id) && typeof g.name === "string" && LEVELS.includes(g.at) && typeof g.note === "string").slice(0, 60);
  if (l.dress !== undefined && !isObj(l.dress)) delete l.dress;
  if (l.up && !(isObj(l.up) && Array.isArray(l.up.hs) && Array.isArray(l.up.college))) delete l.up;
  if (l.board && !(isObj(l.board) && isObj(l.board.rows) && Object.values(l.board.rows).every((r) => isObj(r) && num(r.stars) && num(r.like) && Array.isArray(r.rivals) && r.rivals.length > 0 && r.rivals.every((v) => nums(v, 2))))) delete l.board;
  if (l.post && !(isObj(l.post) && Array.isArray(l.post.field) && l.post.field.length === 2 && l.post.field.every((f) => Array.isArray(f) && f.every((i) => num(i) && !!c.teams[i])))) delete l.post;
}
