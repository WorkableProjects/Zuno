/**
 * A copy of the game as the viewer knows it. Panels, cards and shows read this and never the live GameState,
 * so nothing can give away a play that is still running. Every number is the engine's own, or counted from its plays.
 */
import type { Drive, GameState, PlayRecord } from "../gmEngine";
import { shortName } from "../gmPlayers";
import type { Player, StatLine, Team, TeamGameStats, Weather } from "../gmTypes";
import type { Seen } from "./bugState";

export interface View {
  /** [home, away] */
  teams: [Team, Team];
  players: Record<number, Player>;
  weather: Weather;
  playoff: boolean;
  neutral: boolean;
  seed: number;
  /** The side that kicked off to start the game. */
  openingKick: 0 | 1;
  toss?: GameState["toss"];
  team: [TeamGameStats, TeamGameStats];
  stats: Record<number, StatLine>;
  plays: PlayRecord[];
  drives: Drive[];
  injuries: GameState["injuries"];
  log: string[];
  qScores: [number[], number[]];
  score: [number, number];
}

export const other = (s: 0 | 1): 0 | 1 => (s === 0 ? 1 : 0);
export const SIDES: Array<0 | 1> = [0, 1];

/** What a scorebug counts, from every play that has been seen: right after a skip and in a game that was picked up again. */
export interface Count { tds: [number, number]; sacks: [number, number]; takes: [number, number]; /** The most each side has trailed by. */ worst: [number, number]; /** Whose the last scores were, tries left out. */ scorers: Array<0 | 1> }
export function countOf(plays: PlayRecord[]): Count {
  const c: Count = { tds: [0, 0], sacks: [0, 0], takes: [0, 0], worst: [0, 0], scorers: [] };
  let was: [number, number] = [0, 0];
  for (const r of plays) {
    const o = r.spec.outcome, d = other(r.poss), sp = r.spec.special;
    for (const s of SIDES) { const up = r.score[s] - was[s]; if (up === 6) c.tds[s]++; if (up > 0 && sp !== "pat" && sp !== "twopoint") c.scorers.push(s); c.worst[s] = Math.max(c.worst[s], r.score[other(s)] - r.score[s]); }
    if (o.kind === "sack") c.sacks[d]++;
    if (!sp && (o.kind === "interception" || (o.kind === "fumble" && o.recoveredByDefense))) c.takes[d]++;
    was = r.score;
  }
  return c;
}

/** Which drive a snap belongs to. The engine opens the next drive before it files a play that ended the last one. */
export function driveOf(r: PlayRecord): number {
  const o = r.spec.outcome;
  const sp = r.spec.special;
  const ended = o.kind === "penalty" ? false : sp ? sp === "punt" || (sp === "fg" && !o.good) : o.kind === "interception" || (o.kind === "fumble" && !!o.recoveredByDefense) || !!o.turnoverOnDowns;
  return r.drive - (ended ? 1 : 0);
}
const isScrimmage = (r: PlayRecord) => r.spec.special === null;

export function snapView(g: GameState): View {
  const count = new Map<number, number>();
  for (const r of g.plays) if (isScrimmage(r)) count.set(driveOf(r), (count.get(driveOf(r)) ?? 0) + 1);
  return {
    teams: [g.home, g.away],
    players: g.players,
    weather: g.weather,
    playoff: g.playoff,
    neutral: g.neutral,
    seed: g.seed,
    openingKick: g.openingKick,
    toss: g.toss,
    team: [{ ...g.team[0] }, { ...g.team[1] }],
    stats: Object.fromEntries(Object.entries(g.stats).map(([k, v]) => [k, { ...v }])) as Record<number, StatLine>,
    plays: g.plays.slice(),
    drives: g.drives.map((d, i) => ({ ...d, plays: count.get(i) ?? 0 })),
    injuries: g.injuries.slice(),
    log: g.log.slice(-8),
    qScores: [g.qScores[0].slice(), g.qScores[1].slice()],
    score: [g.score[0], g.score[1]],
  };
}

