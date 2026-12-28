/**
 * What stands on the strip along the bottom, and how it is dealt out. Every package has its own cards: how wide one has to be to be read,
 * how many it ever puts side by side, how long they stay and how they travel. How many really fit is worked out from the width there is.
 */
import type { Career } from "../gmTypes";
import type { Package } from "./hook/plan";
import { leaderAt, type LeagueGame, type LeagueScore } from "./league";
import { leaderIn, lineOf, performers, thirdDown, type View } from "./view";

export interface TickerSpec {
  /** Pixels one score needs, the space between two, and the most that ever stand there. 0: they run past in one long line. */
  card: number; gap: number; most: number;
  /** Pixels a line of statistics needs. */
  stat: number;
  /** Milliseconds a page stays, how long it takes to slide away, and to come down. */
  stay: number; away: number; land: number;
  /** Milliseconds each card waits for the one before it: 0 when the package is one solid plate. */
  step: number;
  /** Pixels it goes sideways on the way down, so that a slanted card slides along its own edge. */
  lean: number;
  /** How it settles. */
  set: string;
}
const SOFT = "cubic-bezier(.16, 1, .3, 1)", FIRM = "cubic-bezier(.2, .8, .2, 1)", GIVE = "cubic-bezier(.3, 1.25, .5, 1)";
const T = (card: number, gap: number, most: number, stat: number, stay: number, away: number, land: number, step: number, lean = 0, set = SOFT): TickerSpec => ({ card, gap, most, stat, stay, away, land, step, lean, set });
export const TICKERS: Record<Package, TickerSpec> = {
  tw: T(300, 14, 3, 420, 4800, 220, 340, 35, -14, GIVE), sc: T(284, 6, 4, 410, 6400, 260, 380, 45, 0, FIRM), colossus: T(330, 8, 3, 440, 7200, 420, 720, 90, 0, FIRM),
  d3: T(300, 10, 3, 400, 6200, 320, 520, 45, 0, FIRM), cbs: T(290, 10, 3, 400, 6200, 300, 520, 40), fox: T(520, 0, 1, 520, 4200, 220, 380, 0, 12, FIRM), nbc: T(250, 4, 4, 380, 6800, 340, 620, 60),
  tnf: T(330, 10, 2, 430, 5200, 280, 460, 45), espn: T(270, 0, 0, 420, 5600, 260, 420, 0, 0, FIRM), nfln: T(262, 3, 4, 390, 6400, 240, 400, 0, 0, FIRM), netflix: T(250, 10, 4, 390, 7000, 380, 700, 35),
  yt: T(270, 10, 3, 390, 6000, 280, 520, 45, 0, GIVE), hs: T(560, 0, 1, 560, 5200, 340, 560, 0), college: T(270, 10, 4, 400, 6800, 320, 560, 50, 0, GIVE), zuno: T(290, 12, 3, 410, 5800, 260, 460, 40, 12),
  prime: T(290, 10, 3, 400, 6800, 420, 760, 0), classic: T(280, 34, 0, 420, 5800, 300, 500, 0, 0, FIRM), one: T(310, 10, 2, 410, 5400, 300, 560, 50, 0, GIVE), vision: T(300, 34, 0, 460, 5800, 300, 480, 0, 0, FIRM),
  press: T(240, 0, 5, 380, 7800, 380, 640, 0), arcade: T(290, 10, 3, 420, 6000, 260, 420, 30, 0, FIRM), chalk: T(290, 10, 3, 400, 6600, 340, 600, 55), varsity: T(290, 10, 3, 430, 6600, 320, 620, 70, 0, GIVE),
  gala: T(560, 0, 1, 560, 5600, 420, 760, 0),
};
/** How many of `card` pixels fit side by side in `width`, padding included. Always one. */
export const fits = (width: number, card: number, gap: number, most: number): number => Math.max(1, Math.min(most || 99, Math.floor((width - 24 + gap) / (card + gap))));

export interface Stat { key: string; /** Whose colours it wears. */ team: string; label: string; text: string }
export type Leaf = { kind: "scores"; games: LeagueScore[]; across: number } | { kind: "run"; games: LeagueScore[] } | { kind: "stats"; stats: Stat[]; across: number };

