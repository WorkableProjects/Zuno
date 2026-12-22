/**
 * Who does each job at your club: you, you with a plan from your staff, or your staff alone. The staff use the same rules
 * and the same calls as the menus and the computer clubs, and every change they make comes back as a line to show the player.
 */
import {
  advance, askingSalary, askingYears, capSpace, cutdown, cutPlayer, deadMoney, franchiseTag, freeAgents, hireCoach, inbox, isFired, OFFSEASON, playerTradeValue, pressConference, PRESS_CHOICES,
  promotePs, PS_MAX, restructure, rosterCounts, rosterLimit, signPlayer, tagValue, toggleIR, tradeWindowOpen, userGame, userTeam,
} from "./gmCareer";
import { aiPick, currentPick, draftPlayer, rookieSalary, scout, SCOUT_COST, teamNeeds } from "./gmDraft";
import { autoDepth, SLOT_STARTERS, starters, teamPlayers, teamRating } from "./gmLeague";
import { autoSpendGrowth, delegate, growthOf, signUndrafted, staffPlan, teamTendencies, undraftedWindow, weeklyDecisions, type DecisionKind } from "./gmLiving";
import { refusesTeam } from "./gmNegotiate";
import { capHit, fullName, ovr, POS_GROUP, ROSTER_TEMPLATE, schemeFit } from "./gmPlayers";
import { clamp } from "./gmRandom";
import type { GameState } from "./gmEngine";
import { acceptThreshold, analyzeTrade, answerOffer, pickAssets, playerUnavailable, proposeTrade } from "./gmTrade";
import { DEF_BASES, OFF_SCHEMES, STAFF_ROLES, type Career, type Coverage, type GamePlan, type Team, type DepthSlot, type Player, type Pos } from "./gmTypes";

export type AutoLevel = "me" | "ask" | "computer";
/** Club jobs in the order the staff do them: money first, the lineup last. */
export const CLUB_JOBS = ["staff", "schemes", "contracts", "offers", "trades", "draft", "roster", "freeagency", "injuries", "upgrades", "practice", "plan", "press", "scouting", "depth"] as const;
export const GAME_JOBS = ["offense", "defense", "fourth", "tries", "kickoffs", "timeouts", "challenges", "halftime"] as const;
export type ClubJob = (typeof CLUB_JOBS)[number];
export type GameJob = (typeof GAME_JOBS)[number];
export type AutoJob = ClubJob | GameJob;
export type AutoJobs = Record<AutoJob, AutoLevel>;
export interface AutoState {
  jobs: AutoJobs;
  /** Plans turned down this week. */
  skip?: { key: string; jobs: ClubJob[] };
  /** The week the staff last shopped for a trade, so they do it once. */
  sought?: string;
}

export const ALL_JOBS: readonly AutoJob[] = [...CLUB_JOBS, ...GAME_JOBS];
export const isGameJob = (j: AutoJob): j is GameJob => (GAME_JOBS as readonly string[]).includes(j);
export const LEVEL_LABEL: Record<AutoLevel, string> = { me: "Me", ask: "Ask me", computer: "Computer" };
export const levelsOf = (j: AutoJob): AutoLevel[] => (isGameJob(j) ? ["me", "computer"] : ["me", "ask", "computer"]);

const jobs = (club: AutoLevel | Partial<Record<ClubJob, AutoLevel>>, game: "me" | "computer"): AutoJobs =>
  Object.fromEntries(ALL_JOBS.map((j) => [j, isGameJob(j) ? game : typeof club === "string" ? club : club[j] ?? "me"])) as AutoJobs;
const OFFICE = ["staff", "contracts", "offers", "trades", "draft", "roster", "freeagency", "scouting"] as const;
const COACHING = ["schemes", "injuries", "upgrades", "practice", "plan", "press", "depth"] as const;
const all = (list: readonly ClubJob[]) => Object.fromEntries(list.map((j) => [j, "computer"])) as Partial<Record<ClubJob, AutoLevel>>;

export const AUTO_PRESETS: Array<{ id: string; name: string; note: string; jobs: AutoJobs }> = [
  { id: "all", name: "Play everything", note: "Every decision is yours.", jobs: jobs("me", "me") },
  { id: "ask", name: "Approve plans", note: "Your staff write the plans. You say yes or no, and call the games.", jobs: jobs("ask", "me") },
  { id: "coach", name: "Coach only", note: "You run the team and the games. The computer runs the front office.", jobs: jobs(all(OFFICE), "me") },
  { id: "gm", name: "GM only", note: "You build the roster. The computer coaches it.", jobs: jobs(all(COACHING), "computer") },
  { id: "watch", name: "Just watch", note: "The computer runs the club. You can take any job back.", jobs: jobs("computer", "computer") },
];
export const DEFAULT_JOBS: AutoJobs = AUTO_PRESETS[0].jobs;
export const autoPresetOf = (a: AutoJobs): string | null => AUTO_PRESETS.find((p) => ALL_JOBS.every((j) => p.jobs[j] === a[j]))?.id ?? null;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
/** Repairs whatever a save holds. Anything missing or unknown is yours to do. */
export function validateAuto(value?: unknown): AutoState {
  const v = isObj(value) ? value : {};
  const have = isObj(v.jobs) ? v.jobs : {};
  const out: AutoState = { jobs: Object.fromEntries(ALL_JOBS.map((j) => [j, levelsOf(j).find((l) => l === have[j]) ?? "me"])) as AutoJobs };
  if (isObj(v.skip) && typeof v.skip.key === "string" && Array.isArray(v.skip.jobs)) out.skip = { key: v.skip.key, jobs: CLUB_JOBS.filter((j) => (v.skip as { jobs: unknown[] }).jobs.includes(j)) };
  if (typeof v.sought === "string") out.sought = v.sought;
  return out;
}