export const playerName = (v: View, id: number) => (v.players[id] ? shortName(v.players[id]) : "");
export const sideOfTeam = (v: View, teamId: number | null | undefined): 0 | 1 | null => (teamId === v.teams[0].id ? 0 : teamId === v.teams[1].id ? 1 : null);

/** Seconds since kickoff. Overtime periods follow regulation. */
export const gameTime = (quarter: number, clock: number, playoff: boolean) => (quarter <= 4 ? (quarter - 1) * 900 + (900 - clock) : 3600 + (quarter - 5) * 900 + ((playoff ? 900 : 600) - clock));

/** Seconds a drive has taken, up to the last play seen. */
export function driveSeconds(v: View, i: number): number {
  const d = v.drives[i];
  if (!d) return 0;
  let end = gameTime(d.quarter, d.startClock, v.playoff);
  for (const r of v.plays) {
    if (driveOf(r) !== i || !r.after || r.spec.special === "kickoff" || r.spec.special === "onside") continue;
    end = Math.max(end, r.after.quarter === r.quarter ? gameTime(r.quarter, r.after.clock, v.playoff) : gameTime(r.quarter, 0, v.playoff));
  }
  return end - gameTime(d.quarter, d.startClock, v.playoff);
}
export interface DriveNow {
  index: number;
  side: 0 | 1;
  plays: number;
  yards: number;
  seconds: number;
  start: number;
  result: string;
}
/** The drive in progress, or the last one. */
export function currentDrive(v: View, seen: Seen, index = v.drives.length - 1): DriveNow | null {
  const d = v.drives[index];
  if (!d) return null;
  const open = !d.result && seen.poss === d.team;
  return { index, side: d.team, plays: d.plays, yards: open ? seen.ballOn - d.start : d.yards, seconds: driveSeconds(v, index), start: d.start, result: d.result };
}

export interface Rate {
  made: number;
  of: number;
}
/** Trips inside the 20 (a snap from there) and touchdowns on them. */
export function redZone(v: View, side: 0 | 1): Rate {
  const trips = new Set(v.plays.filter((r) => r.poss === side && r.ballOn >= 80 && (isScrimmage(r) || r.spec.special === "fg")).map(driveOf));
  let made = 0;
  for (const i of trips) if (v.drives[i]?.result === "Touchdown") made++;
  return { made, of: trips.size };
}
export const thirdDown = (v: View, side: 0 | 1): Rate => ({ made: v.team[side].thirdConv, of: v.team[side].thirdAtt });

const calledPass = (r: PlayRecord) => isScrimmage(r) && !!r.spec.off && r.spec.off.type !== "run" && r.spec.off.type !== "kneel" && r.spec.off.type !== "spike" && r.spec.outcome.kind !== "penalty";
const calledRun = (r: PlayRecord) => isScrimmage(r) && r.spec.off?.type === "run" && r.spec.outcome.kind !== "penalty";
/** Passes called out of all plays run, with an optional filter (third downs, one half). */
export function passCalls(v: View, side: 0 | 1, when: (r: PlayRecord) => boolean = () => true): Rate {
  const mine = v.plays.filter((r) => r.poss === side && when(r));
  const made = mine.filter(calledPass).length;
  return { made, of: made + mine.filter(calledRun).length };
}

export function scoreBefore(v: View, i: number): [number, number] {
  return i > 0 ? v.plays[i - 1].score : [0, 0];
}
export interface TurnoverPoints {
  /** Turnovers this side won. */
  won: number;
  points: number;
}
/** Points scored on the takeaway itself or on the possession that followed it. */
export function pointsOffTurnovers(v: View, side: 0 | 1): TurnoverPoints {
  let won = 0;
  let points = 0;
  const gain = (i: number) => v.plays[i].score[side] - scoreBefore(v, i)[side];
  v.plays.forEach((r, i) => {
    const o = r.spec.outcome;
    if (r.poss === side || r.spec.special || !(o.kind === "interception" || (o.kind === "fumble" && o.recoveredByDefense))) return;
    won++;
    points += gain(i);
    for (let j = i + 1; j < v.plays.length; j++) {
      const n = v.plays[j];
      if (n.poss !== side || n.spec.special === "kickoff" || n.spec.special === "onside") break;
      points += gain(j);
    }
  });
  return { won, points };
}

