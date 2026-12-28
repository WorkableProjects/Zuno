/**
 * Around the league, while your own game goes on. Every pop-up is worked out from the career as it stands this minute: the other
 * games at the same moment of their own evening, the table as it would be if everything ended now, and where the men on this field
 * stand among the league's best. One subject at a time, never the same twice running, and nothing that is not true.
 */
import { groupName, LEVEL } from "../gmWords";
import { CONF_NAMES, computeStandings, divisionOrder, playoffSeeds, recordText } from "../gmLeague";
import { newsFeed } from "../gmLiving";
import { shortName } from "../gmPlayers";
import type { Career, ScheduledGame, StatLine } from "../gmTypes";
import type { Show } from "./director";
import type { LeagueScore } from "./league";
import type { View } from "./view";

export type AroundTopic = "scores" | "division" | "picture" | "leaders" | "form" | "next" | "wire";
export interface AroundRow { team: number; label: string; value: string; note?: string; /** One of the two clubs on this field, or a man of theirs. */ here?: 0 | 1 }
export interface Around { topic: AroundTopic; title: string; note: string; rows: AroundRow[]; say: string }
export const TOPICS: readonly AroundTopic[] = ["scores", "division", "leaders", "picture", "form", "wire", "next"];

/** The schedule as if every game ended with the score it has now, this one included. */
export function asItStands(c: Career, game: ScheduledGame, score: readonly [number, number], league: readonly LeagueScore[]): ScheduledGame[] {
  const now = new Map(league.map((g) => [g.id, g.score]));
  now.set(game.id, [score[0], score[1]]);
  return c.schedule.map((g) => (!g.result && now.has(g.id) ? { ...g, result: { score: now.get(g.id)! } as ScheduledGame["result"] } : g));
}
const NUMBERS: Array<{ key: keyof StatLine; name: string; unit: string }> = [
  { key: "pYds", name: "Passing yards", unit: "yards" }, { key: "rYds", name: "Rushing yards", unit: "yards" }, { key: "recYds", name: "Receiving yards", unit: "yards" }, { key: "sck", name: "Sacks", unit: "sacks" }, { key: "dInt", name: "Interceptions", unit: "interceptions" }, { key: "pTd", name: "Touchdown passes", unit: "touchdowns" }, { key: "tkl", name: "Tackles", unit: "tackles" },
];
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** One subject, or null when there is nothing to tell about it. `turn` moves on through scores, divisions and numbers. */
export function aroundOf(topic: AroundTopic, s: Show, v: View, score: readonly [number, number], league: readonly LeagueScore[], turn: number): Around | null {
  const { c, game, teams } = s, id = (i: 0 | 1) => teams[i].id, here = (t: number): 0 | 1 | undefined => (t === id(0) ? 0 : t === id(1) ? 1 : undefined), side = (turn % 2) as 0 | 1;
  const byAbbr = (a: string) => c.teams.find((t) => t.abbr === a)?.id ?? 0;
  const make = (x: Omit<Around, "say" | "topic">): Around | null => (x.rows.length ? { topic, ...x, say: `${x.title}. ${x.rows.slice(0, 4).map((r) => `${r.label}: ${r.value}`).join(". ")}.` } : null);
  if (topic === "scores") {
    if (game.round || league.length < 2) return null;
    // The close ones first, then on through the rest.
    const live = [...league].sort((a, b) => Number(a.final) - Number(b.final) || Math.abs(a.score[0] - a.score[1]) - Math.abs(b.score[0] - b.score[1]) || a.id - b.id), from = (turn * 3) % live.length, list = live.slice(from).concat(live.slice(0, from)).slice(0, 4);
    return make({ title: "Around the league", note: "Right now", rows: list.map((g) => ({ team: byAbbr(g.score[0] >= g.score[1] ? g.home : g.away), label: `${g.away} at ${g.home}`, value: `${g.score[1]} - ${g.score[0]}`, note: g.state })) });
  }
  if (game.round || game.special) return null;
  const sched = asItStands(c, game, score, league), st = computeStandings(c.teams, sched), any = league.some((g) => !g.final) || score[0] + score[1] > 0;
  if (topic === "division") {
    if (game.week < 2) return null;
    const t = teams[side], order = divisionOrder(t.conf, t.div, c.teams, st, sched, c.seed);
    return make({ title: groupName(t), note: any ? "If every game ended now" : "Standings", rows: order.map((x) => ({ team: x, label: c.teams[x].name, value: recordText(st[x]), note: st[x].streak ? `${st[x].streak > 0 ? "Won" : "Lost"} ${Math.abs(st[x].streak)}` : "", here: here(x) })) });
  }
  if (topic === "picture") {
    if (game.week < 7 || LEVEL === "college") return null;
    const conf = teams[side].conf, seeds = playoffSeeds(conf, c.teams, st, sched, c.seed);
    return make({ title: `${CONF_NAMES[conf]} playoff picture`, note: "If the season ended now", rows: seeds.map((x, i) => ({ team: x, label: c.teams[x].name, value: recordText(st[x]), note: `${i + 1}${i < 4 ? "" : ", wild card"}`, here: here(x) })) });
  }
  if (topic === "leaders") {
    if (game.week < 2) return null;
    for (let k = 0; k < NUMBERS.length; k++) {
      const n = NUMBERS[(turn + k) % NUMBERS.length];
      // This game counts as well, up to the last whistle.
      const all = Object.keys({ ...c.seasonStats, ...v.stats }).map(Number).map((pid) => ({ p: c.players[pid], n: (c.seasonStats[pid]?.[n.key] ?? 0) + (v.stats[pid]?.[n.key] ?? 0) })).filter((x) => x.p && x.p.teamId !== null && x.n > 0).sort((a, b) => b.n - a.n || a.p.id - b.p.id);
      const at = all.findIndex((x) => here(x.p.teamId!) !== undefined);
      if (at < 0 || at > 24 || all.length < 5) continue;
      const rows = all.slice(0, 3).map((x, i) => ({ team: x.p.teamId!, label: shortName(x.p), value: String(x.n), note: nth(i + 1), here: here(x.p.teamId!) }));
      if (at > 2) rows.push({ team: all[at].p.teamId!, label: shortName(all[at].p), value: String(all[at].n), note: nth(at + 1), here: here(all[at].p.teamId!) });
      return make({ title: n.name, note: "This season, tonight included", rows });
    }
    return null;
  }
  if (topic === "form") {
    const base = computeStandings(c.teams, c.schedule), best = Object.values(base).filter((x) => Math.abs(x.streak) >= 3).sort((a, b) => Math.abs(b.streak) - Math.abs(a.streak) || a.teamId - b.teamId);
    if (best.length < 2) return null;
    const rows = best.slice(0, 4), mine = best.find((x) => here(x.teamId) !== undefined && !rows.includes(x));
    if (mine) rows[3] = mine;
    return make({ title: "Hot and cold", note: "Streaks before tonight", rows: rows.map((x) => ({ team: x.teamId, label: c.teams[x.teamId].name, value: `${x.streak > 0 ? "Won" : "Lost"} ${Math.abs(x.streak)}`, note: recordText(x), here: here(x.teamId) })) });
  }
  if (topic === "next") {
    const rows = ([0, 1] as const).map((i): AroundRow | null => {
      const g = c.schedule.filter((x) => !x.result && x.week > game.week && (x.home === id(i) || x.away === id(i))).sort((a, b) => a.week - b.week)[0];
      if (!g) return null;
      const foe = g.home === id(i) ? g.away : g.home;
      return { team: foe, label: `${teams[i].name} next`, value: `${g.home === id(i) ? "vs" : "at"} ${c.teams[foe].name}`, note: `Week ${g.week}, ${recordText(st[foe])}`, here: i };
    }).filter((x): x is AroundRow => !!x);
    return make({ title: "Looking ahead", note: `Week ${game.week + 1}`, rows });
  }
  // Injuries, trades and streaks from the league's own news of the last days.
  const rows = newsFeed(c).filter((n) => n.year === c.year && ["trade", "injury", "holdout"].includes(n.kind) && n.teamId !== undefined).slice(0, 12);
  const pick = rows[turn % Math.max(1, rows.length)];
  return pick ? make({ title: "League wire", note: pick.week, rows: [{ team: pick.teamId!, label: c.teams[pick.teamId!].name, value: pick.title, here: here(pick.teamId!) }] }) : null;
}

/** The next one that has something to say, never the subject of the last time. */
export function nextAround(s: Show, v: View, score: readonly [number, number], league: readonly LeagueScore[], turn: number, before: string): Around | null {
  for (let i = 0; i < TOPICS.length; i++) {
    const t = TOPICS[(turn + i) % TOPICS.length];
    if (t === before) continue;
    const a = aroundOf(t, s, v, score, league, turn);
    if (a) return a;
  }
  return null;
}
