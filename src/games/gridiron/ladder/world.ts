/** Building the league you arrive in out of what stands in the lists, and folding the one you leave back into them. */
import { newCareer } from "../gmCareer";
import { attrsForOverall } from "../gmGod";
import { ensureLiving } from "../gmLiving";
import { autoDepth, DEFAULT_TEAMS, generateLeague, teamPlayers, teamRating, type LeagueBuild } from "../gmLeague";
import { generatePlayer, makeContract, marketValue, ovr, PS_TEMPLATE, ROSTER_TEMPLATE } from "../gmPlayers";
import { clamp, gauss, randInt, rngFor, shuffle, hashSeed } from "../gmRandom";
import { DEFAULT_RULES, validateRules, type GameRules } from "../gmRules";
import type { Career, Player, ScheduledGame, Team } from "../gmTypes";
import type { Level, SchoolLevel } from "../gmWords";
import type { NflData } from "../nfl/league";
import { nflLeague } from "../nfl/league";
import { COLLEGES, schemeOf } from "../rtg/schools";
import { COLLEGE_RULES, ground, HS_RULES, makeWorld } from "../rtg/world";
import { grow, join, squad, toStar, tune } from "./people";
import { conferenceRound, groupOf, hsPairs, levelOf, NAMED, openLadder, pairUp, placeOf, proSeeds, teamInfo, type Dress, type Ladder, type Side, type Star } from "./sides";

// ---------------------------------------------------------------------------
// Rules and schedules

const OWN: Record<Level, Partial<GameRules>> = { hs: { ...HS_RULES, playoffTeams: 12, rosterSize: 60 }, college: { ...COLLEGE_RULES, playoffTeams: 8, rosterSize: 60 }, pro: {} };
/** The rules of a level, with whatever you changed yourself kept as you had it. */
export function rulesAt(level: Level, now: GameRules, from: Level): GameRules {
  const out = { ...now } as Record<string, unknown>, was = { ...DEFAULT_RULES, ...OWN[from] } as Record<string, unknown>, next = { ...DEFAULT_RULES, ...OWN[level] } as Record<string, unknown>;
  for (const k in next) if (out[k] === was[k] || k === "salaryCap" || k === "playoffTeams" || k === "rosterSize") out[k] = next[k];
  return validateRules(out as Partial<GameRules>);
}

/** The season of a school league. High schools play ten weeks. Colleges play twelve: three anywhere, then the conference. */
export function schoolSchedule(c: Pick<Career, "seed" | "teams" | "level">, year: number): ScheduledGame[] {
  const out: ScheduledGame[] = [];
  let id = year * 1000;
  const add = (week: number, games: Array<[number, number]>) => { for (const [home, away] of games) out.push({ id: id++, week, home, away }); };
  if (c.level === "hs") { for (let w = 1; w <= 10; w++) add(w, hsPairs(c.seed, year, w)); return out; }
  const own = c.teams.filter((t) => t.conf === 0).map((t) => t.id), rest = c.teams.filter((t) => t.conf === 1).map((t) => t.id), met = new Set<string>(), key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  for (let w = 1; w <= 12; w++) {
    const r = rngFor(c.seed, "slate", year, w);
    if (w > 3) { add(w, [...conferenceRound(own, (w - 4 + year) % 9), ...fresh(() => pairUp(r, rest), met, key)]); continue; }
    add(w, fresh(() => { const foes = shuffle(r, [...rest]); return [...own.map((t, i): [number, number] => ((i + w + year) % 2 ? [t, foes[i]] : [foes[i], t])), ...pairUp(r, foes.slice(own.length))]; }, met, key));
  }
  return out;
}
/** Draws until nobody meets somebody he has met already, or gives up trying. */
function fresh(draw: () => Array<[number, number]>, met: Set<string>, key: (a: number, b: number) => string): Array<[number, number]> {
  let best = draw(), n = 99;
  for (let i = 0; i < 40 && n > 0; i++) { const x = draw(), again = x.filter(([a, b]) => met.has(key(a, b))).length; if (again < n) { n = again; best = x; } }
  best.forEach(([a, b]) => met.add(key(a, b)));
  return best;
}

// ---------------------------------------------------------------------------
// Schools

/** The 32 colleges of the main schedule: a conference, and the best of the rest. */
export function fieldFor(x: Side, team: number): number[] {
  const own = groupOf("college", team), rest = x.p.map((_, i) => i).filter((i) => !own.includes(i)).sort((a, b) => x.p[b] * 3 + x.r[b] * 0.4 - (x.p[a] * 3 + x.r[a] * 0.4) || a - b);
  return [...own, ...rest.slice(0, 22)];
}
const wear = (t: Team, d?: Dress) => { if (!d) return; const { logo, ...rest } = d; Object.assign(t, rest); if (logo) t.logo = { ...t.logo, ...logo }; };

