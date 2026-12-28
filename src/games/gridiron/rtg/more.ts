/**
 * The rest of a life: who is at the door, the dare of the week, what he wants from the season, the wall of firsts, throwing for money,
 * campus, businesses, a foundation, the front office, and what his locker looks like. Everything pays in the same things the rest of
 * the game does, and a dare that fails costs nothing but the streak.
 */
import { ovr } from "../gmPlayers";
import { clamp, gauss, hashSeed, pick, randInt, rngFor } from "../gmRandom";
import type { AttrKey, Player, Pos } from "../gmTypes";
import { usual, type DrillDone, type DrillId } from "./drills";
import type { GameGrade } from "./impact";
import { KNOCK, KNOCKS, type Knock, type Reply } from "./knocks";
import type { Chapter, Life } from "./life";
import { affect, effectText, type Effect } from "./people";

export interface More {
  knock: string | null; seen: Record<string, number>; later: Array<{ id: string; at: number }>;
  /** This week's dare, and how many in a row he has made. */
  dare: string | null; streak: number; best: number; made: number;
  goals: Goal[]; goalsFor: string; marks: Record<string, number>;
  /** The last week he threw for money. */
  contest: number; wins: number; /** The last week he went against the starter. */ duel?: number;
  major?: string; club?: string;
  ventures: Array<{ id: string; put: number; worth: number; since: number }>; fund: number;
  /** What he has asked of the front office this year. */
  asked: string[]; askedIn: number;
  room: Partial<Room>;
}
export interface Room { light: string; wood: string; wall: string; poster: string; sign: string }
export interface Goal { id: string; text: string; need: number; pays: Effect; key?: boolean; done?: boolean }
const fresh = (): More => ({ knock: null, seen: {}, later: [], dare: null, streak: 0, best: 0, made: 0, goals: [], goalsFor: "", marks: {}, contest: 0, wins: 0, ventures: [], fund: 0, asked: [], askedIn: 0, room: {} });
/** Lives from before this get it the first time it is looked at. */
export const more = (l: Life): More => { const m = (l.more ??= fresh()); for (const [k, v] of Object.entries(fresh())) (m as unknown as Record<string, unknown>)[k] ??= v; return m; };
const now = (l: Life) => l.year * 30 + l.week, scale = (l: Life) => (l.chapter === "hs" ? 1 : l.chapter === "college" ? 12 : 900);
const me = (l: Life): Player => l.world!.players[l.man];
const teamOf = (l: Life) => l.world!.teams[l.world!.userTeam];

// ---------- somebody at the door ----------
/** Whoever comes this week. The second half of something goes first, and nothing comes twice in a hurry. */
export function arrive(l: Life) {
  const m = more(l), t = now(l), due = m.later.find((x) => x.at <= t), r = rngFor(l.seed, "door", l.year, l.week, l.chapter);
  m.dare = null;
  newGoals(l);
  if (due && KNOCK.get(due.id)?.in.includes(l.chapter)) { m.later = m.later.filter((x) => x !== due); m.knock = due.id; return; }
  if (r() > 0.8) { m.knock = null; return; }
  const list = KNOCKS.filter((k) => !k.later && k.in.includes(l.chapter) && !(k.once && m.seen[k.id]) && (!m.seen[k.id] || t - m.seen[k.id] > 24) && (!k.when || k.when(l)));
  m.knock = list.length ? pick(r, list).id : null;
}
export const knockNow = (l: Life): Knock | null => { const k = l.more?.knock; return k ? KNOCK.get(k) ?? null : null; };
/** His answer, and how it went: a gamble is decided here, the same way every time for the same week. */
export function open(l: Life, n: number): { back: string; does: Effect; good: boolean } | null {
  const m = more(l), k = knockNow(l), a: Reply | undefined = k?.replies[n];
  if (!k || !a) return null;
  if (a.does.cash && a.does.cash < 0 && l.cash < -a.does.cash) return null;
  const good = !a.risk || hashSeed(l.seed, k.id, n, l.year, l.week) % 100 < a.risk.good, does = good ? a.does : a.risk!.cost;
  affect(l, does, undefined, k.title);
  if (good) { a.act?.(l); if (a.then) m.later.push({ id: a.then[0], at: now(l) + a.then[1] }); }
  m.seen[k.id] = now(l);
  m.knock = null;
  return { back: good ? a.back : a.risk!.bad, does, good };
}

