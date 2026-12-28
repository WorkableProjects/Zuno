/**
 * The career: season calendar, weekly sims, injuries, cap and contracts, free agency, trades, the offseason,
 * development, awards and history. All state lives in one Career object that is saved as JSON.
 */
import { fateOf } from "./gmFate";
import { bossOf, bowlOf, championsOf } from "./gmWords";
import { fillSchool } from "./ladder/recruit";
import { goalsAt, ladderSeasonEnd, ladderWeek, nextCollegeRound, schoolFinish, schoolSummer, startCollegePost, SUMMER, turnLadder } from "./ladder/season";
import { assign } from "./gmSpecialists";
import { SPECIAL_JOBS } from "./gmTypes";
import { mindsForSeason } from "./gmStories";
import { bothHalftimes } from "./gmHalftime";
import { aiPick, assignOverall, currentPick, draftPlayer, generateDraftClass, makePicks, pickKey, SCOUT_POINTS_PER_SEASON } from "./gmDraft";
import { finishGame, simulateGame, type GameState } from "./gmEngine";
import { addNews, addWear, endHoldout, ensureLiving, livingAfterResult, livingCamp, livingDraftDay, livingMoved, livingNewSeason, livingSeasonEnd, livingUndrafted, livingWeekEnd } from "./gmLiving";
import {
  autoDepth, buildSchedule, computeStandings, DEFAULT_TEAMS, divisionOrder, generateLeague, makeCoach, pct, playoffSeeds, rankTeams, recordText, teamPlayers, teamRating, type TeamSeed,
} from "./gmLeague";
import { abilityPremium, addStats, assignNumber, capHit, emptyStats, fullName, generatePlayer, makeContract, marketValue, ovr, passerRating, POS_GROUP, PS_TEMPLATE, ROSTER_TEMPLATE } from "./gmPlayers";
import { buildRecap, goalMet as metGoal } from "./gmRecap";
import { closeCamp } from "./gmCamp";
import { closeSeason, closeWeek, healChance, trainingLift } from "./gmOwner";
import { refusesTeam } from "./gmNegotiate";
import { clamp, gauss, hashSeed, pick, randInt, rngFor } from "./gmRandom";
import type {
  AttrKey, Attrs, Career, InjurySeverity, Coach, DraftPick, GameResult, InboxItem, Phase, Player, Pos, ScheduledGame, StaffRole, StatLine, Team, TradeOffer,
} from "./gmTypes";
import { validateRules } from "./gmRules";

export const START_YEAR = 2026;
export const ROSTER_MAX = 53;
export const PS_MAX = 16;
export const BASE_CAP = 255;
export const TRADE_DEADLINE_WEEK = 9;

export const PHASE_LABEL: Record<Phase, string> = {
  preseason: "Preseason", regular: "Regular season", playoffs: "Playoffs", resign: "Re-sign players", combine: "Scouting combine",
  fa: "Free agency", draft: "Draft", camp: "Training camp", cutdown: "Cutdown to 53",
};
export const OFFSEASON: Phase[] = ["resign", "combine", "fa", "draft", "camp", "cutdown"];
const SCHOOL_LABEL: Partial<Record<Phase, string>> = { resign: "Season review", fa: "Transfers", draft: "Signing day", camp: "Summer camp" };
/** What a stage of the year is called where you work: a school has no draft, no free agency and no cuts. */
export const phaseName = (c: Pick<Career, "level">, p: Phase): string => (c.level ? SCHOOL_LABEL[p] : undefined) ?? PHASE_LABEL[p];
/** The stages of the summer, in order. */
export const summerOf = (c: Pick<Career, "level">): Phase[] => (c.level ? SUMMER[c.level] : OFFSEASON);

export function newCareer(o: { seed: number; teamId: number; coachName: string; slot: number; teams?: TeamSeed[]; rules?: import("./gmRules").GameRules; /** A league that is already built: NFL mode. */ league?: import("./gmLeague").LeagueBuild; /** The season it begins in, when that is not the first one. */ year?: number; ladder?: Career["ladder"] }): Career {
  const L = o.league ?? generateLeague(o.seed, o.teams ?? DEFAULT_TEAMS);
  const rules = validateRules(o.rules), year = o.year ?? START_YEAR;
  const c: Career = {
    version: 1,
    ...(L.teams[0].nfl ? { mode: "nfl" as const } : {}),
    seed: o.seed,
    slot: o.slot,
    coachName: o.coachName.trim() || "Coach",
    userTeam: o.teamId,
    year,
    phase: "regular",
    week: 1,
    cap: rules.salaryCapAmount,
    teams: L.teams,
    players: L.players,
    nextId: L.nextId,
    schedule: buildSchedule(L.teams, year, o.seed, undefined, rules.seasonLength),
    seasonStats: {},
    picks: [],
    prospects: [],
    scoutPoints: SCOUT_POINTS_PER_SEASON,
    inbox: [],
    offers: [],
    coachPool: [],
    history: [],
    hallOfFame: [],
    records: {},
    trophies: [],
    jobSecurity: 60,
    goal: "",
    training: { focus: "Balanced", intensity: "Normal" },
    deadCap: {},
    pressPending: false,
    log: [],
    updatedAt: Date.now(),
    rules,
    ...(o.ladder ? { ladder: o.ladder } : {}),
  };
  ensureLiving(c);
  mindsForSeason(c);
  // Free-agent pool.
  const r = rngFor(o.seed, "fa0");
  for (let i = 0; i < 70; i++) {
    const pos = pick(r, ROSTER_TEMPLATE)[0];
    const p = generatePlayer(r, { pos, quality: gauss(r, 58, 6), id: c.nextId++, teamId: null, age: randInt(r, 25, 34) });
    p.contract = { years: [] };
    c.players[p.id] = p;
  }
  // Fit every team under the cap.
  for (const t of c.teams) fitUnderCap(c, t.id);
  // This year's picks too: the first draft is held in the first offseason.
  for (let y = 0; y < 3; y++) makePicks(c, c.year + y);
  generateDraftClass(c, c.year + 1);
  c.coachPool = coachPool(c);
  c.goal = seasonGoal(c);
  inbox(c, "owner", "The owner", `Welcome to ${teamName(c, c.userTeam)}`, `Your goal for ${c.year}: ${c.goal}. Keep the owner happy and the job is yours.`);
  return c;
}

export const userTeam = (c: Career): Team => c.teams[c.userTeam];
export const teamName = (c: Career, id: number) => `${c.teams[id].city} ${c.teams[id].name}`;
export const isProspect = (c: Career, id: number) => c.prospects.some((p) => p.playerId === id);

export function freeAgents(c: Career): Player[] {
  const prospects = new Set(c.prospects.map((p) => p.playerId));
  return Object.values(c.players).filter((p) => p.teamId === null && !p.retired && !prospects.has(p.id));
}

export function inbox(c: Career, kind: InboxItem["kind"], from: string, subject: string, body: string, tradeId?: number) {
  c.inbox.unshift({ id: c.nextId++, week: weekLabel(c), from, subject, body, read: false, kind, tradeId });
  if (c.inbox.length > 80) c.inbox.length = 80;
}

export function weekLabel(c: Career): string {
  if (c.phase === "regular") return `${c.year} Week ${c.week}`;
  if (c.phase === "playoffs" && c.level) return `${c.year} ${[c.level === "college" ? "Championship week" : "First round", c.level === "college" ? "Bowls and quarterfinals" : "Quarterfinals", "Semifinals", bowlOf(c)][c.week - 19] ?? "Playoffs"}`;
  if (c.phase === "playoffs") return `${c.year} ${["Wild Card", "Divisional", "Conference", bowlOf(c)][c.week - 19] ?? "Playoffs"}`;
  return `${c.year} ${phaseName(c, c.phase)}`;
}

function coachPool(c: Career): Coach[] {
  const r = rngFor(c.seed, "coaches", c.year);
  const roles: StaffRole[] = ["OC", "DC", "ST", "QB", "RB", "WR", "OL", "DL", "LB", "DB"];
  return Array.from({ length: 18 }, (_, i) => makeCoach(r, 500000 + c.year * 100 + i, roles[i % roles.length], 64));
}

function seasonGoal(c: Career): string {
  const ratings = c.teams.map((t) => ({ id: t.id, r: teamRating(t, c.players).ovr })).sort((a, b) => b.r - a.r);
  const rank = ratings.findIndex((x) => x.id === c.userTeam);
  if (c.level) return goalsAt(c)[rank < 3 ? 0 : rank < 9 ? 1 : rank < 21 ? 2 : 3];
  return rank < 6 ? `Win the ${bowlOf(c)}` : rank < 14 ? "Make the playoffs" : rank < 24 ? "Finish .500 or better" : "Show progress: win 6 games";
}

export const setGoal = (c: Career) => { c.goal = seasonGoal(c); };

// ---------------------------------------------------------------------------
// Cap

export function deadMoney(c: Career, teamId: number, offset = 0): number {
  return c.deadCap[teamId]?.[offset] ?? 0;
}

export function payroll(c: Career, teamId: number): number {
  let s = 0;
  for (const p of teamPlayers(teamId, c.players, true)) s += p.ps ? Math.min(capHit(p), 0.25) : capHit(p);
  return Math.round((s + deadMoney(c, teamId)) * 10) / 10;
}

export const capSpace = (c: Career, teamId: number) => {
  if (c.rules?.salaryCap === false) return 10000;
  if (teamId === c.userTeam && c.god?.noCap) return 10000;
  const relief = c.god?.relief?.[teamId] ?? 0;
  return Math.round((c.cap + relief - payroll(c, teamId)) * 10) / 10;
};
/** The last week on this season's schedule. A new season length starts with the next schedule. */
export const lastWeek = (c: Career) => c.schedule.reduce((w, g) => (g.round || g.special ? w : Math.max(w, g.week)), 0) || 18;
export const rosterLimit = (c: Career) => c.rules?.rosterSize ?? ROSTER_MAX;

