/**
 * God Mode for one life. The players, teams, staff and games around him are edited with the franchise's own tools (gmGod), on the league
 * he plays in; what only a life has is changed in here. Every change is one entry in a list that can be taken back.
 */
import { COLLEGES, collegeName } from "./schools";
import { makeContract } from "../gmPlayers";
import type { Career } from "../gmTypes";
import { BUILDS, GATES } from "./growth";
import type { Situation } from "./impact";
import { draftNight, liveOn, man, myTeam, SHEET, stopNow, teamWord, type Life } from "./life";
import { offerFrom } from "./recruit";

export interface GodRules { /** He plays every week: never hurt, never benched, never sent home for his grades. */ plays?: boolean; /** Never tired, never rattled. */ fresh?: boolean; /** The coach trusts him with everything. */ trusted?: boolean; /** The week never runs out of hours. */ hours?: boolean; /** There is always money. */ rich?: boolean; /** He stays the age he is, and the years take nothing. */ ageless?: boolean }
export interface LifeGod { on: boolean; since: number; edits: number; rules: GodRules; /** The age he is held at. */ age?: number }
export const RULES: Array<[keyof GodRules, string, string]> = [
  ["plays", "Always plays", "You start every week. Injuries, grades and the other quarterback do not stop you."],
  ["fresh", "Never tired", "Energy and composure go back to the top after every game."],
  ["trusted", "The coach is all in", "Trust stays at 100, and the call sheet is yours with every coach."],
  ["hours", "All the time in the world", "The hours of the week are never used up."],
  ["rich", "Deep pockets", "Your wallet never goes below a million dollars."],
  ["ageless", "Never gets older", "He stays the age he is now, and the years take nothing from him."],
];

/** Puts right whatever the rules that are on do not allow. Runs after everything that changes the life. */
export function holdRules(l: Life): void {
  const c = l.world;
  if (c) {
    // The league carries the mark as well: the panel in a game, and games that are already decided, look for it there.
    if (l.god) c.god = { ...(c.god ?? { since: l.god.since, edits: 0 }), on: l.god.on };
  }
  const r = l.god?.on ? l.god.rules : null;
  if (l.god && !l.god.rules.ageless) delete l.god.age;
  if (!r || !c || l.chapter === "over") return;
  const p = c.players[l.man];
  if (r.plays && p) {
    p.injury = null;
    l.study = Math.max(l.study, 60);
    if (p.teamId === c.userTeam) { const t = myTeam(l); t.depth.QB = [l.man, ...(t.depth.QB ?? []).filter((id) => id !== l.man)]; }
  }
  if (r.fresh) { l.energy = 100; l.calm = 100; if (p) p.fatigue = 0; }
  if (r.trusted) { l.trust = 100; l.together = Math.max(l.together ?? 0, SHEET.games); l.sheet = true; }
  if (r.hours) l.hours = Math.min(l.hours, 0);
  if (r.rich) l.cash = Math.max(l.cash, 1e6);
  if (r.ageless && p) p.age = l.god!.age ??= p.age;
}

// ---------------------------------------------------------------------------
// Changes that can be taken back

interface Step { name: string; was: Life }
const past = new WeakMap<Life, Step[]>(), ahead = new WeakMap<Life, Step[]>();
const KEPT = 20;
export const changesOf = (l: Life): string[] => (past.get(l) ?? []).map((x) => x.name);
export const undoneOf = (l: Life): string[] => (ahead.get(l) ?? []).map((x) => x.name);
/** The screens hold on to the life itself, so it is refilled in place. */
function refill(l: Life, from: Life) {
  for (const k of Object.keys(l)) if (!(k in from)) delete (l as unknown as Record<string, unknown>)[k];
  Object.assign(l, from);
}
/** Makes one change. `how` gives the reason when it cannot be done, and then nothing has happened. */
export function change(l: Life, name: string, how: (l: Life) => string | void): string | null {
  const was = structuredClone(l), why = how(l);
  if (why) { refill(l, was); return why; }
  past.set(l, [...(past.get(l) ?? []), { name, was }].slice(-KEPT));
  ahead.delete(l);
  if (l.god) l.god.edits++;
  holdRules(l);
  return null;
}
/** Back to how it was before change `i`, and everything after it with it. */
export function undo(l: Life, i = (past.get(l)?.length ?? 0) - 1): number {
  const list = past.get(l) ?? [], to = list[i];
  if (!to) return 0;
  const gone = list.slice(i), states = [...gone.slice(1).map((x) => x.was), structuredClone(l)];
  ahead.set(l, [...gone.map((x, k) => ({ name: x.name, was: states[k] })), ...(ahead.get(l) ?? [])].slice(0, KEPT));
  past.set(l, list.slice(0, i));
  refill(l, to.was);
  return gone.length;
}
export function redo(l: Life): string | null {
  const [next, ...rest] = ahead.get(l) ?? [];
  if (!next) return null;
  past.set(l, [...(past.get(l) ?? []), { name: next.name, was: structuredClone(l) }].slice(-KEPT));
  ahead.set(l, rest);
  refill(l, next.was);
  return next.name;
}