// ---------- the dare of the week ----------
type Hard = 1 | 2 | 3;
export interface Dare { id: string; hard: Hard; text: string; did: (g: GameGrade) => boolean }
const D = (id: string, hard: Hard, text: string, did: Dare["did"]): Dare => ({ id, hard, text, did });
const L = (g: GameGrade) => g.line ?? ({ pYds: 0, pTd: 0, pInt: 0, pCmp: 0, pAtt: 0, rYds: 0, rTd: 0, sacked: 0, rAtt: 0 } as NonNullable<GameGrade["line"]>), pct = (g: GameGrade) => (L(g).pAtt ? L(g).pCmp / L(g).pAtt : 0);
export const DARES: readonly Dare[] = [
  D("clean", 1, "No interceptions, with ten throws or more", (g) => L(g).pInt === 0 && L(g).pAtt >= 10), D("y150", 1, "Throw for 150 yards", (g) => L(g).pYds >= 150), D("td1", 1, "Throw a touchdown", (g) => L(g).pTd >= 1), D("legs", 1, "Run for a first down's worth: 15 yards", (g) => L(g).rYds >= 15), D("g65", 1, "Grade 65 or better", (g) => g.grade >= 65), D("won", 1, "Win. Any way you can", (g) => g.won), D("p58", 1, "Complete 58 of every 100", (g) => pct(g) >= 0.58 && L(g).pAtt >= 10),
  D("y225", 2, "Throw for 225 yards", (g) => L(g).pYds >= 225), D("td2", 2, "Two touchdowns, by air or by land", (g) => L(g).pTd + L(g).rTd >= 2), D("winclean", 2, "Win without a turnover", (g) => g.won && g.feats.turnovers === 0), D("thirds", 2, "Move four third downs through the air", (g) => g.feats.thirds >= 4), D("air35", 2, "Complete one that flies 35 yards", (g) => g.feats.longAir >= 35), D("nosack", 2, "Win and never go down with it", (g) => g.won && L(g).sacked === 0), D("p68", 2, "Complete 68 of every 100", (g) => pct(g) >= 0.68 && L(g).pAtt >= 12), D("run20", 2, "Break a run of 20 yards", (g) => g.feats.longRun >= 20), D("g78", 2, "Grade 78 or better", (g) => g.grade >= 78),
  D("y300", 3, "Throw for 300 yards and win", (g) => L(g).pYds >= 300 && g.won), D("td4", 3, "Four touchdowns", (g) => L(g).pTd + L(g).rTd >= 4), D("air50", 3, "Complete one that flies 50 yards", (g) => g.feats.longAir >= 50), D("back", 3, "Come back from ten down and win", (g) => g.won && g.feats.behind >= 10), D("bombs", 3, "Two touchdowns of 30 yards or more", (g) => g.feats.bombs >= 2), D("g90", 3, "Grade 90 or better", (g) => g.grade >= 90), D("both", 3, "Throw one, run one, and win", (g) => g.won && L(g).pTd >= 1 && L(g).rTd >= 1), D("p80", 3, "Complete 80 of every 100, with twelve throws or more", (g) => pct(g) >= 0.8 && L(g).pAtt >= 12),
];
export const HARD = { 1: "Easy", 2: "Hard", 3: "Crazy" } as const;
/** Three to choose from, one of each kind, new every week. */
export const daresNow = (l: Life): Dare[] => ([1, 2, 3] as const).map((h) => { const own = DARES.filter((d) => d.hard === h); return own[hashSeed(l.seed, "dare", h, l.year, l.week) % own.length]; });
/** What it pays: more for a harder one, and more for every one in a row before it, up to twice as much. */
export function darePays(l: Life, d: Dare): Effect {
  const k = 1 + Math.min(1, more(l).streak * 0.15), n = [0, 3, 7, 14][d.hard];
  return { skill: Math.round(n * k), ...(d.hard > 1 ? { composure: d.hard * 2 } : {}), cash: Math.round((n * 4 * scale(l) * k) / 5) * 5, fans: Math.round(n * 25 * k) };
}
export function take(l: Life, id: string) { const m = more(l); m.dare = m.dare === id ? null : daresNow(l).some((d) => d.id === id) ? id : m.dare; }

