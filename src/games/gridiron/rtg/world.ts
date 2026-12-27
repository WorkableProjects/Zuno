/** The leagues a life is lived in. High school and college are small leagues of the same kind the clubs play in, so games, stats, broadcasts and brains are one and the same. */
import { ensureLiving } from "../gmLiving";
import { autoDepth, generateLeague, type TeamSeed } from "../gmLeague";
import { assignNumber, generatePlayer, ROSTER_TEMPLATE } from "../gmPlayers";
import { clamp, gauss, hashSeed, randInt, rngFor } from "../gmRandom";
import { DEFAULT_RULES, validateRules, type GameRules } from "../gmRules";
import type { Career, Player, ScheduledGame } from "../gmTypes";

export const HS_RULES: Partial<GameRules> = { quarterMinutes: 12, twoMinuteWarning: false, challenges: 0, injuries: 0.5, turnover: 1.15, kicking: 0.8, salaryCap: false, tradeDifficulty: 1 };
export const COLLEGE_RULES: Partial<GameRules> = { quarterMinutes: 15, overtimeRegular: "college", overtimePlayoffs: "college", injuries: 0.8, challenges: 1, salaryCap: false };

export interface Place { seed: TeamSeed; /** How good its starters are, about 44 to 78. */ level: number }
/** One season's league with rosters of the right age and quality. Team 0 is yours. */
export function makeWorld(o: { seed: number; year: number; coach: string; places: Place[]; ages: [number, number]; rules: Partial<GameRules>; schedule: ScheduledGame[] }): Career {
  const L = generateLeague(o.seed, o.places.map((p) => p.seed)), r = rngFor(o.seed, "rosters", o.year), players: Record<number, Player> = {};
  let nextId = 1;
  L.teams.forEach((t, i) => {
    const taken = new Set<number>(), level = o.places[i].level;
    t.dome = false;
    for (const s of Object.values(t.staff)) if (s) s.rating = clamp(s.rating - 8, 35, 90);
    for (const [pos, n] of ROSTER_TEMPLATE) for (let k = 0; k < n; k++) {
      const p = generatePlayer(r, { pos, quality: clamp(gauss(r, level - (k === 0 ? 0 : k === 1 ? 5 : 10), 4.5), 28, 92), id: nextId++, teamId: t.id, age: randInt(r, ...o.ages) });
      p.yrs = 0;
      p.contract = { years: [] };
      // Boys have not grown into their bodies yet.
      if (o.ages[1] < 19) { p.weightLb = Math.round((p.weightLb ?? 210) * 0.87); p.look = { skin: hashSeed("skin", o.seed, p.id) % 8, beard: "none" }; }
      assignNumber(r, p, taken);
      players[p.id] = p;
    }
    autoDepth(t, players);
  });
  const c: Career = {
    version: 1, seed: o.seed, slot: 0, coachName: o.coach, userTeam: 0, year: o.year, phase: "regular", week: 1, cap: 999, teams: L.teams, players, nextId, schedule: o.schedule, seasonStats: {}, picks: [], prospects: [], scoutPoints: 0,
    inbox: [], offers: [], coachPool: [], history: [], hallOfFame: [], records: {}, trophies: [], jobSecurity: 100, goal: "", training: { focus: "Balanced", intensity: "Normal" }, deadCap: {}, pressPending: false, log: [], updatedAt: 0,
    rules: validateRules({ ...DEFAULT_RULES, ...o.rules }),
  };
  ensureLiving(c);
  return c;
}

/** Everybody plays every week; you meet `mine` in order, home and away in turn. The rest are paired off among themselves. */
export function weekly(teams: number, mine: number[], seed: number, from = 1): ScheduledGame[] {
  const out: ScheduledGame[] = [];
  let id = 1;
  mine.forEach((opp, i) => {
    const week = from + i, home = i % 2 === 0, r = rngFor(seed, "pairs", week), rest = Array.from({ length: teams }, (_, t) => t).filter((t) => t !== 0 && t !== opp).map((t) => ({ t, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.t);
    out.push({ id: id++, week, home: home ? 0 : opp, away: home ? opp : 0 });
    for (let k = 0; k + 1 < rest.length; k += 2) out.push({ id: id++, week, home: rest[k], away: rest[k + 1] });
  });
  return out;
}
export const recordOf = (c: Career, team: number): [number, number] => c.schedule.reduce<[number, number]>((n, g) => {
  if (!g.result || (g.home !== team && g.away !== team)) return n;
  const [h, a] = g.result.score, us = g.home === team ? h : a, them = g.home === team ? a : h;
  return us >= them ? [n[0] + 1, n[1]] : [n[0], n[1] + 1];
}, [0, 0]);
export const pointsOf = (c: Career, team: number): number => c.schedule.reduce((n, g) => (!g.result || (g.home !== team && g.away !== team) ? n : n + (g.result.score[0] - g.result.score[1]) * (g.home === team ? 1 : -1)), 0);
