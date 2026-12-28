/**
 * One life, from the last year of high school to the Hall of Fame. One man, one save, one body and one memory. Nothing is reset between
 * chapters, nothing that happens overrules a result, and every number that changes says why.
 */
import { finishLiveGame, gamesThisWeek, newCareer, playOut, recordResult, simWeek, userGame } from "../gmCareer";
import { autoAdvance, CLUB_JOBS } from "../gmAuto";
import { finishGame, type GameState } from "../gmEngine";
import { autoDepth, DEFAULT_TEAMS, type LeagueBuild } from "../gmLeague";
import { addStats, completePlayer, emptyStats, generatePlayer, makeContract, ovr, ROSTER_TEMPLATE } from "../gmPlayers";
import { clamp, gauss, hashSeed, pick, randInt, rngFor } from "../gmRandom";
import type { AttrKey, Career, Player, ScheduledGame, StatLine, Team } from "../gmTypes";
import { validateRules } from "../gmRules";
import type { StadiumTeam } from "../field3d/look";
import { traitFor } from "../sim/abilities/defs";
import { age, BUILDS, buy, costOf, fitOf, openGates, overallOf, type Opened, type Points } from "./growth";
import { gradeGame, type Deeds, type GameGrade, type Situation } from "./impact";
import { boosts, callers, payday, prestigeMove, programStars, total, working, type Deal, type Slip } from "./money";
import { arrive, count, daresNow, knockNow, open, settle, take } from "./more";
import { affect, noteTrust, type Effect, type Person, type Seen, type Who } from "./people";
import { chartWord, newOffers, openStock, range, recruitStars, roundFor, walkOns, watchGame, type Offer, type Vow, type View } from "./recruit";
import { COLLEGES, collegeName, fieldOf, neighbours, seedOf, type School } from "./schools";
import { COLLEGE_RULES, HS_RULES, makeWorld, pointsOf, recordOf, weekly } from "./world";

export type Chapter = "hs" | "college" | "draft" | "pro" | "over";
/** Where in the chapter: the week before a game, the page after it, a choice that holds everything up. */
export type Step = "week" | "after" | "signing" | "transfer" | "stop" | "drafted" | "summer" | "yearend" | "done";
export const CHAPTER_NAMES: Record<Chapter, string> = { hs: "High school", college: "College", draft: "The road to the draft", pro: "The pros", over: "After football" };

export const ORIGINS = {
  coachkid: { name: "The coach's kid", gives: "You know the book already: +6 awareness", costs: "Nobody lets you forget it: coach's trust starts low", attrs: { awr: 6 }, trust: -8 },
  late: { name: "The late bloomer", gives: "Room to grow: the highest potential", costs: "You start behind: -3 on every throw", attrs: { tas: -3, tam: -3, tad: -3 }, pot: 9 },
  moved: { name: "The one who moved in", gives: "A big arm: +6 arm strength", costs: "New town, new receivers: timing starts at nothing", attrs: { thp: 6 }, chem: -25 },
  two: { name: "Two sports", gives: "An athlete: +5 speed and agility", costs: "Half the practice: -3 awareness", attrs: { spd: 5, agi: 5, awr: -3 } },
  small: { name: "The small town", gives: "They all know you: composure and a good name", costs: "Nobody else does: scouts come late", attrs: {}, calm: 14, regard: 6, tape: -8 },
  famous: { name: "The famous name", gives: "Schools call before you play: a head start with scouts", costs: "They expect him, not you: composure starts low", attrs: {}, tape: 12, fans: 2500, calm: -12 },
} as const satisfies Record<string, { name: string; gives: string; costs: string; attrs: Partial<Record<AttrKey, number>>; trust?: number; chem?: number; pot?: number; calm?: number; regard?: number; tape?: number; fans?: number }>;
export type Origin = keyof typeof ORIGINS;
export const KINDS = { "Pocket Passer": "Stands in and throws over the top", "Field General": "Sees it first and runs the show", Gunslinger: "A big arm, and no fear", Scrambler: "Hurts them when it breaks down" } as const;
export type Kind = keyof typeof KINDS;

export interface YearLine { year: number; age: number; chapter: Chapter; team: string; record: [number, number]; line: StatLine; grade: number; games: number; note: string }
export interface Message { id: number; from: string; text: string; year: number; week: number; read: boolean; tone?: "good" | "bad" }
export interface Moment { year: number; chapter: Chapter; text: string; when: string; against: string; worth: number }
export interface StopResult { id: StopId; title: string; score: number; text: string }
export type StopId = "allstar" | "combine" | "talks" | "proday" | "visits";
export interface Life {
  v: 1;
  seed: number;
  updatedAt: number;
  chapter: Chapter; step: Step;
  year: number; week: number;
  man: number;
  world: Career | null;
  origin: Origin;
  school: School;
  /** Points to spend, and the gates that are open. */
  bank: Points; open: Opened; keys: number;
  /** How much of him is left when it is loud, by situation, 40 to 99. */
  poise: Record<Situation, number>;
  energy: number; calm: number; study: number; trust: number; chem: number;
  cash: number; fans: number; regard: number; salary: number; years: number;
  tape: number;
  offers: Offer[]; vows: Vow[];
  college: { id: number; season: 1 | 2; moved: boolean; /** What he plays for after the season, and which round of the playoff this is. */ post?: "playoff" | "bowl"; round?: number } | null;
  /** The stars of each college, as they are now. */
  stars: number[]; clubStars: number;
  owned: Array<{ id: string; year: number; left?: number }>;
  deals: Deal[]; pitches: Deal[];
  people: Person[];
  phone: Message[];
  /** Hours used this week, and what on. */
  hours: number; did: string[]; before: string[]; worked: number;
  stock: View[]; clubs: Array<Pick<Team, "id" | "city" | "name" | "abbr" | "colors">>; nfl: boolean;
  trail: Array<{ year: number; week: number; early: number; late: number; why: string }>;
  /** Game day: every play, or only the ones he is in. Left out, only his. */
  every?: boolean;
  /** Games he has played for the coach he has now, whether the call sheet is his, and whether he would rather leave it to the coach. */
  together?: number; sheet?: boolean; leaves?: boolean;
  /** What moved the coach's trust lately, newest last. */
  trusts?: Array<{ year: number; week: number; by: number; why: string }>;
  /** Present once God Mode has ever been on in this life. It is never removed, so the save stays marked. */
  god?: import("./god").LifeGod;
  /** What he did at the combine, his pro day, the skills night and camp; and, during all-star week, how the night went. */
  drills?: Partial<Record<import("./drills").Event, import("./drills").DrillDone[]>>; star?: { night: number };
  /** Where he will be drafted, when God Mode has decided it. */
  fixed?: { club: number; pick: number };
  /** Set by God Mode: how this week's game goes, the sky over it, the man he most wants to beat, what the testing will say, a statue, and schools that go by other names. */
  rigged?: Rigged; sky?: { key: string; mode: import("../gmRules").WeatherMode }; rival?: { name: string; heat: number };
  booked?: Partial<Record<"combine" | "proday", { score: number; text: string; list: import("./drills").DrillDone[] }>>;
  statue?: { year: number; where: string }; renamed?: Record<number, { city: string; name: string; colors: [string, string] }>;
  stops: StopResult[]; drafted: { club: number; round: number; pick: number; passed: number[] } | null;
  last: { grade: GameGrade; earned: Points; gates: AttrKey[]; slip: Slip | null; against: string; score: [number, number]; week: number; notes: string[]; played: boolean } | null;
  grades: number[];
  book: YearLine[]; moments: Moment[]; diary: Array<{ year: number; chapter: Chapter; text: string }>;
  titles: string[]; awards: string[]; rings: number;
  /** What he has done often enough to be known for it, and the ability that carries his name. */
  deeds: Partial<Deeds>; signature: { id: string; name: string } | null;
  /** The minute between two chapters, waiting to be seen. */
  bridge: { from: string; to: string; a: [string, string]; b: [string, string]; lines: Array<{ text: string; note: string }> } | null;
  nextId: number;
  /** Everything beside football: see ./more. */
  more?: import("./more").More;
}
/** A game decided before it is played: who wins, and if it is said, the score (his side first) and his own numbers. */
export interface Rigged { key: string; win?: boolean; score?: [number, number]; line?: { pYds: number; pTd: number; pInt: number } }
export const MAN = 900001;
export const HOURS = 10;
export const START = 2026;
const NO_POISE = (n: number): Life["poise"] => ({ third: n, red: n, two: n, behind: n, heat: n, road: n, big: n });