// ---------- what he wants from the season ----------
const chapterYear = (l: Life) => `${l.chapter}${l.year}`;
interface Aim { id: string; now: (l: Life) => number }
const stat = (l: Life) => l.world!.seasonStats[l.man], wins = (l: Life) => l.world!.schedule.filter((g) => g.result && (g.home === l.world!.userTeam || g.away === l.world!.userTeam) && (g.home === l.world!.userTeam ? g.result.score[0] > g.result.score[1] : g.result.score[1] > g.result.score[0])).length;
const AIMS: Record<string, Aim["now"]> = { tds: (l) => (stat(l)?.pTd ?? 0) + (stat(l)?.rTd ?? 0), yards: (l) => stat(l)?.pYds ?? 0, wins, good: (l) => l.grades.filter((g) => g >= 75).length, dares: (l) => more(l).made, runs: (l) => stat(l)?.rYds ?? 0, big: (l) => l.moments.filter((x) => x.year === l.year && x.worth >= 8).length };
/** How many games a season has at this level. */
const games = (l: Life) => (l.chapter === "hs" ? 4 : l.chapter === "college" ? 12 : 17);
export function newGoals(l: Life) {
  const m = more(l);
  if (m.goalsFor === chapterYear(l) || !["hs", "college", "pro"].includes(l.chapter)) return;
  m.goalsFor = chapterYear(l);
  m.made = 0;
  const n = games(l), r = rngFor(l.seed, "aims", l.year, l.chapter), up = 0.85 + r() * 0.3, G = (id: string, need: number, text: string, pays: Effect, key?: boolean): Goal => ({ id, need: Math.max(1, Math.round(need)), text: text.replace("#", String(Math.max(1, Math.round(need)))), pays, ...(key ? { key } : {}) });
  const c = scale(l), all = [G("tds", n * 1.9 * up, "Score # touchdowns, thrown or run", { skill: 12, fans: 400 }), G("yards", Math.round((n * 205 * up) / 50) * 50, "Throw for # yards", { skill: 12, cash: 60 * c }), G("good", n * 0.45 * up, "# games graded 75 or better", { mind: 10, trust: 6 }), G("dares", n * 0.4, "Make # dares", { composure: 10, cash: 90 * c }), G("runs", n * 17 * up, "Run for # yards", { body: 14 }), G("big", n * 0.3, "# plays people still talk about", { fans: 900, regard: 4 })];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  m.goals = [G("wins", n * 0.62, "Win # games", { trust: 8, regard: 3 }, true), ...all.slice(0, 3)];
}
export const goalAt = (l: Life, g: Goal): number => Math.min(g.need, Math.max(0, AIMS[g.id]?.(l) ?? 0));