function addDead(c: Career, teamId: number, offset: number, amount: number) {
  const arr = (c.deadCap[teamId] ??= [0, 0]);
  while (arr.length <= offset) arr.push(0);
  arr[offset] = Math.round((arr[offset] + amount) * 10) / 10;
}

/** Releases a player. Guaranteed money becomes dead cap now, or split over two years with a post-June 1 designation. */
export function cutPlayer(c: Career, playerId: number, postJune1 = false): string {
  const p = c.players[playerId];
  if (p.teamId === null) return "";
  const guar = p.contract.years.reduce((s, y) => s + y.guar, 0);
  if (postJune1 && p.contract.years.length > 1) {
    addDead(c, p.teamId, 0, p.contract.years[0].guar);
    addDead(c, p.teamId, 1, guar - p.contract.years[0].guar);
  } else addDead(c, p.teamId, 0, guar);
  const team = p.teamId;
  p.teamId = null;
  p.ps = false;
  p.contract = { years: [] };
  removeFromDepth(c.teams[team], playerId);
  livingMoved(c, p, team);
  return `Released ${fullName(p)}. Dead money: $${guar.toFixed(1)}M.`;
}

export function removeFromDepth(t: Team, playerId: number) {
  for (const k in t.depth) {
    const key = k as keyof Team["depth"];
    t.depth[key] = (t.depth[key] ?? []).filter((id) => id !== playerId);
  }
  for (const j of SPECIAL_JOBS) if (t.specialists?.[j] === playerId) assign(t, j, null);
}

/** Converts half of this year's cap hit into a bonus spread over the remaining years. */
export function restructure(c: Career, playerId: number): string {
  const p = c.players[playerId];
  const yrs = p.contract.years;
  if (yrs.length < 2) return "Only multi-year contracts can be restructured.";
  const move = Math.round(Math.max(0, yrs[0].cap - 1.2) * 0.5 * 10) / 10;
  if (move < 0.5) return "There isn't enough salary to restructure.";
  const per = move / yrs.length;
  yrs[0].cap = Math.round((yrs[0].cap - move + per) * 10) / 10;
  for (let i = 1; i < yrs.length; i++) yrs[i].cap = Math.round((yrs[i].cap + per) * 10) / 10;
  for (const y of yrs) y.guar = Math.max(y.guar, Math.round(per * 10) / 10);
  return `Restructured ${fullName(p)}: $${(move - per).toFixed(1)}M of space this year.`;
}

/** Cap room another club can make this year by moving salary into later years, and the men it would ask. */
const reworks = (c: Career, teamId: number) => teamPlayers(teamId, c.players).map((p) => { const y = p.contract.years, move = y.length < 2 ? 0 : Math.max(0, y[0].cap - 1.2) * 0.5; return { p, room: move < 0.5 ? 0 : Math.floor((move - move / y.length) * 10 - 1) / 10 }; }).filter((x) => x.room > 0).sort((a, b) => b.room - a.room || a.p.id - b.p.id);
export const roomToMake = (c: Career, teamId: number): number => reworks(c, teamId).reduce((n, x) => n + x.room, 0);
/** The computer's clubs rework contracts to get under the cap after a deal. */
export function makeRoom(c: Career, teamId: number, to = 0) { for (const { p } of reworks(c, teamId)) { if (capSpace(c, teamId) >= to) return; restructure(c, p.id); } }

export function tagValue(c: Career, pos: Pos): number {
  const hits = Object.values(c.players).filter((p) => p.pos === pos && p.teamId !== null).map(capHit).sort((a, b) => b - a).slice(0, 5);
  return Math.round(Math.max(3, hits.reduce((s, x) => s + x, 0) / Math.max(1, hits.length)) * 10) / 10;
}

export function franchiseTag(c: Career, playerId: number): string {
  const p = c.players[playerId];
  if (c.phase !== "resign") return "The franchise tag can only be used while re-signing players.";
  if (p.contract.years.length !== 1) return "Only players with an expiring contract can be tagged.";
  if (teamPlayers(p.teamId!, c.players).some((x) => x.contract.tagged)) return "You have already used the tag this year.";
  const v = tagValue(c, p.pos);
  p.contract = { years: [{ cap: p.contract.years[0].cap, guar: p.contract.years[0].guar }, { cap: v, guar: v }], tagged: true };
  return `${fullName(p)} is franchise-tagged for one year at $${v}M.`;
}

// ---------------------------------------------------------------------------
// Contract talks

export function askingSalary(c: Career, p: Player): number {
  const mood = p.teamId === c.userTeam ? (70 - p.morale) / 300 : 0;
  return Math.round(marketValue(p.pos, ovr(p), p.age) * (1 + mood) * abilityPremium(p) * 10) / 10;
}
export const askingYears = (p: Player) => (p.age >= 32 ? 1 : p.age >= 29 ? 2 : p.age >= 26 ? 4 : 5);

export interface Offer {
  years: number;
  salary: number;
  guarantee: number; // 0..1
  incentives: number; // $M per year of incentives (not counted against the cap here)
}

/** How a player feels about an offer, 0..1+. 1 or more means yes. */
export function offerInterest(c: Career, p: Player, teamId: number, o: Offer): number {
  const ask = askingSalary(c, p);
  const money = (o.salary + o.incentives * 0.4) / Math.max(0.5, ask);
  const st = computeStandings(c.teams, c.schedule);
  const s = st[teamId];
  const lastYear = c.history[c.history.length - 1]?.standings.find((x) => x.teamId === teamId);
  const contender = s && s.w + s.l > 3 ? pct(s.w, s.l, s.t) : lastYear ? pct(lastYear.w, lastYear.l, lastYear.t) : teamRating(c.teams[teamId], c.players).ovr / 100;
  const sameGroup = teamPlayers(teamId, c.players).filter((x) => x.pos === p.pos && x.id !== p.id);
  const role = sameGroup.filter((x) => ovr(x) > ovr(p)).length < 1 ? 1 : 0.4;
  const yearFit = 1 - Math.abs(o.years - askingYears(p)) * 0.04;
  const loyalty = p.teamId === teamId ? (p.morale - 50) / 400 : 0;
  return money * 0.72 + contender * 0.12 + role * 0.1 + o.guarantee * 0.12 + loyalty - 0.06 + (yearFit - 1);
}

export function signPlayer(c: Career, playerId: number, teamId: number, o: Offer, force = false): { ok: boolean; message: string } {
  const p = c.players[playerId];
  if (!force && teamId === c.userTeam && refusesTeam(c, playerId)) return { ok: false, message: `${fullName(p)} walked away from talks and will not negotiate with you until next season.` };
  const interest = offerInterest(c, p, teamId, o);
  if (!force && interest < 1) {
    const ask = askingSalary(c, p);
    return { ok: false, message: `${fullName(p)} turns it down. Agent: "We're looking for about $${ask}M a year over ${askingYears(p)} years."` };
  }
  const prevCap = p.teamId === teamId ? capHit(p) : 0;
  if (o.salary - prevCap > capSpace(c, teamId) + 0.01) return { ok: false, message: "Not enough cap space." };
  const resigning = p.teamId === teamId;
  if (!resigning && teamPlayers(teamId, c.players).length >= rosterLimit(c) + (OFFSEASON.includes(c.phase) && c.phase !== "cutdown" ? 37 : 0)) return { ok: false, message: "Your roster is full. Release someone first." };
  const contract = makeContract(o.salary, o.years, o.guarantee);
  if (resigning && p.contract.years.length) {
    // Extension: new years start after the current one.
    p.contract = { years: [p.contract.years[0], ...contract.years] };
  } else p.contract = contract;
  if (!resigning) {
    p.teamId = teamId;
    p.ps = false;
    const taken = new Set(teamPlayers(teamId, c.players, true).filter((x) => x.id !== p.id).map((x) => x.num));
    assignNumber(rngFor(c.seed, "num", p.id), p, taken);
    autoDepthIfAi(c, teamId);
  }
  p.morale = clamp(p.morale + 8, 0, 100);
  endHoldout(c, p);
  return { ok: true, message: `${fullName(p)} signs: ${o.years} yr, $${o.salary}M/yr.` };
}

function autoDepthIfAi(c: Career, teamId: number) {
  if (teamId !== c.userTeam) autoDepth(c.teams[teamId], c.players);
  else {
    // Put new arrivals at the bottom of their slots so the chart stays valid.
    const t = c.teams[teamId];
    const all = teamPlayers(teamId, c.players);
    const listed = new Set(Object.values(t.depth).flat());
    if (all.some((p) => !listed.has(p.id))) {
      const keep = JSON.stringify(t.depth);
      autoDepth(t, c.players);
      const old = JSON.parse(keep) as Team["depth"];
      for (const k in old) {
        const slot = k as keyof Team["depth"];
        const fresh = t.depth[slot] ?? [];
        const kept = (old[slot] ?? []).filter((id) => c.players[id]?.teamId === teamId);
        t.depth[slot] = [...kept, ...fresh.filter((id) => !kept.includes(id))];
      }
    }
  }
}

/** Cuts the cheapest-value veterans until a team is under the cap. */
function fitUnderCap(c: Career, teamId: number, room = 2) {
  let guard = 0;
  while (capSpace(c, teamId) < room && guard++ < 250) {
    const roster = teamPlayers(teamId, c.players).filter((p) => p.contract.years.length && capHit(p) > 1);
    const worst = roster.sort((a, b) => ovr(a) / Math.max(1, capHit(a)) - ovr(b) / Math.max(1, capHit(b)))[0];
    if (!worst) break;
    // Trim the contract instead of cutting at league start.
    worst.contract.years = worst.contract.years.map((y) => ({ cap: Math.round(y.cap * 0.6 * 10) / 10, guar: Math.round(y.guar * 0.6 * 10) / 10 }));
  }
}