/** What goes with you wherever you work. */
export const baggage = (c: Career): Partial<Career> => ({
  seed: c.seed, slot: c.slot, coachName: c.coachName, ...(c.coachLook ? { coachLook: c.coachLook } : {}), trophies: c.trophies, updatedAt: c.updatedAt, ...(c.customPlays ? { customPlays: c.customPlays } : {}), ...(c.press ? { press: c.press } : {}),
  ...(c.auto ? { auto: c.auto } : {}), ...(c.god ? { god: { ...c.god, relief: {}, fates: undefined } } : {}), ladder: c.ladder, training: { focus: "Balanced", intensity: "Normal" },
});

/** A school league in its first week, with you at one of its schools. Schools that were being played already keep every man they had. */
export function schoolWorld(from: Career, level: SchoolLevel, team: number, year: number, kept?: Map<number, { t: Team; men: Player[] }>): Career {
  const l = from.ladder!, x = l.sides[level], places = level === "hs" ? x.p.map((_, i) => i) : fieldFor(x, team);
  const w = makeWorld({ seed: hashSeed(from.seed, level), year, coach: from.coachName, ages: level === "hs" ? [16, 18] : [18, 22], rules: {}, schedule: [], places: places.map((i) => { const s = teamInfo(l, level, i); return { seed: { city: s.city, name: s.name, abbr: s.abbr, colors: s.colors }, level: 50, stars: Math.round(x.p[i]) }; }) });
  const c: Career = { ...w, ...baggage(from), level, year, userTeam: places.indexOf(team), players: {}, nextId: from.nextId, rules: rulesAt(level, validateRules(from.rules), levelOf(from)), cap: 255, jobSecurity: 60, coachPool: [], inbox: [], log: [], living: undefined };
  c.teams.forEach((t, i) => {
    const place = places[i], had = kept?.get(place);
    if (level === "college") { t.school = place; t.conf = i < 10 ? 0 : 1; t.div = i < 10 ? 0 : 1; t.offScheme = schemeOf(place); if (t.staff.OC) t.staff.OC.scheme = t.offScheme; }
    t.stadium = `${t.city} ${level === "hs" ? "Field" : "Stadium"}`;
    t.arena = ground(Math.round(x.p[place]), level === "hs", hashSeed(from.seed, "ground", level, place));
    t.ownerPatience = 35 + (hashSeed(from.seed, "patience", level, place) % 46);
    wear(t, l.dress?.[level]?.[place]);
    if (had) {
      Object.assign(t, { ...had.t, id: i, conf: t.conf, div: t.div, school: t.school, depth: {} });
      delete t.rank;
      for (const p of had.men) { p.teamId = i; p.career = p.career.map((y) => ({ ...y, teamId: i })); c.players[p.id] = p; }
      autoDepth(t, c.players);
    } else squad(c, t, level, x.r[place], x.stars.filter((s) => s.team === place), level === "college" ? t.city : "");
  });
  // Whoever is on a roster now is not on the list any more.
  const on = new Set(places);
  x.stars = x.stars.filter((s) => !on.has(s.team));
  c.schedule = schoolSchedule(c, year);
  ensureLiving(c);
  return c;
}

// ---------------------------------------------------------------------------
// The pros

let real: NflData | null = null;
/** The NFL's players come in a file of their own. Whoever needs them loads it first and leaves it here. */
export const holdPros = (d: NflData) => { real = d; };
export const prosReady = (l: Pick<Ladder, "pro">): boolean => l.pro !== "nfl" || !!real;
export function proBase(l: Ladder, seed: number): LeagueBuild {
  if (l.pro === "nfl") { if (!real) throw new Error("The NFL rosters are not loaded."); return nflLeague(real, seed); }
  return generateLeague(seed, l.clubs ?? DEFAULT_TEAMS);
}
/** The best few of every club, for the list. */
export const starsOfLeague = (b: LeagueBuild): Star[] => b.teams.flatMap((t) => Object.values(b.players).filter((p) => p.teamId === t.id && !p.ps && !["K", "P", "LS"].includes(p.pos)).sort((a, x) => ovr(x) - ovr(a) || a.id - x.id).slice(0, NAMED.pro).map((p): Star => ({ id: p.id, first: p.first, last: p.last, pos: p.pos, type: p.archetype, age: p.age, yrs: p.yrs, ovr: ovr(p), pot: Math.max(p.pot, ovr(p)), team: t.id })));