export interface Maker { seed: number; first: string; last: string; num: number; kind: Kind; origin: Origin; school: School; heightIn: number; weightLb: number; skin: number; hair?: string; beard?: string; face?: Partial<NonNullable<Player["look"]>>; league?: LeagueBuild | null }
export function createLife(o: Maker): Life {
  const r = rngFor(o.seed, "born"), from = ORIGINS[o.origin] as { attrs: Partial<Record<AttrKey, number>>; trust?: number; chem?: number; pot?: number; calm?: number; regard?: number; tape?: number; fans?: number };
  const p = generatePlayer(r, { pos: "QB", quality: 59, id: MAN, teamId: 0, age: 17 });
  Object.assign(p, { first: o.first.trim() || "Jordan", last: o.last.trim() || "Rivers", num: o.num, archetype: o.kind, heightIn: o.heightIn, weightLb: o.weightLb, look: { skin: o.skin, ...(o.hair ? { hair: o.hair } : {}), beard: o.beard ?? "none", ...o.face }, abilities: undefined, injProne: 40, dev: "Star", yrs: 0, contract: { years: [] }, college: "" });
  // The same amount for everybody, spread by the kind he is. Nobody is good at everything.
  const base: Partial<Record<AttrKey, number>> = { thp: 64, tas: 63, tam: 60, tad: 57, awr: 54, spd: 55, agi: 56, str: 46 }, kind: Record<Kind, Partial<Record<AttrKey, number>>> = { "Pocket Passer": { tam: 6, tad: 5, spd: -8, agi: -3 }, "Field General": { awr: 7, tas: 5, thp: -6, tad: -4, spd: -2 }, Gunslinger: { thp: 9, tad: 6, tas: -6, awr: -6, spd: -3 }, Scrambler: { spd: 13, agi: 9, tam: -5, tad: -7, awr: -6 } };
  for (const k in base) p.attrs[k as AttrKey] = Math.round(base[k as AttrKey]! + (kind[o.kind][k as AttrKey] ?? 0) + (from.attrs[k as AttrKey] ?? 0) + (k === "spd" ? (215 - o.weightLb) / 9 : k === "str" ? (o.weightLb - 215) / 6 : 0));
  p.pot = 84 + (from.pot ?? 0);
  completePlayer(p);
  // A habit he has never shown is not his: he keeps the one trait he was born with.
  p.abilities = [traitFor("QB", o.kind).id];
  const clubs = o.league ? o.league.teams : DEFAULT_TEAMS.map((t, id) => ({ id, city: t.city, name: t.name, abbr: t.abbr, colors: t.colors }));
  const l: Life = {
    v: 1, seed: o.seed, updatedAt: 0, chapter: "hs", step: "week", year: START, week: 1, man: MAN, world: null, origin: o.origin, school: o.school, bank: { skill: 6, mind: 4, body: 4 }, open: {}, keys: 0, poise: NO_POISE(52),
    energy: 88, calm: clamp(55 + (from.calm ?? 0), 0, 100), study: 66, trust: clamp(55 + (from.trust ?? 0), 0, 100), chem: clamp(45 + (from.chem ?? 0), 0, 100), cash: 60, fans: 300 + (from.fans ?? 0), regard: from.regard ?? 0, salary: 0, years: 0, tape: clamp(38 + (from.tape ?? 0), 0, 100), offers: [], vows: [], college: null,
    stars: COLLEGES.map((c) => c.stars), clubStars: 3, owned: [], deals: [], pitches: [], people: [], phone: [], hours: 0, did: [], before: [], worked: 0, stock: [], clubs: clubs.map(({ id, city, name, abbr, colors }) => ({ id, city, name, abbr, colors })), nfl: !!o.league, trail: [], stops: [], drafted: null, last: null, grades: [],
    book: [], moments: [], diary: [{ year: START, chapter: "hs", text: `${p.first} ${p.last}, ${ORIGINS[o.origin].name.toLowerCase()}, takes the first snap at ${o.school.name}` }], titles: [], awards: [], rings: 0, deeds: {}, signature: null, bridge: null, nextId: 1,
  };
  const other = neighbours(o.seed, o.school), level = (n: number) => 43 + n * 2.6;
  l.world = makeWorld({ seed: o.seed, year: START, coach: coachName(l), ages: [16, 18], rules: HS_RULES, places: [{ seed: seedOf(o.school), level: level(o.school.stars), stars: o.school.stars, image: o.school.image }, ...other.map((s, i) => ({ seed: seedOf(s), level: level(s.stars) + (i > 4 ? 2 : 0), stars: s.stars }))], schedule: weekly(8, [1, 3, 2, 4], o.seed) });
  put(l, p, true);
  crowd(l);
  beginWeek(l);
  return l;
}
/** Puts him on a team. `first` gives him the job, whatever anybody's rating says. */
function put(l: Life, p: Player, first: boolean) {
  const c = l.world!, mates = Object.values(c.players).filter((x) => x.teamId === 0 || x.teamId === c.userTeam);
  // The last quarterback on the list makes room.
  const spare = mates.filter((x) => x.pos === "QB").sort((a, b) => ovr(a) - ovr(b))[0];
  if (spare) { delete c.players[spare.id]; }
  const had = mates.find((x) => x.num === p.num && x !== spare);
  if (had) had.num = [1, 2, 3, 4, 6, 9, 11, 14, 16, 19, 41, 45, 48, 91, 93].find((n) => !mates.some((x) => x.num === n) && n !== p.num) ?? 99;
  p.teamId = c.userTeam;
  c.players[p.id] = p;
  autoDepth(c.teams[c.userTeam], c.players);
  setJob(l, first);
}
const setJob = (l: Life, first: boolean) => {
  const t = l.world!.teams[l.world!.userTeam], rest = (t.depth.QB ?? []).filter((id) => id !== l.man);
  t.depth.QB = first ? [l.man, ...rest] : [rest[0], l.man, ...rest.slice(1)].filter((x) => x !== undefined);
};
export const man = (l: Life): Player => l.world!.players[l.man];
export const myTeam = (l: Life): Team => l.world!.teams[l.world!.userTeam];
export const starts = (l: Life): boolean => !!l.world && myTeam(l).depth.QB?.[0] === l.man;
export const nextGame = (l: Life): ScheduledGame | null => (l.world && l.step === "week" ? userGame(l.world) : null);
export const teamWord = (t: Pick<Team, "city" | "name">) => `${t.city} ${t.name}`;

const NAMES_F = ["Ray", "Dale", "Marcus", "Walt", "Andre", "Pete", "Luis", "Hal", "Terrence", "Joe", "Nate", "Sid"], NAMES_L = ["Bowman", "Castellano", "Whitfield", "Drummond", "Oyelaran", "Kessler", "Tate", "Moreau", "Haskins", "Barrow", "Lindqvist", "Pruitt"];
const nameFor = (l: Life, who: string) => { const r = rngFor(l.seed, "who", who, l.chapter, l.college?.id ?? 0, l.drafted?.club ?? 0); return `${pick(r, NAMES_F)} ${pick(r, NAMES_L)}`; };
const coachName = (l: Life) => nameFor(l, "coach");
/** The people of this chapter. Home, the friend and the agent come along; the others are new, and the old coach still writes. */
function crowd(l: Life) {
  const keep = l.people.filter((p) => ["home", "friend", "agent"].includes(p.who)), old = l.people.find((p) => p.who === "coach");
  const c = l.world!, wr = c.players[myTeam(l).depth.WR?.[0] ?? -1], qb = (myTeam(l).depth.QB ?? []).map((id) => c.players[id]).find((p) => p && p.id !== l.man);
  const P = (who: Who, name: string, role: string, mood = 55): Person => ({ who, name, role, mood, keeps: [], seen: 0 });
  const list: Person[] = [P("coach", coachName(l), "Head coach", l.trust), P("teach", nameFor(l, "teach"), "Quarterbacks coach"), P("caller", nameFor(l, "caller"), "Offensive coordinator")];
  if (wr) list.push(P("wideout", `${wr.first} ${wr.last}`, `Receiver, number ${wr.num}`, 40 + l.chem * 0.3));
  if (qb) list.push(P("rival", `${qb.first} ${qb.last}`, `Quarterback, rated ${ovr(qb)}`, 40));
  list.push(P("doctor", nameFor(l, "doctor"), "Trainer"));
  if (l.chapter === "hs" || l.chapter === "college") list.push(P("school", nameFor(l, "school"), l.chapter === "hs" ? "English teacher" : "Professor"));
  if (l.chapter !== "hs") list.push(P("press", nameFor(l, "press"), "Beat reporter"));
  list.push(P("town", l.chapter === "hs" ? l.school.name : myTeam(l).city, "The people here", 60));
  if (!keep.some((p) => p.who === "home")) list.push(P("home", "Mom", "Home", 75), P("friend", `${pick(rngFor(l.seed, "pal"), ["Dee", "Tomás", "Jonah", "Kwame", "Eli", "Marco"])}`, "Friend since the second grade", 70));
  if (l.chapter !== "hs" && !keep.some((p) => p.who === "agent")) list.push(P("agent", nameFor(l, "agent"), "Agent", 60));
  l.people = [...list, ...keep];
  if (old && l.chapter !== "hs") text(l, old.name, l.chapter === "college" ? "Made it to my first away game to watch you. Third row. Do not look for me." : "I still have your first helmet in my office. Go get them.", "good");
}
export function text(l: Life, from: string, words: string, tone?: Message["tone"]) {
  l.phone.unshift({ id: l.nextId++, from, text: words, year: l.year, week: l.week, read: false, ...(tone ? { tone } : {}) });
  if (l.phone.length > 60) l.phone.length = 60;
}

// ---------------------------------------------------------------------------
// The week