// ---------------------------------------------------------------------------
// Trades

export function playerTradeValue(p: Player): number {
  const r = ovr(p);
  const ageF = p.age <= 25 ? 1.15 : p.age <= 28 ? 1 : p.age <= 30 ? 0.8 : p.age <= 32 ? 0.55 : 0.3;
  const posF = p.pos === "QB" ? 1.6 : ["K", "P", "LS"].includes(p.pos) ? 0.25 : ["DE", "OT", "WR", "CB"].includes(p.pos) ? 1.15 : 1;
  const base = Math.pow(Math.max(0, r - 50), 2.2) * 0.9;
  const surplus = (marketValue(p.pos, r, p.age) - capHit(p)) * 6;
  return Math.max(1, base * ageF * posF * abilityPremium(p) + surplus);
}

/** Classic value chart, roughly. */
export function pickValue(c: Career, p: DraftPick): number {
  const overall = p.overall ?? (p.round - 1) * 32 + 16;
  const v = 3000 * Math.exp(-0.072 * (overall - 1)) + 20;
  const future = p.year > c.year + (OFFSEASON.includes(c.phase) && c.phase !== "resign" && c.phase !== "combine" && c.phase !== "fa" && c.phase !== "draft" ? 1 : 0) ? 0.85 : 1;
  return (v / 6) * future;
}

export const findPick = (c: Career, key: string) => c.picks.find((p) => pickKey(p) === key && p.playerId === undefined);

export function tradeWindowOpen(c: Career): boolean {
  if (c.level) return false;
  if (c.phase === "regular") return c.week <= TRADE_DEADLINE_WEEK;
  if (c.phase === "playoffs") return false;
  return true;
}

export interface TradeEval {
  ok: boolean;
  giveValue: number;
  getValue: number;
  message: string;
}

/** The AI team's view: what it receives (user's give) against what it sends (user's get). */
export function evaluateTrade(c: Career, otherTeam: number, give: { players: number[]; picks: string[] }, get: { players: number[]; picks: string[] }): TradeEval {
  const value = (side: { players: number[]; picks: string[] }) =>
    side.players.reduce((s, id) => s + playerTradeValue(c.players[id]), 0) + side.picks.reduce((s, k) => s + (findPick(c, k) ? pickValue(c, findPick(c, k)!) : 0), 0);
  const giveValue = value(give);
  const getValue = value(get);
  if (!tradeWindowOpen(c)) return { ok: false, giveValue, getValue, message: "The trade deadline has passed." };
  if (!give.players.length && !give.picks.length) return { ok: false, giveValue, getValue, message: "Add something to give." };
  const inCap = give.players.reduce((s, id) => s + capHit(c.players[id]), 0);
  const outCap = get.players.reduce((s, id) => s + capHit(c.players[id]), 0);
  if (capSpace(c, otherTeam) - inCap + outCap < 0) return { ok: false, giveValue, getValue, message: `${c.teams[otherTeam].name} can't fit that under the cap.` };
  if (capSpace(c, c.userTeam) - outCap + inCap < 0) return { ok: false, giveValue, getValue, message: "You can't fit that under the cap." };
  const tradeDifficulty = c.rules?.tradeDifficulty ?? 1;
  const ok = giveValue >= getValue * (1.08 * tradeDifficulty) + 4 * tradeDifficulty;
  return { ok, giveValue, getValue, message: ok ? "They'll take it." : giveValue >= getValue * 0.9 ? "Close. They want a little more." : "Not interested." };
}

export function executeTrade(c: Career, otherTeam: number, give: { players: number[]; picks: string[] }, get: { players: number[]; picks: string[] }) {
  for (const id of give.players) { removeFromDepth(c.teams[c.userTeam], id); c.players[id].teamId = otherTeam; c.players[id].ps = false; }
  for (const id of get.players) { removeFromDepth(c.teams[otherTeam], id); c.players[id].teamId = c.userTeam; c.players[id].ps = false; }
  for (const k of give.picks) { const p = findPick(c, k); if (p) p.owner = otherTeam; }
  for (const k of get.picks) { const p = findPick(c, k); if (p) p.owner = c.userTeam; }
  for (const id of give.players) livingMoved(c, c.players[id], c.userTeam);
  for (const id of get.players) livingMoved(c, c.players[id], otherTeam);
  autoDepth(c.teams[otherTeam], c.players);
  autoDepthIfAi(c, c.userTeam);
  const names = (ids: number[]) => ids.map((id) => fullName(c.players[id]));
  addNews(c, `Trade with ${c.teams[otherTeam].abbr}`, `${[...names(give.players), ...give.picks].join(", ") || "Nothing"} out, ${[...names(get.players), ...get.picks].join(", ") || "nothing"} in.`, { kind: "trade", teamId: otherTeam, playerId: get.players[0] });
  inbox(c, "news", "League office", "Trade completed", `${userTeam(c).abbr} send ${[...names(give.players), ...give.picks].join(", ") || "nothing"} to ${c.teams[otherTeam].abbr} for ${[...names(get.players), ...get.picks].join(", ") || "nothing"}.`);
}

function maybeTradeOffer(c: Career) {
  if (!tradeWindowOpen(c) || c.offers.length >= 3) return;
  const r = rngFor(c.seed, "offer", c.year, c.week, c.phase);
  if (r() > 0.22) return;
  const mine = teamPlayers(c.userTeam, c.players).filter((p) => ovr(p) >= 70 && p.pos !== "QB");
  if (!mine.length) return;
  const target = pick(r, mine);
  const others = c.teams.filter((t) => t.id !== c.userTeam);
  const from = pick(r, others);
  const want = playerTradeValue(target);
  const theirPicks = c.picks.filter((p) => p.owner === from.id && p.playerId === undefined).sort((a, b) => pickValue(c, b) - pickValue(c, a));
  const theirPlayers = teamPlayers(from.id, c.players).filter((p) => p.pos !== target.pos && ovr(p) >= 62).sort(() => r() - 0.5);
  const get: TradeOffer["get"] = { players: [], picks: [] };
  let v = 0;
  for (const p of theirPlayers) {
    if (v >= want * 0.95) break;
    const pv = playerTradeValue(p);
    if (pv < want * 0.8) { get.players.push(p.id); v += pv; break; }
  }
  // A handful of picks that add up, not a bag of late ones: the biggest that still fits, three at most.
  for (const pk of theirPicks) {
    if (v >= want * 0.92 || get.picks.length >= 3) break;
    const pv = pickValue(c, pk);
    if (v + pv > want * 1.12) continue;
    get.picks.push(pickKey(pk));
    v += pv;
  }
  if (v < want * 0.85) return;
  const offer: TradeOffer = { id: c.nextId++, fromTeam: from.id, give: { players: [target.id], picks: [] }, get };
  c.offers.push(offer);
  inbox(c, "trade", `${from.city} GM`, `Trade offer for ${fullName(target)}`, `${from.city} want ${fullName(target)} (${target.pos}, ${ovr(target)}). Open Trades to see the full offer.`, offer.id);
}

export function respondToOffer(c: Career, offerId: number, accept: boolean): string {
  const o = c.offers.find((x) => x.id === offerId);
  if (!o) return "";
  c.offers = c.offers.filter((x) => x.id !== offerId);
  if (!accept) return "Offer declined.";
  const stillValid = o.give.players.every((id) => c.players[id].teamId === c.userTeam) && o.get.players.every((id) => c.players[id].teamId === o.fromTeam);
  if (!stillValid || !tradeWindowOpen(c)) return "That offer is no longer valid.";
  executeTrade(c, o.fromTeam, o.give, o.get);
  return "Trade accepted.";
}

// ---------------------------------------------------------------------------
// Injury severity and playing hurt

/** day: out about a game, weeks: a few weeks, season: out for the year (injured reserve territory). */
export const injurySeverity = (weeks: number): InjurySeverity => (weeks <= 1 ? "day" : weeks <= 6 ? "weeks" : "season");
export const SEVERITY_LABEL: Record<InjurySeverity, string> = { day: "Day-to-day", weeks: "Weeks", season: "Season" };
export const severityOf = (p: Player): InjurySeverity => p.injury?.severity ?? injurySeverity(p.injury?.weeks ?? 0);

/** The engine skips anyone with an injury record, so playing hurt is stored beside the player: attrs are lowered and the injury is hidden until it heals. */
export interface HurtState { name: string; weeks: number; severity: InjurySeverity; penalty: number; delta: Partial<Attrs> }
type HurtPlayer = Player & { hurt?: HurtState | null };
export const hurtOf = (p: Player): HurtState | null => (p as HurtPlayer).hurt ?? null;

export function hurtPenaltyFor(p: Player): number {
  const w = p.injury?.weeks ?? 0;
  return w <= 1 ? 3 : w <= 3 ? 4 : w <= 5 ? 5 : 6;
}

export function playThrough(c: Career, playerId: number): string {
  const p = c.players[playerId] as HurtPlayer | undefined;
  if (!p || !p.injury) return "He is not injured.";
  if (p.injury.name === "Holdout") return "He is holding out, not hurt. Settle his contract first.";
  if (p.injury.ir) return "A player on injured reserve cannot play through it.";
  const sev = severityOf(p);
  if (sev === "season") return `${fullName(p)} is out for the season. Playing through this would end his career.`;
  const penalty = hurtPenaltyFor(p);
  const delta: Partial<Attrs> = {};
  for (const k of Object.keys(p.attrs) as AttrKey[]) {
    const next = Math.max(1, p.attrs[k] - penalty);
    delta[k] = p.attrs[k] - next;
    p.attrs[k] = next;
  }
  p.hurt = { name: p.injury.name, weeks: p.injury.weeks, severity: sev, penalty, delta };
  p.injury = null;
  return `${fullName(p)} will play through the ${p.hurt.name.toLowerCase()} at -${penalty} to every rating. A hit could make it worse.`;
}