/** Who does what now. With the older "Coordinators call" switch on, every call in a game is theirs. */
export function autoOf(c: Career): AutoJobs {
  const { jobs: a } = validateAuto(c.auto);
  if (!c.coachMode) for (const j of GAME_JOBS) a[j] = "computer";
  return a;
}
export function setAuto(c: Career, next: AutoJobs) {
  c.auto = validateAuto({ ...c.auto, jobs: next });
  c.coachMode = GAME_JOBS.some((j) => c.auto!.jobs[j] === "me");
}
/** The game plan's own switch: you call plays, or your coordinators do. */
export function setCalls(c: Career, mine: boolean) {
  c.coachMode = mine;
  if (!mine || !c.auto || callsPlays(c)) return;
  const { jobs: a } = c.auto;
  const take: readonly GameJob[] = GAME_JOBS.every((j) => a[j] === "computer") ? GAME_JOBS : ["offense", "defense"];
  for (const j of take) a[j] = "me";
}
/** You pick the plays on at least one side of the ball. */
export function callsPlays(c: Career): boolean {
  const a = autoOf(c);
  return a.offense === "me" || a.defense === "me";
}
/** Who does what in a game you chose to coach. With every call given away it would be the same as watching, so for that game they are all yours. */
export function coachJobs(c: Career): AutoJobs {
  const a = autoOf(c);
  if (GAME_JOBS.every((j) => a[j] === "computer")) for (const j of GAME_JOBS) a[j] = "me";
  return a;
}
/** One line on who calls the game, for the Coach button. */
export function callsNote(c: Career): string {
  const a = coachJobs(c), mine = GAME_JOBS.filter((j) => a[j] === "me");
  if (mine.length === GAME_JOBS.length) return "You call every play";
  return a.offense === "me" && a.defense === "me" ? "You call the plays, your staff do the rest" : a.offense === "me" ? "You call the offense" : a.defense === "me" ? "You call the defense" : "Your coordinators call the plays, you make the big decisions";
}

const weekKey = (c: Career) => `${c.year}:${c.phase}:${c.week}`;
const state = (c: Career): AutoState => (c.auto ??= validateAuto());

// ---------------------------------------------------------------------------
// What each job does. Every function changes the career it is given and returns what it did, one sentence a line.

/** arrive: a new week or stage has begun. leave: it is about to end, or a game is about to start. ask: only what waits now. */
type Stage = "arrive" | "leave" | "ask";
type Work = (c: Career, stage: Stage) => string[];

const inSeason = (c: Career) => c.phase === "regular" || c.phase === "playoffs";
const mineOf = (c: Career) => teamPlayers(c.userTeam, c.players);
const who = (p: Player) => `${p.pos} ${fullName(p)}`;
const money = (m: number) => `$${m.toFixed(1)}M`;
const names = (list: string[]) => list.join(", ");
const byOvr = (a: Player, b: Player) => ovr(b) - ovr(a) || a.id - b.id;
const guaranteed = (p: Player) => p.contract.years.reduce((s, y) => s + y.guar, 0);

/** This week's questions of these kinds, answered the way the staff said they would. */
function answer(c: Career, kinds: DecisionKind[]): string[] {
  const out: string[] = [];
  for (const d of weeklyDecisions(c)) {
    if (d.resolved || !kinds.includes(d.kind)) continue;
    const plan = staffPlan(c, d);
    const r = delegate(c, d);
    if (plan && r.ok) out.push(`${d.title}: ${plan.label.replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())}. ${r.message}`);
  }
  return out;
}

/** What the draft picks will cost, so nobody spends it first. */
const rookieCost = (c: Career) => c.picks.filter((p) => p.owner === c.userTeam && p.year === c.year && p.playerId === undefined).reduce((s, p) => s + rookieSalary(p.overall ?? (p.round - 1) * 32 + 16), 0);

/** Healthy players at a position below what a club needs to get through a game. */
const holes = (c: Career): Pos[] => {
  const mine = mineOf(c);
  return ROSTER_TEMPLATE.filter(([pos, n]) => mine.filter((p) => p.pos === pos && !p.injury).length < Math.max(1, n - 1)).map(([pos]) => pos);
};
/** The active player the club would miss least. */
function spare(c: Career): Player | undefined {
  const mine = mineOf(c).filter((p) => !p.injury?.ir);
  const extra = mine.filter((p) => mine.filter((x) => x.pos === p.pos && !x.injury).length > Math.max(1, (ROSTER_TEMPLATE.find(([pos]) => pos === p.pos)?.[1] ?? 1) - 1));
  return (extra.length ? extra : mine).sort((a, b) => ovr(a) + guaranteed(a) * 3 - ovr(b) - guaranteed(b) * 3 || a.id - b.id)[0];
}