export function setGod(l: Life, on: boolean) {
  l.god = { ...(l.god ?? { since: l.year, edits: 0, rules: {} }), on };
  holdRules(l);
}

/** Why the league may not become this one, because he would no longer be in it the way his life needs him. */
export function worldRefuses(l: Life, next: Career): string | null {
  const p = next.players[l.man];
  if (!p || p.retired) return "This is his life. He can't be taken out of it here. He retires at the end of a season.";
  if (p.pos !== "QB") return "Road to Glory is a quarterback's life. He stays one.";
  if (p.teamId === null || p.ps) return "He needs a team to play for.";
  if (l.chapter !== "pro" && p.teamId !== next.userTeam) return "He goes to another school with an offer, on the Career page.";
  return null;
}
/** After an edit to the league. When he was moved to another club, that is his club now. */
export function worldChanged(l: Life) {
  const c = l.world!, p = man(l);
  if (p.teamId !== null && p.teamId !== c.userTeam) joined(l, p.teamId);
}
function joined(l: Life, club: number) {
  const c = l.world!;
  c.userTeam = club;
  l.together = 0; l.sheet = false;
  l.diary.push({ year: l.year, chapter: l.chapter, text: `Now with ${teamWord(c.teams[club])}` });
}

// ---------------------------------------------------------------------------
// What a life has

const num = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
export const RANGE = { share: [0, 100], poise: [40, 99], points: [0, 9999], games: [0, 200], cash: [0, 1e9], fans: [0, 1e9], regard: [0, 1000], salary: [0, 150], years: [1, 7], stars: [1, 5], rings: [0, 20], deed: [0, 9999], pay: [0, 1e7], weeks: [1, 52], hours: [0, 10], round: [1, 7] } as const satisfies Record<string, readonly [number, number]>;
export type Gauge = "energy" | "calm" | "study" | "trust" | "chem" | "tape" | "cash" | "fans" | "regard" | "together" | "rings";
const GAUGE: Record<Gauge, keyof typeof RANGE> = { energy: "share", calm: "share", study: "share", trust: "share", chem: "share", tape: "share", cash: "cash", fans: "fans", regard: "regard", together: "games", rings: "rings" };
export const setGauge = (k: Gauge, v: number) => (l: Life) => {
  const [lo, hi] = RANGE[GAUGE[k]];
  l[k] = Math.round(num(v, lo, hi));
  // A sheet that was handed over goes back when the trust is taken away by hand.
  if (k === "trust" || k === "together") l.sheet = false;
};
export const gaugeRange = (k: Gauge) => RANGE[GAUGE[k]];
export const setPoise = (s: Situation, v: number) => (l: Life) => { l.poise[s] = Math.round(num(v, ...RANGE.poise)); };
export const setPoints = (b: keyof Life["bank"], v: number) => (l: Life) => { l.bank[b] = Math.round(num(v, ...RANGE.points)); };
/** Every limit on every rating is open, so points can take it as far as they last. */
export const openAll = (l: Life) => { for (const b of BUILDS) l.open[b.k] = [...GATES]; };
export const setMood = (who: string, v: number) => (l: Life) => { const p = l.people.find((x) => x.who === who); if (!p) return "He is not in your life any more."; p.mood = num(v, ...RANGE.share); };
export const setPersonName = (who: string, name: string) => (l: Life) => { const p = l.people.find((x) => x.who === who); if (!p || !name.trim()) return "Everybody needs a name."; p.name = name.trim().slice(0, 40); };
export const everybodyLoves = (l: Life) => { for (const p of l.people) p.mood = 100; };
/** A new week with the same game at the end of it: all the hours back, and everybody has time to talk. */
export const freshWeek = (l: Life) => { l.hours = 0; l.did = []; for (const p of l.people) p.seen = -1; };
export const setPay = (salary: number, years: number) => (l: Life) => {
  if (l.chapter !== "pro") return "He signs his first contract in the pros.";
  l.salary = Math.round(num(salary, ...RANGE.salary) * 10) / 10;
  l.years = Math.round(num(years, ...RANGE.years));
  man(l).contract = makeContract(l.salary, l.years, 0.6);
};
export const setPrestige = (v: number) => (l: Life) => {
  const n = Math.round(num(v, ...RANGE.stars) * 10) / 10;
  if (l.chapter === "hs") l.school.stars = Math.round(n); else if (l.chapter === "college" && l.college) l.stars[l.college.id] = n; else l.clubStars = n;
};
export const give = (id: string, on: boolean) => (l: Life) => { l.owned = l.owned.filter((x) => x.id !== id); if (on) l.owned.push({ id, year: l.year }); };
export const setDeal = (id: string, x: { pay?: number; weeks?: number; hours?: number } | null) => (l: Life) => {
  const d = l.deals.find((y) => y.id === id);
  if (!d) return "That deal is over.";
  if (!x) { l.deals = l.deals.filter((y) => y !== d); return; }
  if (x.pay !== undefined) d.pay = Math.round(num(x.pay, ...RANGE.pay));
  if (x.weeks !== undefined) d.weeks = Math.round(num(x.weeks, ...RANGE.weeks));
  if (x.hours !== undefined) d.hours = num(x.hours, ...RANGE.hours);
};
export const LEVELS = [[1, "Around town"], [2, "Regional"], [3, "National"], [4, "The very top"]] as const;
export const newDeal = (brand: string, level: 1 | 2 | 3 | 4, pay: number, weeks: number, cleats: boolean) => (l: Life) => {
  if (!brand.trim()) return "Who is it with?";
  l.deals.push({ id: `god${l.nextId++}`, brand: brand.trim().slice(0, 40), who: "You", level, pay: Math.round(num(pay, ...RANGE.pay)), hours: 0, weeks: Math.round(num(weeks, ...RANGE.weeks)), asks: "Nothing", why: "Because you said so", mood: 100, round: 0, ...(cleats ? { gives: "cleats" as const } : {}) });
};