// ---------- the wall of firsts ----------
export interface Mark { id: string; name: string; text: string; did: (l: Life) => boolean }
const M = (id: string, name: string, text: string, did: Mark["did"]): Mark => ({ id, name, text, did });
const career = (l: Life, k: "pTd" | "pYds" | "rYds" | "rTd") => l.book.reduce((n, b) => n + (b.line[k] ?? 0), 0) + (["hs", "college", "pro"].includes(l.chapter) && l.step !== "yearend" ? stat(l)?.[k] ?? 0 : 0);
const lastG = (l: Life) => (l.last?.played ? l.last.grade : null);
export const MARKS: readonly Mark[] = [
  M("first", "The first one", "Throw a touchdown in a game that counts", (l) => career(l, "pTd") >= 1), M("win1", "How it feels", "Win a game you started", (l) => !!lastG(l)?.won), M("g90", "They could not stop you", "Grade 90 or better", (l) => (lastG(l)?.grade ?? 0) >= 90), M("g97", "Nearly perfect", "Grade 97 or better", (l) => (lastG(l)?.grade ?? 0) >= 97), M("y300", "Three hundred", "300 yards in a game", (l) => (lastG(l)?.line?.pYds ?? 0) >= 300), M("y400", "Four hundred", "400 yards in a game", (l) => (lastG(l)?.line?.pYds ?? 0) >= 400), M("td5", "A handful", "Five touchdowns in a game", (l) => (lastG(l)?.line?.pTd ?? 0) >= 5),
  M("air60", "Out of sight", "Complete one that flies 60 yards", (l) => (lastG(l)?.feats.longAir ?? 0) >= 60), M("back17", "Never over", "Win from seventeen down", (l) => !!lastG(l)?.won && (lastG(l)?.feats.behind ?? 0) >= 17), M("run50", "Gone", "Run for 50 yards on one play", (l) => (lastG(l)?.feats.longRun ?? 0) >= 50), M("perfect", "Not one on the ground", "A winning drive at the end without a miss", (l) => !!lastG(l)?.feats.perfectDrive),
  M("offer", "Somebody wants you", "Get your first offer from a college", (l) => l.offers.length > 0 || l.chapter !== "hs"), M("state", "State champion", "Win the high school title", (l) => l.titles.some((t) => t.startsWith("State"))), M("college", "Move-in day", "Go to college", (l) => l.chapter !== "hs"), M("bowl", "Under the lights", "Win something in college", (l) => l.titles.length > (l.titles.some((t) => t.startsWith("State")) ? 1 : 0)), M("drafted", "The phone rang", "Hear your name on draft night", (l) => !!l.drafted?.pick), M("one", "Number one", "Be the first pick", (l) => l.drafted?.pick === 1), M("none", "Nobody called", "Make a roster without being drafted", (l) => l.chapter === "pro" && l.drafted?.pick === 0),
  M("ring", "A ring", "Win it all", (l) => l.rings >= 1), M("ring3", "Three of them", "Win it all three times", (l) => l.rings >= 3), M("ring7", "One for every day", "Win it all seven times", (l) => l.rings >= 7), M("award", "The dinner in the good suit", "Win an award", (l) => l.awards.length >= 1), M("award5", "A shelf of them", "Win five awards", (l) => l.awards.length >= 5),
  M("td50", "Fifty", "50 touchdown passes in your life", (l) => career(l, "pTd") >= 50), M("td100", "A hundred", "100 touchdown passes", (l) => career(l, "pTd") >= 100), M("td300", "Three hundred of them", "300 touchdown passes", (l) => career(l, "pTd") >= 300), M("td500", "Five hundred of them", "500 touchdown passes", (l) => career(l, "pTd") >= 500), M("y10k", "Ten thousand", "10,000 yards through the air", (l) => career(l, "pYds") >= 10000), M("y40k", "Forty thousand", "40,000 yards through the air", (l) => career(l, "pYds") >= 40000), M("y70k", "Farther than anybody", "70,000 yards through the air", (l) => career(l, "pYds") >= 70000), M("r3k", "And he can run", "3,000 yards on the ground", (l) => career(l, "rYds") >= 3000),
  M("ovr90", "Ninety", "Be rated 90", (l) => ovr(me(l)) >= 90), M("ovr99", "Ninety-nine", "Be rated 99", (l) => ovr(me(l)) >= 99), M("past", "Off the scale", "Take any rating past 110", (l) => Object.values(me(l).attrs).some((v) => v > 110)), M("sheet", "Yours to call", "Be given the call sheet", (l) => !!l.sheet), M("name", "They named it", "Have an ability that carries your name", (l) => !!l.signature),
  M("streak5", "On a roll", "Make five dares in a row", (l) => more(l).best >= 5), M("streak10", "Do not bet against him", "Make ten dares in a row", (l) => more(l).best >= 10), M("throwoff", "Money arm", "Win five throwing contests", (l) => more(l).wins >= 5), M("rich", "A million", "Have a million dollars", (l) => l.cash >= 1e6), M("rich50", "Fifty of them", "Have fifty million dollars", (l) => l.cash >= 5e7), M("boss", "The boss", "Own three businesses at once", (l) => more(l).ventures.length >= 3), M("fund", "Bigger than football", "Give a million to your foundation", (l) => more(l).fund >= 1e6), M("fans", "A million people", "Have a million fans", (l) => l.fans >= 1e6),
  M("deal", "Your face on a cup", "Sign a sponsor", (l) => l.deals.length > 0), M("ten", "Ten years", "Play ten seasons as a pro", (l) => l.book.filter((b) => b.chapter === "pro").length >= 10), M("forty", "Still here", "Start a game at forty", (l) => me(l).age >= 40 && !!lastG(l)), M("doors", "Everybody knows your door", "Answer the door thirty times", (l) => Object.keys(more(l).seen).length >= 30),
];
/** After a game: the dare, the season's goals and the wall. Says what was won. */
export function settle(l: Life, g: GameGrade, played: boolean): string[] {
  const m = more(l), out: string[] = [], d = m.dare ? DARES.find((x) => x.id === m.dare) : null;
  if (d && played) {
    if (d.did(g)) { const e = darePays(l, d); affect(l, e); m.streak++; m.made++; m.best = Math.max(m.best, m.streak); out.push(`Dare made: ${d.text}. ${effectText(e)}${m.streak > 1 ? `. ${m.streak} in a row` : ""}`); }
    else { out.push(`Not this time: ${d.text}${m.streak > 1 ? `. ${m.streak} in a row ends here` : ""}`); m.streak = 0; }
  }
  out.push(...weekOff(l));
  return out;
}
/** Goals and firsts, looked at when the numbers are in the book. */
export function count(l: Life): string[] {
  const m = more(l), out: string[] = [];
  for (const g of m.goals) if (!g.done && goalAt(l, g) >= g.need) { g.done = true; affect(l, g.pays); if (g.key) l.keys++; out.push(`Goal reached: ${g.text}. ${effectText(g.pays)}${g.key ? ", and a key for any gate" : ""}`); }
  for (const x of MARKS) if (!m.marks[x.id] && x.did(l)) { m.marks[x.id] = l.year; l.bank.skill += 2; l.bank.mind += 1; l.bank.body += 1; out.push(`On the wall: ${x.name}. ${x.text}`); }
  return out;
}