function clearHurt(p: Player) {
  const h = hurtOf(p);
  if (!h) return;
  for (const k in h.delta) p.attrs[k as AttrKey] = p.attrs[k as AttrKey] + (h.delta[k as AttrKey] ?? 0);
  (p as HurtPlayer).hurt = null;
}

export function setInjury(p: Player, name: string, weeks: number) {
  clearHurt(p);
  p.injury = { name, weeks, ir: false, severity: injurySeverity(weeks) };
}

// ---------------------------------------------------------------------------
// Weekly flow

export function gamesThisWeek(c: Career): ScheduledGame[] {
  return c.schedule.filter((g) => g.week === c.week);
}

export function userGame(c: Career): ScheduledGame | null {
  return gamesThisWeek(c).find((g) => g.home === c.userTeam || g.away === c.userTeam) ?? null;
}

const FOCUS_GROUPS: Record<string, string[]> = { Offense: ["QB", "RB", "WR", "OL"], Defense: ["DL", "LB", "DB"], Balanced: ["QB", "RB", "WR", "OL", "DL", "LB", "DB", "ST"], Rookies: [], Conditioning: [] };
/** How likely one of your players is to get better in this week's practice, 0 to 1. Someone at his ceiling still takes part and gains nothing. */
export function practiceChance(c: Career, p: Player): number {
  const { focus, intensity } = c.training;
  const inFocus = focus === "Rookies" ? p.yrs <= 1 : focus === "Conditioning" ? false : FOCUS_GROUPS[focus].includes(POS_GROUP[p.pos]);
  return inFocus ? 0.12 * trainingLift(c) * (intensity === "Hard" ? 1.6 : intensity === "Light" ? 0.5 : 1) * (0.5 + p.work / 100) * (focus === "Balanced" ? 0.6 : 1) : 0;
}

export const gameSeed = (c: Career, g: ScheduledGame) => hashSeed(c.seed, c.year, g.id);

/** Applies a finished game: stats, injuries, fatigue, morale. */
export function recordResult(c: Career, g: ScheduledGame, result: GameResult) {
  const userInvolved = g.home === c.userTeam || g.away === c.userTeam;
  // Keep saves small: full highlights only for your games, player lines for those and the playoffs.
  const topOf = (pos: readonly string[]) => Object.entries(result.players).map(([id, line]) => ({ id: Number(id), line })).filter((x) => pos.includes(c.players[x.id]?.pos)).sort((a, b) => statScore(c.players[b.id], b.line) - statScore(c.players[a.id], a.line))[0];
  result.stars = [topOf(["QB", "RB", "FB", "WR", "TE"]), topOf(["DE", "DT", "OLB", "MLB", "CB", "FS", "SS"])].filter((x) => !!x).map((x) => ({ id: x.id, line: { ...x.line } }));
  g.result = userInvolved ? result : { ...result, highlights: result.highlights.slice(-3), players: g.round || g.special ? result.players : {}, log: result.log.slice(-12) };
  for (const k in result.players) {
    const id = Number(k);
    const s = (c.seasonStats[id] ??= emptyStats());
    addStats(s, result.players[id]);
  }
  for (const inj of result.injuries) {
    const p = c.players[inj.playerId];
    if (!p) continue;
    setInjury(p, inj.name, inj.weeks);
    const sev = injurySeverity(inj.weeks);
    if (p.teamId === c.userTeam) inbox(c, "injury", "Team doctor", `${fullName(p)} injured`, `${fullName(p)} (${p.pos}) has a ${inj.name.toLowerCase()} (${SEVERITY_LABEL[sev].toLowerCase()}) and is expected to miss ${inj.weeks} week${inj.weeks === 1 ? "" : "s"}.${sev === "season" ? " He is done for the year; place him on injured reserve." : sev === "weeks" ? " You can place him on injured reserve or let him play through it." : " He can play through it at reduced ratings."}`);
    if (p.teamId !== null && p.teamId !== c.userTeam) autoDepth(c.teams[p.teamId], c.players);
  }
  if (userInvolved && !g.round && !g.special) {
    const homeWon = result.score[0] > result.score[1];
    const tie = result.score[0] === result.score[1];
    const won = !tie && (g.home === c.userTeam ? homeWon : !homeWon);
    const t = userTeam(c);
    const swing = (100 - t.ownerPatience) / 50 + 0.6;
    c.jobSecurity = clamp(c.jobSecurity + (tie ? 0 : won ? 1.2 * swing : -1.3 * swing), 0, 100);
    for (const p of teamPlayers(c.userTeam, c.players)) p.morale = clamp(p.morale + (won ? 2 : tie ? 0 : -2), 0, 100);
    c.pressPending = true;
  }
  livingAfterResult(c, g, result);
}

/**
 * One game on the quick model. When God Mode has said who wins, the same afternoon is played over until it happens by itself;
 * a team that cannot do it on its own gets help.
 */
export function playOut(c: Career, g: ScheduledGame, more: Partial<Parameters<typeof simulateGame>[0]> = {}): ReturnType<typeof simulateGame> {
  const input = { home: c.teams[g.home], away: c.teams[g.away], players: c.players, seed: gameSeed(c, g), playoff: !!g.round || !!g.special, neutral: g.neutral, week: g.week, sky: g.sky, rules: c.rules, ...more };
  const fate = fateOf(c, g);
  if (fate === null) return simulateGame(input);
  for (let reroll = 0; reroll < 14; reroll++) { const r = simulateGame({ ...input, reroll }); if (r.result.score[fate] > r.result.score[fate === 0 ? 1 : 0]) return r; }
  return simulateGame({ ...input, fate });
}

/** Simulates every unplayed game this week except, optionally, the user's. */
export function simWeek(c: Career, skipUser = false) {
  for (const g of gamesThisWeek(c)) {
    if (g.result) continue;
    if (skipUser && (g.home === c.userTeam || g.away === c.userTeam)) continue;
    const { result } = playOut(c, g, { mine: g.home === c.userTeam ? 0 : g.away === c.userTeam ? 1 : null, halftime: bothHalftimes });
    recordResult(c, g, result);
  }
}

export function finishLiveGame(c: Career, g: ScheduledGame, state: GameState) {
  if (state.heat) addWear(c, state.heat.hits);
  recordResult(c, g, finishGame(state));
}

/** Moves the career forward one step: the next week, the next playoff round, or the next offseason stage. */
export function advance(c: Career): string {
  c.pressPending = false;
  if (c.phase === "regular") {
    simWeek(c);
    endOfWeek(c);
    if (c.week >= lastWeek(c)) {
      if (c.level === "college") return startCollegePost(c);
      startPlayoffs(c);
      return "The regular season is over. Playoffs are set.";
    }
    c.week++;
    if (!c.level && c.week === TRADE_DEADLINE_WEEK + 1) inbox(c, "news", "League office", "Trade deadline passed", "Trades are closed until the offseason.");
    return `Week ${c.week}`;
  }
  if (c.phase === "playoffs") {
    simWeek(c);
    endOfWeek(c);
    return c.level === "college" ? nextCollegeRound(c, (champ, over) => endSeason(c, champ, over)) : nextPlayoffRound(c);
  }
  if (c.level) return schoolSummer(c);
  const i = OFFSEASON.indexOf(c.phase);
  const next = OFFSEASON[i + 1];
  if (c.phase === "resign") expireContracts(c);
  if (c.phase === "combine") revealCombine(c);
  // What the first day has not settled is settled overnight.
  if (c.phase === "fa") aiFreeAgency(c, 3, c.market?.year === c.year ? c.market.hour : 0);
  if (c.phase === "draft") {
    while (currentPick(c)) {
      const pk = currentPick(c)!;
      const id = aiPick(c, pk.owner);
      if (id === null) break;
      draftPlayer(c, id);
    }
    undrafted(c);
  }
  if (c.phase === "camp") {
    closeCamp(c);
    campProgress(c);
    // Your window to sign undrafted rookies closes: now the other clubs fill their practice squads.
    for (const t of c.teams) if (t.id !== c.userTeam) fillRoster(c, t.id, true);
  }
  if (c.phase === "cutdown") {
    for (const t of c.teams) cutdown(c, t.id);
    newSeason(c);
    return `The ${c.year} season begins.`;
  }
  c.phase = next;
  if (next === "camp") livingCamp(c);
  if (next === "fa") aiFreeAgency(c, 1);
  if (next === "draft") {
    assignOverall(c, c.year);
    livingDraftDay(c);
  }
  return PHASE_LABEL[next];
}