export interface Job { id: string; name: string; about: string; hours: number; does: Effect; when?: (l: Life) => boolean; best?: "timing" | "read" | "rhythm" }
export const JOBS: readonly Job[] = [
  { id: "throw", name: "Extra throws", about: "Timing routes with your receivers after practice", hours: 2, does: { skill: 3, chem: 5, energy: -5 }, best: "timing" },
  { id: "film", name: "Film study", about: "On third and fourth down you are told what their look means before the snap", hours: 2, does: { mind: 3, trust: 1 }, best: "read" },
  { id: "lift", name: "Weight room", about: "Heavy on Tuesday, fast on Thursday", hours: 2, does: { body: 3, energy: -6 }, best: "rhythm" },
  { id: "rest", name: "Rest", about: "Sleep, food, and the phone in another room", hours: 2, does: { energy: 16, composure: 2 } },
  { id: "study", name: "School work", about: "A test, a paper, a tutor", hours: 2, does: { study: 11 }, when: (l) => l.chapter === "hs" || l.chapter === "college" },
  { id: "work", name: "A shift at the garage", about: "Fourteen dollars an hour, and he lets you use the lift", hours: 2, does: { energy: -3 }, when: (l) => l.chapter === "hs" },
  { id: "town", name: "Show up for somebody", about: "The little league, the hospital, your old school", hours: 1.5, does: { regard: 2, fans: 150, composure: 1 } },
  { id: "home", name: "Go home for dinner", about: "Nobody there asks about the game first", hours: 1.5, does: { composure: 5, energy: 4 } },
];
export const jobsNow = (l: Life) => JOBS.filter((j) => !j.when || j.when(l));
/** Hours a week: ten, more with something to drive, fewer when sponsors want you. */
export const hoursOf = (l: Life): number => Math.max(4, HOURS + total(l, "hours") - l.deals.reduce((n, d) => n + d.hours, 0));
export const hoursLeft = (l: Life): number => Math.round((hoursOf(l) - l.hours) * 2) / 2;
/** `well`, from 0.7 to 1.3, is how it went when he did it by hand. Left to itself it goes as it usually does. */
export function doJob(l: Life, id: string, well = 1): string | null {
  const j = JOBS.find((x) => x.id === id)!;
  if (hoursLeft(l) < j.hours) return "Not enough hours left this week.";
  // The third time in a week does less than the first.
  const again = l.did.filter((x) => x === id).length, k = well * (again === 0 ? 1 : again === 1 ? 0.75 : 0.5);
  const e: Effect = {};
  for (const [n, v] of Object.entries(j.does)) e[n as keyof Effect] = v < 0 ? v : Math.max(1, Math.round(v * k * (n === "skill" ? 0.8 + 0.4 * ((l.people.find((p) => p.who === "teach")?.mood ?? 50) / 100) : 1)));
  l.hours += j.hours;
  l.did.push(id);
  if (id === "work") l.worked += j.hours;
  affect(l, e, id === "home" ? "home" : id === "town" ? "town" : undefined, JOBS.find((j) => j.id === id)?.name);
  return null;
}
export const canTalk = (l: Life, who: Who) => l.people.find((p) => p.who === who)?.seen !== l.week && hoursLeft(l) >= 0.5;
export const seenNow = (l: Life): Seen => {
  const g = l.world && userGame(l.world), opp = g && l.world ? l.world.teams[g.home === l.world.userTeam ? g.away : g.home] : null, x = l.last;
  return { won: x ? x.grade.won : null, grade: x?.grade.grade ?? 0, energy: l.energy, study: l.study, picks: x?.grade.line?.pInt ?? 0, yards: x?.grade.line?.pYds ?? 0, cash: l.cash, fans: l.fans, streak: 0, big: isBig(l), starter: starts(l), week: l.week, last: null, mood: 50, hs: l.chapter === "hs", pro: l.chapter === "pro", rivalWeek: rivalNow(l) > 0, opp: opp?.name ?? "next week", wideout: l.people.find((p) => p.who === "wideout")?.name ?? "", rival: l.people.find((p) => p.who === "rival")?.name.split(" ").pop() ?? "The other one" };
};
export const isBig = (l: Life): boolean => rivalNow(l) >= 2 || (l.chapter === "hs" ? l.week === 3 || l.week === 5 : l.chapter === "college" ? l.week === 6 || l.week >= 12 : l.world?.phase === "playoffs");
/** How fierce this week is, 0 when it is not his rival on the other side. */
export function rivalNow(l: Life): number {
  const g = l.rival && l.world ? userGame(l.world) : null;
  return g && teamWord(l.world!.teams[g.home === l.world!.userTeam ? g.away : g.home]) === l.rival!.name ? l.rival!.heat : 0;
}
/** What names this week's game, so that something said about it is not said about another. */
export const gameKey = (l: Life): string | null => { const g = l.world && userGame(l.world); return g ? `${l.year}:${l.chapter}:${l.week}:${g.id}` : null; };

function beginWeek(l: Life) {
  arrive(l);
  l.hours = 0;
  l.did = [];
  l.worked = 0;
  if (rivalNow(l)) text(l, "Friend", `${l.rival!.name} week. You know what they said about you.`);
  if (l.chapter === "hs" && l.week === 1) text(l, "Mom", "Row six, like always. Eat something.", "good");
  if (l.chapter === "hs" && l.week === 3) text(l, "Friend", "Rivalry week. Somebody painted the water tower. It was not me.");
  if (l.chapter === "hs" && l.week === 4) text(l, "Student council", "Homecoming! Halftime runs long. Smile for the pictures.");
  if (l.study < 45 && (l.chapter === "hs" || l.chapter === "college")) text(l, l.people.find((p) => p.who === "school")?.name ?? "School", l.study < 35 ? "I am sorry. With these grades you cannot play this week." : "Your grades are close to the line. Below 35 you sit. Come and see me.", "bad");
}
/** Whether he may and can play: grades, injuries, and whose job it is. */
export function mayPlay(l: Life): { ok: boolean; why: string } {
  const p = man(l);
  if ((l.chapter === "hs" || l.chapter === "college") && l.study < 35) return { ok: false, why: "Your grades are too low to play this week." };
  if (p.injury) return { ok: false, why: `${p.injury.name}. ${p.injury.weeks} ${p.injury.weeks === 1 ? "week" : "weeks"} more.` };
  if (!starts(l)) return { ok: false, why: `${seenNow(l).rival} has the job this week.` };
  return { ok: true, why: "" };
}
/** What it takes before a coach lets him change a play at the line, and before he hands him the call sheet. */
export const CHECKS = 60, SHEET = { trust: 75, games: 5 };
/** Games under this coach. A life from before this was counted goes by the games of this season, and by whether he was here last year. */
export const togetherOf = (l: Life): number => l.together ?? l.grades.length + ((l.chapter === "college" && l.college?.season === 2 && !l.college.moved) || (l.chapter === "pro" && man(l).yrs > 0 && l.trust >= SHEET.trust) ? SHEET.games : 0);
/** How much of the game he calls. A sheet once given stays his until the coach no longer trusts him to change a play. */
export const callsOf = (l: Life): "coach" | "checks" | "sheet" =>
  l.trust < CHECKS ? "coach" : l.sheet || (l.trust >= SHEET.trust && togetherOf(l) >= SHEET.games) ? "sheet" : "checks";
/** Somebody new to win over. */
const newCoach = (l: Life) => { l.together = 0; l.sheet = false; l.trusts = []; };

/** A club of the draft as a stage has to see it: with its logo and its uniform. The life itself keeps only its name and its colors. */
export function clubLook(l: Pick<Life, "clubs" | "nfl">, id: number): StadiumTeam {
  const c = l.clubs.find((x) => x.id === id) ?? l.clubs[0];
  return { ...c, logo: { shape: "shield", glyph: c.name[0], ...(l.nfl ? { image: { data: `nfl/${c.abbr}.webp` } } : {}) }, ...(l.nfl ? { nfl: true } : {}) };
}