/** Yards from scrimmage by quarter, counted from the plays (matches the team total). */
export function quarterYards(v: View, side: 0 | 1, quarter: number): number {
  return v.plays.reduce((n, r) => (r.poss === side && r.quarter === quarter && isScrimmage(r) && ["run", "scramble", "complete", "sack", "fumble"].includes(r.spec.outcome.kind) ? n + r.spec.outcome.yards : n), 0);
}

/** The same weights the engine uses to choose the player of the game. */
export const impact = (s: StatLine) => s.pYds / 25 + s.pTd * 4 - s.pInt * 3 + s.rYds / 10 + s.rTd * 6 + s.recYds / 10 + s.recTd * 6 + s.sck * 4 + s.dInt * 5 + s.tkl * 0.6 + s.ff * 3 + s.fgm * 2 + s.defTd * 6;

const td = (n: number) => (n ? `, ${n} TD` : "");
const plain = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** Today's line for a player, by what he did most. */
export function lineOf(s: StatLine): string {
  if (s.pAtt >= 3) return `${s.pCmp} of ${s.pAtt}, ${s.pYds} yds${td(s.pTd)}${s.pInt ? `, ${s.pInt} INT` : ""}`;
  if (s.defTd || s.dInt || s.sck || s.tkl > s.rec + s.rAtt) return [s.tkl ? plain(s.tkl, "tackle") : "", s.sck ? plain(s.sck, "sack") : "", s.dInt ? `${s.dInt} INT` : "", s.ff ? plain(s.ff, "forced fumble") : "", s.defTd ? `${s.defTd} TD` : ""].filter(Boolean).join(", ");
  if (s.fga || s.xpa) return [s.fga ? `${s.fgm} of ${s.fga} FG` : "", s.xpa ? `${s.xpm} of ${s.xpa} XP` : "", s.longFg ? `long ${s.longFg}` : ""].filter(Boolean).join(", ");
  if (s.rAtt && s.rYds >= s.recYds) return `${s.rAtt} ${s.rAtt === 1 ? "carry" : "carries"}, ${s.rYds} yds${td(s.rTd)}${s.rec ? `, ${s.rec} rec` : ""}`;
  if (s.rec) return `${s.rec} ${s.rec === 1 ? "catch" : "catches"}, ${s.recYds} yds${td(s.recTd)}`;
  if (s.tgt) return `${plain(s.tgt, "target")}, no catches`;
  return s.punts ? `${plain(s.punts, "punt")}, ${Math.round(s.puntYds / s.punts)} avg` : "";
}
export interface PlayerRef {
  id: number;
  name: string;
  pos: string;
  num: number;
  side: 0 | 1;
  line: string;
}
export function playerRef(v: View, id: number, line?: string): PlayerRef {
  const p = v.players[id];
  return { id, name: p ? shortName(p) : "", pos: p?.pos ?? "", num: p?.num ?? 0, side: sideOfTeam(v, p?.teamId) ?? 0, line: line ?? (v.stats[id] ? lineOf(v.stats[id]) : "") };
}
/** The best players so far by impact, highest first. Nobody without a stat is listed. */
export function performers(v: View, n: number, side?: 0 | 1): PlayerRef[] {
  return Object.keys(v.stats)
    .map(Number)
    .filter((id) => {
      const s = sideOfTeam(v, v.players[id]?.teamId);
      return s !== null && (side === undefined || s === side) && impact(v.stats[id]) > 0;
    })
    .sort((a, b) => impact(v.stats[b]) - impact(v.stats[a]) || a - b)
    .slice(0, n)
    .map((id) => playerRef(v, id));
}
export function leaderIn(v: View, side: 0 | 1, key: keyof StatLine): PlayerRef | null {
  let best = -1;
  for (const k in v.stats) {
    const id = Number(k);
    if (sideOfTeam(v, v.players[id]?.teamId) !== side || v.stats[id][key] <= 0) continue;
    if (best < 0 || v.stats[id][key] > v.stats[best][key]) best = id;
  }
  return best < 0 ? null : playerRef(v, best);
}