function endOfWeek(c: Career) {
  const r = rngFor(c.seed, "week", c.year, c.week);
  // Your own medical center gets some men back sooner.
  const heal = healChance(c), care = rngFor(c.seed, "medical", c.year, c.week);
  for (const p of Object.values(c.players)) {
    if (p.teamId === null) continue;
    if (p.injury) {
      p.injury.weeks--;
      if (heal > 0 && p.teamId === c.userTeam && p.injury.weeks > 0 && p.injury.name !== "Holdout" && care() < heal) p.injury.weeks--;
      if (p.injury.weeks <= 0) {
        if (p.teamId === c.userTeam && p.injury.name !== "Holdout") inbox(c, "injury", "Team doctor", `${fullName(p)} cleared`, `${fullName(p)} is healthy again.${p.injury.ir ? " He's been activated from injured reserve." : ""}`);
        p.injury = null;
        clearHurt(p);
        if (p.teamId !== c.userTeam) autoDepth(c.teams[p.teamId], c.players);
      }
    }
    const h = hurtOf(p);
    if (h) {
      h.weeks--;
      if (h.weeks <= 0) {
        clearHurt(p);
        if (p.teamId === c.userTeam) inbox(c, "injury", "Team doctor", `${fullName(p)} healed`, `${fullName(p)} has recovered and his ratings are back to normal.`);
      } else if (r() < 0.12) {
        const weeks = h.weeks + 2;
        const name = h.name;
        setInjury(p, name, weeks);
        if (p.teamId === c.userTeam) inbox(c, "injury", "Team doctor", `${fullName(p)} aggravated it`, `Playing through the ${name.toLowerCase()} backfired. He will now miss ${weeks} weeks.`);
        if (p.teamId !== c.userTeam) autoDepth(c.teams[p.teamId], c.players);
      }
    }
    p.fatigue = Math.max(0, p.fatigue - 10);
  }
  weeklyProgression(c, r);
  // Training for your team.
  const tr = c.training;
  for (const p of teamPlayers(c.userTeam, c.players, true)) {
    if (p.injury) continue;
    const chance = practiceChance(c, p);
    if (chance > 0 && r() < chance && ovr(p) < p.pot) bumpAttrs(p, 1, r);
    if (tr.focus === "Conditioning") p.fatigue = 0;
    if (tr.intensity === "Hard" && r() < 0.004 * (0.5 + p.injProne / 60)) {
      const weeks = 1 + Math.floor(r() * 3);
      setInjury(p, "Practice injury", weeks);
      inbox(c, "injury", "Team doctor", `${fullName(p)} hurt in practice`, `${fullName(p)} will miss ${weeks} week(s). Hard practices carry more risk.`);
    }
  }
  // AI rosters: fill holes from free agency.
  for (const t of c.teams) if (t.id !== c.userTeam) { if (c.level) fillSchool(c, t.id, false); else fillRoster(c, t.id, false); }
  maybeTradeOffer(c);
  if (!c.level) closeWeek(c);
  livingWeekEnd(c);
  ladderWeek(c);
  if (c.phase === "regular" && c.week % 4 === 0) {
    const st = computeStandings(c.teams, c.schedule);
    const top = rankTeams(c.teams.map((t) => t.id), c.teams, st, c.schedule, c.seed)[0];
    inbox(c, "media", (c.level === "hs" ? "The state paper" : c.mode === "nfl" ? "NFL Network" : "Zuno Sports Network"), `Power rankings, week ${c.week}`, `${teamName(c, top)} sit on top at ${recordText(st[top])}. Your ${userTeam(c).name} are ${recordText(st[c.userTeam])}.`);
  }
}

/** In-season movement: young players with snaps tick up, 31+ can slip. Small and seeded; the biggest movers for your team land in the inbox (max 3). */
function weeklyProgression(c: Career, r: () => number) {
  if (c.phase !== "regular") return;
  const moves: Array<{ p: Player; d: number }> = [];
  const ids = Object.keys(c.players).map(Number).sort((a, b) => a - b);
  for (const id of ids) {
    const p = c.players[id];
    if (p.teamId === null || p.ps || p.retired || hurtOf(p)) continue;
    const gp = c.seasonStats[id]?.gp ?? 0;
    const before = ovr(p);
    const keys = (Object.keys(p.attrs) as AttrKey[]);
    const pickKeys = (n: number) => { const out: AttrKey[] = []; while (out.length < n) { const k = keys[Math.floor(r() * keys.length)]; if (!out.includes(k)) out.push(k); } return out; };
    if (p.age <= 25 && gp > 0 && before < p.pot) {
      if (r() < 0.16 * (0.6 + p.work / 120)) for (const k of pickKeys(2)) p.attrs[k] = clamp(p.attrs[k] + 1 + (r() < 0.2 ? 1 : 0), 1, top99(p.attrs[k]));
    } else if (p.age >= 31) {
      if (r() < 0.05 + (p.age - 31) * 0.02) for (const k of pickKeys(2)) p.attrs[k] = clamp(p.attrs[k] - 1 - (r() < 0.2 ? 1 : 0), 1, top99(p.attrs[k]));
    }
    const d = ovr(p) - before;
    if (d && p.teamId === c.userTeam) moves.push({ p, d });
  }
  const top = moves.sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || a.p.id - b.p.id).slice(0, 3);
  if (top.length) {
    inbox(c, "news", "Coaching staff", `Weekly movers, week ${c.week}`, top.map(({ p, d }) => `${fullName(p)} (${p.pos}) ${d > 0 ? "up" : "down"} ${Math.abs(d)} to ${ovr(p)}`).join("; ") + ".");
  }
}

/** Practice takes a man to 99. Past it he only gets there by spending growth points, but he keeps what he has. */
const top99 = (v: number) => (v > 99 ? v : 99);
function bumpAttrs(p: Player, amount: number, r: () => number) {
  const keys = (Object.keys(p.attrs) as AttrKey[]).sort(() => r() - 0.5).slice(0, 3);
  for (const k of keys) p.attrs[k] = clamp(p.attrs[k] + amount, 1, top99(p.attrs[k]));
}

// ---------------------------------------------------------------------------
// Playoffs

/** Playoff clubs in each conference. */
export const playoffField = (c: Career) => (c.rules?.playoffTeams ?? 14) / 2;
function startPlayoffs(c: Career) {
  c.phase = "playoffs";
  const field = playoffField(c);
  // Seven a side: one bye. Six: two. Four: straight to the divisional round.
  c.week = field === 4 ? 20 : 19;
  const st = computeStandings(c.teams, c.schedule);
  for (const conf of [0, 1]) {
    const seeds = playoffSeeds(conf, c.teams, st, c.schedule, c.seed).slice(0, field);
    const pairs: Array<[number, number]> = field === 4 ? [[0, 3], [1, 2]] : field === 6 ? [[2, 5], [3, 4]] : [[1, 6], [2, 5], [3, 4]];
    for (const [a, b] of pairs) c.schedule.push({ id: c.year * 1000 + 900 + conf * 10 + a, week: c.week, home: seeds[a], away: seeds[b], round: field === 4 ? "DIV" : "WC" });
    if (seeds.includes(c.userTeam)) inbox(c, "news", "League office", "Playoff berth!", `${userTeam(c).name} are the ${c.level ? ["North Region", "South Region"][conf] : `${["American", "National"][conf]} Conference`} #${seeds.indexOf(c.userTeam) + 1} seed.`);
  }
  c.log.push(`${c.year} playoffs set.`);
}

export function playoffSeedMap(c: Career): Record<number, number> {
  // The colleges in the playoff are picked, not seeded by a table: one to eight, across both halves.
  if (c.level === "college") return Object.fromEntries((c.ladder?.post?.field ?? []).flatMap((f, h) => f.map((id, i) => [id, [[1, 4, 5, 8], [2, 3, 6, 7]][h][i]])));
  const st = computeStandings(c.teams, c.schedule);
  const out: Record<number, number> = {};
  for (const conf of [0, 1]) playoffSeeds(conf, c.teams, st, c.schedule, c.seed).slice(0, playoffField(c)).forEach((id, i) => (out[id] = i + 1));
  return out;
}

const winnerOf = (g: ScheduledGame) => (g.result!.score[0] > g.result!.score[1] ? g.home : g.away);

function nextPlayoffRound(c: Career): string {
  const seeds = playoffSeedMap(c);
  const round = c.week;
  const games = c.schedule.filter((g) => g.week === round);
  if (round === 22) {
    const bowl = games[0];
    const champ = winnerOf(bowl);
    endSeason(c, champ, champ === bowl.home ? bowl.away : bowl.home);
    return `${teamName(c, champ)} win the ${bowlOf(c)}!`;
  }
  c.week++;
  if (round === 19) {
    for (const conf of [0, 1]) {
      const won = games.filter((g) => c.teams[g.home].conf === conf).map(winnerOf);
      const alive = [...c.teams.filter((t) => t.conf === conf && seeds[t.id] <= 4 - won.length).map((t) => t.id), ...won].sort((a, b) => seeds[a] - seeds[b]);
      c.schedule.push({ id: c.year * 1000 + 950 + conf * 10, week: 20, home: alive[0], away: alive[3], round: "DIV" });
      c.schedule.push({ id: c.year * 1000 + 951 + conf * 10, week: 20, home: alive[1], away: alive[2], round: "DIV" });
    }
    return "Divisional round";
  }
  if (round === 20) {
    for (const conf of [0, 1]) {
      const alive = games.filter((g) => c.teams[g.home].conf === conf).map(winnerOf).sort((a, b) => seeds[a] - seeds[b]);
      c.schedule.push({ id: c.year * 1000 + 980 + conf, week: 21, home: alive[0], away: alive[1], round: "CONF" });
    }
    return c.level ? "State semifinals" : "Conference championships";
  }
  const champs = games.map(winnerOf);
  c.schedule.push({ id: c.year * 1000 + 999, week: 22, home: champs[0], away: champs[1], round: "BOWL", neutral: true });
  return `The ${bowlOf(c)}`;
}

// ---------------------------------------------------------------------------
// Season end, awards, history

export function statScore(p: Player, s: StatLine): number {
  return s.pYds / 25 + s.pTd * 4 - s.pInt * 2 + s.rYds / 10 + s.rTd * 6 + s.recYds / 10 + s.recTd * 6 + s.sck * 5 + s.dInt * 6 + s.tkl * 0.8 + s.ff * 3 + s.pd * 1.5 + s.defTd * 6 + s.fgm * 1.5 + ovr(p) * 0.6;
}