const staff: Work = (c) => {
  if (!OFFSEASON.includes(c.phase)) return [];
  const t = userTeam(c);
  const keep = autoOf(c).schemes === "me";
  const out: string[] = [];
  for (const role of STAFF_ROLES) {
    const now = t.staff[role];
    const best = c.coachPool.filter((x) => x.role === role).sort((a, b) => b.rating - a.rating || a.id - b.id)[0];
    if (!best || (now && best.rating < now.rating + 3)) continue;
    const { offScheme, defBase } = t;
    hireCoach(c, best.id);
    if (keep) { t.offScheme = offScheme; t.defBase = defBase; }
    out.push(`Hired ${best.name} (${best.rating}) as ${role}${now ? ` over ${now.name} (${now.rating})` : ""}.`);
  }
  return out;
};

const schemes: Work = (c) => {
  if (c.phase !== "camp" && c.phase !== "cutdown" && !(c.phase === "regular" && c.week === 1)) return [];
  const t = userTeam(c);
  const first = (slots: DepthSlot[]) => slots.flatMap((s) => starters(t, s, c.players));
  const out: string[] = [];
  const offense = first(["QB", "RB", "WR", "LT", "LG", "C", "RG", "RT"]), front = first(["LE", "RE", "DT", "LOLB", "ROLB"]);
  const fit = (list: Player[], off: string, def: string) => list.reduce((s, p) => s + schemeFit(p, off, def), 0);
  const off = OFF_SCHEMES.slice().sort((a, b) => fit(offense, b, t.defBase) - fit(offense, a, t.defBase))[0];
  // A new system has to be clearly better before anyone learns it.
  if (fit(offense, off, t.defBase) >= fit(offense, t.offScheme, t.defBase) + 4) { out.push(`Offense moves from ${t.offScheme} to ${off}, which fits the starters better.`); t.offScheme = off; }
  const def = DEF_BASES.slice().sort((a, b) => fit(front, t.offScheme, b) - fit(front, t.offScheme, a))[0];
  if (fit(front, t.offScheme, def) >= fit(front, t.offScheme, t.defBase) + 4) { out.push(`Defense moves from a ${t.defBase} to a ${def}.`); t.defBase = def; }
  const backs = first(["CB", "FS", "SS"]);
  const edge = backs.reduce((s, p) => s + p.attrs.mcv - p.attrs.zcv, 0) / Math.max(1, backs.length);
  const cover = edge > 5 ? "Cover 1" : edge < -5 ? "Cover 3" : t.coverage;
  if (cover !== t.coverage) { out.push(`Coverage moves from ${t.coverage} to ${cover}.`); t.coverage = cover; }
  return out;
};

const contracts: Work = (c) => {
  const out = answer(c, ["holdout", "contract"]);
  if (c.phase !== "resign") return out;
  const mine = mineOf(c);
  const signed = teamPlayers(c.userTeam, c.players, true).filter((p) => p.contract.years.length > 1);
  // Next year's bill: everyone under contract, dead money, the draft class and minimum deals to fill the rest.
  const fixed = signed.reduce((s, p) => s + (p.ps ? 0.25 : p.contract.years[1].cap), 0) + deadMoney(c, c.userTeam, 1) + rookieCost(c) + Math.max(0, 40 - signed.filter((p) => !p.ps).length) + 2;
  let room = capSpace(c, c.userTeam) >= 9000 ? Infinity : c.cap - fixed;
  let tagged = mine.some((p) => p.contract.tagged);
  for (const p of mine.filter((x) => x.contract.years.length === 1 && ovr(x) >= 66 && x.age <= 32).sort((a, b) => playerTradeValue(b) - playerTradeValue(a) || a.id - b.id)) {
    const need = ROSTER_TEMPLATE.find(([pos]) => pos === p.pos)?.[1] ?? 1;
    if (mineOf(c).filter((x) => x.pos === p.pos && x.contract.years.length > 1 && ovr(x) >= ovr(p)).length >= need) continue;
    const ask = askingSalary(c, p), years = askingYears(p), tag = tagValue(c, p.pos);
    if (ask <= room && !refusesTeam(c, p.id) && signPlayer(c, p.id, c.userTeam, { years, salary: ask, guarantee: 0.5, incentives: 0 }, true).ok) {
      room -= ask - 1;
      out.push(`Re-signed ${who(p)} (${ovr(p)}) for ${years} ${years === 1 ? "year" : "years"} at ${money(ask)}.`);
    } else if (!tagged && ovr(p) >= 78 && tag <= room) {
      franchiseTag(c, p.id);
      if (!p.contract.tagged) continue;
      tagged = true;
      room -= tag - 1;
      out.push(`Tagged ${who(p)} (${ovr(p)}) for one year at ${money(tag)}.`);
    }
  }
  return out;
};