// ---------------------------------------------------------------------------
// The road he takes

/** Offers count at signing day in high school and when he may change schools in college. */
export const canOffer = (l: Life) => (l.chapter === "hs" || (l.chapter === "college" && l.college?.season === 1));
export const offer = (school: number, chart: 1 | 2 | 3) => (l: Life) => {
  if (!canOffer(l)) return "Nobody can sign him from another school any more.";
  if (l.chapter === "college" && school === l.college!.id) return "He is there already.";
  const o = { ...offerFrom(l, school, 5), chart, walkOn: false };
  l.offers = [...l.offers.filter((x) => x.school !== school), o];
};
export const everySchool = (l: Life) => {
  if (!canOffer(l)) return "Nobody can sign him from another school any more.";
  for (const c of COLLEGES) if (c.id !== l.college?.id) l.offers = [...l.offers.filter((x) => x.school !== c.id), { ...offerFrom(l, c.id, 5), chart: 1, walkOn: false }];
};
export const takeOffer = (school: number) => (l: Life) => { l.offers = l.offers.filter((x) => x.school !== school); };
export const setLike = (club: number | "all", like: number, know?: number) => (l: Life) => {
  if (!l.stock.length) return "The clubs start watching him in college.";
  for (const v of l.stock) if (club === "all" || v.club === club) { v.like = num(like, ...RANGE.share); if (know !== undefined) v.know = num(know, 0, 1); }
};
/** Whether the draft can still go another way. */
export const canDraft = (l: Life) => l.chapter === "college" || l.chapter === "draft" || l.step === "stop" || l.step === "drafted";
/** The club, the round and the pick, whatever anybody thinks of him. Decided before the draft, it waits for the night itself. */
export const draftTo = (club: number, pick: number) => (l: Life) => {
  if (!canDraft(l)) return "His draft is over, or too far away.";
  const n = Math.round(num(pick, 1, 7 * l.clubs.length));
  l.fixed = { club, pick: n };
  if (l.step === "drafted") l.drafted = { club, pick: n, round: Math.ceil(n / l.clubs.length), passed: [] };
};
export const freeDraft = (l: Life) => { delete l.fixed; };
/** Another club, in the middle of anything, with the contract he has. */
export const toClub = (club: number) => (l: Life) => {
  const c = l.world, p = c?.players[l.man];
  if (l.chapter !== "pro" || !c || !p) return "He has no club yet.";
  if (club === c.userTeam) return "He plays there already.";
  if (l.step !== "week") return "Finish this page first.";
  const was = c.teams[c.userTeam], to = c.teams[club];
  for (const k of Object.keys(was.depth) as Array<keyof typeof was.depth>) was.depth[k] = was.depth[k]!.filter((id) => id !== p.id);
  for (const x of Object.values(c.players)) if (x.teamId === club && x.id !== p.id && x.num === p.num) { const used = new Set(Object.values(c.players).filter((y) => y.teamId === club).map((y) => y.num)); let n = 1; while (used.has(n)) n++; x.num = Math.min(99, n); }
  p.teamId = club;
  to.depth.QB = [p.id, ...(to.depth.QB ?? [])];
  joined(l, club);
};

