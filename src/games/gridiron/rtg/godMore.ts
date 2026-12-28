/**
 * God Mode, the things there is only one of: what the testing says, the men around him, this week's game, a rival, the sky, a comeback
 * or an injury on purpose, awards and a statue, what his team is called, how old he is, and something nobody saw coming. Each one is
 * a change for `change` in god.ts, so each can be taken back.
 */
import { KNOCK, KNOCKS } from "./knocks";
import { MARKS, more, newGoals } from "./more";
import { affect } from "./people";
import { setInjury, userGame } from "../gmCareer";
import { applyEdits, become, type GodEdit } from "../gmGod";
import { autoDepth } from "../gmLeague";
import { rngFor } from "../gmRandom";
import type { WeatherMode } from "../gmRules";
import type { AttrKey, Player, Pos } from "../gmTypes";
import { DRILL_RANGE, EVENTS, resultOf, usual, type DrillId } from "./drills";
import { canDraft, canOffer, newDeal, setGauge } from "./god";
import { BUILDS, GATES } from "./growth";
import { gameKey, man, myTeam, schoolOf, teamWord, text, type Life, type Rigged } from "./life";
import { schoolMark } from "./marks";
import type { Vow } from "./recruit";
import { collegeName, COLLEGES } from "./schools";

type How = (l: Life) => string | void;
const within = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const tell = (l: Life, line: string) => { l.diary.push({ year: l.year, chapter: l.chapter, text: line }); };
/** An edit to the league he plays in, with the franchise's own tools. */
function league(l: Life, ...edits: GodEdit[]): string | void {
  const r = applyEdits(l.world!, edits);
  if (!r.ok) return r.reason;
  become(l.world!, r.career);
}

// ---------------------------------------------------------------------------
// His own ratings

// ---------- everything beside football ----------
/** Who could be at the door in this chapter. */
export const visitors = (l: Life) => KNOCKS.filter((k) => k.in.includes(l.chapter));
export const sendKnock = (id: string): How => (l) => { if (!KNOCK.get(id)?.in.includes(l.chapter)) return "Not in this chapter of his life."; more(l).knock = id; };
export const nobody: How = (l) => { more(l).knock = null; };
export const setStreak = (v: number): How => (l) => { const m = more(l); m.streak = Math.round(within(v, 0, 999)); m.best = Math.max(m.best, m.streak); };
/** All of this season's goals, reached and paid. */
export const reachGoals: How = (l) => { const open = more(l).goals.filter((g) => !g.done); if (!open.length) return "They are all reached."; for (const g of open) { g.done = true; affect(l, g.pays); if (g.key) l.keys++; } };
/** The goals of this season as they were when it began. */
export const newAims: How = (l) => { more(l).goalsFor = ""; newGoals(l); };
export const hangMark = (id: string, on: boolean): How => (l) => { const m = more(l); if (on) m.marks[id] = l.year; else delete m.marks[id]; };
export const hangAll: How = (l) => { for (const x of MARKS) more(l).marks[x.id] ??= l.year; };
export const setVenture = (id: string, worth: number): How => (l) => { const m = more(l), v = m.ventures.find((x) => x.id === id), n = Math.round(within(worth, 0, 1e10)); if (!n) m.ventures = m.ventures.filter((x) => x.id !== id); else if (v) v.worth = n; else m.ventures.push({ id, put: n, worth: n, since: l.year * 30 + l.week }); };
export const setFund = (v: number): How => (l) => { more(l).fund = Math.round(within(v, 0, 1e10)); };
/** Everything he has already asked, thrown for or fought over this week and this year, he may again. */
export const askAgain: How = (l) => { const m = more(l); m.asked = []; m.contest = 0; m.duel = 0; };
export const study = (major: string, club: string): How => (l) => { const m = more(l); m.major = major || undefined; m.club = club || undefined; };