// ---------- throwing for money ----------
export interface Contest { id: DrillId; name: string; against: string; bet: number; them: DrillDone; line: string }
const RIVALS: Record<"hs" | "college" | "pro", string[]> = { hs: ["Your friend, who has been practicing", "The kicker, of all people", "The quarterback from across town", "The gym teacher"], college: ["The baseball team's closer", "Last year's starter", "A quarterback in a rival's hat", "Your own left tackle"], pro: ["A man who used to do this for a living", "The rookie, with his bonus in his pocket", "The best arm in the other conference", "A pitcher with a ring"] };
/** One a week: what they throw, who is there, and what is on the table. */
export function contestNow(l: Life): Contest | null {
  if (!["hs", "college", "pro"].includes(l.chapter)) return null;
  const r = rngFor(l.seed, "contest", l.year, l.week), id = pick(r, ["passing", "longball", "pocket", "hotread", "race"] as const), p = me(l), k = l.chapter as "hs" | "college" | "pro", up = randInt(r, -4, 6), a = { ...p.attrs };
  for (const x of ["thp", "tas", "tam", "tad", "awr", "spd", "agi"] as AttrKey[]) a[x] = clamp(a[x] + up, 40, 140);
  return { id, name: { passing: "Routes on air", longball: "The long ball", pocket: "Move in the pocket", hotread: "Read it hot", race: "A race" }[id], against: pick(r, RIVALS[k]), bet: pick(r, k === "hs" ? [10, 20, 40] : k === "college" ? [100, 250, 500] : [10000, 50000, 250000]), them: usual(id, { attrs: a }, r), line: pick(r, ["Loser buys lunch as well.", "They have already told everybody.", "No excuses about the wind.", "Somebody is filming."]) };
}
export const mayBet = (l: Life): string | null => { const c = contestNow(l); return !c ? "Nobody is around." : more(l).contest === now(l) ? "Once a week is enough." : l.cash < c.bet ? "You cannot cover it." : null; };
export function settleBet(l: Life, mine: number): { won: boolean; text: string } {
  const c = contestNow(l)!, m = more(l), won = mine > c.them.score, even = mine === c.them.score;
  m.contest = now(l);
  if (even) return { won: false, text: `Dead even at ${mine}. Nobody pays.` };
  l.cash = Math.max(0, l.cash + (won ? c.bet : -c.bet));
  if (won) m.wins++;
  affect(l, won ? { skill: 2, composure: 3, fans: 60 } : { skill: 1, composure: -2 });
  return { won, text: won ? `${mine} to ${c.them.score}. They pay up.` : `${c.them.score} to ${mine}. You pay up, and you smile about it.` };
}