/** The all-star game: the best of the college league, East against West, with him behind the first center. A league of its own; the save is not touched. */
export function starDay(l: Life): { c: Career; game: ScheduledGame } {
  const from = structuredClone(l.world!), c: Career = { ...from, userTeam: 0, schedule: [], seasonStats: {} }, teams = [c.teams[0], c.teams[1]], all = Object.values(c.players).filter((p) => p.teamId !== null && !p.injury), used = new Set<number>([l.man]);
  const mine = from.players[l.man], r = rngFor(l.seed, "stars", l.year);
  const names: Array<Pick<Team, "city" | "name" | "abbr" | "colors">> = [{ city: "East", name: "Stars", abbr: "EST", colors: ["#B3202E", "#F2C14E"] }, { city: "West", name: "Stars", abbr: "WST", colors: ["#16408F", "#E8ECF1"] }];
  for (const p of Object.values(c.players)) p.teamId = null;
  teams.forEach((t, i) => {
    Object.assign(t, names[i]);
    t.logo = { ...t.logo, shape: "star", glyph: names[i].city[0], design: undefined, image: undefined } as Team["logo"]; t.uniform = undefined; t.depth = {}; t.conf = i as 0 | 1;
  });
  for (const [pos, n] of ROSTER_TEMPLATE) {
    const best = all.filter((p) => p.pos === pos && !used.has(p.id)).sort((a, b) => ovr(b) - ovr(a) + (r() - 0.5)).slice(0, n * 2);
    best.forEach((p, k) => { p.teamId = k % 2 === 0 ? 1 : 0; used.add(p.id); });
  }
  mine.teamId = 0; mine.injury = null; mine.fatigue = 0;
  teams.forEach((t) => { const taken = new Set<number>(t.id === 0 ? [mine.num] : []); for (const p of all) if (p.teamId === t.id && p.id !== l.man) { if (taken.has(p.num)) { let x = 1; while (taken.has(x)) x++; p.num = Math.min(99, x); } taken.add(p.num); } autoDepth(t, c.players); });
  teams[0].depth.QB = [l.man, ...(teams[0].depth.QB ?? []).filter((x) => x !== l.man)];
  // Special: it is in no table, so nothing about a playoff race belongs to it.
  const game: ScheduledGame = { id: 990001, week: 15, home: 0, away: 1, neutral: true, special: "All-star game" };
  c.schedule = [game];
  return { c, game };
}
/** After the all-star game. What he did in it counts for more than the score. */
export function endStars(l: Life, s: GameState) {
  const g = gradeGame(s, l.man, 0, true), night = l.star?.night ?? 50;
  delete l.star;
  l.regard += g.won ? 4 : 2; l.fans += Math.max(0, g.grade - 40) * 120;
  if (g.grade >= 85) l.awards.push(`All-star game MVP, ${l.year}`);
  doStop(l, g.snaps ? night * 0.35 + g.grade * 0.65 : 50, g.snaps ? `${g.won ? "Won" : "Lost"} the all-star game with a grade of ${g.grade}` : "Watched the all-star game");
}

/** The league as it takes the field: what he owns, how rested he is and how he holds up in this kind of game. The save is not touched. */
export function matchDay(l: Life): Career {
  const p = man(l), more = boosts(l), attrs = { ...p.attrs };
  for (const k in more) attrs[k as AttrKey] += more[k as AttrKey]!;
  // Tired legs are slower. Fifty is enough to play on; below that it shows.
  if (l.energy < 50) for (const k of ["spd", "agi", "thp"] as const) attrs[k] -= Math.round((50 - l.energy) / 9);
  const loud = isBig(l) ? (l.poise.big + l.poise.two) / 2 : (l.poise.third + l.poise.behind + l.poise.heat) / 3;
  const me: Player = { ...p, attrs, clutch: Math.round(clamp(loud * 0.7 + (l.calm + total(l, "composure")) * 0.3, 1, 99)), fatigue: Math.round((100 - l.energy) * 0.35) };
  const players = { ...l.world!.players, [p.id]: me };
  // Receivers who know him catch what he throws a little better.
  const lift = Math.round((l.chem - 50) / 17);
  if (lift) for (const id of myTeam(l).depth.WR?.slice(0, 3) ?? []) { const w = players[id]; if (w) players[id] = { ...w, attrs: { ...w.attrs, cat: clamp(w.attrs.cat + lift, 1, 140), rte: clamp(w.attrs.rte + lift, 1, 140) } }; }
  // The polls go on the screen beside the name.
  const teams = l.chapter === "college" ? l.world!.teams.map((t) => ({ ...t, rank: rankOf(l, t.id) ?? undefined })) : l.world!.teams;
  const day: Career = { ...l.world!, players, teams }, key = gameKey(l), g = userGame(l.world!), rig = key && l.rigged?.key === key ? l.rigged : null;
  if (rig?.win !== undefined && g) day.god = { ...(day.god ?? { on: false, since: day.year, edits: 0 }), fates: { rules: [], year: day.year, games: { [g.id]: (g.home === day.userTeam) === rig.win ? g.home : g.away } } };
  if (key && l.sky?.key === key) day.rules = { ...validateRules(day.rules), weatherMode: l.sky.mode };
  return day;
}

/** Makes the last whistle agree with what was decided beforehand. */
function decide(l: Life, rig: Rigged, s: GameState, side: 0 | 1, plays: boolean) {
  const them = (1 - side) as 0 | 1, score: [number, number] = [s.score[0], s.score[1]];
  if (rig.score) { score[side] = rig.score[0]; score[them] = rig.score[1]; }
  else if (rig.win !== undefined && (score[side] > score[them]) !== rig.win) {
    if (score[side] === score[them]) score[rig.win ? side : them] += 3; else score.reverse();
  }
  // The quarters still add up.
  s.qScores = [0, 1].map((i) => { const q = [...s.qScores[i]]; let gap = score[i] - q.reduce((a, b) => a + b, 0); for (let k = q.length - 1; k >= 0 && gap; k--) { const n = Math.max(0, q[k] + gap); gap -= n - q[k]; q[k] = n; } return q; }) as GameState["qScores"];
  s.score = score;
  if (rig.line && (plays || s.stats[l.man])) {
    const was = s.stats[l.man] ?? emptyStats(), { pYds, pTd, pInt } = rig.line, pCmp = Math.max(was.pCmp, pTd, Math.ceil(pYds / 12));
    s.stats[l.man] = { ...was, pYds, pTd, pInt, pCmp, pAtt: Math.max(was.pAtt, pCmp + pInt), gp: 1 };
  }
}

/** After the last whistle, whether he played it, watched it or let it run. */
export function finish(l: Life, state: GameState | null) {
  const c = l.world!, g = userGame(c)!, side = (g.home === c.userTeam ? 0 : 1) as 0 | 1, foe = c.teams[side === 0 ? g.away : g.home], may = mayPlay(l), day = matchDay(l);
  let s = state;
  const rig = l.rigged && l.rigged.key === gameKey(l) ? l.rigged : null, feud = rivalNow(l);
  if (s) { s.players = c.players; if (rig) decide(l, rig, s, side, may.ok); finishLiveGame(c, g, s); }
  else {
    const t = c.teams[c.userTeam], was = t.depth.QB;
    if (!may.ok) t.depth.QB = (was ?? []).filter((id) => id !== l.man);
    const out = playOut(day, g, { mine: side });
    t.depth.QB = was;
    s = out.state;
    if (rig) decide(l, rig, s, side, may.ok);
    recordResult(c, g, rig ? { ...out.result, score: [s.score[0], s.score[1]], quarters: s.qScores, players: s.stats } : out.result);
  }
  delete l.rigged;
  delete l.sky;
  if (feud) {
    const won = s.score[side] > s.score[1 - side];
    l.fans += 250 * feud * (l.chapter === "hs" ? 1 : l.chapter === "college" ? 8 : 40);
    l.regard += won ? feud : 0;
    l.calm = clamp(l.calm + (won ? feud : -2 * feud), 0, 100);
    if (won) l.diary.push({ year: l.year, chapter: l.chapter, text: `Beat ${l.rival!.name}, the one that counts` });
  }
  const grade = gradeGame(s, l.man, side, isBig(l)), played = grade.snaps > 0, notes: string[] = [], against = foe.name;
  const p = man(l), k = grade.grade, earned: Points = played ? { skill: Math.round(clamp((k - 38) / 4.2, 2, 16) * pace(l)), mind: Math.round(clamp((grade.impact - 45) / 8, 1, 7) * pace(l)) + total(l, "film"), body: 2 + total(l, "heal") } : { skill: 2, mind: 3 + total(l, "film"), body: 3 + total(l, "heal") };
  for (const b of ["skill", "mind", "body"] as const) l.bank[b] += earned[b];
  const gates = played ? openGates(p, l.open, grade.feats) : [];
  for (const [d, n] of Object.entries(grade.deeds) as Array<[keyof Deeds, number]>) l.deeds[d] = (l.deeds[d] ?? 0) + n;
  if (played) {
    for (const [w, x] of Object.entries(grade.situations)) { const at = w as Situation; l.poise[at] = clamp(l.poise[at] + clamp(0.5 + x.worth * 0.28, -1.2, 3), 40, 99); }
    l.grades.push(k);
    l.tape = clamp(l.tape + (k - 60) * 0.19 + (grade.won ? 0.8 : 0), 0, 100);
    const had = callsOf(l) === "sheet";
    l.together = togetherOf(l) + 1;
    const felt = l.trust;
    l.trust = clamp(l.trust + (k - 62) * 0.16 + (grade.won ? 1.5 : -0.5), 0, 100);
    noteTrust(l, l.trust - felt, `Grade ${k} in a ${grade.won ? "win" : grade.tied ? "tie" : "loss"} against ${against}`);
    l.sheet = callsOf(l) === "sheet";
    if (l.sheet && !had) text(l, l.people.find((x) => x.who === "coach")?.name ?? coachName(l), "I have seen enough. From the next game the call sheet is yours. All of it.", "good");
    else if (had && !l.sheet) text(l, l.people.find((x) => x.who === "coach")?.name ?? coachName(l), "I am taking the call sheet back for now. Earn it again.");
    l.fans += Math.round(Math.max(0, (k - 50) * (l.chapter === "hs" ? 4 : l.chapter === "college" ? 60 * programStars(l) : 900)) * (1 + total(l, "fans") * 0.08) * (grade.won ? 1.4 : 0.8));
    for (const x of grade.plays) if (x.worth >= 5) l.moments.push({ year: l.year, chapter: l.chapter, text: x.why, when: x.when, against, worth: x.worth });
    l.moments = l.moments.sort((a, b) => b.worth - a.worth).slice(0, 40);
    if (l.chapter === "college") { watchGame(l, grade, against); const n = range(l); l.trail.push({ year: l.year, week: l.week, early: n.early, late: n.late, why: `Grade ${k} against ${against}` }); }
  }
  // The body pays for it, and what he owns helps it back.
  const hits = grade.line ? grade.line.sacked * 2.2 + grade.line.rAtt * 0.9 : 0;
  l.energy = clamp(l.energy - (played ? 15 + hits * (1 - 0.12 * total(l, "heal")) : 2) + 9 + total(l, "energy"), 5, 100);
  l.study = clamp(l.study - (l.chapter === "hs" ? 5 : 4), 0, 100);
  l.calm = clamp(l.calm + (grade.won ? 2 : -3) * (played ? 1 : 0.4), 0, 100);
  if (l.did.includes("home") === false) { const h = l.people.find((x) => x.who === "home"); if (h) h.mood = clamp(h.mood - 1.5, 0, 100); }
  for (const o of l.owned) if (o.left !== undefined) o.left--;
  for (const o of l.owned.filter((x) => x.left !== undefined && x.left <= 0)) notes.push(`Worn out: ${o.id.startsWith("cleats") ? "your cleats" : "your gloves"}`);
  l.owned = l.owned.filter((x) => x.left === undefined || x.left > 0);
  for (const d of l.deals) d.weeks--;
  for (const d of l.deals.filter((x) => x.weeks <= 0)) { notes.push(`${d.brand}: the deal is over`); text(l, d.who, k >= 70 ? "That was a good run. We will be in touch about the next one." : "Thank you for your time. All the best.", k >= 70 ? "good" : undefined); }
  l.deals = l.deals.filter((d) => d.weeks > 0);
  const slip = payday(l, l.worked);
  notes.push(...settle(l, grade, played));
  l.last = { grade, earned, gates, slip, against, score: [s.score[side], s.score[1 - side]], week: l.week, notes, played };
  l.before = l.did;
  l.step = "after";
  notes.push(...count(l));
  if (played && grade.won && k >= 80) text(l, "Friend", pick(rngFor(l.seed, "cheer", l.year, l.week), ["Everybody at work is talking about you.", "I yelled so loud the neighbor came over.", "Told you. Second grade. I told you."]), "good");
}
/** Points come a little faster while there is more to learn. */
const pace = (l: Life) => (l.chapter === "hs" ? 1.3 : l.chapter === "college" ? 1.1 : 0.9);