/** What there is to say about this game: only from what has been seen, so a snap still in the air is never given away. */
export function ownStats(v: View): Stat[] {
  if (!v.plays.length) return [];
  const [home, away] = v.teams, out: Stat[] = [], put = (key: string, team: string, label: string, text: string) => { if (text) out.push({ key, team, label, text }); };
  const side = [1, 0] as const, club = (s: 0 | 1) => v.teams[s].abbr;
  for (const [key, label] of [["pYds", "Passing"], ["rYds", "Rushing"], ["recYds", "Receiving"]] as const) for (const s of side) { const p = leaderIn(v, s, key); if (p) put(`${key}${s}`, club(s), label, `${p.name} ${key === "rYds" ? lineOf({ ...v.stats[p.id], pAtt: 0, recYds: -1 }) : key === "recYds" ? lineOf({ ...v.stats[p.id], pAtt: 0, rAtt: 0 }) : p.line}`); }
  put("yards", v.team[0].totalYds >= v.team[1].totalYds ? home.abbr : away.abbr, "Total yards", `${away.abbr} ${v.team[1].totalYds}, ${home.abbr} ${v.team[0].totalYds}`);
  const t = side.map((s) => thirdDown(v, s));
  if (t[0].of + t[1].of > 0) put("third", t[0].made >= t[1].made ? away.abbr : home.abbr, "Third down", `${away.abbr} ${t[0].made} of ${t[0].of}, ${home.abbr} ${t[1].made} of ${t[1].of}`);
  if (v.team[0].turnovers + v.team[1].turnovers > 0) put("turnovers", v.team[0].turnovers > v.team[1].turnovers ? home.abbr : away.abbr, "Turnovers", `${away.abbr} ${v.team[1].turnovers}, ${home.abbr} ${v.team[0].turnovers}`);
  for (const p of performers(v, 6)) if (v.players[p.id] && (v.stats[p.id].sck || v.stats[p.id].dInt) && !v.stats[p.id].pAtt) { put("defense", club(p.side), "Defense", `${p.name} ${p.line}`); break; }
  return out;
}
/** The best man of each other game, at the same moment its score is shown for. A game known only by its result has nothing to add. */
export function leagueStats(games: readonly LeagueGame[], at: number, c: Pick<Career, "players" | "teams">): Stat[] {
  return games.flatMap((g, i) => {
    const what = (["pass", "run", "catch"] as const)[i % 3], x = leaderAt(g, at, what), p = x && c.players[x.id];
    if (!x || !p) return [];
    return [{ key: `g${g.id}`, team: c.teams.find((t) => t.id === p.teamId)?.abbr ?? g.home, label: { pass: "Passing", run: "Rushing", catch: "Receiving" }[what], text: `${p.first[0]}. ${p.last} ${x.yards} yds${x.td ? `, ${x.td} TD` : ""}` }];
  });
}
/**
 * The pages, in order. No other game on: statistics, and nothing but. A few games: a page of statistics after every page of scores.
 * A full Sunday: the scores go round, and one page of statistics stands at the end of them.
 */
export function deal(spec: TickerSpec, width: number, games: LeagueScore[], stats: Stat[]): Leaf[] {
  const wide = fits(width, spec.stat, spec.gap, Math.max(1, spec.most || 3)), pages = <T,>(l: readonly T[], n: number) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
  const talk: Leaf[] = pages(stats, wide).map((s) => ({ kind: "stats", stats: s, across: wide }));
  if (!games.length) return talk;
  const across = fits(width, spec.card, spec.gap, spec.most), long = spec.most === 0 && games.length * (spec.card + spec.gap) > width;
  const scores: Leaf[] = long ? [{ kind: "run", games }] : pages(games, across).map((g) => ({ kind: "scores", games: g, across: Math.min(across, spec.most ? across : g.length) }));
  if (!talk.length) return scores;
  if (games.length > 6 || long) return [...scores, talk[0], ...(talk[1] ? [...scores, talk[1]] : [])];
  // Every page of statistics gets its turn, each behind a page of scores.
  return Array.from({ length: Math.max(scores.length, talk.length) }, (_, i) => [scores[i % scores.length], talk[i % talk.length]]).flat();
}
/** How long a page stays. A line that runs past stays until all of it has been by. */
export const stays = (spec: TickerSpec, l: Leaf): number => (l.kind === "run" ? l.games.length * 6500 : l.kind === "stats" ? Math.max(5200, spec.stay) : spec.stay);