export const RATING = [1, 140] as const;
export const setRating = (k: AttrKey, v: number): How => (l) => {
  man(l).attrs[k] = Math.round(within(v, ...RATING));
  // A limit he has not earned would pull it back down the next time he trains.
  if (BUILDS.some((b) => b.k === k)) l.open[k] = [...GATES];
};
export const setEveryRating = (v: number): How => (l) => { for (const b of BUILDS) setRating(b.k, v)(l); };
export const setPotential = (v: number): How => (l) => { man(l).pot = Math.round(within(v, 40, 99)); };

// ---------------------------------------------------------------------------
// The combine and pro day

export type Testing = "combine" | "proday";
export { DRILL_RANGE };
/** What stands for this event now: what was done, what has been decided, or nothing yet. */
export const testingOf = (l: Life, event: Testing) => ({ done: l.stops.find((s) => s.id === event), booked: l.booked?.[event], list: l.booked?.[event]?.list ?? l.drills?.[event] ?? [] });
export const canTest = (l: Life, event: Testing) => !!testingOf(l, event).done || l.chapter === "hs" || l.chapter === "college" || l.chapter === "draft";
export const setTesting = (event: Testing, values: Partial<Record<DrillId, number>>): How => (l) => {
  if (!canTest(l, event)) return "That was a long time ago, and nobody kept the sheet.";
  const had = testingOf(l, event), r = rngFor(l.seed, "testing", event);
  const list = EVENTS[event].map((id) => { const v = values[id] ?? had.list.find((d) => d.id === id)?.value; return v === undefined ? usual(id, man(l), r) : resultOf(id, v); });
  const score = list.reduce((n, d) => n + d.score, 0) / list.length, words = [...list].sort((a, b) => b.score - a.score)[0].text;
  if (!had.done) { l.booked = { ...l.booked, [event]: { score, text: words, list } }; return; }
  // Already run: the sheet is rewritten, and the clubs think again while they still can.
  if (canDraft(l)) for (const v of l.stock) v.like = within(v.like + ((score - had.done.score) / 45) * (event === "combine" && (v.wants === "legs" || v.wants === "arm") ? 2 : 1), 0, 100);
  had.done.score = Math.round(score);
  had.done.text = words;
  l.drills = { ...l.drills, [event]: list };
};
export const freeTesting = (event: Testing): How => (l) => { if (!l.booked?.[event]) return "Nothing is decided."; delete l.booked[event]; };
/** Who drafted him, in the record, for a man already in the pros. Pick 0 is nobody. */
export const setDrafted = (club: number, pick: number): How => (l) => {
  if (l.chapter !== "pro" && l.chapter !== "over") return "He has not been drafted yet.";
  if (!l.clubs.some((c) => c.id === club)) return "No such club.";
  const n = Math.round(within(pick, 0, 7 * l.clubs.length)), round = n ? Math.ceil(n / l.clubs.length) : 0, p = man(l);
  l.drafted = { club, pick: n, round, passed: [] };
  p.draft = n ? { year: p.draft?.year ?? l.year, round, pick: n, teamId: club } : null;
};

// ---------------------------------------------------------------------------
// School offers, down to the small print

export const PROMISES: Array<[Vow["kind"] | "none", string, string, number]> = [["none", "No promise", "", 0], ["start", "Starting by week four", "Work, and you start by the fourth week", 4], ["throw", "Thirty throws a game", "We will throw it thirty times a game", 6], ["title", "A championship", "You will play for a championship here", 13]];
export const setOffer = (school: number, x: { chart?: 1 | 2 | 3; pays?: number; promise?: Vow["kind"] | "none" }): How => (l) => {
  const o = l.offers.find((y) => y.school === school);
  if (!o || !canOffer(l)) return "That offer is not on the table.";
  if (x.chart) { o.chart = x.chart; o.walkOn = false; }
  if (x.pays !== undefined) o.pays = Math.round(within(x.pays, 0, 1e6));
  if (x.promise) { const [kind, , words, due] = PROMISES.find((p) => p[0] === x.promise)!; o.promise = kind === "none" ? null : { kind, text: words, by: o.coach, due }; }
};