/** On from the page after a game: the next week, the next chapter, or a choice that has to be made first. */
export function goOn(l: Life): void {
  const c = l.world!;
  if (l.step !== "after" && !(l.step === "week" && !userGame(c))) return;
  const heal = () => { for (const p of Object.values(c.players)) { p.fatigue = Math.max(0, p.fatigue - 10); if (p.injury && --p.injury.weeks <= 0) p.injury = null; } };
  if (l.chapter === "pro") return proOn(l);
  simWeek(c, true);
  heal();
  const spot = l.last?.played ? null : pick(rngFor(l.seed, "call", l.week), ["Keep your head up. It is a long year."]);
  if (spot && l.chapter === "college") text(l, l.people.find((p) => p.who === "teach")?.name ?? "Coach", spot);
  if (l.chapter === "hs") {
    const fresh = newOffers(l);
    for (const o of fresh) { l.offers.push(o); text(l, o.coach, `${collegeName(COLLEGES[o.school])} would like to offer you a place. ${chartWord(o)}.${o.promise ? ` ${o.promise.text}.` : ""}`, "good"); }
    if (l.week === 4) {
      const [w, x] = recordOf(c, 0);
      if (w >= 3 || (w === x && pointsOf(c, 0) > 0)) {
        const foe = c.teams.filter((t) => t.id).sort((a, b) => recordOf(c, b.id)[0] - recordOf(c, a.id)[0] || pointsOf(c, b.id) - pointsOf(c, a.id))[0].id;
        c.schedule.push({ id: 900, week: 5, home: 0, away: foe, neutral: true });
        l.diary.push({ year: l.year, chapter: "hs", text: `${w}-${x}, and straight to the championship game` });
      } else { endSchool(l); return; }
    }
    if (l.week === 5) { crownIf(l, "State champion", 0.6); endSchool(l); return; }
  }
  if (l.chapter === "college") {
    keepVows(l);
    battle(l);
    const deal = l.last?.played && l.last.grade.grade >= 66 ? callers(l, `They saw the ${l.last.against} game`) : null;
    if (deal) { l.pitches.push(deal); text(l, deal.who, `${deal.brand} here. We would like to talk to you.`, "good"); }
    if (l.week >= 12 && !collegeOn(l)) return;
  }
  l.week++;
  c.week = l.week;
  l.step = "week";
  if (l.chapter === "college" && !userGame(c)) { l.step = "week"; }
  beginWeek(l);
}
/** A title: a star for the program, a key for a gate, and a line in the book. */
function crownIf(l: Life, title: string, stars: number) {
  if (!l.last?.grade.won) return;
  l.titles.push(`${title}, ${l.year}`);
  l.diary.push({ year: l.year, chapter: l.chapter, text: title });
  l.keys++;
  l.regard += 6;
  if (l.chapter === "hs") l.school.stars = prestigeMove(l.school.stars, stars); else if (l.chapter === "college" && l.college) l.stars[l.college.id] = prestigeMove(l.stars[l.college.id], stars); else l.clubStars = prestigeMove(l.clubStars, stars);
  text(l, "Mom", "I am still crying. Call me when you can hear yourself.", "good");
}
function closeYear(l: Life, note: string) {
  const c = l.world!, p = man(l), line = { ...emptyStats() }, g = l.grades;
  if (c.seasonStats[l.man]) addStats(line, c.seasonStats[l.man]);
  l.book.push({ year: l.year, age: p.age, chapter: l.chapter, team: teamWord(myTeam(l)), record: recordOf(c, c.userTeam), line, grade: g.length ? Math.round(g.reduce((a, b) => a + b, 0) / g.length) : 0, games: g.length, note });
  l.grades = [];
}
function endSchool(l: Life) {
  closeYear(l, l.titles.at(-1)?.startsWith("State champion") ? "State champion" : "Senior year");
  // Everybody who is going to call has called by now. A small school always takes a man who asks.
  for (const o of [...l.offers.length < 3 ? walkOns(l) : []]) if (!l.offers.some((x) => x.school === o.school)) l.offers.push(o);
  l.offers.sort((a, b) => COLLEGES[b.school].stars - COLLEGES[a.school].stars);
  l.step = "signing";
}

// ---------------------------------------------------------------------------
// College

/** He puts on the hat. */
/** Out of one chapter and into the next: his own best plays, the people, and the colors turning into the new ones. */
function cross(l: Life, from: string, to: string, next: [string, string], end: { text: string; note: string }) {
  const best = l.moments.filter((m) => m.chapter === l.chapter).slice(0, 3).sort((a, b) => a.year - b.year), year = l.book.at(-1);
  l.bridge = { from, to, a: [...myTeam(l).colors] as [string, string], b: next, lines: [...best.map((m) => ({ text: m.text, note: `${m.when}, against ${m.against}` })), ...(year ? [{ text: year.games ? `${year.record.join("-")}, and ${year.line.pTd} touchdowns` : `${year.record.join("-")}, from the sideline`, note: `${year.team}, ${year.year}` }] : []), end] };
}
export function sign(l: Life, school: number) {
  const o = l.offers.find((x) => x.school === school)!, p = man(l);
  cross(l, l.school.name, COLLEGES[school].name, COLLEGES[school].colors, { text: `Your coach puts a hand on your shoulder and says nothing`, note: "The bus is running" });
  l.vows = o.promise ? [{ ...o.promise }] : [];
  l.diary.push({ year: l.year, chapter: "hs", text: `Signed with ${collegeName(COLLEGES[school])}` });
  // Two years pass in a paragraph: he redshirts, grows and learns behind older men.
  const r = rngFor(l.seed, "growing"), jump = clamp(Math.round(gauss(r, 5, 2.4)), 1, 10);
  for (const k of ["thp", "tas", "tam", "tad", "awr", "str"] as const) p.attrs[k] += Math.max(0, jump + randInt(r, -2, 2));
  p.weightLb = (p.weightLb ?? 205) + randInt(r, 4, 12);
  p.age = 20;
  l.year = START + 3;
  l.diary.push({ year: l.year - 1, chapter: "college", text: `Two years behind older men. ${jump >= 7 ? "He grew into somebody else" : jump <= 2 ? "It went slowly" : "Stronger, and quicker to see it"}` });
  l.college = { id: school, season: 1, moved: false };
  l.offers = [];
  l.chapter = "college";
  l.energy = 95;
  l.study = 66;
  newCoach(l);
  l.trust = clamp(38 + (o.chart === 1 ? 22 : o.chart === 2 ? 10 : 0) + l.trust * 0.1, 0, 100);
  l.chem = 38;
  if (!l.stock.length) l.stock = openStock(l, l.clubs as Team[]);
  enroll(l, p, o.chart === 1);
}
const levelOf = (stars: number) => 55.5 + stars * 3.1;
function enroll(l: Life, p: Player, first: boolean) {
  const id = l.college!.id, field = fieldOf(id, l.seed, l.year, (x) => l.stars[x]), conf = COLLEGES[id].conf, r = rngFor(l.seed, "slate", l.year);
  const own = field.map((x, i) => ({ x, i })).filter(({ x, i }) => i && COLLEGES[x].conf === conf).map((x) => x.i), others = field.map((_, i) => i).filter((i) => i && !own.includes(i));
  const mine = [...pickN(r, others, 3), ...pickN(r, own, 9)];
  p.college = COLLEGES[id].name;
  l.week = 1;
  const called = (x: number) => { const n = l.renamed?.[x]; return n ? { ...COLLEGES[x], name: n.city, mascot: n.name, colors: n.colors } : COLLEGES[x]; };
  l.world = makeWorld({ seed: hashSeed(l.seed, l.year, id), year: l.year, coach: coachName(l), ages: [18, 22], rules: COLLEGE_RULES, schedule: weekly(32, mine, l.seed + l.year), places: field.map((x) => ({ seed: seedOf(called(x)), level: levelOf(l.stars[x]), stars: l.stars[x] })) });
  l.world.teams.forEach((t, i) => { t.conf = (COLLEGES[field[i]].conf === conf ? 0 : 1) as 0 | 1; });
  put(l, p, first);
  if (!first) battle(l);
  l.people = l.people.filter((x) => !["coach", "teach", "caller", "wideout", "rival", "doctor", "school", "town", "press"].includes(x.who) || x.who === "coach");
  crowd(l);
  l.step = "week";
  beginWeek(l);
}
const pickN = (r: () => number, list: number[], n: number) => { const x = [...list], out: number[] = []; while (x.length && out.length < n) out.push(x.splice(Math.floor(r() * x.length), 1)[0]); return out; };
/** Which college a team of this season's league is. */
export const schoolOf = (l: Life, team: number): number => {
  const t = l.world!.teams[team], other = Object.entries(l.renamed ?? {}).find(([, n]) => n.city === t.city && n.name === t.name);
  return other ? Number(other[0]) : COLLEGES.find((c) => c.name === t.city && c.mascot === t.name)?.id ?? 0;
};

