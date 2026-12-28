/** Stars, tape and offers in high school; what the pro clubs think of you afterwards. Everybody changes his mind for a reason that can be read. */
import { clamp, gauss, hashSeed, rngFor } from "../gmRandom";
import type { Team } from "../gmTypes";
import { overallOf } from "./growth";
import type { GameGrade } from "./impact";
import type { Life } from "./life";
import { COLLEGES, schemeOf } from "./schools";

/** One to five stars from the tape, and what your body promises. */
export const recruitStars = (l: Life): number => { const p = l.world!.players[l.man], v = l.tape * 0.62 + (overallOf(p) - 48) * 1.1 + (p.pot - 70) * 0.35; return clamp(Math.round((v / 17) * 2) / 2, 1, 5); };

export interface Vow { text: string; by: string; kind: "start" | "throw" | "title" | "stay"; due: number; kept?: boolean }
export interface Offer {
  school: number;
  /** 1 you start, 2 you compete, 3 you wait. */
  chart: 1 | 2 | 3;
  fit: number;
  miles: number;
  pros: number;
  pays: number;
  coach: string;
  promise: Vow | null;
  since: number;
  walkOn?: boolean;
}
const COACHES = ["Ray Dolan", "Marv Tillery", "Curtis Beaumont", "Hank Sorrell", "Alvin Pruitt", "Gordon Leary", "Sam Okafor", "Vince Caldera", "Ernie Voss", "Lyle Whitcomb", "Dale Hargrove", "Tony Marchetti"];
/** After each game some schools have seen enough. The good ones watch longer. */
export function newOffers(l: Life): Offer[] {
  const stars = recruitStars(l), r = rngFor(l.seed, "offers", l.week), have = new Set(l.offers.map((o) => o.school)), out: Offer[] = [];
  for (const c of COLLEGES) {
    if (have.has(c.id)) continue;
    const gap = c.stars - stars, eye = (hashSeed(l.seed, "eye", c.id) % 100) / 100, chance = gap > 1 ? 0.004 : gap > 0.4 ? 0.03 : gap > -1 ? 0.075 : 0.045;
    if (r() > chance * (0.5 + eye)) continue;
    out.push(offerFrom(l, c.id, stars));
  }
  return out.sort((a, b) => COLLEGES[b.school].stars - COLLEGES[a.school].stars).slice(0, 3);
}
export function offerFrom(l: Life, id: number, stars = recruitStars(l), walkOn = false): Offer {
  const c = COLLEGES[id], r = rngFor(l.seed, "offer", id), chart = walkOn ? 3 : stars - c.stars > 0.6 ? 1 : stars - c.stars > -0.6 ? 2 : 3;
  const p = l.world?.players[l.man], scheme = schemeOf(id), like: Record<string, string[]> = { "Pocket Passer": ["Pro-Style", "West Coast"], Scrambler: ["Spread"], "Field General": ["West Coast", "Pro-Style"], Gunslinger: ["Air Raid"] };
  const fit = clamp((like[p?.archetype ?? ""]?.includes(scheme) ? 82 : 55) + Math.round(gauss(r, 0, 8)), 30, 98), coach = COACHES[hashSeed("coach", id) % COACHES.length];
  const promise: Vow | null = walkOn ? null : r() < 0.55 ? (chart === 1 ? { kind: "throw", text: "We will throw it thirty times a game", by: coach, due: 6 } : chart === 2 ? { kind: "start", text: "Work, and you start by the fourth week", by: coach, due: 4 } : { kind: "title", text: "You will play for a championship here", by: coach, due: 13 }) : null;
  return { school: id, chart: chart as 1 | 2 | 3, fit, miles: Math.round(40 + r() * 2300), pros: Math.max(0, Math.round(c.stars * 4 + gauss(r, 0, 4))), pays: walkOn ? 0 : [0, 0, 60, 180, 500, 1400][Math.round(c.stars)], coach, promise, since: l.week, ...(walkOn ? { walkOn } : {}) };
}
/** Nobody is left out: a small school always has room for a man who asks. */
export const walkOns = (l: Life): Offer[] => COLLEGES.filter((c) => c.stars <= 2).sort((a, b) => hashSeed(l.seed, "ask", a.id) - hashSeed(l.seed, "ask", b.id)).slice(0, 2).map((c) => offerFrom(l, c.id, 1, true));
export const chartWord = (o: Pick<Offer, "chart" | "walkOn">) => (o.walkOn ? "You walk on and earn it" : ["", "The job is yours", "You compete for it in camp", "You start behind somebody"][o.chart]);

