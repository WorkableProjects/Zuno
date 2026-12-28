/** A year at a school, and the week by week life of the leagues beside yours. gmCareer calls in here where a school goes another way than a club. */
import { campProgress, gamesThisWeek, inbox, newYearCommon, setGoal, teamName, userTeam } from "../gmCareer";
import { closeCamp } from "../gmCamp";
import { teamPlayers, computeStandings, recordText, teamRating } from "../gmLeague";
import { livingNewSeason } from "../gmLiving";
import { fullName, ovr } from "../gmPlayers";
import { clamp } from "../gmRandom";
import type { Career, Phase, ScheduledGame } from "../gmTypes";
import { bowlOf, championsOf, type Level } from "../gmWords";
import { closePortal, fillSchool, graduate, openBoard, openPortal, recruitWeek, signingDay } from "./recruit";
import { bestOf, conferenceRound, COUNT, fieldIndex, finishSide, groupOf, levelOf, LEVELS, pastText, placeOf, poll, rowFrom, sideWeek, starName, standing, tableOf, teamInfo, tellOf, turnYear, type CoachYear, type Side } from "./sides";
import { closeSeasonBook, makeOffers } from "./jobs";
import { schoolSchedule } from "./world";
import { COLLEGES } from "../rtg/schools";

void conferenceRound; void tableOf; void COUNT;

/** The summer at each level, in order. The keys are the ones every career uses; what they are called depends on where you are. */
export const SUMMER: Record<Level, Phase[]> = { pro: ["resign", "combine", "fa", "draft", "camp", "cutdown"], college: ["resign", "fa", "draft", "camp"], hs: ["resign", "draft", "camp"] };

const live = (c: Career): ReadonlySet<number> => new Set(c.teams.map((t) => placeOf(c, t.id)));
/** Your own league, written into its list: records, ratings and, in college, the poll. */
export function syncLeague(c: Career, ratings = false) {
  const l = c.ladder;
  if (!l) return;
  const x = l.sides[levelOf(c)], st = computeStandings(c.teams, c.schedule);
  for (const t of c.teams) { const at = placeOf(c, t.id); x.w[at] = st[t.id].w; x.l[at] = st[t.id].l + st[t.id].t; if (ratings) x.r[at] = teamRating(t, c.players).ovr; }
  if (c.level === "college") { const top = poll(x, 25, live(c)); for (const t of c.teams) { const at = top.indexOf(t.school!); if (at < 0) delete t.rank; else t.rank = at + 1; } }
}
/** Hook: a week is over. The other leagues play theirs. */
export function ladderWeek(c: Career) {
  const l = c.ladder;
  if (!l) return;
  const here = levelOf(c);
  for (const level of LEVELS) {
    const x = l.sides[level];
    if (level === here) { if (c.phase !== "regular") continue; if (level === "college") sideWeek(x, level, c.seed, c.year, live(c)); else x.week = c.week; continue; }
    if (x.week < (level === "hs" ? 10 : level === "college" ? 12 : 18)) sideWeek(x, level, c.seed, c.year); else finishSide(x, level, c.seed, c.year);
  }
  syncLeague(c, c.phase === "regular" && c.week % 3 === 0);
  if (c.level && c.phase === "regular") recruitWeek(c);
  if (here === "pro") followProspects(c);
}
/** Pro scouts watch the college season: what a prospect did there is on his page as soon as it is over. */
function followProspects(c: Career) {
  const x = c.ladder!.sides.college;
  if (!x.done) return;
  const by = new Map(x.stars.map((s) => [s.id, s]));
  for (const pr of c.prospects) { const s = by.get(pr.playerId), p = c.players[pr.playerId]; if (s?.past && p && p.before?.length !== s.past.length) p.before = s.past; }
}

// ---------------------------------------------------------------------------
// After the regular season