const offers: Work = (c) => {
  const out: string[] = [];
  for (const o of c.offers.slice()) {
    const a = analyzeTrade(c, o.fromTeam, o.give, o.get);
    const yes = a.legal && a.getValue >= a.giveValue;
    const deal = `${names(a.getLines.map((l) => l.label)) || "nothing"} from ${c.teams[o.fromTeam].city} for ${names(a.giveLines.map((l) => l.label)) || "nothing"}`;
    answerOffer(c, o.id, yes);
    out.push(yes ? `Accepted ${deal}.` : `Declined ${deal}: ${a.legal ? `worth ${Math.round(a.getValue)} against ${Math.round(a.giveValue)}` : "it breaks the roster or cap rules"}.`);
  }
  return out;
};

/** How many of each position start, for finding the weakest spot. */
const FIRST: Array<[Pos, number]> = [["QB", 1], ["RB", 1], ["WR", 3], ["TE", 1], ["OT", 2], ["OG", 2], ["C", 1], ["DE", 2], ["DT", 2], ["OLB", 2], ["MLB", 1], ["CB", 2], ["FS", 1], ["SS", 1]];
const weakStarter = (c: Career, pos: Pos) => mineOf(c).filter((p) => p.pos === pos).sort(byOvr)[(FIRST.find(([x]) => x === pos)?.[1] ?? 1) - 1];

/** Once every third week, and when free agency opens, look for one starter who is clearly better than the one they have. First-round picks stay. */
const trades: Work = (c) => {
  if (!tradeWindowOpen(c) || !(c.phase === "fa" || (c.phase === "regular" && c.week % 3 === 0)) || state(c).sought === weekKey(c)) return [];
  state(c).sought = weekKey(c);
  const picks = pickAssets(c, c.userTeam).filter((x) => x.pick.round > 1).sort((a, b) => a.value - b.value);
  const weak = FIRST.map(([pos]) => ({ pos, p: weakStarter(c, pos) })).filter((x) => x.p && !playerUnavailable(x.p, c.userTeam)).sort((a, b) => ovr(a.p) - ovr(b.p)).slice(0, 4);
  for (const { pos, p: mine } of weak) {
    const targets = Object.values(c.players).filter((p) => p.pos === pos && p.teamId !== null && p.teamId !== c.userTeam && !p.injury && p.age <= 29 && p.contract.years.length > (c.phase === "fa" ? 0 : 1) && ovr(p) >= ovr(mine) + 5 && !playerUnavailable(p, p.teamId));
    const back = playerTradeValue(mine);
    for (const p of targets.map((x) => ({ x, v: playerTradeValue(x) })).sort((a, b) => a.v / (ovr(a.x) - ovr(mine)) - b.v / (ovr(b.x) - ovr(mine)) || a.x.id - b.x.id).slice(0, 12).map((t) => t.x)) {
      const need = acceptThreshold(playerTradeValue(p)) * (c.rules?.tradeDifficulty ?? 1) - back;
      const one = picks.find((x) => x.value >= need);
      const pair = one ? undefined : picks.flatMap((a, i) => picks.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => a.value + b.value >= need).sort((a, b) => a[0].value + a[1].value - b[0].value - b[1].value)[0];
      const give = { players: [mine.id], picks: one ? [one.key] : pair ? pair.map((x) => x.key) : [] };
      if (!give.picks.length || (one ? one.value : pair![0].value + pair![1].value) > Math.max(need * 1.4, need + 25)) continue;
      const label = names((one ? [one] : pair!).map((x) => x.label));
      const team = c.teams[p.teamId!].city;
      if (proposeTrade(c, p.teamId!, give, { players: [p.id], picks: [] }).ok) return [`Traded ${who(mine)} (${ovr(mine)}) and ${label} to ${team} for ${who(p)} (${ovr(p)}).`];
    }
  }
  return [];
};

const draft: Work = (c, stage) => {
  if (c.phase !== "draft" || stage === "arrive") return [];
  const take = (id: number) => { const pk = currentPick(c)!, p = c.players[id]; draftPlayer(c, id); return `Round ${pk.round}, pick ${pk.overall}: ${who(p)}, ${p.college}.`; };
  if (stage === "ask") {
    const id = currentPick(c)?.owner === c.userTeam ? aiPick(c, c.userTeam) : null;
    return id === null ? [] : [take(id)];
  }
  for (let pk = currentPick(c); pk; pk = currentPick(c)) {
    const id = aiPick(c, pk.owner);
    if (id === null) break;
    draftPlayer(c, id);
  }
  return c.picks.filter((p) => p.owner === c.userTeam && p.year === c.year && p.playerId !== undefined && c.players[p.playerId]).sort((a, b) => a.overall! - b.overall!).map((p) => `Round ${p.round}, pick ${p.overall}: ${who(c.players[p.playerId!])}.`);
};