/** Whose job it is. Both numbers are on the screen, so nobody is ever benched without having seen it come. */
export function race(l: Life): { me: number; him: number; name: string } {
  const c = l.world!, qb = (myTeam(l).depth.QB ?? []).map((id) => c.players[id]).filter((p) => p && p.id !== l.man).sort((a, b) => ovr(b) - ovr(a))[0], recent = l.grades.slice(-3);
  const form = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length - 62 : 0;
  return { me: Math.round(overallOf(man(l)) + (l.trust - 50) * 0.16 + form * 0.16 + (starts(l) ? 2.5 : 0)), him: qb ? ovr(qb) : 0, name: qb ? `${qb.first} ${qb.last}` : "nobody" };
}
function battle(l: Life) {
  const x = race(l), was = starts(l), now = x.me >= x.him;
  if (was === now || !l.world) return;
  setJob(l, now);
  text(l, l.people.find((p) => p.who === "coach")?.name ?? coachName(l), now ? "You start this week. Do not make a speech about it." : `We are going with ${x.name.split(" ").pop()} this week. Come and see me.`, now ? "good" : "bad");
  l.diary.push({ year: l.year, chapter: l.chapter, text: now ? "Won the job" : "Lost the job" });
}
function keepVows(l: Life) {
  for (const v of l.vows) {
    if (v.kept !== undefined || l.week < v.due) continue;
    const att = l.world!.seasonStats[l.man]?.pAtt ?? 0;
    v.kept = v.kind === "start" ? starts(l) : v.kind === "throw" ? att / Math.max(1, l.week) >= 26 : v.kind === "title" ? l.titles.some((t) => t.includes(`${l.year}`)) : true;
    const boss = l.people.find((p) => p.who === "coach");
    if (boss) boss.mood = clamp(boss.mood + (v.kept ? 12 : -22), 0, 100);
    text(l, v.by, v.kept ? `I said: ${v.text.toLowerCase()}. I keep my word.` : `I know what I said. ${v.text}. It did not work out that way.`, v.kept ? "good" : "bad");
    if (!v.kept) l.diary.push({ year: l.year, chapter: "college", text: `A broken promise: ${v.text.toLowerCase()}` });
  }
}
/** The Top 25: how good they are and what they have done with it. Schools outside your league season are carried along by the same rule. */
export function top25(l: Life): Array<{ school: number; w: number; l: number; score: number }> {
  const c = l.world!, inside = new Map(c.teams.map((t) => [schoolOf(l, t.id), t.id])), games = c.schedule.filter((g) => g.result && g.week <= 12).length ? Math.min(12, l.step === "after" ? l.week : l.week - 1) : 0;
  return COLLEGES.map((s) => {
    const t = inside.get(s.id);
    let w = 0, x = 0, pts = 0;
    if (t !== undefined) { [w, x] = recordOf(c, t); pts = pointsOf(c, t) / 40; }
    else for (let k = 1; k <= games; k++) if (hashSeed(l.seed, l.year, "far", s.id, k) % 1000 / 1000 < clamp(0.24 + l.stars[s.id] * 0.1, 0.1, 0.8)) w++; else x++;
    return { school: s.id, w, l: x, score: l.stars[s.id] * 5 + w * 4.6 - x * 7.4 + pts + (hashSeed(l.seed, "poll", s.id) % 100) / 100 };
  }).sort((a, b) => b.score - a.score).slice(0, 25);
}
export const rankOf = (l: Life, team: number): number | null => { const id = schoolOf(l, team), at = top25(l).findIndex((x) => x.school === id); return at < 0 ? null : at + 1; };
/** After week 12: the conference title game, then a playoff of eight, or a bowl. False when the season is over. */
function collegeOn(l: Life): boolean {
  const c = l.world!, id = l.college!.id, conf = c.teams.filter((t) => t.conf === 0).sort((a, b) => recordOf(c, b.id)[0] - recordOf(c, a.id)[0] || pointsOf(c, b.id) - pointsOf(c, a.id));
  const add = (week: number, foe: number) => c.schedule.push({ id: 900 + week, week, home: foe % 2 ? 0 : foe, away: foe % 2 ? foe : 0, neutral: true });
  const best = () => top25(l).map((x) => c.teams.find((t) => schoolOf(l, t.id) === x.school)?.id).filter((x): x is number => x !== undefined && x !== 0);
  if (l.week === 12) {
    const at = conf.findIndex((t) => t.id === 0);
    if (at < 2) { add(13, conf[at === 0 ? 1 : 0].id); l.diary.push({ year: l.year, chapter: "college", text: `Into the ${COLLEGES[id].conf} championship` }); return true; }
  }
  if (l.week === 13) crownIf(l, `${COLLEGES[id].conf} champion`, 0.25);
  const lost = !l.last?.grade.won, rank = rankOf(l, 0), done = (note: string) => { endCollegeYear(l, note); return false; };
  const school = l.college!;
  if (!school.post) {
    if (rank !== null && rank <= 8) { add(l.week + 1, best()[7 - Math.min(7, rank - 1)] ?? best()[0]); l.diary.push({ year: l.year, chapter: "college", text: `Ranked ${rank}, and into the playoff` }); school.post = "playoff"; school.round = 1; return true; }
    if (recordOf(c, 0)[0] >= 6) { add(l.week + 1, best()[14] ?? best()[0]); school.post = "bowl"; return true; }
    return done("Regular season");
  }
  if (school.post === "bowl") { if (!lost) { l.titles.push(`Bowl winner, ${l.year}`); l.diary.push({ year: l.year, chapter: "college", text: "Won the bowl game" }); } return done(lost ? "Lost the bowl game" : "Won the bowl game"); }
  if (lost) return done(["Out in the quarterfinal", "Out in the semifinal", "Lost the national championship"][school.round! - 1]);
  if (school.round! >= 3) { crownIf(l, "National champion", 0.8); return done("National champion"); }
  school.round!++;
  const met = new Set(c.schedule.filter((g) => g.week > 12 && (g.home === 0 || g.away === 0)).map((g) => (g.home === 0 ? g.away : g.home)));
  add(l.week + 1, best().find((x) => !met.has(x)) ?? best()[0]);
  return true;
}
/** What the game after the regular season is called. */
export const postName = (l: Life): string | null => (l.chapter === "hs" ? (l.week === 5 ? "State championship" : null) : l.chapter !== "college" || l.week < 13 ? null : !l.college!.post ? `${COLLEGES[l.college!.id].conf} championship` : l.college!.post === "bowl" ? "Bowl game" : ["National quarterfinal", "National semifinal", "National championship"][l.college!.round! - 1]);
function endCollegeYear(l: Life, note: string) {
  const c = l.world!, id = l.college!.id, [w, x] = recordOf(c, 0);
  honours(l);
  closeYear(l, note);
  l.stars[id] = prestigeMove(l.stars[id], w >= 10 ? 0.2 : w <= 3 ? -0.25 : (w - x) * 0.02);
  l.step = l.college!.season === 1 ? "transfer" : "stop";
  if (l.step === "stop") { l.chapter = "draft"; l.stops = []; l.diary.push({ year: l.year, chapter: "draft", text: `Leaves ${COLLEGES[id].name}. The boards say ${range(l).text}` }); }
  else l.offers = COLLEGES.filter((s) => s.id !== id && Math.abs(s.stars - recruitLevel(l)) <= 1).sort((a, b) => hashSeed(l.seed, "move", a.id) - hashSeed(l.seed, "move", b.id)).slice(0, 4).map((s) => ({ school: s.id, chart: (levelOf(l.stars[s.id]) + 3 < overallOf(man(l)) ? 1 : 2) as 1 | 2, fit: 60, miles: 100 + (hashSeed(l.seed, "miles", s.id) % 2200), pros: Math.round(s.stars * 4), pays: [0, 0, 60, 180, 500, 1400][Math.round(l.stars[s.id])], coach: nameFor(l, `c${s.id}`), promise: null, since: l.week }));
}
const recruitLevel = (l: Life) => clamp((overallOf(man(l)) - 56) / 4 + (l.tape - 50) / 25, 1, 5);
function honours(l: Life) {
  const g = l.grades, mean = g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0, [w] = recordOf(l.world!, l.world!.userTeam), give = (t: string) => { l.awards.push(`${t}, ${l.year}`); l.keys++; l.diary.push({ year: l.year, chapter: l.chapter, text: t }); text(l, "The committee", `${t}. Congratulations.`, "good"); };
  if (g.length >= 9 && mean >= 82 && w >= 9) give("Best player in the land");
  else if (g.length >= 9 && mean >= 76) give("All-American");
}
/** Stay, or go to one of the schools that would have him. */
export function secondYear(l: Life, school: number | null) {
  const p = man(l), o = l.offers.find((x) => x.school === school);
  const played = starts(l);
  l.college = { id: school ?? l.college!.id, season: 2, moved: school !== null };
  if (school !== null) { l.diary.push({ year: l.year, chapter: "college", text: `Moved to ${collegeName(COLLEGES[school])}` }); l.chem = 30; l.trust = 48; newCoach(l); l.vows = []; }
  l.offers = [];
  l.year++;
  p.age++;
  l.energy = 96;
  const r = rngFor(l.seed, "summer", l.year), jump = clamp(Math.round(gauss(r, 2, 1.6)), 0, 6);
  for (const k of ["thp", "awr", "str", "tam"] as const) p.attrs[k] += jump;
  text(l, "Trainer", jump >= 4 ? "Whatever you did this summer, write it down." : jump === 0 ? "Sometimes a summer is just a summer." : "You came back stronger.", jump >= 4 ? "good" : undefined);
  enroll(l, p, o ? o.chart === 1 : played);
}

