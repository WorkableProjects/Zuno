/** Your name in the game: what a season does to it, who calls, going up, staying, being let go, and the book of everywhere you have been. */
import { autoAdvance, CLUB_JOBS } from "../gmAuto";
import { inbox, setGoal, teamName } from "../gmCareer";
import { ensureLiving } from "../gmLiving";
import { become } from "../gmGod";
import { computeStandings, teamPlayers, teamRating } from "../gmLeague";
import { clamp, gauss, hashSeed, rngFor } from "../gmRandom";
import type { Career, Player, Team } from "../gmTypes";
import { bossOf, championsOf, type Level } from "../gmWords";
import { finishWord } from "../gmRecap";
import { openBoard } from "./recruit";
import { generateDraftClass } from "../gmDraft";
import { COUNT, fieldIndex, levelOf, LEVELS, openLadder, placeOf, sideWeek, teamInfo, teamTitle, type JobOffer, type Ladder } from "./sides";
import { syncLeague } from "./season";
import { blankCareer, fold, prosReady, proWorld, schoolWorld } from "./world";
import type { GameRules } from "../gmRules";

/** How big a name a job asks for, 0 to 100. */
export const asks = (level: Level, prestige: number): number => Math.round(level === "hs" ? 3 + prestige * 7 : level === "college" ? 28 + prestige * 11 : 70 + prestige * 5);
const TOP: Record<Level, number> = { hs: 62, college: 94, pro: 100 };
export const repWord = (v: number): string => (v >= 88 ? "One of the great names" : v >= 74 ? "Known everywhere" : v >= 58 ? "A name people know" : v >= 40 ? "On some lists" : v >= 24 ? "Known around here" : "Nobody has heard of you");

/** Hook: your season goes into the book, and your name moves by what it was worth. */
export function closeSeasonBook(c: Career, champ: number) {
  const l = c.ladder!, level = levelOf(c), place = placeOf(c, c.userTeam), st = computeStandings(c.teams, c.schedule)[c.userTeam], h = c.history[c.history.length - 1], t = c.teams[c.userTeam], title = champ === c.userTeam;
  const won = c.trophies.filter((x) => x.year === c.year).map((x) => x.title), games = Math.max(1, st.w + st.l + st.t);
  l.book.push({ year: c.year, level, team: place, name: teamName(c, c.userTeam), abbr: t.abbr, colors: t.colors, w: st.w, l: st.l, t: st.t, finish: h?.userFinish ?? "", ...(title ? { title: true as const } : {}), ...(won.length ? { won } : {}) });
  // The same record says more at a school nobody expects anything from.
  const pct = (st.w + st.t / 2) / games, hard = (3 - l.sides[level].p[place]) * 0.035, deep = finishWord(h?.userFinish ?? "");
  let by = (pct - 0.5 + hard) * 22 + (title ? 12 : deep === "final" ? 6 : deep === "semi" ? 3.5 : deep === "in" ? 1.5 : 0) + (won.some((x) => /champions$/.test(x) && x !== championsOf(c)) ? 2.5 : 0);
  if (by > 0) by *= clamp((TOP[level] - l.rep) / 26, 0.1, 1.15); else by *= clamp(l.rep / 40, 0.3, 1);
  l.was = l.rep;
  l.rep = Math.round(clamp(l.rep + by, 0, 100) * 10) / 10;
}