/** Within the cap, within the limits, and a healthy body at every position. */
const roster: Work = (c) => {
  const out: string[] = [];
  if (c.phase === "resign") return out;
  const release = (p: Player) => { const dead = guaranteed(p); const line = `${who(p)}${dead >= 0.05 ? ` (${money(dead)} dead money)` : ""}`; cutPlayer(c, p.id); return line; };
  if (c.phase === "cutdown") {
    const before = teamPlayers(c.userTeam, c.players, true).map((p) => ({ p, ps: p.ps, line: who(p) }));
    cutdown(c, c.userTeam);
    const gone = before.filter((x) => x.p.teamId === null), down = before.filter((x) => x.p.teamId !== null && x.p.ps && !x.ps), up = before.filter((x) => !x.p.ps && x.ps);
    if (gone.length) out.push(`Released ${names(gone.map((x) => x.line))}.`);
    if (down.length) out.push(`To the practice squad: ${names(down.map((x) => x.line))}.`);
    if (up.length) out.push(`Up from the practice squad: ${names(up.map((x) => x.line))}.`);
  }
  const over = capSpace(c, c.userTeam);
  if (over < 0) {
    const done: string[] = [];
    const short = () => capSpace(c, c.userTeam) < 3;
    for (const p of mineOf(c).filter((x) => x.contract.years.length > 1 && ovr(x) >= 72).sort((a, b) => capHit(b) - capHit(a) || a.id - b.id).slice(0, 4)) if (short() && restructure(c, p.id).startsWith("Restructured")) done.push(`restructured ${who(p)}`);
    for (let guard = 0; short() && guard < 15; guard++) {
      const p = mineOf(c).filter((x) => capHit(x) - guaranteed(x) >= 0.7 && ovr(x) < 85).sort((a, b) => ovr(a) / (capHit(a) - guaranteed(a)) - ovr(b) / (capHit(b) - guaranteed(b)) || a.id - b.id)[0];
      if (!p) break;
      done.push(`released ${release(p)}`);
    }
    // Nobody left worth releasing: spread out what is left.
    for (let guard = 0; capSpace(c, c.userTeam) < 0 && guard < 40; guard++) {
      const p = mineOf(c).filter((x) => x.contract.years.length > 1).sort((a, b) => capHit(b) - capHit(a) || a.id - b.id).find((x) => restructure(c, x.id).startsWith("Restructured"));
      if (!p) break;
      done.push(`restructured ${who(p)}`);
    }
    if (done.length) out.push(`You were ${money(-over)} over the cap, so they ${names(done)}.`);
  }
  if (!inSeason(c)) return out;
  const cut: string[] = [];
  while (rosterCounts(c, c.userTeam).active > rosterLimit(c)) { const p = spare(c); if (!p) break; cut.push(release(p)); }
  for (const p of teamPlayers(c.userTeam, c.players, true).filter((x) => x.ps && !x.injury?.ir).sort(byOvr).slice(PS_MAX)) cut.push(release(p));
  if (cut.length) out.push(`Released ${names(cut)} to meet the roster limit.`);
  for (const pos of holes(c)) {
    const p = teamPlayers(c.userTeam, c.players, true).filter((x) => x.ps && x.pos === pos && !x.injury).sort(byOvr)[0];
    if (p && capSpace(c, c.userTeam) >= Math.max(0.9, askingSalary(c, p) * 0.6) && (promotePs(c, p.id), !p.ps)) out.push(`Promoted ${who(p)} (${ovr(p)}) from the practice squad.`);
  }
  return out;
};

const freeagency: Work = (c) => {
  const out = answer(c, ["undrafted"]);
  const sign = (p: Player, years: number, salary: number, guarantee: number) => {
    if (refusesTeam(c, p.id) || salary > capSpace(c, c.userTeam) || !signPlayer(c, p.id, c.userTeam, { years, salary, guarantee, incentives: 0 }, true).ok) return false;
    out.push(`Signed ${who(p)} (${ovr(p)}) for ${years} ${years === 1 ? "year" : "years"} at ${money(salary)}.`);
    return true;
  };
  if (c.phase === "camp") for (const p of undraftedWindow(c).filter((x) => x.pot >= 66).sort((a, b) => b.pot - a.pot || a.id - b.id).slice(0, 8)) {
    if (rosterCounts(c, c.userTeam).ps >= PS_MAX) break;
    if (signUndrafted(c, p.id).ok) out.push(`Signed undrafted ${who(p)} (${ovr(p)}) to the practice squad.`);
  }
  if (c.phase === "fa") {
    const reserve = rookieCost(c) + 2;
    for (const p of freeAgents(c).filter((x) => x.age <= 33).sort(byOvr)) {
      const mine = mineOf(c);
      if (mine.length >= rosterLimit(c) + 8) break;
      const n = ROSTER_TEMPLATE.find(([pos]) => pos === p.pos)?.[1] ?? 0;
      const first = weakStarter(c, p.pos);
      const starts = ovr(p) >= 68 && (!first || ovr(p) >= ovr(first) + 4);
      const ask = askingSalary(c, p);
      if (!starts && (mine.filter((x) => x.pos === p.pos).length >= n || ask > 2)) continue;
      if (ask <= capSpace(c, c.userTeam) - reserve) sign(p, askingYears(p), ask, 0.4);
    }
  }
  if (c.phase === "camp" || c.phase === "cutdown" || inSeason(c)) {
    const pool = freeAgents(c).filter((p) => !p.injury).sort(byOvr);
    for (const pos of holes(c)) {
      const p = pool.find((x) => x.pos === pos && x.teamId === null && !refusesTeam(c, x.id));
      if (!p || capSpace(c, c.userTeam) < 1.2) continue;
      // A full roster needs a place first, and only whoever does the cuts may make one.
      if (inSeason(c) && mineOf(c).length >= rosterLimit(c)) {
        const x = spare(c);
        if (autoOf(c).roster === "me" || !x || x.pos === pos) continue;
        out.push(`Released ${who(x)} to make room.`);
        cutPlayer(c, x.id);
      }
      sign(p, 1, Math.min(1.2, askingSalary(c, p)), 0);
    }
  }
  return out;
};