// ---------------------------------------------------------------------------
// The road to the draft

export const STOPS: ReadonlyArray<{ id: StopId; title: string; about: string }> = [
  { id: "allstar", title: "All-star week", about: "Three practices and a game against the best of your class. One on ones count more than the score." },
  { id: "combine", title: "The combine", about: "The forty, the jumps, the cones, and throwing in an empty building. Your timing decides how much of you they see." },
  { id: "talks", title: "The interviews", about: "Fifteen minutes with each club that asks. They draw up a play you really ran." },
  { id: "proday", title: "Pro day", about: "Your school, your receivers, your ball. A second try at whatever went wrong." },
  { id: "visits", title: "Visits", about: "A handful of clubs fly you in. Not every one that visits you likes you." },
];
export const stopNow = (l: Life) => STOPS[l.stops.length] ?? null;
/** `score`, 0 to 100, is how it went. Everything here together moves him by about half a round. */
export function doStop(l: Life, score: number, words: string) {
  const s = stopNow(l);
  if (!s) return;
  // God Mode has already said how the testing goes.
  const fixed = s.id === "combine" || s.id === "proday" ? l.booked?.[s.id] : undefined;
  if (fixed) { score = fixed.score; words = fixed.text; l.drills = { ...l.drills, [s.id]: fixed.list }; delete l.booked![s.id as "combine" | "proday"]; }
  const by = (score - 55) / 45, was = range(l);
  for (const v of l.stock) { v.like = clamp(v.like + by * (s.id === "talks" ? (v.wants === "mind" ? 2.4 : 0.9) : s.id === "combine" ? (v.wants === "legs" || v.wants === "arm" ? 2 : 0.7) : 1), 0, 100); v.know = Math.min(1, v.know + 0.1); v.last = `${s.title}: ${words.toLowerCase()}`; v.move = Math.round(by * 10) / 10; }
  const now = range(l);
  l.stops.push({ id: s.id, title: s.title, score: Math.round(score), text: words });
  l.trail.push({ year: l.year, week: 20 + l.stops.length, early: now.early, late: now.late, why: `${s.title}: ${words}` });
  text(l, l.people.find((p) => p.who === "agent")?.name ?? "Agent", now.early < was.early - 0.05 ? `That helped. I am hearing ${now.text}.` : now.early > was.early + 0.05 ? `Not our best day. I am hearing ${now.text}.` : `No change. Still ${now.text}.`);
  payday(l, 0);
}
/** Draft night. Each club goes by its own opinion, what it needs and how sure it is; nobody is told anything beforehand. */
export function draftNight(l: Life): NonNullable<Life["drafted"]> {
  if (l.fixed && l.clubs.some((x) => x.id === l.fixed!.club)) { const { club, pick } = l.fixed; delete l.fixed; return (l.drafted = { club, pick, round: Math.ceil(pick / l.clubs.length), passed: [] }); }
  const r = rngFor(l.seed, "draft night", l.year), order = l.clubs.map((t) => ({ id: t.id, k: hashSeed(l.seed, "order", t.id) % 1000 })).sort((a, b) => a.k - b.k).map((x) => x.id), passed: number[] = [];
  const need = new Map(order.map((id) => [id, hashSeed(l.seed, "needs a passer", id) % 100]));
  for (let n = 1; n <= 7 * order.length; n++) {
    const club = order[(n - 1) % order.length], v = l.stock.find((x) => x.club === club)!, at = 1 + (n - 1) / order.length;
    const mind = roundFor(v.like + (need.get(club)! - 45) * 0.17 + gauss(r, 0, 2.2));
    if (mind <= at) return (l.drafted = { club, round: Math.ceil(n / order.length), pick: n, passed });
    if (mind < at + 0.8) passed.push(club);
  }
  // Nobody called his name. Somebody still calls his phone.
  const club = [...l.stock].sort((a, b) => b.like + need.get(b.club)! * 0.1 - (a.like + need.get(a.club)! * 0.1))[0].club;
  return (l.drafted = { club, round: 0, pick: 0, passed });
}
export const rookiePay = (pick: number): number => (pick === 0 ? 0.8 : Math.round(clamp(9.8 * Math.exp(-(pick - 1) / 34) + 0.95, 0.85, 10.8) * 10) / 10);

// ---------------------------------------------------------------------------
// The pros