// ---------------------------------------------------------------------------
// The men around him

export const mates = (l: Life): Player[] => Object.values(l.world!.players).filter((p) => p.teamId === l.world!.userTeam && p.id !== l.man && !p.retired && !p.ps);
export const STAR_SPOTS: Pos[] = ["WR", "TE", "RB", "OT", "C", "DE", "MLB", "CB", "FS"];
/** The depth chart is drawn again, so the best man plays. His own job is left alone. */
function reorder(l: Life) {
  const t = myTeam(l), qb = t.depth.QB;
  autoDepth(t, l.world!.players);
  t.depth.QB = qb;
}
export const starMate = (id: number): How => (l) => {
  const p = l.world!.players[id];
  if (!p || p.id === l.man || p.teamId !== l.world!.userTeam) return "He is not a teammate.";
  const no = league(l, { op: "player.overall", id, target: 95 }, { op: "player.set", id, patch: { dev: "Superstar" } }, { op: "player.injury", id, injury: null });
  if (no) return no;
  reorder(l);
};
export const bringStar = (pos: Pos): How => (l) => {
  const id = l.world!.nextId, no = league(l, { op: "player.create", player: { pos, overall: 95, dev: "Superstar", age: l.chapter === "hs" ? 18 : l.chapter === "pro" ? 26 : 21 }, to: { team: l.world!.userTeam } });
  if (no) return no;
  const p = l.world!.players[id];
  if (!p) return "Nobody could be found.";
  reorder(l);
  tell(l, `${p.first} ${p.last} ${l.chapter === "pro" ? "signs" : "moves in"}, and he is the real thing`);
};

// ---------------------------------------------------------------------------
// This week

export const nextUp = (l: Life) => {
  const g = l.step === "week" && l.world ? userGame(l.world) : null;
  return g && !g.result ? { g, foe: l.world!.teams[g.home === l.world!.userTeam ? g.away : g.home] } : null;
};
export const riggedNow = (l: Life): Rigged | null => (l.rigged && l.rigged.key === gameKey(l) ? l.rigged : null);
export const skyNow = (l: Life): WeatherMode | null => (l.sky && l.sky.key === gameKey(l) ? l.sky.mode : null);
export const rigGame = (x: Omit<Rigged, "key"> | null): How => (l) => {
  if (!nextUp(l)) return "There is no game waiting to be played.";
  if (!x) { delete l.rigged; return; }
  const score = x.score && (x.score.map((v) => Math.round(within(v, 0, 99))) as [number, number]);
  if (score && score[0] === score[1]) return "Somebody has to win it.";
  const line = x.line && { pYds: Math.round(within(x.line.pYds, 0, 700)), pTd: Math.round(within(x.line.pTd, 0, 9)), pInt: Math.round(within(x.line.pInt, 0, 9)) };
  if (line && score && line.pTd * 6 > score[0]) return "That is more touchdowns than your side has points.";
  if (line && line.pTd > 0 && line.pYds === 0) return "A touchdown pass needs a yard.";
  const win = score ? score[0] > score[1] : x.win;
  l.rigged = { key: gameKey(l)!, ...(win === undefined ? {} : { win }), ...(score ? { score } : {}), ...(line ? { line } : {}) };
};
export const SKIES: Array<[WeatherMode, string]> = [["clear", "Clear"], ["rain", "Rain"], ["snow", "Snow"], ["wind", "Wind"]];
export const setSky = (mode: WeatherMode | null): How => (l) => {
  if (!nextUp(l)) return "There is no game waiting to be played.";
  if (!mode) delete l.sky; else l.sky = { key: gameKey(l)!, mode };
};