/** The pro league as it is after so many years: the men who were there at the start are older or gone, and the names on the list are where the list says. */
export function agedPros(from: Career, years: number): LeagueBuild {
  const l = from.ladder!, x = l.sides.pro, b = proBase(l, from.seed), named = new Map(x.stars.map((s) => [s.id, s]));
  for (const p of Object.values(b.players)) {
    if (named.has(p.id)) continue;
    const r = rngFor(from.seed, "years", p.id);
    let now = ovr(p), out = false;
    for (let y = 0; y < years && !out; y++) {
      const d = p.age < 24 ? gauss(r, 2.6, 1.8) : p.age < 28 ? gauss(r, 0.9, 1.5) : p.age < 31 ? gauss(r, -0.6, 1.4) : gauss(r, -2.6, 1.7);
      now = clamp(now + (d > 0 ? Math.min(d, Math.max(0.4, p.pot - now)) : d), 35, 97);
      p.age++;
      p.yrs++;
      out = r() < (p.age >= 37 ? 0.85 : p.age >= 34 ? 0.45 : p.age >= 31 && now < 68 ? 0.4 : p.yrs > 2 && now < 58 ? 0.35 : 0);
    }
    if (out) { delete b.players[p.id]; continue; }
    if (years) { p.attrs = attrsForOverall(p.pos, p.attrs, Math.round(now)); if (p.teamId === null && years > 2) delete b.players[p.id]; }
  }
  for (const s of x.stars) {
    const had = b.players[s.id], p = had ?? grow(from.seed, s, "pro");
    if (had) { p.attrs = attrsForOverall(p.pos, p.attrs, s.ovr); Object.assign(p, { age: s.age, yrs: s.yrs, pot: Math.max(s.pot, s.ovr), ps: false }); if (s.past?.length) p.before = s.past; }
    p.teamId = s.team;
    p.num = had?.teamId === s.team ? p.num : 0;
    b.players[s.id] = p;
    if (!p.college) p.college = COLLEGES[hashSeed("school", s.id) % COLLEGES.length].name;
    const school = s.past?.filter((y) => y[1] === 1).at(-1);
    if (school) p.college = teamInfo(l, "college", school[2]).city;
  }
  const w = { seed: from.seed, players: b.players };
  for (const t of b.teams) {
    wear(t, l.dress?.pro?.[t.id]);
    const r = rngFor(from.seed, "arrive", from.nextId, t.id), mine = () => teamPlayers(t.id, b.players, true);
    const add = (pos: Player["pos"], q: number, ps: boolean) => { const p = generatePlayer(r, { pos, quality: clamp(q, 46, 84), id: from.nextId++, teamId: t.id, age: ps ? randInt(r, 22, 24) : randInt(r, 22, 28) }); p.num = 0; p.college = COLLEGES[Math.floor(r() * 100)].name; join(w, p, t); p.ps = ps; };
    if (years) {
      const deep = Object.fromEntries(ROSTER_TEMPLATE) as Record<string, number>;
      // Too many at one spot: the weakest go. Too few: younger men come in.
      for (const [pos, n] of ROSTER_TEMPLATE) {
        const men = mine().filter((p) => p.pos === pos).sort((a, c) => Number(named.has(c.id)) - Number(named.has(a.id)) || ovr(c) - ovr(a));
        men.slice(n + 1).forEach((p) => { delete b.players[p.id]; });
        men.slice(0, n).forEach((p) => { p.ps = false; });
        for (let k = men.length; k < n; k++) add(pos, gauss(r, x.r[t.id] - (k === 0 ? 0 : k === 1 ? 5 : 11), 4), false);
      }
      const active = () => mine().filter((p) => !p.ps);
      for (const p of active().sort((a, c) => ovr(a) - ovr(c))) if (active().length > 53 && active().filter((q) => q.pos === p.pos).length > (deep[p.pos] ?? 1)) delete b.players[p.id];
      const squad2 = mine().filter((p) => p.ps);
      if (squad2.length < 10) for (const [pos, n] of PS_TEMPLATE) for (let k = 0; k < n && mine().length < 69; k++) if (!mine().some((p) => p.ps && p.pos === pos)) add(pos, gauss(r, 53, 4), true);
    }
    const seen = new Set<number>();
    for (const p of mine().sort((a, c) => Number(named.has(c.id)) - Number(named.has(a.id)) || c.num - a.num)) { if (!p.num || seen.has(p.num)) { p.num = 0; join(w, p, t); } seen.add(p.num); }
    if (years) for (const p of mine()) p.contract = p.ps ? makeContract(0.25, 1, 0) : { ...makeContract(marketValue(p.pos, ovr(p), p.age) * (p.yrs < 4 ? 0.45 : 0.65 + r() * 0.4), p.yrs < 4 ? 4 - Math.min(3, p.yrs) : randInt(r, 1, p.age > 30 ? 2 : 4), 0.4), ...(p.yrs < 4 ? { rookie: true } : {}) };
    // A career that starts in the pros plays with the rosters as they come.
    if (years) tune(b.players, t, x.r[t.id], new Set(x.stars.filter((s) => s.team === t.id).map((s) => s.id)), 9); else autoDepth(t, b.players);
  }
  return { teams: b.teams, players: b.players, nextId: Math.max(b.nextId, from.nextId) };
}
/** A pro career that begins in a given year, out of the lists. */
export function proWorld(from: Career, team: number, year: number, years: number): Career {
  const league = agedPros(from, years), c = newCareer({ seed: from.seed, teamId: team, coachName: from.coachName, slot: from.slot, rules: rulesAt("pro", validateRules(from.rules), levelOf(from)), league, year, ladder: from.ladder });
  from.ladder!.sides.pro.stars = [];
  const { training, ...rest } = baggage(from);
  Object.assign(c, rest, training ? { training } : {});
  return c;
}

