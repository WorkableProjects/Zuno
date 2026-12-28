/**
 * The three leagues side by side: a state of 32 high schools, a hundred colleges and 32 pro clubs. The one you coach in is played in
 * full; the other two are carried here, a week at a time, from one rating a team, and only their best players have names. When you
 * change jobs the league you arrive in is built out of what stands here, and the one you leave is folded back into it.
 */
import { DEFAULT_TEAMS, type TeamSeed } from "../gmLeague";
import { ARCHETYPES, generatePlayer, OVR_WEIGHTS, POS_GROUP } from "../gmPlayers";
import { clamp, gauss, hashSeed, pick, randInt, rngFor, shuffle, type Rng } from "../gmRandom";
import type { Career, LogoSpec, Player, Pos, StatLine, Team } from "../gmTypes";
import type { Level } from "../gmWords";
import { NFL_CLUBS } from "../nfl/clubs";
import { prestigeMove } from "../rtg/money";
import { schoolMark } from "../rtg/marks";
import { COLLEGES, rollSchool } from "../rtg/schools";

export const LEVELS: readonly Level[] = ["hs", "college", "pro"];
export const COUNT: Record<Level, number> = { hs: 32, college: 100, pro: 32 };
/** Weeks before the playoffs. */
export const WEEKS: Record<Level, number> = { hs: 10, college: 12, pro: 18 };
/** Players with a name in a league that is only followed: this many a team. */
export const NAMED: Record<Level, number> = { hs: 4, college: 4, pro: 6 };
export const levelOf = (c: Pick<Career, "level">): Level => c.level ?? "pro";

/** One season behind him: the year, which league (0 to 2), the team there, games, and his three numbers (see KEYS). */
export type PastRow = [year: number, level: number, team: number, games: number, a: number, b: number, c: number];
export interface Star {
  id: number; first: string; last: string; pos: Pos; type?: string;
  age: number;
  /** His year at school, 0 to 3, or his seasons in the pros. */
  yrs: number;
  ovr: number; pot: number;
  team: number;
  past?: PastRow[];
  /** Year, round and overall pick, once a pro club has drafted him. */
  draft?: [year: number, round: number, pick: number];
}
export interface Champion { year: number; team: number; over: number; score: [number, number]; /** The best player in that league that year. */ best?: { id: number; name: string; team: number; text: string } }
export interface Side {
  /** Weeks of this season that have been played, and whether its title is decided. */
  week: number; done: boolean;
  /** Name and money, 1 to 5; how good the team is; wins and losses. By team. */
  p: number[]; r: number[]; w: number[]; l: number[];
  stars: Star[];
  champs: Champion[];
}
/** What was changed by hand about a team, so it is still there when its league is built again. */
export type Dress = Partial<Pick<Team, "city" | "name" | "abbr" | "colors" | "uniform" | "arena" | "stadium">> & { logo?: Partial<LogoSpec> };
export interface School { name: string; mascot: string; abbr: string; colors: [string, string]; stars: number }
/** One season of yours, wherever it was. */
export interface CoachYear { year: number; level: Level; team: number; name: string; abbr: string; colors: [string, string]; w: number; l: number; t: number; finish: string; title?: true; won?: string[]; out?: "hired" | "fired" | "moved" }
export interface JobOffer { level: Level; team: number; /** What they like about you, or need. */ why: string }
/** A player of yours who has moved on, and what is known of him since. */
export interface Alum { id: number; name: string; pos: Pos; year: number; from: string; at: Level; team: number | null; note: string }
export interface Ladder {
  v: 1;
  /** The pro league at the top, and its clubs when they are not the usual ones. */
  pro: "zuno" | "nfl"; clubs?: TeamSeed[];
  county: School[];
  sides: Record<Level, Side>;
  dress?: Partial<Record<Level, Record<number, Dress>>>;
  /** What the game thinks of you, 0 to 100, and where it stood a year ago. */
  rep: number; was?: number;
  book: CoachYear[];
  offers: JobOffer[];
  gone: Alum[];
  /** Waiting for the summer: seniors who go to college, and players who go to the pros. */
  up?: { hs: Star[]; college: Star[] };
  /** College, after the season: who is in the playoff, by half, best first; who plays for the conference. */
  post?: { field: [number[], number[]]; bowls: number };
  board?: import("./recruit").Board;
}