/** The man who does not start: once a week, after practice, him against the one who does. */
export function duelNow(l: Life): { id: DrillId; name: string; them: DrillDone } | null {
  const c = l.world, qb = c && c.players[teamOf(l).depth.QB?.[0] ?? -1];
  if (!qb || qb.id === l.man || !["hs", "college", "pro"].includes(l.chapter)) return null;
  const r = rngFor(l.seed, "duel", l.year, l.week), id = pick(r, ["hotread", "passing", "pocket"] as const);
  return { id, name: `${qb.first} ${qb.last}`, them: usual(id, qb, r) };
}
export const mayDuel = (l: Life): boolean => !!duelNow(l) && more(l).duel !== now(l);
export function settleDuel(l: Life, mine: number): { won: boolean; text: string } {
  const d = duelNow(l)!, won = mine > d.them.score;
  more(l).duel = now(l);
  affect(l, won ? { trust: 7, skill: 4, composure: 3 } : { trust: 1, skill: 2 }, undefined, won ? "You beat the starter after practice" : "You stayed and competed");
  return { won, text: won ? `${mine} to ${d.them.score}. Coach was watching. He is always watching.` : `${d.them.score} to ${mine}. Next week, then.` };
}

// ---------- campus ----------
export const MAJORS: Record<string, { name: string; about: string; week: Effect }> = {
  body: { name: "Sports science", about: "You know what every muscle is for", week: { body: 2 } }, film: { name: "Film", about: "You see angles nobody else sees", week: { mind: 2 } }, money: { name: "Business", about: "The professor owns three car washes", week: { cash: 110 } }, words: { name: "Broadcasting", about: "You sound like Sunday", week: { fans: 220 } }, mind: { name: "Philosophy", about: "A punt is a kind of acceptance", week: { composure: 2 } }, teach: { name: "Education", about: "You will make a fine coach one day", week: { trust: 1, regard: 1 } }, sums: { name: "Mathematics", about: "Third and six is a number", week: { mind: 1, study: 3 } },
};
export const CLUBS: Record<string, { name: string; about: string; week: Effect }> = {
  house: { name: "The big house on the corner", about: "Forty brothers, one shower", week: { fans: 260, energy: -2 } }, choir: { name: "The gospel choir", about: "You carry the low part", week: { composure: 2 } }, volunteers: { name: "Saturday volunteers", about: "Paint, hammers, sandwiches", week: { regard: 1 } }, chess: { name: "The chess club", about: "They beat you in eleven moves", week: { mind: 1 } }, games: { name: "The video game team", about: "They let you play the easy one", week: { chem: 2 } }, garden: { name: "The community garden", about: "Tomatoes do not care who won", week: { energy: 3 } },
};