/** The league he goes to: his own career file, run by the staff, with him in it. */
export function turnPro(l: Life, league: LeagueBuild | null) {
  const p = man(l), d = l.drafted!, club = l.clubs.find((x) => x.id === d.club)!;
  cross(l, COLLEGES[l.college!.id].name, club.city, club.colors, { text: "You leave the dorm room as you found it, except for one mark on the wall", note: "Your roommate keeps the console" });
  l.year++;
  p.age = Math.max(p.age, 22);
  const c = newCareer({ seed: hashSeed(l.seed, "pros"), teamId: d.club, coachName: "", slot: 0, ...(league ? { league } : {}) });
  c.road = true;
  c.coachName = l.nfl ? c.teams[d.club].coach?.name ?? coachName(l) : nameFor({ ...l, chapter: "pro" }, "coach");
  c.auto = { jobs: Object.fromEntries(CLUB_JOBS.map((k) => [k, "computer"])) as never };
  c.year = l.year;
  const shift = l.year - (c.schedule.length ? START : l.year);
  for (const x of c.picks) x.year += shift;
  l.world = c;
  l.chapter = "pro";
  l.week = 1;
  l.clubStars = clamp(2 + (hashSeed(l.seed, "club", d.club) % 31) / 10, 1, 5);
  l.salary = rookiePay(d.pick);
  l.years = 4;
  p.contract = makeContract(l.salary, 4, d.round === 1 ? 0.9 : 0.4);
  p.contract.rookie = true;
  p.draft = d.pick ? { year: l.year, round: d.round, pick: d.pick, teamId: d.club } : null;
  p.yrs = 0;
  l.cash += Math.round(l.salary * 1e6 * (d.round === 1 ? 0.6 : 0.12));
  newCoach(l);
  l.trust = d.round === 1 ? 52 : d.round && d.round < 4 ? 44 : 34;
  l.chem = 36;
  l.energy = 97;
  put(l, p, false);
  battle(l);
  crowd(l);
  l.step = "summer";
  l.diary.push({ year: l.year, chapter: "pro", text: d.pick ? `Pick ${d.pick}, round ${d.round}: ${teamWord(myTeam(l))}` : `Signed with ${teamWord(myTeam(l))} after the draft` });
}
/** Camp and three preseason games, in one page: the role he comes out with. */
export function endSummer(l: Life, score: number) {
  l.trust = clamp(l.trust + (score - 55) * 0.25, 0, 100);
  l.bank.skill += 8; l.bank.mind += 6; l.bank.body += 6;
  battle(l);
  l.step = "week";
  beginWeek(l);
}
export const role = (l: Life): string => { if (starts(l)) return "Starter"; const x = race(l); return x.him - x.me <= 4 ? "Next man up" : man(l).yrs < 1 ? "Learning behind him" : "Backup"; };
function proOn(l: Life) {
  const c = l.world!, before = c.phase, p = man(l), club = c.userTeam;
  if (l.step === "after" && l.last?.grade.won && c.phase === "playoffs" && c.week === 22) { crownIf(l, c.mode === "nfl" ? "Champion" : "Zuno Bowl champion", 0.5); l.rings++; }
  autoAdvance(c);
  // The staff runs the club, never him: he is not traded, cut or signed behind his own back.
  p.teamId = club; p.ps = false; p.retired = false;
  c.players[p.id] = p;
  const deal = l.last?.played && l.last.grade.grade >= 66 ? callers(l, `They saw the ${l.last.against} game`) : null;
  if (deal) { l.pitches.push(deal); text(l, deal.who, `${deal.brand} here. We would like to talk to you.`, "good"); }
  l.week = c.week;
  if (["regular", "playoffs"].includes(c.phase) && c.phase === before || (before === "regular" && c.phase === "playoffs")) {
    if (!(myTeam(l).depth.QB ?? []).includes(l.man)) autoDepth(myTeam(l), c.players);
    setJob(l, (myTeam(l).depth.QB ?? [])[0] === l.man && race(l).me >= race(l).him);
    battle(l);
    l.step = "week";
    beginWeek(l);
    return;
  }
  // The year is over. The book is written before the league cleans up after itself.
  honours(l);
  closeYear(l, l.titles.at(-1)?.endsWith(`${l.year}`) ? "Champion" : `${recordOf(c, club).join("-")}`);
  l.step = "yearend";
}
export interface NextDeal { ask: number; years: number; floor: number; from: Array<{ club: number; pay: number; years: number; stars: number; starts: boolean }> }
/** What he is worth now, and who would pay it. Only when his contract is up. */
export function market(l: Life): NextDeal {
  const p = man(l), o = overallOf(p), c = l.world!, worth = Math.round(clamp(Math.max(0, o - 66) ** 1.72 / 7 + l.rings * 1.5, 1, 90) * 10) / 10, r = rngFor(l.seed, "market", l.year);
  const from = c.teams.filter((t) => t.id !== c.userTeam).map((t) => { const qb = c.players[t.depth.QB?.[0] ?? -1]; return { club: t.id, gap: o - (qb ? ovr(qb) : 60) + gauss(r, 0, 3) }; }).filter((x) => x.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 3)
    .map((x, i) => ({ club: x.club, pay: Math.round(worth * (1.08 - i * 0.07) * 10) / 10, years: randInt(r, 2, 5), stars: 1 + (hashSeed(l.seed, "club", x.club) % 41) / 10, starts: true }));
  return { ask: worth, years: p.age > 34 ? 2 : 4, floor: Math.round(worth * 0.82 * 10) / 10, from };
}
/** Another year: he is older, the league has had its winter, and a contract may have run out. */
export function newYear(l: Life, pick: { club: number; pay: number; years: number } | null) {
  const c = l.world!, p = man(l), from = c.userTeam;
  if (pick) {
    if (pick.club !== from) {
      l.diary.push({ year: l.year, chapter: "pro", text: `Signed with ${teamWord(c.teams[pick.club])}` });
      l.clubStars = clamp(1 + (hashSeed(l.seed, "club", pick.club) % 41) / 10, 1, 5);
      l.chem = 34; l.trust = 55; newCoach(l);
      c.userTeam = pick.club;
    }
    l.salary = pick.pay; l.years = pick.years;
    l.cash += Math.round(pick.pay * 1e6 * 0.3);
    p.contract = makeContract(pick.pay, pick.years, 0.5);
  }
  l.years--;
  const same = l.god?.on && l.god.rules.ageless ? { age: p.age, attrs: { ...p.attrs } } : null;
  for (let guard = 0; guard < 16 && !(c.phase === "regular" && c.week === 1 && c.year > l.year); guard++) { autoAdvance(c); p.teamId = c.userTeam; p.ps = false; p.retired = false; c.players[p.id] = p; }
  l.year = c.year;
  l.week = c.week;
  p.contract = makeContract(l.salary, Math.max(1, l.years), 0.5);
  const lost = same ? [] : age(p);
  if (same) Object.assign(p, same);
  if (lost.length) text(l, "Trainer", `The years: ${lost.map((x) => `${x.k} -${x.by}`).join(", ")}. We work with what is left, and there is plenty.`);
  l.energy = 95;
  l.grades = [];
  put(l, p, race(l).me >= race(l).him);
  crowd(l);
  l.step = "week";
  beginWeek(l);
}
/** To another club in the middle of a season. The week he is in is played there. */
export function moveClub(l: Life, club: number) {
  const c = l.world!, p = man(l);
  l.diary.push({ year: l.year, chapter: "pro", text: `Traded to ${teamWord(c.teams[club])}` });
  l.clubStars = clamp(1 + (hashSeed(l.seed, "club", club) % 41) / 10, 1, 5);
  l.chem = 34; l.trust = 55; newCoach(l);
  c.userTeam = club;
  put(l, p, race(l).me >= race(l).him);
  crowd(l);
}
/** When to stop is his. */
export function retire(l: Life) { l.step = "done"; l.chapter = "over"; l.diary.push({ year: l.year, chapter: "over", text: "Took the tape off for the last time" }); }
/** The Hall of Fame vote, with its reasons. */
export function hallVote(l: Life): { share: number; in: boolean; why: string[] } {
  const pro = l.book.filter((b) => b.chapter === "pro"), mean = pro.length ? pro.reduce((n, b) => n + b.grade, 0) / pro.length : 0, best = l.awards.length, why = [`${pro.length} ${pro.length === 1 ? "season" : "seasons"}, average grade ${Math.round(mean)}`, `${l.rings} ${l.rings === 1 ? "title" : "titles"}`, `${best} ${best === 1 ? "award" : "awards"}`];
  const share = clamp(Math.round((mean - 58) * 1.9 + l.rings * 13 + best * 3.4 + Math.min(12, pro.length) * 1.8 + l.regard * 0.08), 0, 100);
  return { share, in: share >= 80, why };
}
export { gamesThisWeek, finishGame, recruitStars, working };
/** Nobody had a place for him: only the schools he asked himself. */
export const walkOnly = (l: Life): boolean => l.offers.every((o) => o.walkOn);

// ---------------------------------------------------------------------------
// Letting it run

/** Spends what he has the way a sensible man would: the throws and the mind first, legs when they come cheap. */
export function spendWell(l: Life) {
  const p = man(l);
  for (let n = 0; n < 60; n++) {
    const want = BUILDS.map((b) => ({ k: b.k, c: costOf(p.attrs[b.k], fitOf(p, b.k, l.seed)) * (b.k === "cat" || b.k === "bcv" ? 6 : ["spd", "agi", "str"].includes(b.k) ? 1.8 : 1) })).sort((a, b) => a.c - b.c);
    if (!want.some((x) => buy(p, x.k, l.bank, l.open, l.seed).ok)) return;
  }
}
/** Answers the door the safe way and takes the easy dare, as he would on an ordinary week. */
function lead(l: Life) { const k = knockNow(l); if (k) open(l, Math.max(0, k.replies.findIndex((a) => !a.risk && !((a.does.cash ?? 0) < 0)))); if (starts(l)) take(l, daresNow(l)[0].id); }
/** One step of his life by the same rules, with ordinary choices. This is how the years somebody skips are lived. */
export function liveOn(l: Life) {
  if (l.step === "week") {
    if (!nextGame(l)) { goOn(l); return; }
    for (const id of l.energy < 55 ? ["rest", "study", "rest", "film"] : ["throw", "film", "study", "lift", "home"]) if (JOBS.find((j) => j.id === id)!.when?.(l) !== false) doJob(l, id);
    lead(l);
    finish(l, null);
    spendWell(l);
  } else if (l.step === "after") goOn(l);
  else if (l.step === "signing") sign(l, [...l.offers].sort((a, b) => COLLEGES[b.school].stars * 2 - b.chart * 1.6 - (COLLEGES[a.school].stars * 2 - a.chart * 1.6))[0].school);
  else if (l.step === "transfer") secondYear(l, null);
  else if (l.step === "stop" && stopNow(l)) doStop(l, 48 + (hashSeed(l.seed, "stop", l.stops.length) % 26), "Did what was asked");
}
/** Whether the years before this chapter have been lived. */
export const reached = (l: Life, to: "hs" | "college" | "draft"): boolean => to === "hs" || (to === "college" ? l.chapter !== "hs" : l.step === "stop" && !stopNow(l));