// ---------------------------------------------------------------------------
// Teams

export interface TeamInfo { city: string; name: string; abbr: string; colors: [string, string]; logo?: LogoSpec; group: string }
const REGIONS = ["North Region", "South Region"], DIVISIONS = ["East", "North", "South", "West"];
export const proSeeds = (l: Ladder): readonly TeamSeed[] => (l.pro === "nfl" ? NFL_CLUBS : l.clubs ?? DEFAULT_TEAMS);
/** Any team in any of the three leagues, by its place there. */
export function teamInfo(l: Ladder, level: Level, i: number): TeamInfo {
  const own = l.dress?.[level]?.[i];
  let out: TeamInfo;
  if (level === "pro") { const t = proSeeds(l)[i]; out = { city: t.city, name: t.name, abbr: t.abbr, colors: t.colors, logo: { shape: "shield", glyph: t.name[0], ...(l.pro === "nfl" ? { image: { data: `nfl/${t.abbr}.webp` } } : {}) }, group: `${l.pro === "nfl" ? ["AFC", "NFC"][i < 16 ? 0 : 1] : ["American", "National"][i < 16 ? 0 : 1]} ${DIVISIONS[Math.floor(i / 4) % 4]}` }; }
  else {
    const s = level === "hs" ? l.county[i] : COLLEGES[i], colors = own?.colors ?? s.colors;
    out = { city: s.name, name: s.mascot, abbr: s.abbr, colors, logo: { shape: "shield", glyph: s.mascot[0], design: schoolMark({ name: s.name, mascot: s.mascot, colors }, level) }, group: level === "hs" ? `${REGIONS[i < 16 ? 0 : 1]} District ${(Math.floor(i / 4) % 4) + 1}` : `${COLLEGES[i].conf} Conference` };
  }
  return own ? { ...out, ...(own.city ? { city: own.city } : {}), ...(own.name ? { name: own.name } : {}), ...(own.abbr ? { abbr: own.abbr } : {}), ...(own.colors ? { colors: own.colors } : {}), ...(own.logo ? { logo: { ...out.logo!, ...own.logo } } : {}) } : out;
}
export const teamTitle = (l: Ladder, level: Level, i: number): string => { const t = teamInfo(l, level, i); return `${t.city} ${t.name}`; };
/** Where a team of the league being played stands in the full list. Only colleges are listed in another order. */
export const placeOf = (c: Career, team: number): number => c.teams[team]?.school ?? team;
/** The other way around: which team on the field a college is, or -1 when it is only followed. */
export const fieldIndex = (c: Career, place: number): number => (c.level === "college" ? c.teams.findIndex((t) => t.school === place) : place);
/** Groups of a table: eight districts, ten conferences or eight divisions. */
export const GROUP_SIZE: Record<Level, number> = { hs: 4, college: 10, pro: 4 };

const HS_LEVEL = (p: number) => 43 + p * 2.6, COLLEGE_LEVEL = (p: number) => 55.5 + p * 3.1;
/** What a team of this standing is usually rated. */
export const usual = (level: Level, p: number): number => (level === "hs" ? HS_LEVEL(p) : level === "college" ? COLLEGE_LEVEL(p) : 70 + p * 1.6);