const reason = (level: Level, x: { p: number; w: number; l: number }, up: boolean) => (x.w > x.l ? "Their coach left for another job" : x.w < x.l - 3 ? "They let their coach go and want to start over" : up ? "They have followed what you do" : "They want somebody who wins with what he has") + (level === "pro" ? "" : x.p >= 4 ? ". One of the big schools" : x.p <= 2 ? ". A small school" : "");
/** Hook: the season is over. Who calls depends on your name, on what they can offer, and on whether the job is open at all. */
export function makeOffers(c: Career, again = 0) {
  const l = c.ladder!, here = levelOf(c), now = asks(here, l.sides[here].p[placeOf(c, c.userTeam)]), out: Array<JobOffer & { a: number }> = [], fired = c.jobSecurity <= 5, r = rngFor(c.seed, "jobs", c.year, again);
  if (fired) l.rep = Math.round(Math.max(3, l.rep - 9) * 10) / 10;
  for (const level of LEVELS) {
    const x = l.sides[level];
    for (let i = 0; i < COUNT[level]; i++) {
      const roll = r(), like = gauss(r, 0, 3), a = asks(level, x.p[i]);
      if (level === here && i === placeOf(c, c.userTeam)) continue;
      const open = 0.16 + (x.w[i] < x.l[i] ? 0.22 : 0) + (x.w[i] < x.l[i] - 4 ? 0.2 : 0);
      if (roll > open || a > l.rep + like + (level === here ? 2 : 0)) continue;
      // Nobody calls to offer you less than you have, unless you have nothing.
      if (!fired && a < now + (level === here ? 4 : -2)) continue;
      out.push({ level, team: i, a, why: reason(level, { p: x.p[i], w: x.w[i], l: x.l[i] }, LEVELS.indexOf(level) > LEVELS.indexOf(here)) });
    }
  }
  const best = out.sort((a, b) => b.a - a.a || a.team - b.team), pick: typeof best = [];
  for (const o of best) if (pick.length < 4 && pick.filter((k) => k.level === o.level).length < 3) pick.push(o);
  // There is always a high school that needs somebody.
  if (fired) for (const i of l.sides.hs.p.map((p, k) => ({ k, p })).filter(({ k }) => !(here === "hs" && k === c.userTeam)).sort((a, b) => a.p - b.p || hashSeed(c.year, a.k) - hashSeed(c.year, b.k)).slice(0, pick.length ? 1 : 2)) if (!pick.some((o) => o.level === "hs" && o.team === i.k)) pick.push({ level: "hs", team: i.k, a: 0, why: "A small town, and a field that needs mowing" });
  l.offers = pick.map(({ level, team, why }) => ({ level, team, why }));
  if (l.offers.length && !fired) inbox(c, "owner", "Your phone", `${l.offers.length === 1 ? "A job offer" : `${l.offers.length} job offers`}`, `${l.offers.map((o) => teamTitle(l, o.level, o.team)).join(", ")} would like to talk to you. The offers are under Coach, Job offers, until you move on from this week.`);
}

// ---------------------------------------------------------------------------
// Moving

export class NotReady extends Error {}
/** A new job. Inside one league you change desks. Into another, the summer is played out here first and you arrive for the first week there. */
export function takeJob(c: Career, level: Level, team: number, out: "hired" | "fired" | "moved" = "hired") {
  const l = c.ladder!, here = levelOf(c), last = l.book[l.book.length - 1];
  if (level === "pro" && here !== "pro" && !prosReady(l)) throw new NotReady("The NFL rosters are not loaded.");
  if (last?.year === c.year && last.team === placeOf(c, c.userTeam)) last.out = out;
  l.offers = [];
  const desk = level === here ? fieldIndex(c, team) : -1;
  if (desk >= 0 && (level !== "college" || c.teams[desk].conf === 0)) {
    switchTeam(c, desk);
    c.jobSecurity = 60;
    if (c.level) openBoard2(c);
    welcome(c);
    return;
  }
  playOutYear(c);
  const kept = level === "college" && here === "college" ? new Map(c.teams.map((t) => [t.school!, { t, men: teamPlayers(t.id, c.players, true) as Player[] }] as [number, { t: Team; men: Player[] }])) : undefined;
  const from = { ...c };
  fold(from);
  const next = level === "pro" ? proWorld(from, team, c.year, c.year - START) : schoolWorld(from, level, team, c.year, kept);
  next.jobSecurity = 60;
  next.updatedAt = c.updatedAt;
  become(c, next);
  arrive(c);
}
const START = 2026;
/** Another desk in the same building: what was personal to the old job is closed. */
function switchTeam(c: Career, to: number) {
  for (const p of teamPlayers(c.userTeam, c.players, true)) p.captain = false;
  Object.assign(c, { userTeam: to, offers: [], negotiations: {}, pressPending: false });
  Object.assign(ensureLiving(c), { key: "", decisions: [], goals: {}, talked: {}, holdouts: {} });
  setGoal(c);
}
/** The board belongs to the school you left. The recruits are the same; your hours start again. */
function openBoard2(c: Career) { for (const id in c.ladder?.board?.rows ?? {}) { const row = c.ladder!.board!.rows[id]; row.like = 0; delete row.offer; delete row.home; delete row.campus; row.rivals = row.rivals.filter(([p]) => p !== placeOf(c, c.userTeam)); if (!row.rivals.length) row.rivals = [[(placeOf(c, c.userTeam) + 1) % COUNT[c.level!], 50]]; } }
/** Everything still to come in this league's year happens without you. */
function playOutYear(c: Career) {
  const auto = c.auto, fresh = () => c.phase === "regular" && c.week === 1 && !c.schedule.some((g) => g.result);
  if (fresh()) return;
  c.auto = { jobs: Object.fromEntries(CLUB_JOBS.map((k) => [k, "computer"])) as never };
  const book = c.ladder!.book.slice(), rep = c.ladder!.rep, was = c.ladder!.was, year = c.year, trophies = c.trophies.slice();
  for (let i = 0; i < 60 && !(c.year > year && fresh()); i++) { c.jobSecurity = 60; autoAdvance(c); }
  // What they did after you left is theirs.
  if (!book.some((b) => b.year === year)) { const mine = c.ladder!.book.find((b) => b.year === year); if (mine) book.push({ ...mine, out: "moved" }); } else c.trophies = trophies;
  Object.assign(c.ladder!, { book, rep, was, offers: [] });
  if (auto) c.auto = auto; else delete c.auto;
}
/** The first day: a goal, a list of recruits, and a letter. */
function arrive(c: Career) {
  syncLeague(c, true);
  setGoal(c);
  if (c.level) openBoard(c);
  welcome(c);
}
function welcome(c: Career) {
  c.inbox = c.inbox.filter((m) => m.kind !== "owner");
  inbox(c, "owner", bossOf(c), `Welcome to ${teamName(c, c.userTeam)}`, `Your goal for ${c.year}: ${c.goal}. ${c.level === "hs" ? "The boys have been waiting to meet you." : c.level === "college" ? "The town will know your name by Friday." : "Keep the owner happy and the job is yours."}`);
}

