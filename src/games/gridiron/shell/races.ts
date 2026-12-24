/** Who leads what right now: power rankings, players of the week, the chase for the last playoff places. Plain sums over the season so far. */
import { statScore } from "../gmCareer";
import { computeStandings, playoffSeeds, recordText, teamRating } from "../gmLeague";
import type { Career, Player, ScheduledGame, StatLine } from "../gmTypes";

const share = (w: number, l: number, t: number) => (w + l + t ? (w + t / 2) / (w + l + t) : 0.5);
export interface Ranked { id: number; /** Places gained since last week, or null when there was no last week. */ up: number | null; record: string; why: string }
function strength(c: Career, games: ScheduledGame[]): number[] {
  const st = computeStandings(c.teams, games);
  return c.teams.map((t) => {
    const mine = games.filter((g) => g.result && (g.home === t.id || g.away === t.id)).sort((a, b) => a.week - b.week);
    const margin = (g: ScheduledGame) => { const [h, a] = g.result!.score; return g.home === t.id ? h - a : a - h; };
    const late = mine.slice(-3), s = st[t.id];
    const avg = (l: ScheduledGame[]) => (l.length ? l.reduce((n, g) => n + Math.max(-21, Math.min(21, margin(g))), 0) / l.length : 0);
    return share(s.w, s.l, s.t) * 60 + avg(mine) * 1.1 + avg(late) * 0.7 + teamRating(t, c.players).ovr * 0.55;
  });
}
/** Every club in order: record, margins, the last three games and the roster itself. */
export function powerRankings(c: Career): Ranked[] {
  const played = c.schedule.filter((g) => g.result && !g.round), last = Math.max(0, ...played.map((g) => g.week));
  const order = (games: ScheduledGame[]) => { const v = strength(c, games); return c.teams.map((t) => t.id).sort((a, b) => v[b] - v[a] || a - b); };
  const now = order(played), before = last > 1 ? order(played.filter((g) => g.week < last)) : null, st = computeStandings(c.teams, played);
  return now.map((id, i) => {
    const s = st[id], g = played.find((x) => x.week === last && (x.home === id || x.away === id));
    const mine = g ? (g.home === id ? g.result!.score : [g.result!.score[1], g.result!.score[0]]) : null, opp = g ? c.teams[g.home === id ? g.away : g.home] : null;
    const why = mine && opp ? `${mine[0] > mine[1] ? "Beat" : mine[0] < mine[1] ? "Lost to" : "Tied"} the ${opp.name} ${Math.max(...mine)}-${Math.min(...mine)}` : last ? "Had the week off" : "Nothing played yet";
    return { id, up: before ? before.indexOf(id) - i : null, record: recordText(s), why };
  });
}

const OFF = ["QB", "RB", "FB", "WR", "TE"], DEF = ["DE", "DT", "OLB", "MLB", "CB", "FS", "SS"];
export interface Star { p: Player; line: string; g: ScheduledGame }
/** What he did in one game, the numbers that matter for his position. */
export function gameLine(p: Player, s: StatLine): string {
  const say = (v: number, one: string, many = `${one}s`) => (v ? `${v} ${v === 1 ? one : many}` : "");
  const list = p.pos === "QB" ? [say(s.pYds, "yard"), say(s.pTd, "touchdown"), say(s.rYds > 25 ? s.rYds : 0, "rushing yard"), say(s.pInt, "interception")]
    : p.pos === "RB" || p.pos === "FB" ? [say(s.rYds, "rushing yard"), say(s.rTd + s.recTd, "touchdown"), say(s.rec, "catch", "catches")]
      : p.pos === "WR" || p.pos === "TE" ? [say(s.rec, "catch", "catches"), say(s.recYds, "yard"), say(s.recTd, "touchdown")]
        : p.pos === "K" ? [say(s.fgm, "field goal"), say(s.xpm, "extra point")] : [say(s.sck, "sack"), say(s.dInt, "interception"), say(s.tkl, "tackle"), say(s.defTd, "touchdown")];
  return list.filter(Boolean).slice(0, 3).join(", ");
}
/** The best on each side of the ball in a set of finished games. */
export function starsOf(c: Career, games: ScheduledGame[]): { offense: Star | null; defense: Star | null } {
  // Games from before the best performances were kept cannot be compared fairly.
  if (games.some((g) => g.result && !g.result.stars)) return { offense: null, defense: null };
  const best = (pos: readonly string[]): Star | null => {
    let top: Star | null = null, v = -1e9;
    for (const g of games) if (g.result) for (const { id, line: s } of g.result.stars!) {
      const p = c.players[id];
      if (!p || !pos.includes(p.pos)) continue;
      const won = p.teamId === g.home ? g.result.score[0] > g.result.score[1] : g.result.score[1] > g.result.score[0], x = statScore(p, s) + (won ? 6 : 0);
      if (x > v) { v = x; top = { p, line: gameLine(p, s), g }; }
    }
    return top;
  };
  return { offense: best(OFF), defense: best(DEF) };
}

export interface Hunt { id: number; record: string; /** Games behind the last place that gets in. */ behind: number; out: boolean }
/** The clubs outside the field in one conference, nearest first. */
export function inTheHunt(c: Career, conf: number, field: number): Hunt[] {
  const st = computeStandings(c.teams, c.schedule), seeds = playoffSeeds(conf, c.teams, st, c.schedule, c.seed), last = st[seeds[field - 1]];
  const left = (id: number) => c.schedule.filter((g) => !g.round && !g.result && (g.home === id || g.away === id)).length;
  const rest = c.teams.filter((t) => t.conf === conf && !seeds.slice(0, field).includes(t.id)).map((t) => t.id).sort((a, b) => share(st[b].w, st[b].l, st[b].t) - share(st[a].w, st[a].l, st[a].t) || st[b].pf - st[b].pa - (st[a].pf - st[a].pa));
  return rest.map((id) => { const s = st[id], behind = (last.w - s.w + (s.l - last.l)) / 2; return { id, record: recordText(s), behind: Math.max(0, behind), out: s.w + left(id) < last.w }; });
}