const injuries: Work = (c) => {
  const out = answer(c, ["injury", "wear"]);
  if (!inSeason(c)) return out;
  for (const p of mineOf(c)) {
    if (!p.injury || p.injury.ir || p.injury.weeks < 4 || p.injury.name === "Holdout") continue;
    toggleIR(c, p.id);
    out.push(`Placed ${who(p)} on injured reserve, out ${p.injury.weeks} weeks.`);
  }
  return out;
};

const upgrades: Work = (c) => {
  const out: string[] = [];
  let spent = 0;
  for (const p of teamPlayers(c.userTeam, c.players, true)) {
    if (!p.growth || !growthOf(c, p).options.some((o) => !o.blocked)) continue;
    const had = p.growth, was = ovr(p);
    autoSpendGrowth(p);
    spent += had - (p.growth ?? 0);
    if (had > (p.growth ?? 0)) out.push(ovr(p) > was ? `${who(p)} ${was} to ${ovr(p)}` : who(p));
  }
  return spent ? [`Spent ${spent} ${spent === 1 ? "point" : "points"}: ${names(out)}.`] : [];
};

const practice: Work = (c) => {
  if (!inSeason(c)) return [];
  const out = answer(c, ["practice"]);
  // Something you or they decided about practice this week stands.
  if (out.length || weeklyDecisions(c).some((d) => d.resolved && (d.kind === "practice" || d.kind === "losses"))) return out;
  const sore = mineOf(c).filter((p) => (p.wear ?? 0) >= 45).length >= 6;
  const focus = sore ? "Conditioning" : "Balanced";
  if (c.training.focus === focus && c.training.intensity === "Normal") return out;
  c.training = { focus, intensity: "Normal" };
  return [sore ? "Conditioning week: too many players are sore." : "Balanced focus at normal intensity."];
};

const plan: Work = (c) => {
  const g = inSeason(c) ? userGame(c) : null;
  if (!g || g.result) return [];
  const t = userTeam(c), foe = c.teams[g.home === c.userTeam ? g.away : g.home];
  const avg = (list: number[]) => list.reduce((s, x) => s + x, 0) / Math.max(1, list.length);
  const at = (...slots: DepthSlot[]) => slots.flatMap((s) => starters(t, s, c.players));
  const pass = avg([...at("QB"), ...at("QB"), ...at("WR")].map(ovr)), run = avg([...at("RB"), ...at("LT", "LG", "C", "RG", "RT")].map(ovr));
  const gap = teamRating(foe, c.players).ovr - teamRating(t, c.players).ovr;
  const five = (n: number, lo: number, hi: number) => Math.round(clamp(n, lo, hi) / 5) * 5;
  const next = { passRatio: five(57 + (pass - run) * 0.6, 45, 65), aggression: five(45 + gap * 1.5, 30, 65), blitz: five(35 + (teamTendencies(c, foe.id).passRate - 0.57) * 100, 20, 50), tempo: five(50 - gap, 35, 65), twoPoint: "Situational" as const };
  const label = { passRatio: "Pass ratio", aggression: "Fourth down", blitz: "Blitz", tempo: "Tempo" };
  const out = (Object.keys(label) as Array<keyof typeof label>).filter((k) => t.plan[k] !== next[k]).map((k) => `${label[k]} ${t.plan[k]} to ${next[k]}`);
  if (t.plan.twoPoint !== next.twoPoint) out.push("Two-point tries by the chart");
  if (!out.length) return [];
  t.plan = next;
  return [`For the ${foe.name}: ${names(out)}.`];
};

const press: Work = (c) => {
  const out = answer(c, ["demand", "losses", "captain", "young"]);
  if (c.pressPending) {
    const s = PRESS_CHOICES[0];
    pressConference(c, s.id);
    out.push(`Credited the players to the press. Morale +${s.morale}.`);
  }
  return out;
};

const scouting: Work = (c) => {
  // The combine gives everyone a first look for free, so trips wait until it is over.
  if (c.phase === "resign" || c.phase === "combine" || c.scoutPoints < SCOUT_COST) return [];
  const needs = teamNeeds(c, c.userTeam);
  const seen: string[] = [];
  for (const pr of c.prospects.slice().sort((a, b) => a.rank - b.rank - (needs.includes(POS_GROUP[c.players[a.playerId].pos]) ? 12 : 0) + (needs.includes(POS_GROUP[c.players[b.playerId].pos]) ? 12 : 0))) {
    if (c.scoutPoints < SCOUT_COST) break;
    if (pr.scouted >= 3) continue;
    while (scout(c, pr.playerId));
    seen.push(who(c.players[pr.playerId]));
  }
  return seen.length ? [`Scouted ${names(seen)}.`] : [];
};