export const setTitles = (k: "titles" | "awards", list: string[]) => (l: Life) => { l[k] = list.map((x) => x.trim().slice(0, 60)).filter(Boolean); };
export const setDeed = (k: string, v: number) => (l: Life) => { (l.deeds as Record<string, number>)[k] = Math.round(num(v, ...RANGE.deed)); };
export const tellStory = (text: string) => (l: Life) => { if (!text.trim()) return "Write something first."; l.diary.push({ year: l.year, chapter: l.chapter, text: text.trim().slice(0, 140) }); };
export const cutStory = (i: number) => (l: Life) => { l.diary = l.diary.filter((_, k) => k !== i); };

/** Everything at the top at once. */
export const legend = (l: Life) => {
  openAll(l);
  everybodyLoves(l);
  Object.assign(l, { energy: 100, calm: 100, study: 100, trust: 100, chem: 100, tape: 100, sheet: true, together: Math.max(l.together ?? 0, SHEET.games) });
  l.bank = { skill: 999, mind: 999, body: 999 };
  for (const k of Object.keys(l.poise) as Situation[]) l.poise[k] = 99;
  for (const v of l.stock) { v.like = 100; v.know = 1; }
};

export type Ahead = "game" | "step" | "college" | "draft" | "drafted" | "playoffs" | "final" | `w${number}`;
const RANK_OF = { hs: 0, college: 1, draft: 2, pro: 3, over: 4 } as const;
/** What can be played ahead to from here. */
export const aheads = (l: Life): Array<[Ahead, string, string]> => [
  ...(l.step === "week" || l.step === "after" ? [["game", "One week", "This week's game is played for you, and the next week begins."], ["step", "To the end of the season", "Every game up to the next big choice."]] as Array<[Ahead, string, string]> : []),
  ...(l.chapter === "pro" && l.world?.phase === "regular" ? [["playoffs", "To the playoffs", "The rest of the regular season."]] as Array<[Ahead, string, string]> : []),
  ...(l.chapter === "pro" && l.world && (l.world.phase === "regular" || (l.world.phase === "playoffs" && l.world.week < 22)) ? [["final", "To the big game", "If your club gets there. If not, to the end of the season."]] as Array<[Ahead, string, string]> : []),
  ...(RANK_OF[l.chapter] < 1 ? [["college", "To college", "The rest of high school, and the best offer is signed."]] as Array<[Ahead, string, string]> : []),
  ...(RANK_OF[l.chapter] < 2 && l.step !== "drafted" ? [["draft", "To the road to the draft", "Two college seasons at the school he goes to."]] as Array<[Ahead, string, string]> : []),
  ...(RANK_OF[l.chapter] < 3 && l.step !== "drafted" ? [["drafted", "To draft night", "Everything up to the moment a club calls."]] as Array<[Ahead, string, string]> : []),
];
/** The weeks still ahead this season that are on the calendar already. */
export const weeksAhead = (l: Life): number[] => (l.step !== "week" && l.step !== "after") || !l.world ? [] : [...new Set(l.world.schedule.filter((g) => !g.round && g.week > l.week).map((g) => g.week))].sort((a, b) => a - b);
/** Lives on by itself with ordinary choices, a step at a time, until `to`. Gives the screen a breath between steps. */
export async function playAhead(l: Life, to: Ahead, breathe: () => Promise<void | boolean>): Promise<void> {
  const week = l.week, year = l.year, chapter = l.chapter;
  const there = () => (/^w\d/.test(to) ? l.year !== year || l.chapter !== chapter || (l.step === "week" && l.week >= Number(to.slice(1))) : to === "playoffs" ? l.year !== year || (l.step === "week" && l.world?.phase === "playoffs") : to === "final" ? l.step === "week" && l.world?.phase === "playoffs" && l.week >= 22
    : to === "game" ? l.step === "week" && (l.week !== week || l.year !== year || l.chapter !== chapter) : to === "step" ? l.step !== "week" && l.step !== "after"
    : to === "college" ? l.chapter !== "hs" : to === "draft" ? l.step === "stop" || RANK_OF[l.chapter] > 1 : l.step === "drafted" || RANK_OF[l.chapter] > 2);
  const stuck = () => l.step === "drafted" || l.step === "summer" || l.step === "yearend" || l.step === "done" || ((to === "game" || /^w\d/.test(to)) && l.step !== "week" && l.step !== "after");
  for (let n = 0; n < 200 && !there() && !stuck(); n++) {
    if (l.step === "stop" && !stopNow(l)) { draftNight(l); l.step = "drafted"; } else liveOn(l);
    holdRules(l);
    if ((await breathe()) === false) break;
  }
  l.bridge = null;
}
export const placeName = (l: Life): string => (l.chapter === "college" && l.college ? collegeName(COLLEGES[l.college.id]) : l.world ? teamWord(myTeam(l)) : "");