// ---------------------------------------------------------------------------
// The first job

/** Schools that would give a man without a record a chance. */
export function firstJobs(l: Ladder, level: Level, n = 6): number[] {
  const x = l.sides[level], ids = x.p.map((_, i) => i);
  return ids.filter((i) => x.p[i] <= (level === "hs" ? 3 : 2)).sort((a, b) => hashSeed("first", l.county[0].name, a) - hashSeed("first", l.county[0].name, b)).slice(0, n).sort((a, b) => x.p[b] - x.p[a] || a - b);
}
export interface Opening { seed: number; slot: number; coachName: string; rules?: GameRules; pro: "zuno" | "nfl"; clubs?: Ladder["clubs"]; level: "hs" | "college"; coachLook?: Career["coachLook"] }
/** The leagues as they stand before you have a job. The same seed gives the same ones, so a school can be shown before it is taken. */
export const openingFor = (o: Opening): Career => blankCareer({ ...o, year: START });
export function startLow(o: Opening & { team: number }): Career {
  const c = schoolWorld(openingFor(o), o.level, o.team, START);
  c.ladder!.sides[o.level].stars = o.level === "hs" ? [] : c.ladder!.sides.college.stars;
  arrive(c);
  c.updatedAt = Date.now();
  return c;
}
/** Teams of a level by how they stand, for lists of jobs. */
export const jobLine = (l: Ladder, level: Level, i: number): string => { const x = l.sides[level], t = teamInfo(l, level, i); return `${t.group}, ${x.w[i] + x.l[i] ? `${x.w[i]}-${x.l[i]} last season` : `rated ${Math.round(x.r[i])}`}`; };
export { teamRating };
/** A career in the pros gets the two school leagues beside it. Its draft class is then led by the seniors who play there. */
export function openProLadder(c: Career, pro: "zuno" | "nfl", clubs?: Ladder["clubs"]) {
  if (c.ladder || c.level) return;
  c.ladder = openLadder({ seed: c.seed, pro, clubs, rep: 80, take: () => c.nextId++, ratings: c.teams.map((t) => teamRating(t, c.players).ovr), stars: [] });
  // Colleges have been at it as long as the clubs have: a career opened late in a season joins them there.
  if (c.phase === "regular") for (const level of ["hs", "college"] as const) for (let w = 1; w < c.week; w++) sideWeek(c.ladder.sides[level], level, c.seed, c.year);
  if (c.phase !== "regular" || c.schedule.some((g) => g.result)) return;
  for (const x of c.prospects) delete c.players[x.playerId];
  generateDraftClass(c, c.year + 1);
}