export const BOWLS = ["Copper Kettle Bowl", "Lighthouse Bowl", "Prairie Fire Bowl", "Harvest Moon Bowl", "Blue Canyon Bowl", "Magnolia Bowl", "Iron Bridge Bowl", "Snowline Bowl", "Lantern Bowl", "Cedar Box Bowl", "Riverboat Bowl"];
const half = (seed: number): 0 | 1 => ([1, 4, 5, 8].includes(seed) ? 0 : 1);
const winner = (g: ScheduledGame) => (g.result!.score[0] > g.result!.score[1] ? g.home : g.away);
/** College week 13: the first two of your conference play for it. */
export function startCollegePost(c: Career): string {
  syncLeague(c, true);
  c.phase = "playoffs";
  c.week = 19;
  const [a, b] = conferenceTable(c), name = teamInfo(c.ladder!, "college", placeOf(c, a)).group;
  c.schedule.push({ id: c.year * 1000 + 900, week: 19, home: a, away: b, neutral: true, special: `${name} championship` });
  if (a === c.userTeam || b === c.userTeam) inbox(c, "news", "The conference", "You play for the conference", `First against second in the ${name}: ${teamName(c, a)} against ${teamName(c, b)}.`);
  return `The ${name} championship`;
}
/** Your conference in order: games inside it first, then all games, then points. */
export function conferenceTable(c: Career): number[] {
  const st = computeStandings(c.teams, c.schedule), pc = (w: number, l: number) => (w + l ? w / (w + l) : 0);
  return c.teams.filter((t) => t.conf === 0).map((t) => t.id).sort((a, b) => pc(st[b].confW, st[b].confL) - pc(st[a].confW, st[a].confL) || st[b].w - st[a].w || (st[b].pf - st[b].pa) - (st[a].pf - st[a].pa) || a - b);
}
export function nextCollegeRound(c: Career, end: (champ: number, over: number) => void): string {
  const games = gamesThisWeek(c), l = c.ladder!;
  const add = (week: number, home: number, away: number, more: Partial<ScheduledGame>) => c.schedule.push({ id: c.year * 1000 + 900 + (week - 18) * 20 + c.schedule.filter((g) => g.week === week).length, week, home, away, neutral: true, ...more });
  if (c.week === 19) {
    const g = games[0], champ = winner(g), x = l.sides.college, conf = teamInfo(l, "college", placeOf(c, champ)).group;
    // The game counts for the poll, though it is in no table.
    x.w[placeOf(c, champ)]++; x.l[placeOf(c, champ === g.home ? g.away : g.home)]++;
    if (champ === c.userTeam) c.trophies.push({ year: c.year, title: `${conf.replace(" Conference", "")} champions` });
    const top = poll(x, 32, live(c)).map((i) => fieldIndex(c, i)).filter((i) => i >= 0), eight = top.slice(0, 8);
    for (const t of c.teams) { const at = poll(x, 25, live(c)).indexOf(t.school!); if (at < 0) delete t.rank; else t.rank = at + 1; }
    const field: [number[], number[]] = [[], []];
    eight.forEach((id, i) => field[half(i + 1)].push(id));
    const others = top.slice(8).filter((id) => x.w[placeOf(c, id)] >= 6), bowls = Math.min(BOWLS.length, Math.floor(others.length / 2));
    l.post = { field, bowls };
    c.week = 20;
    for (const h of field) for (const [a, b] of [[0, 3], [1, 2]]) add(20, h[a], h[b], { round: "DIV", neutral: undefined });
    for (let i = 0; i < bowls; i++) add(20, others[i * 2], others[i * 2 + 1], { special: BOWLS[(i + c.year) % BOWLS.length] });
    const at = eight.indexOf(c.userTeam), bowl = c.schedule.find((k) => k.week === 20 && k.special && (k.home === c.userTeam || k.away === c.userTeam));
    if (at >= 0) inbox(c, "news", "Selection committee", "You are in the playoff", `${userTeam(c).city} are ranked number ${at + 1}. Eight schools, three games, one title.`);
    else if (bowl) inbox(c, "news", "Selection committee", `The ${bowl.special}`, `${teamName(c, c.userTeam)} play ${teamName(c, bowl.home === c.userTeam ? bowl.away : bowl.home)} in the ${bowl.special}.`);
    else inbox(c, "news", "Selection committee", "No game after the season", "Six wins get a school into a bowl. You were not among the ones picked this year.");
    return "The playoff and the bowls are set.";
  }
  const seeds = Object.fromEntries(l.post!.field.flatMap((f) => f.map((id, i) => [id, i])));
  if (c.week === 20) {
    for (const g of games) if (g.special && winner(g) === c.userTeam) c.trophies.push({ year: c.year, title: `${g.special} winners` });
    for (const f of l.post!.field) { const on = games.filter((g) => g.round && f.includes(g.home)).map(winner).sort((a, b) => seeds[a] - seeds[b]); add(21, on[0], on[1], { round: "CONF" }); }
    c.week = 21;
    return "The national semifinals";
  }
  if (c.week === 21) { const on = games.map(winner); add(22, on[0], on[1], { round: "BOWL" }); c.week = 22; return `The ${bowlOf(c)}`; }
  const champ = winner(games[0]);
  end(champ, champ === games[0].home ? games[0].away : games[0].home);
  return `${teamName(c, champ)} win the ${bowlOf(c)}!`;
}
/** How your season is written down. */
export function schoolFinish(c: Career, champ: number): string {
  if (champ === c.userTeam) return `Won the ${bowlOf(c)}`;
  const mine = c.schedule.filter((g) => (g.round || g.special) && (g.home === c.userTeam || g.away === c.userTeam)), last = mine[mine.length - 1], of = c.level === "hs" ? "state" : "national";
  if (last?.round) return `Lost in the ${of} ${{ WC: "first round", DIV: "quarterfinal", CONF: "semifinal", BOWL: "final" }[last.round]}`;
  if (last && last.week === 20) return `${winner(last) === c.userTeam ? "Won" : "Lost"} the ${last.special}`;
  return c.level === "hs" ? "Missed the playoffs" : last ? "Lost the conference title game" : "No bowl game";
}
export const goalsAt = (c: Career): readonly [string, string, string, string] => (c.level === "hs" ? [`Win the ${bowlOf(c)}`, "Make the playoffs", "Win 5 games", "Show progress: win 3 games"] : [`Win the ${bowlOf(c)}`, "Make the playoffs", "Reach a bowl: win 6 games", "Show progress: win 4 games"]);