// ---------------------------------------------------------------------------
// Folding

/** Your league becomes a list again: what every team is worth, and its best few men with all they have done. */
export function fold(c: Career) {
  const l = c.ladder!, level = levelOf(c), x = l.sides[level], usual = level === "pro" ? proSeeds(l) : null, dress = { ...(l.dress?.[level] ?? {}) };
  for (const t of c.teams) {
    const place = placeOf(c, t.id), info = teamInfo({ ...l, dress: undefined }, level, place);
    x.r[place] = teamRating(t, c.players).ovr;
    x.stars = x.stars.filter((s) => s.team !== place);
    x.stars.push(...teamPlayers(t.id, c.players).filter((p) => !["K", "P", "LS"].includes(p.pos)).sort((a, b) => ovr(b) + (level === "pro" ? 0 : (3 - b.yrs) * 3) - (ovr(a) + (level === "pro" ? 0 : (3 - a.yrs) * 3)) || a.id - b.id).slice(0, NAMED[level]).map((p) => toStar(c, p, level, place)));
    const d: Dress = { ...(t.city !== info.city ? { city: t.city } : {}), ...(t.name !== info.name ? { name: t.name } : {}), ...(t.abbr !== info.abbr ? { abbr: t.abbr } : {}), ...(t.colors.join() !== info.colors.join() ? { colors: t.colors } : {}), ...(t.uniform ? { uniform: t.uniform } : {}), ...(usual && t.arena ? { arena: t.arena } : {}) };
    if (t.logo.image && t.logo.image.data !== info.logo?.image?.data) d.logo = { image: t.logo.image }; else if (usual && t.logo.design) d.logo = { design: t.logo.design };
    if (Object.keys(d).length) dress[place] = d; else delete dress[place];
  }
  if (Object.keys(dress).length) l.dress = { ...l.dress, [level]: dress }; else if (l.dress) delete l.dress[level];
  delete l.board;
  delete l.post;
}

/** A coach nobody has heard of, before his first job: only what every league needs to be built from. */
export function blankCareer(o: { seed: number; slot: number; coachName: string; rules?: GameRules; pro: "zuno" | "nfl"; clubs?: Ladder["clubs"]; level: Level; year: number; coachLook?: Career["coachLook"] }): Career {
  // The first ten thousand numbers belong to the men the pro league starts with.
  const c = { version: 1, seed: o.seed, slot: o.slot, coachName: o.coachName.trim() || "Coach", ...(o.coachLook ? { coachLook: o.coachLook } : {}), rules: validateRules(o.rules), nextId: 10_001, year: o.year, trophies: [], teams: [], players: {}, updatedAt: 0, history: [], training: { focus: "Balanced", intensity: "Normal" } } as unknown as Career;
  let ratings: number[] | undefined, stars: Star[] | undefined;
  if (o.pro === "zuno" || real) { const b = proBase({ pro: o.pro, clubs: o.clubs } as Ladder, o.seed); ratings = b.teams.map((t) => teamRating(t, b.players).ovr); stars = starsOfLeague(b); }
  c.ladder = openLadder({ seed: o.seed, pro: o.pro, clubs: o.clubs, rep: o.level === "hs" ? 14 : o.level === "college" ? 46 : 80, take: () => c.nextId++, ratings, stars });
  return c;
}