/** Win probability for the home side before and after each play. */
export const wpBefore = (v: View, i: number) => (i > 0 ? v.plays[i - 1].wp : 0.5);
/** The plays that moved the game most, biggest first. */
export function bestPlays(v: View, n: number, when: (r: PlayRecord) => boolean = () => true): PlayRecord[] {
  return v.plays
    .map((r, i) => ({ r, swing: Math.abs(r.wp - wpBefore(v, i)) }))
    .filter((x) => x.r.big && x.r.spec.outcome.kind !== "penalty" && when(x.r))
    .sort((a, b) => b.swing - a.swing || a.r.n - b.r.n)
    .slice(0, n)
    .map((x) => x.r);
}

/** How much of a moment a play was: what it did to the game, and what it felt like. `power` is its hardest hit or best catch, 0 to 1. */
export function worthOf(r: PlayRecord, swing: number, power: number): number {
  const o = r.spec.outcome;
  if (o.kind === "penalty" || o.kind === "kneel" || o.kind === "spike") return 0;
  const taken = o.kind === "interception" || (o.kind === "fumble" && !!o.recoveredByDefense);
  return (r.mark ? 0.09 * r.mark.tier : 0) + 2.2 * Math.min(0.5, swing) + 0.55 * power + (o.touchdown || o.defTouchdown ? 0.3 : 0) + (taken ? 0.22 : 0) + (o.kind === "sack" ? 0.08 : 0) + Math.min(0.4, Math.max(0, o.yards - 12) / 90);
}
/** The plays people will talk about tomorrow, the best of them first. Only ones `power` knows: null means there is no footage. */
export function greatest(v: View, n: number, power: (r: PlayRecord) => number | null): PlayRecord[] {
  return v.plays
    .flatMap((r, i) => { const p = power(r); return p === null || r.overturned ? [] : [{ r, worth: worthOf(r, Math.abs(r.wp - wpBefore(v, i)), p) }]; })
    .filter((x) => x.worth >= 0.35)
    .sort((a, b) => b.worth - a.worth || a.r.n - b.r.n)
    .slice(0, n)
    .map((x) => x.r);
}

/** How a scoring or big play happened, in a few words: "J. Barr to T. Cole, 24 yards". */
export function howText(r: PlayRecord): string {
  const o = r.spec.outcome;
  const off = r.spec.offPlayers;
  const def = r.spec.defPlayers;
  const yd = (n: number) => `${n} yard${Math.abs(n) === 1 ? "" : "s"}`;
  const nm = (l: typeof off, i?: number) => (i === undefined ? "" : l[i]?.name ?? "");
  if (r.spec.special === "kickoff" || r.spec.special === "punt") return `${def[0]?.name ?? "Return"}, ${o.returnYards ?? 0}-yard ${r.spec.special === "punt" ? "punt" : "kickoff"} return`;
  if (r.spec.special === "fg") return `${off[0]?.name ?? "Kicker"}, ${o.kickDistance ?? 0} yards`;
  if (o.kind === "interception") return `${nm(def, o.defenderIdx)}, ${o.returnYards ? `${o.returnYards}-yard` : "no"} return`;
  if (o.kind === "sack") return `${nm(def, o.defenderIdx)} sacks ${off[0]?.name ?? ""}`;
  if (o.kind === "fumble" && o.recoveredByDefense) return `${nm(off, o.carrierIdx ?? o.targetIdx ?? 6)}, forced by ${nm(def, o.defenderIdx)}`;
  if (o.targetIdx !== undefined) return `${off[0]?.name ?? ""} to ${nm(off, o.targetIdx)}, ${yd(o.yards)}`;
  return `${nm(off, o.carrierIdx ?? 6)}, ${o.yards}-yard run`;
}