const depth: Work = (c) => {
  if (!inSeason(c)) return [];
  const out = answer(c, ["snaps"]);
  const t = userTeam(c), was = t.depth;
  autoDepth(t, c.players);
  // Someone who was given the week off stays a backup.
  const resting = weeklyDecisions(c).filter((d) => d.kind === "wear" && d.resolved === "rest").map((d) => d.playerId!);
  const slots = Object.keys(SLOT_STARTERS) as DepthSlot[];
  for (const s of slots) for (const id of resting) {
    const list = t.depth[s] ?? [], a = list.indexOf(id), n = SLOT_STARTERS[s];
    if (a >= 0 && a < n && list.length > n) [list[a], list[n]] = [list[n], list[a]];
  }
  const moved: string[] = [];
  let backups = false;
  for (const s of slots) {
    const n = SLOT_STARTERS[s], now = t.depth[s] ?? [], old = was[s] ?? [];
    const fresh = now.slice(0, n).filter((id) => !old.slice(0, n).includes(id));
    if (fresh.length) moved.push(`${s} ${names(fresh.map((id) => fullName(c.players[id])))}`);
    else if (now.join() !== old.join()) backups = true;
  }
  if (moved.length) out.push(`New starters: ${names(moved)}.`);
  else if (backups) out.push("Reordered the backups.");
  return out;
};

const WORK: Record<ClubJob, Work> = { staff, schemes, contracts, offers, trades, draft, roster, freeagency, injuries, upgrades, practice, plan, press, scouting, depth };

// ---------------------------------------------------------------------------
// Running them

export const JOB_LABEL: Record<AutoJob, string> = {
  depth: "Depth chart", injuries: "Injuries", upgrades: "Upgrades", practice: "Practice", plan: "Game plan", schemes: "Schemes", press: "Press and locker room",
  contracts: "Contracts", roster: "Cuts and roster", freeagency: "Free agency", offers: "Trade offers", trades: "Seeking trades", scouting: "Scouting", draft: "Draft picks", staff: "Staff hiring",
  offense: "Offensive plays", defense: "Defensive plays", fourth: "Fourth downs", tries: "After touchdowns", kickoffs: "Late kickoffs", timeouts: "Timeouts", challenges: "Challenges", halftime: "Halftime changes",
};
export const STAFF_FROM = "Your staff";

export interface StaffReport { job: ClubJob; lines: string[] }

/** Does every job the computer owns. Safe to run again: finished work is not repeated. */
export function runStaff(c: Career, stage: "arrive" | "leave"): StaffReport[] {
  const a = autoOf(c);
  const own = CLUB_JOBS.filter((j) => a[j] === "computer");
  if (!own.length || isFired(c)) return [];
  return own.map((job) => ({ job, lines: WORK[job](c, stage) })).filter((r) => r.lines.length);
}

function tell(c: Career, list: StaffReport[]) {
  if (!list.length) return;
  const body = CLUB_JOBS.filter((j) => list.some((r) => r.job === j)).map((j) => `${JOB_LABEL[j]}: ${list.filter((r) => r.job === j).flatMap((r) => r.lines).join(" ")}`);
  inbox(c, "news", STAFF_FROM, "What your staff did", body.join("\n"));
}

/** Before a game, or whenever you ask: the staff catch up on their jobs and report. Returns how many had work. */
export function settle(c: Career): number {
  const r = runStaff(c, "leave");
  tell(c, r);
  return r.length;
}

/** Moves the career on with the staff doing their jobs on both sides of the step. With every job yours it is exactly `advance`. */
export function autoAdvance(c: Career): string {
  const before = runStaff(c, "leave");
  const message = advance(c);
  tell(c, [...before, ...runStaff(c, "arrive")]);
  const waiting = proposals(c).length;
  return waiting ? `${message}. ${waiting} staff ${waiting === 1 ? "plan" : "plans"} to approve.`.replace(/([.!]) ?\./, "$1") : message;
}

/** A copy the staff can plan on. Results, stats and history are only read, so they are shared. */
function draftCopy(c: Career): Career {
  const { living, offers: o, inbox: mail, picks, prospects, coachPool, negotiations, training, deadCap, auto } = c;
  const players: Career["players"] = {};
  for (const id in c.players) {
    const p = c.players[id];
    players[id] = { ...p, attrs: { ...p.attrs }, contract: { ...p.contract, years: p.contract.years.map((y) => ({ ...y })) }, injury: p.injury && { ...p.injury } };
  }
  return {
    ...c, ...structuredClone({ living, offers: o, inbox: mail, picks, prospects, coachPool, negotiations, training, deadCap, auto }), players, log: c.log.slice(),
    teams: c.teams.map((t) => ({ ...t, plan: { ...t.plan }, staff: { ...t.staff }, depth: Object.fromEntries(Object.entries(t.depth).map(([k, v]) => [k, v.slice()])) })),
  };
}