/** Everybody still in the race for each trophy, best first, by the same sums that hand it out at the end. */
export function awardRace(c: Career): { MVP: Player[]; OPOY: Player[]; DPOY: Player[]; ROTY: Player[] } {
  const st = computeStandings(c.teams, c.schedule);
  const players = Object.values(c.players).filter((p) => p.teamId !== null && c.seasonStats[p.id]);
  const order = (filter: (p: Player) => boolean, score: (p: Player, s: StatLine) => number = statScore) =>
    players.filter(filter).map((p) => ({ p, v: score(p, c.seasonStats[p.id]) + pct(st[p.teamId!].w, st[p.teamId!].l, st[p.teamId!].t) * 30 })).sort((a, b) => b.v - a.v).map((x) => x.p);
  const MVP = order((p) => p.pos === "QB" || p.pos === "RB", (p, s) => statScore(p, s) + (p.pos === "QB" ? passerRating(s) * 0.6 : 0));
  return {
    MVP, OPOY: order((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && p !== MVP[0]),
    DPOY: order((p) => ["DE", "DT", "OLB", "MLB", "CB", "FS", "SS"].includes(p.pos)), ROTY: order((p) => p.yrs === 0),
  };
}
function endSeason(c: Career, champ: number, runnerUp: number) {
  const st = computeStandings(c.teams, c.schedule);
  const players = Object.values(c.players).filter((p) => p.teamId !== null && c.seasonStats[p.id]);
  const race = awardRace(c);
  const [mvp, opoy, dpoy, roty] = [race.MVP[0] ?? null, race.OPOY[0] ?? null, race.DPOY[0] ?? null, race.ROTY[0] ?? null];
  const improvement = (id: number) => {
    const prev = c.history[c.history.length - 1]?.standings.find((x) => x.teamId === id);
    return st[id].w - (prev ? prev.w : 8);
  };
  const coy = c.teams.map((t) => t.id).sort((a, b) => improvement(b) + st[b].w * 0.5 - (improvement(a) + st[a].w * 0.5))[0];
  // The same honours go by other names at a school.
  const team = c.level === "hs" ? "All-State" : c.level ? "All-American" : "All-Pro", called: Record<string, string> = c.level ? { MVP: c.level === "hs" ? "State Player of the Year" : "Best Player in the Country", "Rookie of the Year": "Freshman of the Year" } : {};
  const award = (name: string, p: Player | null) => {
    const label = called[name] ?? name;
    if (p) p.awards.push(`${c.year} ${label}`);
    return { playerId: p?.id ?? null, teamId: p?.teamId ?? null, name: p ? fullName(p) : "—" };
  };
  const allPro: number[] = [];
  const slots: Array<[Pos, number]> = [["QB", 1], ["RB", 1], ["WR", 3], ["TE", 1], ["OT", 2], ["OG", 2], ["C", 1], ["DE", 2], ["DT", 2], ["OLB", 2], ["MLB", 1], ["CB", 2], ["FS", 1], ["SS", 1], ["K", 1], ["P", 1]];
  for (const [pos, n] of slots) {
    players.filter((p) => p.pos === pos).sort((a, b) => statScore(b, c.seasonStats[b.id]) - statScore(a, c.seasonStats[a.id])).slice(0, n).forEach((p) => {
      allPro.push(p.id);
      p.awards.push(`${c.year} ${team}`);
    });
  }
  const userSt = st[c.userTeam];
  const seeds = playoffSeedMap(c);
  const userPlayoff = c.schedule.filter((g) => g.round && (g.home === c.userTeam || g.away === c.userTeam));
  const lastRound = userPlayoff[userPlayoff.length - 1];
  const finish = c.level ? schoolFinish(c, champ) : champ === c.userTeam ? `Won the ${bowlOf(c)}` : lastRound ? `Lost in the ${{ WC: "Wild Card round", DIV: "Divisional round", CONF: "Conference championship", BOWL: bowlOf(c) }[lastRound.round!]}` : seeds[c.userTeam] ? "Playoffs" : "Missed the playoffs";
  c.history.push({
    year: c.year,
    champion: champ,
    runnerUp,
    awards: {
      MVP: award("MVP", mvp),
      OPOY: award("Offensive Player of the Year", opoy),
      DPOY: award("Defensive Player of the Year", dpoy),
      ROTY: award("Rookie of the Year", roty),
      COY: { playerId: null, teamId: coy, name: coy === c.userTeam ? c.coachName : `${c.teams[coy].name} head coach` },
    },
    allPro,
    userRecord: [userSt.w, userSt.l, userSt.t],
    userFinish: finish,
    standings: c.teams.map((t) => ({ teamId: t.id, w: st[t.id].w, l: st[t.id].l, t: st[t.id].t })),
  });
  if (champ === c.userTeam) c.trophies.push({ year: c.year, title: championsOf(c) });
  const divWinner = c.level !== "college" && divisionOrder(userTeam(c).conf, userTeam(c).div, c.teams, st, c.schedule, c.seed)[0] === c.userTeam;
  if (divWinner) c.trophies.push({ year: c.year, title: c.level ? "District champions" : "Division champions" });
  // Franchise records.
  for (const p of teamPlayers(c.userTeam, c.players, true)) {
    const s = c.seasonStats[p.id];
    if (!s) continue;
    const check = (key: string, value: number) => {
      const rec = c.records[key];
      if (value > 0 && (!rec || value > rec.value)) c.records[key] = { value, playerId: p.id, year: c.year, name: fullName(p) };
    };
    check("Passing yards (season)", s.pYds);
    check("Passing TDs (season)", s.pTd);
    check("Rushing yards (season)", s.rYds);
    check("Receiving yards (season)", s.recYds);
    check("Sacks (season)", s.sck);
    check("Interceptions (season)", s.dInt);
  }
  const recap = buildRecap(c, c.history[c.history.length - 1]);
  (c.recaps ??= []).push(recap);
  // Owner verdict.
  const goalMet = c.level ? metGoal(c.goal, userSt.w, champ === c.userTeam, !!seeds[c.userTeam]) : goalAchieved(c, c.goal, userSt.w, finish, champ === c.userTeam, !!seeds[c.userTeam]);
  c.jobSecurity = clamp(c.jobSecurity + (goalMet ? 15 : -18), 0, 100);
  inbox(c, "owner", bossOf(c), goalMet ? "A season to build on" : "We expected more", goalMet ? `You met the goal (${c.goal}). Your job is safe.` : `The goal was: ${c.goal}. Job security is now ${Math.round(c.jobSecurity)}.`);
  // Stats into careers.
  for (const id in c.seasonStats) {
    const p = c.players[Number(id)];
    if (p) p.career.push({ year: c.year, teamId: p.teamId ?? -1, stats: packStats(c.seasonStats[Number(id)]) });
  }
  c.phase = "resign";
  c.week = 0;
  ladderSeasonEnd(c, champ, runnerUp);
  livingSeasonEnd(c, st);
  offseasonDevelopment(c);
  c.scoutPoints = SCOUT_POINTS_PER_SEASON;
}

function goalAchieved(_c: Career, goal: string, wins: number, _finish: string, champ: boolean, playoffs: boolean): boolean {
  if (/^Win the (Zuno|Super)/.test(goal)) return champ;
  if (goal.startsWith("Make the playoffs")) return playoffs;
  if (goal.startsWith("Finish .500")) return wins >= 9;
  return wins >= 6;
}

export const isFired = (c: Career) => c.jobSecurity <= 5 && c.phase === "resign";

function offseasonDevelopment(c: Career) {
  const r = rngFor(c.seed, "dev", c.year);
  for (const p of Object.values(c.players)) {
    if (p.retired) continue;
    if (isProspect(c, p.id)) continue;
    const team = p.teamId !== null ? c.teams[p.teamId] : null;
    const coachDev = team ? (team.staff[POS_GROUP[p.pos] as StaffRole]?.dev ?? 1) : 0;
    const devMult = p.dev === "Superstar" ? 1.6 : p.dev === "Star" ? 1.3 : 1;
    let delta: number;
    if (p.age < 24) delta = gauss(r, 3.2, 2) * devMult;
    else if (p.age < 28) delta = gauss(r, 1.2, 1.6) * devMult;
    else if (p.age < 31) delta = gauss(r, -0.6, 1.5);
    else delta = gauss(r, -2.6, 1.8);
    delta += (p.work - 50) / 40 + coachDev * 0.25;
    const room = p.pot - ovr(p);
    if (delta > 0) delta = Math.min(delta, Math.max(0.5, room));
    const keys = Object.keys(p.attrs) as AttrKey[];
    for (const k of keys) {
      const w = k === "spd" && delta > 0 ? 0.4 : 1;
      p.attrs[k] = clamp(Math.round(p.attrs[k] + delta * w + gauss(r, 0, 0.8)), 1, top99(p.attrs[k]));
    }
    if (p.age >= 30) p.attrs.spd = clamp(p.attrs.spd - randInt(r, 0, 2), 1, top99(p.attrs.spd));
    p.age++;
    if (p.teamId !== null) p.yrs++;
    p.injury = p.injury && p.injury.weeks > 8 ? { ...p.injury, weeks: p.injury.weeks - 8 } : null;
    p.morale = clamp(p.morale + (70 - p.morale) * 0.4, 0, 100);
    // Retirement.
    const rating = ovr(p);
    const retireChance = p.age >= 37 ? 0.85 : p.age >= 34 ? 0.35 + (70 - rating) / 100 : p.age >= 31 && rating < 60 ? 0.3 : p.teamId === null && p.age >= 30 ? 0.4 : 0;
    if (r() < retireChance) retire(c, p);
  }
  for (const t of c.teams) autoDepth(t, c.players);
}

function retire(c: Career, p: Player) {
  const wasUser = p.teamId === c.userTeam;
  if (p.teamId !== null) removeFromDepth(c.teams[p.teamId], p.id);
  p.retired = true;
  p.teamId = null;
  p.contract = { years: [] };
  const total = p.career.reduce((s, x) => s + statScore(p, fullStats(x.stats)) - ovr(p) * 0.6, 0);
  const allPros = p.awards.filter((a) => a.includes("All-Pro")).length;
  const big = p.awards.filter((a) => /MVP|Player of the Year/.test(a)).length;
  if (allPros >= 4 || big >= 1 && allPros >= 2 || total > 2600) {
    c.hallOfFame.push({ playerId: p.id, year: c.year + 5, name: fullName(p), pos: p.pos });
    inbox(c, "news", "Hall of Fame", `${fullName(p)} headed to the Hall`, `${fullName(p)} retires and will be enshrined in ${c.year + 5}.`);
  } else if (wasUser) inbox(c, "news", "Front office", `${fullName(p)} retires`, `${fullName(p)} (${p.pos}, age ${p.age}) has retired.`);
}

/** Contracts tick over: expiring deals end and those players hit free agency. */
function expireContracts(c: Career) {
  const r = rngFor(c.seed, "resign", c.year);
  for (const p of Object.values(c.players)) {
    if (p.teamId === null || p.retired) continue;
    if (p.contract.years.length <= 1) {
      // AI teams re-sign their good players.
      if (p.teamId !== c.userTeam && ovr(p) >= 66 && p.age <= 31 && r() < 0.65) {
        const sal = askingSalary(c, p);
        p.contract = makeContract(sal, askingYears(p), 0.4);
        continue;
      }
      if (p.teamId === c.userTeam) inbox(c, "agent", "Agent", `${fullName(p)} hits free agency`, `${fullName(p)} (${p.pos}, ${ovr(p)}) is now a free agent. You can still bid for him.`);
      removeFromDepth(c.teams[p.teamId], p.id);
      livingMoved(c, p, p.teamId);
      p.teamId = null;
      p.ps = false;
      p.contract = { years: [] };
    } else {
      p.contract = { ...p.contract, years: p.contract.years.slice(1), tagged: false };
    }
  }
  // Dead money rolls forward.
  for (const k in c.deadCap) c.deadCap[k] = c.deadCap[k].slice(1).concat([0]);
  for (const t of c.teams) autoDepth(t, c.players);
}

function revealCombine(c: Career) {
  for (const pr of c.prospects) if (pr.scouted < 1) pr.scouted = 1;
  inbox(c, "news", "Scouting department", "Combine results are in", "40 times, bench, vertical and 3-cone for every prospect are on the draft board. Every prospect now has a first look.");
}

/** AI teams sign free agents by need, best first. */
function aiFreeAgency(c: Career, rounds: number, from = 0): Array<{ player: number; team: number }> {
  const signed: Array<{ player: number; team: number }> = [];
  for (let round = from; round < rounds; round++) {
    const pool = freeAgents(c).sort((a, b) => ovr(b) - ovr(a));
    const order = c.teams.filter((t) => t.id !== c.userTeam).sort((a, b) => hashSeed(c.seed, round, a.id) - hashSeed(c.seed, round, b.id));
    for (const t of order) {
      const roster = teamPlayers(t.id, c.players);
      if (roster.length >= rosterLimit(c) + 8) continue;
      const needs = ROSTER_TEMPLATE.filter(([pos, n]) => roster.filter((p) => p.pos === pos).length < n).map(([pos]) => pos);
      const target = pool.find((p) => p.teamId === null && (needs.includes(p.pos) || ovr(p) >= 72) && askingSalary(c, p) <= capSpace(c, t.id) - 3);
      if (!target) continue;
      signPlayer(c, target.id, t.id, { years: askingYears(target), salary: askingSalary(c, target), guarantee: 0.4, incentives: 0 }, true);
      signed.push({ player: target.id, team: t.id });
      if (ovr(target) >= 74) inbox(c, "news", (c.mode === "nfl" ? "NFL Network" : "Zuno Sports Network"), `${t.abbr} sign ${fullName(target)}`, `${teamName(c, t.id)} land ${target.pos} ${fullName(target)} (${ovr(target)}).`);
    }
  }
  return signed;
}

/** One part of the first day goes by, and the other clubs sign who they can. The same men would have gone where they go if nobody had watched. */
export function marketHour(c: Career): Array<{ player: number; team: number }> {
  if (c.phase !== "fa") return [];
  if (c.market?.year !== c.year) c.market = { year: c.year, hour: 0, done: [] };
  const m = c.market!;
  if (m.hour >= 3) return [];
  const now = aiFreeAgency(c, m.hour + 1, m.hour);
  m.hour++;
  m.done.push(...now.map((x) => ({ ...x, hour: m.hour })));
  return now;
}

function undrafted(c: Career) {
  for (const pr of c.prospects) {
    const p = c.players[pr.playerId];
    p.contract = { years: [] };
  }
  livingUndrafted(c, c.prospects.map((pr) => pr.playerId));
  c.prospects = [];
}

/** Keeps an AI roster at 53 + practice squad by signing cheap free agents at positions of need. */
/** During the season: down to the limit, lowest rated first and never the last men at a position, and up to enough to play. Says what it did. */
export function fitRoster(c: Career, teamId: number, fewest: number, spare: readonly number[] = []): string[] {
  if (c.phase !== "regular" && c.phase !== "playoffs") return [];
  if (c.level) return fillSchool(c, teamId, false);
  const out: string[] = [], on = () => teamPlayers(teamId, c.players).filter((p) => !p.injury?.ir), deep = Object.fromEntries(ROSTER_TEMPLATE) as Record<string, number>;
  for (let n = 0; n < 90 && on().length > rosterLimit(c); n++) {
    const men = on(), low = men.slice().sort((a, b) => ovr(a) - ovr(b)), p = low.find((x) => !spare.includes(x.id) && men.filter((m) => m.pos === x.pos).length > (deep[x.pos] ?? 1)) ?? low.find((x) => !spare.includes(x.id) && men.filter((m) => m.pos === x.pos).length > 1) ?? low[0];
    if (p.yrs <= 3 && rosterCounts(c, teamId).ps < PS_MAX) { p.ps = true; p.contract = makeContract(0.25, 1, 0); removeFromDepth(c.teams[teamId], p.id); out.push(`${fullName(p)} to the practice squad`); }
    else { cutPlayer(c, p.id); out.push(`${fullName(p)} released`); }
  }
  if (on().length < fewest) {
    const had = new Set(on().map((p) => p.id));
    fillRoster(c, teamId, false);
    for (const fa of freeAgents(c).sort((a, b) => ovr(b) - ovr(a)).slice(0, 60)) { if (on().length >= fewest) break; signPlayer(c, fa.id, teamId, { years: 1, salary: 0.8, guarantee: 0, incentives: 0 }, true); }
    for (const p of on()) if (!had.has(p.id)) out.push(`${fullName(p)} signed`);
  }
  if (out.length) autoDepth(c.teams[teamId], c.players);
  return out;
}

/** No club goes into a season with fewer men than this. */
export const FEWEST = 48;
function fillRoster(c: Career, teamId: number, offseason: boolean) {
  const roster = teamPlayers(teamId, c.players);
  const ps = teamPlayers(teamId, c.players, true).filter((p) => p.ps);
  const pool = freeAgents(c).sort((a, b) => ovr(b) - ovr(a));
  const healthy = (pos: Pos) => roster.filter((p) => p.pos === pos && !p.injury).length;
  for (const [pos, n] of ROSTER_TEMPLATE) {
    if (healthy(pos) >= Math.max(1, n - 1)) continue;
    if (roster.length >= rosterLimit(c) && !offseason) {
      // Put a long-term injured player on IR to open a spot.
      const hurt = roster.find((p) => p.injury && p.injury.weeks >= 4 && !p.injury.ir);
      if (!hurt) continue;
      hurt.injury!.ir = true;
    }
    const fa = pool.find((p) => p.pos === pos && p.teamId === null);
    if (!fa) continue;
    // Without the cap space for him he is not on the team, and does not count as if he were.
    if (signPlayer(c, fa.id, teamId, { years: 1, salary: Math.min(1.2, askingSalary(c, fa)), guarantee: 0, incentives: 0 }, true).ok) roster.push(fa);
  }
  // Every position can be covered and the club still be short of men: then the best who are left, wherever they play.
  if (offseason) for (const fa of pool) {
    if (roster.length >= FEWEST) break;
    if (fa.teamId !== null || fa.pos === "K" || fa.pos === "P" || fa.pos === "LS") continue;
    if (!signPlayer(c, fa.id, teamId, { years: 1, salary: Math.min(0.9, askingSalary(c, fa)), guarantee: 0, incentives: 0 }, true).ok) break;
    roster.push(fa);
  }
  if (offseason) {
    const left = PS_MAX - ps.length;
    const young = pool.filter((p) => p.teamId === null && p.age <= 25).slice(0, Math.max(0, left));
    for (const p of young) {
      p.teamId = teamId;
      p.ps = true;
      p.contract = makeContract(0.25, 1, 0);
    }
  }
}

export function campProgress(c: Career) {
  const r = rngFor(c.seed, "camp", c.year);
  for (const p of Object.values(c.players)) if (p.teamId !== null && p.yrs <= 1 && ovr(p) < p.pot) bumpAttrs(p, 1 + Math.round(r() * 2), r);
  inbox(c, "news", "Coaching staff", "Training camp wrapped", c.level ? "The youngest took a step forward over the summer." : "Young players took a step forward in camp. Set your 53 before the season starts.");
}

/** Trims a roster to 53 active and 16 practice squad, keeping the best by position. */
export function cutdown(c: Career, teamId: number) {
  const all = teamPlayers(teamId, c.players, true).filter((p) => !(p.injury?.ir));
  const keep = new Set<number>();
  const byPos = (pos: Pos) => all.filter((p) => p.pos === pos).sort((a, b) => ovr(b) + (b.contract.years[0]?.guar ?? 0) - ovr(a) - (a.contract.years[0]?.guar ?? 0));
  for (const [pos, n] of ROSTER_TEMPLATE) byPos(pos).slice(0, n).forEach((p) => keep.add(p.id));
  const rest = all.filter((p) => !keep.has(p.id)).sort((a, b) => ovr(b) - ovr(a));
  for (const p of rest) if (keep.size < rosterLimit(c)) keep.add(p.id);
  const ps = new Set<number>();
  for (const [pos, n] of PS_TEMPLATE) all.filter((p) => !keep.has(p.id) && p.pos === pos && p.yrs <= 3).slice(0, n).forEach((p) => ps.add(p.id));
  for (const p of all.filter((x) => !keep.has(x.id) && !ps.has(x.id) && x.yrs <= 3)) if (ps.size < PS_MAX) ps.add(p.id);
  for (const p of all) {
    if (keep.has(p.id)) p.ps = false;
    else if (ps.has(p.id)) {
      p.ps = true;
      p.contract = makeContract(0.25, 1, 0);
    } else cutPlayer(c, p.id);
  }
  autoDepth(c.teams[teamId], c.players);
}

export function rosterCounts(c: Career, teamId: number) {
  const all = teamPlayers(teamId, c.players, true);
  return { active: all.filter((p) => !p.ps && !p.injury?.ir).length, ir: all.filter((p) => p.injury?.ir).length, ps: all.filter((p) => p.ps).length };
}

/** Career stat lines are stored without zero fields to keep saves small. */
export function packStats(s: StatLine): StatLine {
  const out: Partial<StatLine> = {};
  for (const k in s) if (s[k as keyof StatLine]) out[k as keyof StatLine] = s[k as keyof StatLine];
  return out as StatLine;
}
export const fullStats = (s: Partial<StatLine>): StatLine => ({ ...emptyStats(), ...s });

/** Drops retired players and long-unsigned free agents nobody refers to. */
function prunePlayers(c: Career) {
  const keep = new Set<number>();
  for (const h of c.history) {
    h.allPro.forEach((id) => keep.add(id));
    Object.values(h.awards).forEach((a) => a.playerId !== null && keep.add(a.playerId));
  }
  c.hallOfFame.forEach((h) => keep.add(h.playerId));
  Object.values(c.records).forEach((r) => keep.add(r.playerId));
  for (const k in c.players) {
    const p = c.players[k];
    if (keep.has(p.id) || p.teamId !== null) continue;
    if (p.retired || (p.age >= 27 && ovr(p) < 58) || p.age >= 35) delete c.players[k];
  }
}

/** What every new year starts with, at a school as in the pros. */
export function newYearCommon(c: Career) {
  if (c.level) prunePlayers(c);
  c.year++;
  c.seasonStats = {};
  c.offers = [];
  c.negotiations = {};
  for (const p of Object.values(c.players)) clearHurt(p);
  for (const p of Object.values(c.players)) if (p.injury?.ir && p.injury.weeks <= 0) p.injury = null;
  c.coachPool = coachPool(c);
}
function newSeason(c: Career) {
  prunePlayers(c);
  for (const t of c.teams) {
    if (t.id === c.userTeam) continue;
    let guard = 0;
    while (capSpace(c, t.id) < 0 && guard++ < 12) {
      const worst = teamPlayers(t.id, c.players).filter((p) => (p.contract.years[0]?.guar ?? 0) < capHit(p) * 0.5).sort((a, b) => ovr(a) / Math.max(0.5, capHit(a)) - ovr(b) / Math.max(0.5, capHit(b)))[0];
      if (!worst) break;
      cutPlayer(c, worst.id);
    }
    fillRoster(c, t.id, true);
    // Too many big deals to fill the team: some of them are reworked, and then it is filled.
    const short = FEWEST - teamPlayers(t.id, c.players).length;
    if (short > 0) { fitUnderCap(c, t.id, short * 1.25 + 1); fillRoster(c, t.id, true); }
    // Nobody left worth cutting: the big deals are reworked.
    if (capSpace(c, t.id) < 0) fitUnderCap(c, t.id);
  }
  const st = computeStandings(c.teams, c.schedule);
  const place: Record<number, number> = {};
  for (const conf of [0, 1]) for (let d = 0; d < 4; d++) divisionOrder(conf, d, c.teams, st, c.schedule, c.seed).forEach((id, i) => (place[id] = i));
  newYearCommon(c);
  c.phase = "regular";
  c.week = 1;
  c.cap = Math.round(c.cap * (1 + (c.rules?.salaryCapGrowth ?? 4.5) / 100) * 10) / 10;
  c.schedule = buildSchedule(c.teams, c.year, c.seed, place, c.rules?.seasonLength);
  turnLadder(c);
  c.picks = c.picks.filter((p) => p.year > c.year - 1);
  makePicks(c, c.year + 2);
  generateDraftClass(c, c.year + 1);
  c.goal = seasonGoal(c);
  inbox(c, "owner", "The owner", `${c.year} expectations`, `This year's goal: ${c.goal}.`);
  livingNewSeason(c);
  closeSeason(c);
}

// ---------------------------------------------------------------------------
// Staff, press, roster moves

export function hireCoach(c: Career, coachId: number): string {
  const coach = c.coachPool.find((x) => x.id === coachId);
  if (!coach) return "";
  const t = userTeam(c);
  const old = t.staff[coach.role];
  t.staff[coach.role] = coach;
  c.coachPool = c.coachPool.filter((x) => x.id !== coachId);
  if (old) c.coachPool.push(old);
  if (coach.role === "OC" && coach.scheme) t.offScheme = coach.scheme as Team["offScheme"];
  if (coach.role === "DC" && coach.scheme) t.defBase = coach.scheme as Team["defBase"];
  return `Hired ${coach.name} as ${coach.role}.`;
}

export const PRESS_CHOICES = [
  { id: "credit", label: "Credit the players", morale: 3, job: 0 },
  { id: "blame", label: "Take the blame", morale: 2, job: -1 },
  { id: "callout", label: "Call out effort", morale: -4, job: 2 },
  { id: "hype", label: "Talk up next week", morale: 1, job: 1 },
] as const;

export function pressConference(c: Career, choice: string): string {
  const ch = PRESS_CHOICES.find((x) => x.id === choice);
  c.pressPending = false;
  if (!ch) return "";
  for (const p of teamPlayers(c.userTeam, c.players)) p.morale = clamp(p.morale + ch.morale, 0, 100);
  c.jobSecurity = clamp(c.jobSecurity + ch.job, 0, 100);
  return `You ${ch.label.toLowerCase()}. Locker room morale ${ch.morale >= 0 ? "+" : ""}${ch.morale}.`;
}

export function toggleIR(c: Career, playerId: number): string {
  const p = c.players[playerId];
  if (!p.injury) return "Only injured players can go on injured reserve.";
  if (p.injury.ir) return "He's already on injured reserve.";
  if (p.injury.weeks < 4) return "Injured reserve requires an injury of 4 weeks or more.";
  p.injury.ir = true;
  removeFromDepth(userTeam(c), playerId);
  autoDepthIfAi(c, c.userTeam);
  return `${fullName(p)} placed on injured reserve. That opens a roster spot.`;
}

export function promotePs(c: Career, playerId: number): string {
  const p = c.players[playerId];
  if (!p.ps) return "";
  if (rosterCounts(c, c.userTeam).active >= rosterLimit(c)) return `The ${rosterLimit(c)}-man roster is full.`;
  p.ps = false;
  p.contract = makeContract(Math.max(0.9, askingSalary(c, p) * 0.6), 1, 0);
  autoDepthIfAi(c, c.userTeam);
  return `${fullName(p)} promoted to the active roster.`;
}

export function signToPs(c: Career, playerId: number): string {
  const p = c.players[playerId];
  if (p.teamId !== null) return "";
  if (rosterCounts(c, c.userTeam).ps >= PS_MAX) return "The practice squad is full.";
  if (p.yrs > 3) return "Only players with 3 or fewer years can join the practice squad.";
  p.teamId = c.userTeam;
  p.ps = true;
  p.contract = makeContract(0.25, 1, 0);
  return `${fullName(p)} signed to the practice squad.`;
}

export const pressTopic = (c: Career): string => {
  const last = c.schedule.filter((g) => g.result && (g.home === c.userTeam || g.away === c.userTeam)).sort((a, b) => b.week - a.week)[0];
  if (!last) return "";
  const mine = last.home === c.userTeam ? last.result!.score[0] : last.result!.score[1];
  const theirs = last.home === c.userTeam ? last.result!.score[1] : last.result!.score[0];
  const opp = c.teams[last.home === c.userTeam ? last.away : last.home];
  return mine > theirs ? `Reporters want your take on the ${mine}-${theirs} win over ${opp.name}.` : mine < theirs ? `Tough questions after the ${mine}-${theirs} loss to ${opp.name}.` : `A ${mine}-${theirs} tie with ${opp.name}. How do you sell it?`;
};

export function leaders(c: Career, key: keyof StatLine, n = 10, teamId?: number): Array<{ p: Player; v: number }> {
  const out: Array<{ p: Player; v: number }> = [];
  for (const k in c.seasonStats) {
    const p = c.players[Number(k)];
    if (!p || (teamId !== undefined && p.teamId !== teamId)) continue;
    const v = c.seasonStats[Number(k)][key];
    if (v > 0) out.push({ p, v });
  }
  return out.sort((a, b) => b.v - a.v).slice(0, n);
}

export function touch(c: Career) {
  c.updatedAt = Date.now();
}