// ---------- businesses and the foundation ----------
export interface Venture { id: string; name: string; about: string; price: number; /** Each week, as a share of what it is worth. */ pays: number; /** How much its worth jumps about in a week. */ wild: number; from: Chapter }
const V = (id: string, name: string, about: string, price: number, pays: number, wild: number, from: Chapter = "pro"): Venture => ({ id, name, about, price, pays, wild, from });
export const VENTURES: readonly Venture[] = [
  V("shirts", "A shirt line", "Your own words on the front. Printed in a garage", 900, 0.02, 0.05, "college"), V("truck", "A taco truck", "It parks outside the library", 3500, 0.022, 0.045, "college"),
  V("wash", "Car washes", "Boring. People will always have cars", 180000, 0.004, 0.006), V("rest", "A steakhouse", "Good food, hard hours", 420000, 0.0065, 0.022), V("gym", "A chain of gyms", "January pays for the year", 950000, 0.0055, 0.014), V("app", "A phone app", "It will be everything or nothing", 300000, 0, 0.09), V("land", "Land outside the city", "They are not making more of it", 1500000, 0.001, 0.007), V("label", "A record label", "Your cornerback can sing", 700000, 0.003, 0.05), V("horse", "Half a racehorse", "The front half, you hope", 240000, 0.002, 0.075), V("club", "A share of a soccer club", "You have learned to say match", 6000000, 0.0022, 0.012), V("film", "A film company", "Your story, with a better-looking actor", 2800000, 0.004, 0.032),
];
export const venturesFor = (l: Life) => VENTURES.filter((v) => v.from === "college" ? l.chapter === "college" || l.chapter === "pro" : l.chapter === "pro");
export function invest(l: Life, id: string, times = 1): string | null {
  const v = VENTURES.find((x) => x.id === id)!, m = more(l), cost = v.price * times, had = m.ventures.find((x) => x.id === id);
  if (!venturesFor(l).includes(v)) return "Not yet.";
  if (l.cash < cost) return "You do not have that.";
  l.cash -= cost;
  if (had) { had.put += cost; had.worth += cost; } else { m.ventures.push({ id, put: cost, worth: cost, since: now(l) }); l.diary.push({ year: l.year, chapter: l.chapter, text: `Went into business: ${v.name}` }); }
  return null;
}
export function sellOut(l: Life, id: string): number { const m = more(l), x = m.ventures.find((v) => v.id === id); if (!x) return 0; const got = Math.round(x.worth * 0.97); l.cash += got; m.ventures = m.ventures.filter((v) => v !== x); return got; }
export const FUND: ReadonlyArray<[number, string, string]> = [[5000, "Cleats for everybody", "Every child on your old team has a pair that fits"], [50000, "A summer camp", "Two weeks, three hundred kids, and you know all their names"], [250000, "A library", "It is open late. That was your one condition"], [1000000, "A wing of the hospital", "The windows are low, so that children can see out"], [5000000, "A school", "They did not name it after you. You asked them not to"], [20000000, "A city block", "Forty homes, a clinic, and a field with lights"]];
export function donate(l: Life, n: number): string | null {
  if (l.cash < n) return "You do not have that.";
  const m = more(l), was = m.fund;
  l.cash -= n; m.fund += n;
  l.regard += clamp(Math.round(Math.log10(Math.max(10, n)) - 1), 1, 6);
  const at = FUND.filter(([need]) => was < need && m.fund >= need);
  for (const [, name] of at) { l.regard += 5; l.calm = clamp(l.calm + 6, 0, 100); l.diary.push({ year: l.year, chapter: l.chapter, text: `Built: ${name}` }); }
  return at.length ? `${at.at(-1)![1]}. ${at.at(-1)![2]}.` : null;
}
/** What runs by itself while he plays: his classes, his club, his businesses. */
function weekOff(l: Life): string[] {
  const m = more(l), out: string[] = [], r = rngFor(l.seed, "business", l.year, l.week);
  if (l.chapter === "college") for (const x of [MAJORS[m.major ?? ""], CLUBS[m.club ?? ""]]) if (x) affect(l, x.week);
  let made = 0;
  for (const x of m.ventures) {
    const v = VENTURES.find((y) => y.id === x.id);
    if (!v) continue;
    const by = clamp(gauss(r, 0.0015, v.wild), -0.35, 0.6);
    x.worth = Math.max(0, x.worth * (1 + by));
    made += x.worth * v.pays;
    if (Math.abs(by) > 0.12) out.push(`${v.name}: ${by > 0 ? "up" : "down"} ${Math.round(Math.abs(by) * 100)}% this week`);
  }
  if (made >= 1) { l.cash += Math.round(made); out.push(`Your businesses brought in $${Math.round(made).toLocaleString("en-US")}`); }
  return out;
}