export const HEAT = [[1, "A needle"], [2, "Bad blood"], [3, "War"]] as const;
export const rivals = (l: Life): string[] => l.world!.teams.filter((t) => t.id !== l.world!.userTeam).map(teamWord);
export const setRival = (name: string | null, heat = 2): How => (l) => {
  if (!name) { delete l.rival; return; }
  if (!rivals(l).includes(name)) return "They are not in your league this season.";
  l.rival = { name, heat: Math.round(within(heat, 1, 3)) };
  tell(l, `${name} is the one he wants to beat`);
};

// ---------------------------------------------------------------------------
// Down, and up again

export const HURTS = [["Sprained ankle", 2], ["Separated shoulder", 5], ["Broken thumb", 7], ["Torn knee ligament", 30]] as const;
export const hurt = (name: string, weeks: number): How => (l) => {
  if (l.god?.on && l.god.rules.plays) return "The Always plays rule is on. Turn it off first.";
  if (l.chapter === "over") return "His playing days are done.";
  setInjury(man(l), name, Math.round(within(weeks, 1, 52)));
  tell(l, `Goes down: ${name.toLowerCase()}`);
  text(l, "Trainer", `${name}. ${weeks} ${weeks === 1 ? "week" : "weeks"}, and we do it properly.`, "bad");
};
export const comeback: How = (l) => {
  if (l.chapter === "over") return "His playing days are done.";
  const p = man(l), t = myTeam(l), was = p.injury?.name;
  p.injury = null;
  p.fatigue = 0;
  Object.assign(l, { energy: 100, calm: 100, study: Math.max(l.study, 60), trust: Math.min(100, l.trust + 12) });
  t.depth.QB = [l.man, ...(t.depth.QB ?? []).filter((id) => id !== l.man)];
  tell(l, was ? `Back from the ${was.toLowerCase()}. The comeback starts` : "The comeback starts");
  text(l, "Mom", "I never doubted it. Well. I did not say so.", "good");
};

// ---------------------------------------------------------------------------
// Honors

export const AWARDS = ["Player of the week", "All-American", "Best player in the land", "Most Valuable Player", "Rookie of the Year", "Comeback Player of the Year"] as const;
export const hand = (name: string): How => (l) => {
  const line = `${name}, ${l.year}`;
  if (l.awards.includes(line)) return "He has that one for this year.";
  l.awards.push(line);
  l.keys++;
  l.regard += 3;
  tell(l, name);
  text(l, "The committee", `${name}. Congratulations.`, "good");
};
export const statue = (on: boolean): How => (l) => {
  if (!on) { if (!l.statue) return "There is no statue."; delete l.statue; return; }
  if (l.statue) return "One statue is plenty.";
  const where = l.chapter === "hs" ? l.school.name : l.chapter === "college" && l.college ? (l.renamed?.[l.college.id]?.city ?? COLLEGES[l.college.id].name) : myTeam(l).city;
  l.statue = { year: l.year, where };
  l.regard += 10;
  l.fans += 5000;
  tell(l, `A statue of him goes up in ${where}`);
};

// ---------------------------------------------------------------------------
// What his team is called, and how old he is