/** What the staff want to do in the jobs where you have the last word. Changes nothing. */
export function proposals(c: Career): StaffReport[] {
  const a = autoOf(c);
  const skip = c.auto?.skip?.key === weekKey(c) ? c.auto.skip.jobs : [];
  const open = CLUB_JOBS.filter((j) => a[j] === "ask" && !skip.includes(j));
  if (!open.length || isFired(c)) return [];
  return open.map((job) => ({ job, lines: WORK[job](draftCopy(c), "ask") })).filter((r) => r.lines.length);
}
export const approve = (c: Career, job: ClubJob): string[] => WORK[job](c, "ask");
export function decline(c: Career, job: ClubJob) {
  const s = state(c), key = weekKey(c);
  s.skip = { key, jobs: [...(s.skip?.key === key ? s.skip.jobs : []), job] };
}

/** Which job a card on the Week screen belongs to. */
const CARD_JOB: Record<string, ClubJob> = { press: "press", practice: "practice", trade: "offers", contract: "contracts", injury: "injuries", growth: "upgrades" };
const ASK_JOB: Record<DecisionKind, ClubJob> = { holdout: "contracts", contract: "contracts", demand: "press", losses: "press", captain: "press", young: "press", snaps: "depth", wear: "injuries", injury: "injuries", practice: "practice", undrafted: "freeagency" };
/** True when the computer will deal with a card, so it does not need you. */
export function staffOwns(c: Career, card: { kind: string; decision?: { kind: DecisionKind } }): boolean {
  const job = card.decision ? ASK_JOB[card.decision.kind] : CARD_JOB[card.kind];
  return !!job && autoOf(c)[job] === "computer";
}

// ---------------------------------------------------------------------------
// Halftime: the same five settings the halftime screen offers, chosen from how the first half went.

export const HALFTIME_LABELS = { passRatio: "Pass ratio", aggression: "4th-down aggression", blitz: "Blitz frequency", tempo: "Tempo" } as const;
export type HalftimePlan = Pick<GamePlan, keyof typeof HALFTIME_LABELS> & { coverage: Coverage };
export const halftimePlan = (t: Team): HalftimePlan => ({ passRatio: t.plan.passRatio, aggression: t.plan.aggression, blitz: t.plan.blitz, tempo: t.plan.tempo, coverage: t.coverage });
/** What differs, in the words the second-half card uses. */
export const halftimeChanges = (was: HalftimePlan, t: Team): string[] => [
  ...(Object.keys(HALFTIME_LABELS) as Array<keyof typeof HALFTIME_LABELS>).filter((k) => t.plan[k] !== was[k]).map((k) => `${HALFTIME_LABELS[k]} ${was[k]} → ${t.plan[k]}`),
  ...(t.coverage !== was.coverage ? [`Coverage ${was.coverage} → ${t.coverage}`] : []),
];

/** Adjusts this game's copy of the club (never the saved plan) and returns what changed. */
export function computerHalftime(g: GameState, side: 0 | 1): string[] {
  const t = side === 0 ? g.home : g.away;
  const was = halftimePlan(t);
  const half = (teamId: number) => {
    const s = { rAtt: 0, rYds: 0, pAtt: 0, pCmp: 0, pYds: 0, pInt: 0, sacked: 0 };
    for (const [id, line] of Object.entries(g.stats)) if (g.players[Number(id)]?.teamId === teamId) for (const k of Object.keys(s) as Array<keyof typeof s>) s[k] += line[k];
    const drops = s.pAtt + s.sacked;
    return { ...s, drops, carry: s.rAtt >= 6 ? s.rYds / s.rAtt : null, pass: drops >= 8 ? s.pYds / drops : null };
  };
  const us = half(t.id);
  const them = half((side === 0 ? g.away : g.home).id);
  const lead = g.score[side] - g.score[1 - side];
  let { passRatio, aggression, blitz, tempo } = t.plan;

  // The scoreboard: chase it when behind, sit on it when ahead.
  if (lead <= -10) { passRatio += 10; tempo += 12; aggression += 12; }
  else if (lead <= -4) { tempo += 6; aggression += 5; }
  else if (lead >= 10) { passRatio -= 8; tempo -= 12; aggression -= 8; }
  // Our offense: lean on whatever is working.
  if (us.carry !== null && us.carry >= 4.8 && (us.pass ?? 0) < 7) passRatio -= 8;
  else if (us.pass !== null && us.pass >= 7 && (us.carry ?? 4) < 3.8) passRatio += 8;
  if (us.pInt >= 2) passRatio -= 6;
  // Their offense: cover what is hurting, rush a passer who has had all day.
  if (them.pass !== null && them.pass >= 8) { t.coverage = "Cover 2"; blitz -= 10; }
  else if (them.carry !== null && them.carry >= 5) t.coverage = "Cover 3";
  else if (them.drops >= 10 && them.pCmp / them.pAtt >= 0.7) t.coverage = "Cover 1";
  if (them.drops >= 10 && them.sacked === 0 && (them.pass ?? 0) < 8) blitz += 12;

  Object.assign(t.plan, { passRatio: clamp(passRatio, 0, 100), aggression: clamp(aggression, 0, 100), blitz: clamp(blitz, 0, 100), tempo: clamp(tempo, 0, 100) });
  return halftimeChanges(was, t);
}