// ---------- the front office ----------
export interface Ask { id: string; name: string; about: string; /** What stands in the way, if anything does. */ no: (l: Life) => string | null }
const once = (l: Life, id: string) => { const m = more(l); if (m.askedIn !== l.year) { m.askedIn = l.year; m.asked = []; } return m.asked.includes(id) ? "You have asked that this year." : null; };
export const HELP: ReadonlyArray<[string, Pos[], string]> = [["Receivers", ["WR", "TE"], "somebody to throw it to"], ["The line", ["OT", "OG", "C"], "another second to throw it"], ["The defense", ["DE", "DT", "OLB", "MLB", "CB", "FS", "SS"], "fewer points to chase"], ["The run game", ["RB", "FB"], "second and four"]];
/** Leaves some of his pay on the table, and the club spends it where he says. Returns what they did. */
export function makeRoom(l: Life, share: number, where: number): string {
  const no = once(l, "room");
  if (no) return no;
  if (l.salary < 2) return "There is nothing to give back yet.";
  const [name, pos] = HELP[where], c = l.world!, t = teamOf(l), give = Math.round(l.salary * share * 10) / 10, men = pos.flatMap((q) => Object.values(c.players).filter((p) => p.teamId === t.id && p.pos === q)).sort((a, b) => ovr(b) - ovr(a)).slice(0, name === "The defense" ? 4 : 3), by = Math.max(1, Math.round(give * 0.45));
  l.salary = Math.round((l.salary - give) * 10) / 10;
  for (const p of men) for (const k of Object.keys(p.attrs) as AttrKey[]) if (p.attrs[k] >= 60) p.attrs[k] = Math.min(99, p.attrs[k] + by);
  more(l).asked.push("room");
  affect(l, { trust: 8, chem: 8, regard: 4 }, undefined, "You gave money back for the team");
  l.diary.push({ year: l.year, chapter: l.chapter, text: `Gave back $${give}M a year for ${name.toLowerCase()}` });
  return `${men.map((p) => `${p.first[0]}. ${p.last}`).join(", ")}: better coaches, better care, +${by} on what they do well.`;
}
/** A new contract before the old one runs out. The better he has been, the more they listen. */
export function extend(l: Life, worth: number): { ok: boolean; text: string } {
  const no = once(l, "extend");
  if (no) return { ok: false, text: no };
  more(l).asked.push("extend");
  const mean = l.grades.length ? l.grades.reduce((a, b) => a + b, 0) / l.grades.length : 60, chance = clamp((mean - 58) * 3 + l.trust * 0.5 - Math.max(0, worth - l.salary) * 0.6, 5, 96);
  if (hashSeed(l.seed, "extend", l.year, l.week) % 100 >= chance) { affect(l, { trust: -4 }, undefined, "You asked for a new contract"); return { ok: false, text: "They like you. They would like to see the rest of the season first." }; }
  l.salary = Math.max(l.salary, Math.round(worth * 0.96 * 10) / 10); l.years += 3; l.cash += Math.round(worth * 1e6 * 0.18);
  l.diary.push({ year: l.year, chapter: l.chapter, text: `Three more years, $${l.salary}M a year` });
  return { ok: true, text: `Three more years at $${l.salary}M, and a check to sign it.` };
}
/** Clubs that would send something for him, best chance first. */
export function suitors(l: Life): Array<{ club: number; odds: number }> {
  const c = l.world!, mine = ovr(me(l));
  return c.teams.filter((t) => t.id !== c.userTeam).map((t) => { const qb = c.players[t.depth.QB?.[0] ?? -1], gap = mine - (qb ? ovr(qb) : 58); return { club: t.id, odds: clamp(Math.round(38 + gap * 4 + l.regard * 0.12 - l.salary * 0.5), 3, 94) }; }).sort((a, b) => b.odds - a.odds);
}
/** He says he wants to go, and where. When it cannot be done, everybody knows he asked. The move itself is made by `go`. */
export function askOut(l: Life, club: number, go: (l: Life, club: number) => void): { ok: boolean; text: string } {
  const no = once(l, "out") ?? (l.world!.phase !== "regular" || l.week > 9 ? "The trade deadline has passed." : null), s = suitors(l).find((x) => x.club === club);
  if (no || !s) return { ok: false, text: no ?? "Not them." };
  more(l).asked.push("out");
  if (hashSeed(l.seed, "out", l.year, club) % 100 >= s.odds) { affect(l, { trust: -14, chem: -6, fans: -400 }, undefined, "You asked to be traded"); return { ok: false, text: "They could not agree. It was in the paper before you were back in the building." }; }
  const name = l.world!.teams[club];
  go(l, club);
  return { ok: true, text: `Done. You are on a plane to ${name.city}.` };
}

// ---------- his locker ----------
export const POSTERS: Record<string, string> = { none: "Nothing", route: "A play in chalk", sky: "Night sky", wave: "The wave", team: "Your team", first: "Your first number", map: "The road here", bolt: "Lightning" };
const hex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
export function dress(l: Life, x: Partial<Room>) { const m = more(l), n = { ...m.room, ...x }; m.room = { ...(hex(n.light) ? { light: n.light } : {}), ...(hex(n.wood) ? { wood: n.wood } : {}), ...(hex(n.wall) ? { wall: n.wall } : {}), ...(n.poster && n.poster in POSTERS ? { poster: n.poster } : {}), ...(n.sign?.trim() ? { sign: n.sign.trim().slice(0, 34) } : {}) }; }
