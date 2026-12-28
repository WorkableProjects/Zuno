/** The leagues a life is lived in. High school and college are small leagues of the same kind the clubs play in, so games, stats, broadcasts and brains are one and the same. */
import { readLogoImage, type LogoImage } from "../gmLogoImage";
import { schoolMark } from "./marks";
import { ensureLiving } from "../gmLiving";
import { autoDepth, generateLeague, type TeamSeed } from "../gmLeague";
import type { StadiumDesign } from "../gmStadium";
import { assignNumber, generatePlayer, ROSTER_TEMPLATE } from "../gmPlayers";
import { clamp, gauss, hashSeed, randInt, rngFor } from "../gmRandom";
import { DEFAULT_RULES, validateRules, type GameRules } from "../gmRules";
import type { Career, Player, ScheduledGame } from "../gmTypes";

export const HS_RULES: Partial<GameRules> = { quarterMinutes: 12, twoMinuteWarning: false, challenges: 0, injuries: 0.5, turnover: 1.15, kicking: 0.8, salaryCap: false, tradeDifficulty: 1 };
export const COLLEGE_RULES: Partial<GameRules> = { quarterMinutes: 15, overtimeRegular: "college", overtimePlayoffs: "college", injuries: 0.8, challenges: 1, salaryCap: false };

export interface Place { seed: TeamSeed; /** How good its starters are, about 44 to 78. */ level: number; /** What it can afford to build, 1 to 5. */ stars: number; /** A picture for its logo. */ image?: LogoImage }
/** A high school has a few rows on each side and one scoreboard. A college has what its money bought. */
export function ground(stars: number, school: boolean, seed: number): Partial<StadiumDesign> {
  const r = rngFor(seed, "ground"), of = <T,>(...l: T[]): T => l[Math.floor(r() * l.length)];
  if (school) return { shape: "sidelines", lower: 6 + Math.round(stars * 1.6), club: 0, upper: 0, dip: 0, roof: "open", facade: of("brick", "panels"), steel: "s", seats: "grey", seatA: "s", seatB: "a", wall: "a", lights: "towers", screens: "one", screenSize: 60, landmark: of("watertower", "none", "none", "pines"), mow: "bands", grass: of("dry", "natural"), zones: "bare", mid: stars > 3 ? "small" : "none" };
  const big = stars >= 4;
  return { shape: big ? of("bowl", "horseshoe") : stars >= 3 ? of("horseshoe", "sidelines") : "sidelines", lower: 14 + Math.round(stars * 3.4), club: 0, upper: big ? 12 + Math.round(r() * 14) : stars >= 3 ? 8 : 0, dip: 40, roof: "open", facade: of("brick", "columns", "panels"), seats: of("one", "two", "stripes"), seatA: "a", seatB: "b", wall: "a", lights: big ? "banks" : "towers", screens: "ends", screenSize: 60 + stars * 12, zones: of("frame", "slashes", "checks"), zoneInk: "a", mid: big ? "huge" : "crest" };
}
/** One season's league with rosters of the right age and quality. Team 0 is yours. */
export function makeWorld(o: { seed: number; year: number; coach: string; places: Place[]; ages: [number, number]; rules: Partial<GameRules>; schedule: ScheduledGame[] }): Career {
  const L = generateLeague(o.seed, o.places.map((p) => p.seed)), r = rngFor(o.seed, "rosters", o.year), players: Record<number, Player> = {};
  let nextId = 1;
  L.teams.forEach((t, i) => {
    const taken = new Set<number>(), level = o.places[i].level;
    t.dome = false;
    t.level = o.ages[1] < 19 ? "hs" : "college";
    t.logo = { ...t.logo, design: schoolMark({ name: t.city, mascot: t.name, colors: t.colors }, t.level) };
    const own = readLogoImage(o.places[i].image);
    if (own) t.logo.image = own;
    t.market = t.level === "hs" || o.places[i].stars < 3 ? "Small" : "Medium";
    t.arena = ground(o.places[i].stars, o.ages[1] < 19, o.seed + i);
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
    road: true, version: 1, seed: o.seed, slot: 0, coachName: o.coach, userTeam: 0, year: o.year, phase: "regular", week: 1, cap: 999, teams: L.teams, players, nextId, schedule: o.schedule, seasonStats: {}, picks: [], prospects: [], scoutPoints: 0,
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