// ---------------------------------------------------------------------------
// Your stock

export interface View { club: number; /** 0 to 100: how much they like you. */ like: number; /** 0 to 1: how well they know you. */ know: number; wants: "arm" | "mind" | "legs" | "winner"; err: number; last: string; move: number }
export function openStock(l: Life, clubs: Team[]): View[] {
  return clubs.map((t) => { const r = rngFor(l.seed, "scout", t.id); return { club: t.id, like: 34 + r() * 14, know: 0.1 + r() * 0.15, wants: (["arm", "mind", "legs", "winner"] as const)[Math.floor(r() * 4)], err: gauss(r, 0, 9), last: "Nobody from here has seen you play yet.", move: 0 }; });
}
export const WANTS = { arm: "a big arm", mind: "a quick mind", legs: "somebody who can move", winner: "a winner" } as const;
/** What one club thinks he is worth, from what it values most. */
const worthTo = (l: Life, v: View): number => {
  const a = l.world!.players[l.man].attrs, o = overallOf(l.world!.players[l.man]);
  const taste = v.wants === "arm" ? (a.thp + a.tad) / 2 : v.wants === "mind" ? a.awr : v.wants === "legs" ? (a.spd + a.agi) / 2 : 50 + l.tape * 0.5;
  return (o - 50) * 1.2 + (taste - 60) * 0.42 + l.tape * 0.36 + v.err;
};
/** After a game: most of an opinion is what it was, and the rest is what they just saw. */
export function watchGame(l: Life, g: GameGrade, against: string) {
  for (const v of l.stock) {
    const there = hashSeed(l.seed, "seat", l.year, l.week, v.club) % 100 < 30 + g.grade * 0.35, was = v.like;
    v.know = Math.min(1, v.know + (there ? 0.045 : 0.015));
    const saw = clamp(worthTo(l, v) + (g.grade - 68) * 0.9 + (v.wants === "winner" ? (g.won ? 5 : -5) : 0), 0, 100);
    v.like = clamp(was + (saw - was) * (there ? 0.13 : 0.05), 0, 100);
    v.move = Math.round((v.like - was) * 10) / 10;
    const best = [...g.plays].sort((a, b) => (g.grade >= 68 ? b.worth - a.worth : a.worth - b.worth))[0];
    v.last = there && best ? `Was there against ${against}. ${best.when}: ${best.why.toLowerCase()}.` : `Read the report on ${against}: grade ${g.grade}.`;
  }
}
/** Rounds one to seven, and eight for not at all. */
export const roundFor = (like: number): number => clamp(8 - (like - 26) / 8.6, 1, 8);
/** The range the public hears. It narrows as they get to know you, and never closes. */
export function range(l: Life): { early: number; late: number; text: string } {
  const top = [...l.stock].sort((a, b) => b.like - a.like).slice(0, 8), like = top.reduce((n, v) => n + v.like, 0) / Math.max(1, top.length), know = l.stock.reduce((n, v) => n + v.know, 0) / Math.max(1, l.stock.length);
  const mid = roundFor(like), wide = 0.35 + 1.7 * (1 - know), early = clamp(mid - wide, 1, 8), late = clamp(mid + wide, 1, 8.4);
  return { early, late, text: early >= 7.6 ? "Not on most boards" : `${half(early)} to ${half(late)}` };
}
const half = (r: number) => { const n = Math.floor(r); if (n >= 8) return "undrafted"; const f = r - n, o = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th"][n - 1]; return `${f < 0.34 ? "early" : f < 0.67 ? "mid" : "late"} ${o}`; };