/** The 32 high schools of the state you start in, eight districts of four. All made up. */
export function county(seed: number): School[] {
  const r = rngFor(seed, "state"), out: School[] = [], names = new Set<string>(), short = new Set<string>();
  for (let i = 0; out.length < 32 && i < 4000; i++) {
    const s = rollSchool(r, clamp(Math.round((1 + ((out.length * 7) % 9) / 2 + (r() - 0.5)) * 2) / 2, 1, 5)), near = out.slice(-(out.length % 4) || out.length);
    if (names.has(s.name) || (i < 3000 && out.length % 4 > 0 && near.some((x) => x.mascot === s.mascot || x.colors[0] === s.colors[0]))) continue;
    // Four letters are few for 32 towns, so a letter gives way until nobody else has them.
    const base = s.abbr.padEnd(3, "X").slice(0, 3);
    let abbr = s.abbr;
    for (let k = 0; short.has(abbr) && k < 26; k++) abbr = base + String.fromCharCode(65 + ((k + out.length) % 26));
    if (short.has(abbr)) continue;
    names.add(s.name); short.add(abbr);
    out.push({ name: s.name, mascot: s.mascot, abbr, colors: s.colors, stars: s.stars });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Named players

/** The three numbers kept for a finished season, by position. */
export function keysOf(pos: Pos): Array<keyof StatLine> {
  switch (POS_GROUP[pos]) {
    case "QB": return ["pYds", "pTd", "pInt"];
    case "RB": return ["rYds", "rTd", "rec"];
    case "WR": return ["recYds", "recTd", "rec"];
    case "ST": return pos === "P" ? ["punts", "puntYds", "longFg"] : ["fgm", "fga", "xpm"];
    case "OL": return [];
    default: return ["tkl", "sck", "dInt"];
  }
}
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
export function pastText(pos: Pos, [, , , games, a, b, x]: PastRow): string {
  switch (POS_GROUP[pos]) {
    case "QB": return `${many(a, "yard")}, ${many(b, "touchdown")}, ${many(x, "interception")}`;
    case "RB": return `${many(a, "yard")}, ${many(b, "touchdown")}, ${many(x, "catch", "catches")}`;
    case "WR": return `${many(x, "catch", "catches")}, ${many(a, "yard")}, ${many(b, "touchdown")}`;
    case "ST": return pos === "P" ? `${many(a, "punt")}, ${a ? (b / a).toFixed(1) : 0} average` : pos === "K" ? `${a} of ${b} field goals` : many(games, "game");
    case "OL": return many(games, "game");
    default: return `${many(a, "tackle")}, ${many(b, "sack")}, ${many(x, "interception")}`;
  }
}
export const rowFrom = (year: number, level: Level, team: number, pos: Pos, s: Partial<StatLine>): PastRow => {
  const [a = 0, b = 0, x = 0] = keysOf(pos).map((k) => Math.round(s[k] ?? 0));
  return [year, LEVELS.indexOf(level), team, s.gp ?? 0, a, b, x];
};
const MEAN: Record<Level, number> = { hs: 54, college: 68, pro: 78 };
/** What a player of his rating has done in this many weeks of a season nobody watched play by play. The same question always has the same answer. */
export function lineOf(seed: number, level: Level, year: number, s: Pick<Star, "id" | "pos" | "ovr" | "team">, weeks: number): PastRow {
  const r = rngFor(seed, "line", level, year, s.id), k = clamp((s.ovr - MEAN[level]) / 9, -1.4, 2.2), form = 1 + gauss(r, 0, 0.09), games = Math.max(0, weeks - (r() < 0.2 ? Math.round(r() * weeks * 0.4) : 0)), of = (perGame: number) => Math.max(0, Math.round(perGame * games * form));
  const row = (a: number, b: number, x: number): PastRow => [year, LEVELS.indexOf(level), s.team, games, a, b, x];
  switch (POS_GROUP[s.pos]) {
    case "QB": return row(of(205 + 30 * k), of(1.35 + 0.45 * k), of(Math.max(0.2, 0.75 - 0.2 * k)));
    case "RB": return row(of(s.pos === "FB" ? 12 : 58 + 21 * k), of(0.42 + 0.22 * k), of(1.8 + 0.5 * k));
    case "WR": { const yards = of((s.pos === "TE" ? 38 : 56) + 15 * k); return row(yards, of(0.36 + 0.16 * k), Math.round(yards / (s.pos === "TE" ? 11 : 13.4))); }
    case "ST": { const tries = of(1.7); return s.pos === "P" ? row(of(4.2), Math.round(of(4.2) * (41 + 2.2 * k)), 0) : row(Math.round(tries * clamp(0.78 + 0.06 * k, 0.5, 0.97)), tries, of(2.6)); }
    case "OL": return row(0, 0, 0);
    case "DL": return row(of(2.9 + 0.5 * k), of(0.42 + 0.2 * k), 0);
    case "LB": return row(of(5.6 + 1.1 * k), of(0.24 + 0.1 * k), of(0.07 + 0.04 * k));
    default: return row(of(4.1 + 0.4 * k), 0, of(0.19 + 0.1 * k));
  }
}
/** How a season compares across positions, for the best player of a year. */
const weight = (pos: Pos, [, , , , a, b, x]: PastRow): number => { switch (POS_GROUP[pos]) { case "QB": return a / 25 + b * 4 - x * 2; case "RB": case "WR": return a / 10 + b * 6; case "ST": case "OL": return 0; default: return a * 0.8 + b * 6 + x * 7; } };

const FEW: Pos[] = ["QB", "RB", "WR", "WR", "TE", "OT", "OG", "DE", "DT", "OLB", "MLB", "CB", "CB", "FS", "SS"];
const ageAt = (level: Level, yrs: number) => (level === "hs" ? 14 : level === "college" ? 18 : 22) + yrs;
/** Somebody new. His name, build and face come from his number, so he is the same man wherever he turns up. */
export function makeStar(seed: number, id: number, level: Level, team: number, ovr: number, pot: number, yrs: number, pos?: Pos): Star {
  const at = pos ?? pick(rngFor(seed, "where", id), FEW), p = generatePlayer(rngFor(seed, "man", id), { pos: at, quality: 60, id, teamId: null, age: 20 });
  return { id, first: p.first, last: p.last, pos: at, age: ageAt(level, yrs), yrs, ovr: Math.round(ovr), pot: Math.round(clamp(Math.max(pot, ovr), 40, 99)), team };
}
/** One to five stars for a high school player: what he is, and what he may become. */
export const starsOf = (ovr: number, pot: number): number => clamp(Math.round((((ovr - 47) / 3.6) * 0.45 + ((pot - 60) / 6.4) * 0.55) * 2) / 2, 1, 5);
export const starName = (s: Pick<Star, "first" | "last">) => `${s.first} ${s.last}`;
export const typeOf = (pos: Pos, type?: string): string => (type && ARCHETYPES[pos].some(([n]) => n === type) ? type : ARCHETYPES[pos][0][0]);
export const mainKeys = (pos: Pos) => Object.keys(OVR_WEIGHTS[pos]);

/** A freshman, a new man at a college, or somebody a pro club has built around, as good as his team usually has them. */
function newcomer(r: Rng, seed: number, id: number, level: Level, team: number, p: number, yrs: number): Star {
  const lead = usual(level, p) + (level === "hs" ? 6 : level === "college" ? 3 : 5), ovr = level === "pro" ? clamp(gauss(r, lead, 4), 72, 96) : gauss(r, lead + (yrs - 2) * 3.4, 3.2);
  const pot = level === "pro" ? ovr + Math.max(0, gauss(r, 3, 3)) : ovr + (3 - yrs) * 3.4 + Math.abs(gauss(r, level === "hs" ? 15 : 8, 6));
  return makeStar(seed, id, level, team, clamp(ovr, 40, 96), clamp(pot, 50, 98), yrs);
}

// ---------------------------------------------------------------------------
// Opening

const blank = (n: number): number[] => Array(n).fill(0) as number[];
/** A new way up. `take` hands out ids that nobody else in the career has. */
export function openLadder(o: { seed: number; pro: "zuno" | "nfl"; clubs?: TeamSeed[]; rep: number; take: () => number; /** The pro clubs' ratings, when they are known. */ ratings?: number[]; stars?: Star[] }): Ladder {
  const states = county(o.seed), r = rngFor(o.seed, "three leagues");
  const p: Record<Level, number[]> = { hs: states.map((s) => s.stars), college: COLLEGES.map((s) => s.stars), pro: [] };
  const rate = o.ratings ?? Array.from({ length: 32 }, () => gauss(r, 74, 2.6)), order = [...rate].sort((a, b) => a - b);
  p.pro = rate.map((x) => Math.round((1 + (order.indexOf(x) / 31) * 4) * 100) / 100);
  const side = (level: Level): Side => ({ week: 0, done: false, p: p[level], r: p[level].map((x, i) => Math.round((level === "pro" ? rate[i] : usual(level, x) + gauss(r, 0, 1.6)) * 10) / 10), w: blank(COUNT[level]), l: blank(COUNT[level]), stars: [], champs: [] });
  const sides = { hs: side("hs"), college: side("college"), pro: side("pro") };
  for (const level of LEVELS) for (let t = 0; t < COUNT[level]; t++) for (let k = 0; k < NAMED[level]; k++) if (level !== "pro" || !o.stars) sides[level].stars.push(newcomer(r, o.seed, o.take(), level, t, sides[level].p[t], level === "pro" ? randInt(r, 0, 9) : (k + t) % 4));
  if (o.stars) sides.pro.stars = o.stars;
  return { v: 1, pro: o.pro, ...(o.clubs && o.clubs !== DEFAULT_TEAMS && o.pro === "zuno" ? { clubs: o.clubs.map(({ city, name, abbr, colors }) => ({ city, name, abbr, colors })) } : {}), county: states, sides, rep: o.rep, book: [], offers: [], gone: [] };
}

// ---------------------------------------------------------------------------
// A week

const circle = (ids: number[], round: number): Array<[number, number]> => {
  const [first, ...rest] = ids, n = rest.length, at = (k: number) => rest[(k + round) % n], out: Array<[number, number]> = [[first, at(n - 1)]];
  for (let k = 0; k < (n - 1) / 2; k++) out.push([at(k), at(n - 2 - k)]);
  return out.map(([a, b], i) => ((round + i) % 2 ? [b, a] : [a, b]));
};
/** Who plays whom in the high school league: four weeks against other districts, then everybody in the district home and away. */
export function hsPairs(seed: number, year: number, week: number): Array<[home: number, away: number]> {
  const out: Array<[number, number]> = [];
  if (week <= 4) {
    const turn = hashSeed(seed, "slate", year) % 4, meet: Array<[number, number]> = week === 4 ? [[0, 4], [1, 5], [2, 6], [3, 7]] : [0, 4].flatMap((b) => ([[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]] as Array<Array<[number, number]>>)[week - 1].map(([x, y]) => [b + x, b + y] as [number, number]));
    for (const [x, y] of meet) for (let k = 0; k < 4; k++) { const a = x * 4 + k, b = y * 4 + ((k + turn + week) % 4); out.push((k + week + year) % 2 ? [a, b] : [b, a]); }
    return out;
  }
  const round = ([[[0, 1], [2, 3]], [[2, 0], [1, 3]], [[0, 3], [1, 2]]] as Array<Array<[number, number]>>)[(week - 5) % 3], back = week > 7;
  for (let d = 0; d < 8; d++) for (const [a, b] of round) out.push(back ? [d * 4 + b, d * 4 + a] : [d * 4 + a, d * 4 + b]);
  return out;
}
export const pairUp = (r: Rng, ids: number[]): Array<[number, number]> => { const x = shuffle(r, [...ids]), out: Array<[number, number]> = []; for (let i = 0; i + 1 < x.length; i += 2) out.push([x[i], x[i + 1]]); return out; };
/** Nine rounds in which ten teams meet each other once. */
export const conferenceRound = (ids: number[], round: number) => circle(ids, round);
function pairs(level: Level, seed: number, year: number, week: number): Array<[number, number]> {
  if (level === "hs") return hsPairs(seed, year, week);
  const all = Array.from({ length: COUNT[level] }, (_, i) => i), r = rngFor(seed, "week", level, year, week);
  if (level === "college") return week <= 3 ? pairUp(r, all) : Array.from({ length: 10 }, (_, k) => circle(all.slice(k * 10, k * 10 + 10), week - 4)).flat();
  // Every club has one week off, between the fifth and the twelfth.
  const order = shuffle(rngFor(seed, "byes", year), all), off = new Set(week >= 5 && week <= 12 ? order.slice((week - 5) * 4, (week - 5) * 4 + 4) : []);
  return pairUp(r, all.filter((t) => !off.has(t)));
}
const chance = (home: number, away: number, edge = 1.2) => 1 / (1 + Math.exp(-(home - away + edge) / 4));

/** One more week of a league that is only followed. Teams in `live` are being played for real somewhere else and keep their own record. */
export function sideWeek(x: Side, level: Level, seed: number, year: number, live?: ReadonlySet<number>) {
  if (x.week >= WEEKS[level]) return;
  x.week++;
  const r = rngFor(seed, "side", level, year, x.week);
  for (const [h, a] of pairs(level, seed, year, x.week)) {
    const home = r() < chance(x.r[h], x.r[a]), [w, l] = home ? [h, a] : [a, h];
    if (!live?.has(w)) x.w[w]++;
    if (!live?.has(l)) x.l[l]++;
  }
}
/** The best 25 colleges, or as many as asked: how good they are and what they have done with it. */
export function poll(x: Side, n = 25, ahead?: ReadonlySet<number>): number[] {
  const score = (i: number) => x.p[i] * 5 + x.w[i] * 4.6 - x.l[i] * 7.4 + (x.r[i] - 60) * 0.7 + ((i * 37) % 100) / 1000;
  const all = x.p.map((_, i) => i).sort((a, b) => score(b) - score(a));
  if (!ahead) return all.slice(0, n);
  // The first eight come from the schools on the main schedule. A school that has not met them can be ninth at best.
  const top = all.filter((i) => ahead.has(i)).slice(0, 8);
  return [...top, ...all.filter((i) => !top.includes(i))].slice(0, n);
}
/** A table in order: wins, then how good they are. */
export const tableOf = (x: Side, ids: number[]): number[] => [...ids].sort((a, b) => x.w[b] / Math.max(1, x.w[b] + x.l[b]) - x.w[a] / Math.max(1, x.w[a] + x.l[a]) || x.w[b] - x.w[a] || x.r[b] - x.r[a] || a - b);
export const groupOf = (level: Level, i: number): number[] => { const n = GROUP_SIZE[level], from = Math.floor(i / n) * n; return Array.from({ length: n }, (_, k) => from + k); };

/** Knocks a field out until one is left. The best seeds rest when the numbers do not add up. */
function knock(x: Side, r: Rng, seeds: number[]): { champ: number; over: number } {
  let alive = [...seeds], over = seeds[1] ?? seeds[0];
  while (alive.length > 1) {
    let full = 1;
    while (full < alive.length) full *= 2;
    const rest = alive.slice(0, full - alive.length), play = alive.slice(rest.length), next = [...rest];
    for (let i = 0; i < play.length / 2; i++) { const a = play[i], b = play[play.length - 1 - i], first = r() < chance(x.r[a], x.r[b], 1.5); next.push(first ? a : b); if (play.length === 2 && !rest.length) over = first ? b : a; }
    alive = next.sort((a, b) => seeds.indexOf(a) - seeds.indexOf(b));
  }
  return { champ: alive[0], over };
}
const COMMON = [[24, 17], [31, 24], [27, 20], [20, 13], [34, 31], [28, 21], [17, 10], [38, 28], [23, 20], [35, 14], [30, 27], [21, 14]] as const;

/** The best season anybody named has had so far. */
export function bestOf(x: Side, level: Level, seed: number, year: number, weeks = x.week): { s: Star; row: PastRow } | null {
  let best: { s: Star; row: PastRow; v: number } | null = null;
  for (const s of x.stars) { const row = lineOf(seed, level, year, s, weeks), v = weight(s.pos, row) + s.ovr * 0.6 + x.w[s.team] * 2; if (!best || v > best.v) best = { s, row, v }; }
  return best;
}
/** The end of a season that was only followed: the playoffs, a champion, a line in everybody's record, and names that rise and fall. */
export function finishSide(x: Side, level: Level, seed: number, year: number, live?: ReadonlySet<number>) {
  while (x.week < WEEKS[level]) sideWeek(x, level, seed, year, live);
  if (x.done) return;
  x.done = true;
  if (!live) {
    const r = rngFor(seed, "title", level, year), ids = x.w.map((_, i) => i), firsts = (from: number, to: number) => tableOf(x, ids.slice(from, to).filter((i) => tableOf(x, groupOf(level, i))[0] === i));
    let end: { champ: number; over: number };
    if (level === "college") end = knock(x, r, poll(x, 8));
    else {
      const half = [0, 16].map((from) => { const won = firsts(from, from + 16), wild = tableOf(x, ids.slice(from, from + 16).filter((i) => !won.includes(i))).slice(0, level === "pro" ? 3 : 2); return knock(x, r, [...won, ...wild]).champ; });
      end = knock(x, r, half);
    }
    const [hi, lo] = COMMON[Math.floor(r() * COMMON.length)], top = bestOf(x, level, seed, year);
    x.champs.push({ year, team: end.champ, over: end.over, score: [hi, lo], ...(top ? { best: { id: top.s.id, name: starName(top.s), team: top.s.team, text: pastText(top.s.pos, top.row) } } : {}) });
  }
  for (const s of x.stars) if (!live?.has(s.team)) s.past = [...(s.past ?? []), lineOf(seed, level, year, s, WEEKS[level])].slice(-14);
  standing(x, level, year, live);
}
/** What a season does to a team's name. Winning lifts it, losing costs, and time pulls everybody back toward the middle. */
export function standing(x: Side, level: Level, year: number, live?: ReadonlySet<number>) {
  const last = x.champs[x.champs.length - 1];
  x.p = x.p.map((p, i) => {
    if (live?.has(i)) return p;
    const games = Math.max(1, x.w[i] + x.l[i]);
    return prestigeMove(p, (x.w[i] / games - 0.5) * 0.34 + (last?.year === year && last.team === i ? 0.3 : last?.year === year && last.over === i ? 0.12 : 0) + (2.9 - p) * 0.035 + (level === "pro" ? (2.9 - p) * 0.05 : 0));
  });
}

// ---------------------------------------------------------------------------
// The summer

/** One year older: the young get better, and in the pros the old get slower. */
function older(r: Rng, s: Star) {
  const d = s.age < 18 ? gauss(r, 3.6, 2) : s.age < 23 ? gauss(r, 2.5, 1.9) : s.age < 26 ? gauss(r, 2, 1.7) : s.age < 28 ? gauss(r, 0.9, 1.5) : s.age < 31 ? gauss(r, -0.5, 1.4) : gauss(r, -2.3, 1.7);
  s.ovr = Math.round(clamp(s.ovr + (d > 0 ? Math.min(d, Math.max(0.4, s.pot - s.ovr)) : d), 35, 99));
  s.age++;
  s.yrs++;
}
const stays = (r: Rng, s: Star) => !(s.age >= 37 ? r() < 0.85 : s.age >= 33 ? r() < 0.3 + (76 - s.ovr) / 60 : s.age >= 30 && s.ovr < 74 ? r() < 0.4 : false);
/** A college player who does not wait for his last year. */
const early = (s: Star) => s.yrs === 2 && s.ovr >= 82;
const worth = (s: Star) => s.ovr * 0.55 + s.pot * 0.45 + (s.pos === "QB" ? 3 : 0);

/** News of a player who used to be yours. */
export function tellOf(l: Ladder, id: number, at: Level, team: number | null, note: string) {
  const g = l.gone.find((x) => x.id === id);
  if (g) Object.assign(g, { at, team, note });
}
/**
 * One year turns into the next in every league that is only followed. Seniors in college go to the pros, high school seniors go to
 * college, and everybody else is a year older. `live` is the league you are in: its own summer has been played already, and the players
 * who left it wait in `up`.
 */
export function turnYear(l: Ladder, live: Level, seed: number, next: number, take: () => number, onField?: ReadonlySet<number>) {
  const r = rngFor(seed, "summer", next), { hs, college, pro } = l.sides, mine = (level: Level, team: number) => live === level && (level !== "college" || !!onField?.has(team));
  // Out of college.
  const leave = college.stars.filter((s) => s.yrs >= 3 || early(s));
  college.stars = college.stars.filter((s) => !leave.includes(s));
  const draft = [...leave, ...(l.up?.college ?? [])];
  // Out of high school.
  const grads = [...(live === "hs" ? [] : hs.stars.filter((s) => s.yrs >= 3)), ...(l.up?.hs ?? [])];
  hs.stars = live === "hs" ? [] : hs.stars.filter((s) => s.yrs < 3);
  delete l.up;
  if (live !== "pro") {
    pro.stars.forEach((s) => older(r, s));
    pro.stars = pro.stars.filter((s) => { if (stays(r, s)) return true; tellOf(l, s.id, "pro", null, `Retired at ${s.age}`); return false; });
    const order = pro.w.map((_, i) => i).sort((a, b) => pro.w[a] - pro.w[b] || pro.r[a] - pro.r[b] || a - b), board = draft.map((s) => ({ s, v: worth(s) + gauss(r, 0, 2.2) })).sort((a, b) => b.v - a.v || a.s.id - b.s.id).map((x) => x.s);
    board.forEach((s, i) => {
      const at = i + 1, round = Math.ceil(at / 32), club = order[i % 32];
      if (round > 7) { tellOf(l, s.id, "pro", null, "Nobody drafted him"); return; }
      tellOf(l, s.id, "pro", club, `Round ${round}, pick ${at} in ${next}`);
      older(r, s);
      Object.assign(s, { team: club, yrs: 0, age: Math.max(21, s.age), draft: [next, round, at] });
      pro.stars.push(s);
    });
    keep(l, pro, "pro", (s) => worth(s) + (s.yrs < 2 ? 3 : 0));
    fill(l, pro, "pro", r, seed, take, () => randInt(r, 1, 6));
    drift(pro, "pro", r);
  }
  college.stars.forEach((s) => older(r, s));
  enroll(l, grads, r, next, live === "college" ? onField : undefined);
  keep(l, college, "college", (s) => s.ovr + (3 - s.yrs) * 3.2);
  fill(l, college, "college", r, seed, take, () => 0, live === "college" ? onField : undefined);
  drift(college, "college", r, live === "college" ? onField : undefined);
  if (live !== "hs") {
    hs.stars.forEach((s) => older(r, s));
    fill(l, hs, "hs", r, seed, take, () => 0);
    drift(hs, "hs", r);
  }
  for (const level of LEVELS) { const x = l.sides[level]; x.week = 0; x.done = false; x.w = x.w.map(() => 0); x.l = x.l.map(() => 0); if (level === live && level !== "college") x.stars = []; else if (level === live) x.stars = x.stars.filter((s) => !mine(level, s.team)); }
  if (l.gone.length > 60) l.gone.length = 60;
}
/** High school players pick a college about as good as they are. */
export function enroll(l: Ladder, grads: Star[], r: Rng, year: number, closed?: ReadonlySet<number>) {
  const x = l.sides.college;
  for (const s of grads) {
    const stars = starsOf(s.ovr, s.pot);
    let best = -1, at = -1e9;
    for (let i = 0; i < x.p.length; i++) { if (closed?.has(i)) continue; const v = -Math.abs(x.p[i] - stars) * 1.7 + r() * 2.4; if (v > at) { at = v; best = i; } }
    tellOf(l, s.id, "college", best, `Went to ${teamInfo(l, "college", best).city} in ${year}`);
    Object.assign(s, { team: best, yrs: 0, age: 18 });
    x.stars.push(s);
  }
}
function keep(l: Ladder, x: Side, level: Level, value: (s: Star) => number) {
  const n = new Map<number, number>(), known = new Set(l.gone.map((g) => g.id));
  x.stars = x.stars.map((s) => ({ s, v: value(s) })).sort((a, b) => b.v - a.v || a.s.id - b.s.id).filter(({ s }) => { const k = n.get(s.team) ?? 0; n.set(s.team, k + 1); return k < NAMED[level] || known.has(s.id); }).map(({ s }) => s).sort((a, b) => a.team - b.team || a.id - b.id);
}
function fill(l: Ladder, x: Side, level: Level, r: Rng, seed: number, take: () => number, yrs: () => number, closed?: ReadonlySet<number>) {
  const n = new Map<number, number>();
  for (const s of x.stars) n.set(s.team, (n.get(s.team) ?? 0) + 1);
  for (let t = 0; t < COUNT[level]; t++) if (!closed?.has(t)) for (let k = n.get(t) ?? 0; k < NAMED[level]; k++) x.stars.push(newcomer(r, seed, take(), level, t, x.p[t], yrs()));
  void l;
}
function drift(x: Side, level: Level, r: Rng, closed?: ReadonlySet<number>) {
  x.r = x.r.map((v, i) => (closed?.has(i) ? v : Math.round((v * 0.5 + usual(level, x.p[i]) * 0.5 + gauss(r, 0, level === "pro" ? 1.6 : 1.8)) * 10) / 10));
}

/** A player of the league you are in, made small enough to be carried in one of the others. */
export function starFrom(p: Player, ovr: number, level: Level, team: number, past: PastRow[]): Star {
  return { id: p.id, first: p.first, last: p.last, pos: p.pos, type: p.archetype, age: p.age, yrs: p.yrs, ovr, pot: Math.round(clamp(Math.max(p.pot, ovr), 40, 99)), team, ...(past.length ? { past: past.slice(-14) } : {}), ...(p.draft && level === "pro" ? { draft: [p.draft.year, p.draft.round, p.draft.pick] as [number, number, number] } : {}) };
}