/** Hook: a champion is known. The other leagues finish as well, and the year goes into the books. */
export function ladderSeasonEnd(c: Career, champ: number, over: number) {
  const l = c.ladder;
  if (!l) return;
  const here = levelOf(c), x = l.sides[here];
  for (const level of LEVELS) if (level !== here) finishSide(l.sides[level], level, c.seed, c.year); else if (level === "college") finishSide(x, level, c.seed, c.year, live(c));
  if (here === "pro") followProspects(c);
  const g = c.schedule.find((k) => k.round === "BOWL" && k.result), s = g?.result?.score ?? [0, 0], mvp = c.history[c.history.length - 1]?.awards.MVP, p = mvp?.playerId != null ? c.players[mvp.playerId] : undefined;
  x.champs.push({ year: c.year, team: placeOf(c, champ), over: placeOf(c, over), score: [Math.max(...s), Math.min(...s)], ...(p && p.teamId !== null ? { best: { id: p.id, name: fullName(p), team: placeOf(c, p.teamId), text: pastText(p.pos, rowFrom(c.year, here, 0, p.pos, c.seasonStats[p.id] ?? {})) } } : {}) });
  x.done = true;
  // Schools on the field that nobody else keeps count for: the name moves with the season.
  const was = x.p.slice();
  standing(x, here, c.year);
  if (here === "college") { const on = live(c); x.p = x.p.map((v, i) => (on.has(i) ? v : was[i])); }
  closeSeasonBook(c, champ);
  makeOffers(c);
  for (const g2 of l.gone) { const side = g2.team === null || g2.at === here ? null : l.sides[g2.at], star = side?.stars.find((k) => k.id === g2.id); if (star?.past?.length && star.ovr >= 85 && g2.at === "pro") tellOf(l, g2.id, "pro", star.team, `${starName(star)} is one of the best in the pros: ${pastText(star.pos, star.past[star.past.length - 1])}`); }
}
export const bestNow = (l: { sides: Record<Level, Side> }, level: Level, seed: number, year: number) => bestOf(l.sides[level], level, seed, year);

// ---------------------------------------------------------------------------
// The summer at a school

/** One stage of a school's summer is over; on to the next, or into the new season. */
export function schoolSummer(c: Career): string {
  const list = SUMMER[c.level!], next = list[list.indexOf(c.phase) + 1], l = c.ladder!;
  if (c.phase === "resign") {
    const out = graduate(c), up = out.filter((x) => !/last game/.test(x.note));
    if (out.length) inbox(c, "news", "Senior day", `${out.length} players leave you`, `${up.length ? `Going on: ${up.map((x) => `${x.pos} ${x.name}`).join(", ")}. ` : ""}${out.length - up.length} played their last game for you.`);
    l.offers = [];
  }
  if (c.phase === "fa") closePortal(c);
  if (c.phase === "camp") {
    closeCamp(c);
    campProgress(c);
    newSchoolYear(c);
    return `The ${c.year} season begins.`;
  }
  c.phase = next;
  if (next === "fa") { const n = openPortal(c).length; inbox(c, "news", "Transfers", "Players are looking for a new school", `${n} players around the league have asked to leave. You can talk to every one of them once.`); return "Transfers"; }
  if (next === "draft") { const { mine } = signingDay(c); return `Signing day: ${mine.length} new ${mine.length === 1 ? "player" : "players"}`; }
  return "Summer camp";
}
/** A new school year: schedule, goal, recruits, and a year older everywhere else. */
export function newSchoolYear(c: Career) {
  for (const t of c.teams) fillSchool(c, t.id, true);
  newYearCommon(c);
  c.week = 1;
  c.phase = "regular";
  turnLadder(c);
  syncLeague(c, true);
  c.schedule = schoolSchedule(c, c.year);
  setGoal(c);
  openBoard(c);
  livingNewSeason(c);
  for (const p of teamPlayers(c.userTeam, c.players)) p.morale = clamp(p.morale + 4, 0, 100);
}
/** Hook: the calendar year has turned. Everybody in the other leagues is a year older, and players move up between them. */
export function turnLadder(c: Career) {
  const l = c.ladder;
  if (!l) return;
  turnYear(l, levelOf(c), c.seed, c.year, () => c.nextId++, c.level === "college" ? live(c) : undefined);
}
/** One line on how the season of a team in any league stands. */
export const recordAt = (x: Side, i: number): string => recordText({ w: x.w[i], l: x.l[i], t: 0 });
export const collegeOf = (place: number) => COLLEGES[place];
export { groupOf, championsOf, ovr };
export type { CoachYear };