export const myName = (l: Life) => { const t = myTeam(l); return { city: t.city, name: t.name, colors: t.colors }; };
export const rename = (city: string, name: string, colors: [string, string]): How => (l) => {
  const c = city.trim().slice(0, 18), n = name.trim().slice(0, 16), t = myTeam(l);
  if (!c || !n) return "It needs a place and a mascot.";
  if (!colors.every((x) => /^#[0-9a-f]{6}$/i.test(x))) return "Those are not colors.";
  if (l.world!.teams.some((o) => o.id !== t.id && o.city === c && o.name === n)) return "Another team in the league goes by that.";
  const school = l.chapter === "college" && l.college ? schoolOf(l, t.id) : null, young = !!t.level;
  // Three letters nobody else in the league has: the first three, else the first two and a later one.
  const word = `${c}${n}XYZ`.replace(/[^A-Za-z]/g, "").toUpperCase(), used = new Set(l.world!.teams.filter((o) => o.id !== t.id).map((o) => o.abbr));
  const abbr = [word.slice(0, 3), ...[...word.slice(3)].map((x) => word.slice(0, 2) + x)].find((x) => !used.has(x)) ?? t.abbr;
  const no = league(l, { op: "team.set", id: t.id, patch: { city: c, name: n, abbr, colors, ...(young && !t.logo.image ? { logo: { design: schoolMark({ name: c, mascot: n, colors }, t.level!) } } : {}) } });
  if (no) return no;
  if (l.chapter === "hs") l.school = { ...l.school, name: c, mascot: n, abbr, colors };
  if (school !== null) l.renamed = { ...l.renamed, [school]: { city: c, name: n, colors } };
  if (l.chapter === "pro") l.clubs = l.clubs.map((x) => (x.id === t.id ? { ...x, city: c, name: n, abbr, colors } : x));
  tell(l, `The team is the ${c} ${n} now`);
};
export const AGES = [14, 50] as const;
export const setAge = (v: number): How => (l) => {
  const n = Math.round(within(v, ...AGES));
  man(l).age = n;
  if (l.god?.rules.ageless) l.god.age = n;
};

// ---------------------------------------------------------------------------
// What if

/** One surprising thing that can happen to him today. Every one of them is tried first, so the one that comes out works. */
export function whatIf(l: Life): { name: string; how: How } | null {
  const r = rngFor(l.seed, "what if", l.god?.edits ?? 0, l.year, l.week), foes = rivals(l), foe = foes[Math.floor(r() * foes.length)], up = nextUp(l), sky = r() < 0.5 ? "snow" : "rain";
  const small = l.chapter === "hs" ? 1 : l.chapter === "college" ? 10 : 200;
  const list: Array<{ name: string; when: boolean; how: How }> = [
    { name: "A booster leaves an envelope on the seat of his car", when: l.chapter !== "over", how: setGauge("cash", l.cash + 500 * small) },
    { name: "A clip of him goes everywhere overnight", when: true, how: setGauge("fans", Math.round(l.fans * 1.4) + 1500 * small) },
    { name: l.chapter === "pro" ? "A star receiver signs with the club" : "A star receiver moves to town", when: l.chapter === "hs" || l.chapter === "college" || l.chapter === "pro", how: bringStar("WR") },
    { name: `A ${sky === "snow" ? "blizzard" : "storm"} is coming for the next game`, when: !!up, how: setSky(sky) },
    { name: `Somebody at ${foe} says he is overrated`, when: l.chapter !== "over" && l.rival?.name !== foe, how: setRival(foe, 2) },
    { name: "He rolls an ankle getting off the bus", when: l.chapter !== "over" && !man(l).injury && !(l.god?.on && l.god.rules.plays), how: hurt("Sprained ankle", 1) },
    { name: "He is back weeks before anybody said", when: !!man(l).injury, how: comeback },
    { name: "The coach tears up the game plan and builds it around him", when: l.chapter !== "over" && l.trust < 90, how: setGauge("trust", 100) },
    { name: "A sponsor calls out of nowhere", when: l.chapter !== "over", how: newDeal("Northpeak Water", 2, 100 * small, 8, false) },
    { name: "A late growth spurt: an inch taller, and the arm with it", when: man(l).age < 22 && (man(l).heightIn ?? 75) < 80, how: (x) => { const p = man(x); p.heightIn = (p.heightIn ?? 75) + 1; setRating("thp", p.attrs.thp + 3)(x); } },
    { name: "Named player of the week out of the blue", when: l.chapter !== "over" && !l.awards.includes(`Player of the week, ${l.year}`), how: hand("Player of the week") },
  ];
  const fits = list.filter((x) => x.when).map((x) => ({ x, k: r() })).sort((a, b) => a.k - b.k);
  for (const { x } of fits) if (!x.how(structuredClone(l))) return { name: x.name, how: x.how };
  return null;
}
export const offerName = (school: number) => collegeName(COLLEGES[school]);
