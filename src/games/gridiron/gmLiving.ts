/**
 * The living league: weekly decisions drawn from the real state of your team, moods and goals, captains, growth
 * points, staff delegation, coordinators, wear and tear, holdouts and trade demands, CPU trades, the undrafted
 * rookie window, team tendencies and the news feed. Everything is seeded from the career, so the same choices give
 * the same league. State lives on Career.living; gmCareer calls the `living*` hooks as the calendar moves.
 */
import { mindsAfterGame, mindsAfterWeek, mindsForSeason, mindsMoved, storiesFor, tellStory } from "./gmStories";
import {
  capSpace, askingSalary, askingYears, inbox, pickValue, playerTradeValue, playThrough, removeFromDepth, rosterLimit, setInjury, signPlayer,
  signToPs, teamName, toggleIR, tradeWindowOpen, TRADE_DEADLINE_WEEK, userGame, userTeam, weekLabel,
} from "./gmCareer";
import { pickKey, pickLabel } from "./gmDraft";
import { refusesTeam } from "./gmNegotiate";
import { autoDepth, computeStandings, makeCoach, pct, SLOT_STARTERS, teamPlayers } from "./gmLeague";
import { capHit, fullName, marketValue, overall, ovr, OVR_WEIGHTS, POS_GROUP } from "./gmPlayers";
import { clamp, pick, rngFor, shuffle, type Rng } from "./gmRandom";
import { mondayWord, playsAfterGame, playsAfterWeek, playsNewSeason } from "./gmPlays";
import { refit } from "./sim/abilities/tiers";
import { ABILITY_LIST, abilityOf, ABILITY_SLOTS, nextAbility, takeoverFor } from "./sim/abilities/defs";
import { ATTR_LABELS, type AttrKey, type Career, type Coach, type DepthSlot, type GameResult, type Player, type Pos, type ScheduledGame, type Standing, type StaffRole, type StatLine } from "./gmTypes";

// ---------------------------------------------------------------------------
// State

export type DecisionKind = "holdout" | "demand" | "injury" | "losses" | "contract" | "snaps" | "wear" | "captain" | "young" | "practice" | "undrafted" | "story";
export interface Choice {
  id: string;
  label: string;
  /** What it will do, in plain words. */
  effect: string;
  /** Why it cannot be picked right now. */
  disabled?: string;
}
export interface Decision {
  id: string;
  kind: DecisionKind;
  playerId?: number;
  /** The other player involved, such as the starter he wants to replace. */
  otherId?: number;
  /** Stories only: which one it is. */
  tale?: string;
  title: string;
  stakes: string;
  choices: Choice[];
  /** Set once decided: the choice id, and what happened. */
  resolved?: string;
  result?: string;
}
export type NewsKind = "decision" | "talk" | "goal" | "captain" | "holdout" | "demand" | "trade" | "injury" | "wear" | "ability" | "coach" | "rookie" | "game" | "growth" | "story";
export interface NewsLink {
  kind: NewsKind;
  playerId?: number;
  teamId?: number;
  gameId?: number;
}
export interface NewsItem extends NewsLink {
  id: number;
  year: number;
  week: string;
  title: string;
  body: string;
}
export type GoalKind = "starter" | "produce" | "win" | "healthy";
export const GOAL_LABEL: Record<GoalKind, string> = { starter: "Earn a starting job", produce: "Be a top producer at your position", win: "Get the team to a winning record", healthy: "Stay on the field for 14 games" };

export interface LivingState {
  version: 1;
  /** Year, phase and week the current decisions were made for. */
  key: string;
  decisions: Decision[];
  /** Kinds asked last time, so the same questions are not repeated every week. */
  lastKinds: DecisionKind[];
  news: NewsItem[];
  nextNews: number;
  goals: Record<number, { kind: GoalKind; year: number }>;
  /** Player id to the week key of your last talk with him. */
  talked: Record<number, string>;
  holdouts: Record<number, { perYear: number; refused: number }>;
  demands: number[];
  /** Undrafted rookies still waiting for a call. */
  undrafted: number[];
  /** Players whose wear this week came from a watched game. */
  watched: Record<number, boolean>;
  /** Estimated hit force this week for players in simulated games. */
  hits: Record<number, number>;
}

const fresh = (): LivingState => ({ version: 1, key: "", decisions: [], lastKinds: [], news: [], nextNews: 1, goals: {}, talked: {}, holdouts: {}, demands: [], undrafted: [], watched: {}, hits: {} });

/** The living state, created or repaired as needed. */
export function ensureLiving(c: Career): LivingState {
  const d = fresh();
  const have = (c.living && typeof c.living === "object" ? c.living : {}) as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(d)) {
    const cur = have[k];
    if (cur === undefined || typeof cur !== typeof v || Array.isArray(cur) !== Array.isArray(v) || cur === null) have[k] = v;
  }
  return (c.living = have as unknown as LivingState);
}

const weekKey = (c: Career) => `${c.year}:${c.phase}:${c.week}`;
const bump = (p: Player, d: number) => { p.morale = clamp(Math.round(p.morale + d), 0, 100); };
const earn = (p: Player, n: number) => { p.growth = clamp((p.growth ?? 0) + n, 0, 30); };
const addWearTo = (p: Player, d: number) => { p.wear = Math.round(clamp((p.wear ?? 0) + d, 0, 100) * 10) / 10; };
const has = (p: Player, persona: string) => !!p.persona?.includes(persona as never);
const roster = (c: Career) => teamPlayers(c.userTeam, c.players);
const byOvr = (a: Player, b: Player) => ovr(b) - ovr(a) || a.id - b.id;

/** Adds a story to the news feed. */
export function addNews(c: Career, title: string, body: string, link: NewsLink) {
  const l = ensureLiving(c);
  l.news.unshift({ id: l.nextNews++, year: c.year, week: weekLabel(c), title, body, ...link });
  if (l.news.length > 120) l.news.length = 120;
}

/** The news feed, newest first. */
export const newsFeed = (c: Career): NewsItem[] => ensureLiving(c).news.slice();

/** True when he is in the starting group of any slot on his team's depth chart. */
export function isStarter(c: Career, p: Player): boolean {
  if (p.teamId === null || p.ps) return false;
  const depth = c.teams[p.teamId].depth;
  for (const k in depth) {
    const slot = k as DepthSlot;
    if (slot === "KR" || slot === "PR") continue;
    if (depth[slot]!.slice(0, SLOT_STARTERS[slot]).includes(p.id)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Moods

export type MoodLabel = "Happy" | "Content" | "Unsettled" | "Unhappy";
export interface Mood {
  score: number;
  label: MoodLabel;
  reason: string;
}

/** How a player feels, with the biggest reason in plain words. */
export function moodOf(c: Career, p: Player): Mood {
  const l = ensureLiving(c);
  const why: Array<[number, string]> = [];
  if (p.teamId !== null) {
    const st = computeStandings(c.teams, c.schedule)[p.teamId];
    const games = st.w + st.l + st.t;
    const winPct = pct(st.w, st.l, st.t);
    const weight = (f: string) => (p.focus === f ? 2 : 1);
    if (games >= 3 && winPct >= 0.6) why.push([6 * weight("winning"), `The team is ${st.w}-${st.l} and he likes winning.`]);
    if (games >= 3 && winPct <= 0.35) why.push([-6 * weight("winning"), `The team is ${st.w}-${st.l} and the losing is wearing on him.`]);
    if (isStarter(c, p)) why.push([4 * weight("playing time"), "He is starting."]);
    else if (ovr(p) >= 66) why.push([-6 * weight("playing time"), "He thinks he should be playing more."]);
    const market = marketValue(p.pos, ovr(p), p.age);
    if (c.level) { /* Nobody here plays for money. */ }
    else if (capHit(p) < market * 0.7 && ovr(p) >= 72) why.push([-6 * weight("money"), `He earns $${capHit(p)}M and believes he is worth about $${market}M.`]);
    else if (capHit(p) >= market) why.push([3 * weight("money"), "He is paid well."]);
    if (p.awards.some((a) => a.startsWith(String(c.year - 1)))) why.push([4 * weight("awards"), "Last season's honours still please him."]);
    if (p.career.filter((x) => x.teamId === p.teamId).length >= 3) why.push([3 * weight("loyalty"), "He has been here for years and feels at home."]);
    if ((p.wear ?? 0) >= 60) why.push([-8, "His body is beaten up and he wants a break."]);
    if (p.captain) why.push([8, "Being captain matters to him."]);
    if (l.holdouts[p.id]) why.push([-30, "He is holding out for a new contract."]);
    if (l.demands.includes(p.id)) why.push([-25, "He has asked to be traded."]);
  } else why.push([-5, "He is waiting for a team to call."]);
  why.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  const score = Math.round(clamp(p.morale + why.reduce((s, w) => s + w[0], 0) * 0.5, 0, 100));
  const label: MoodLabel = score >= 75 ? "Happy" : score >= 55 ? "Content" : score >= 35 ? "Unsettled" : "Unhappy";
  // Name a reason that matches the mood when there is one.
  const fits = why.find((w) => (score >= 55 ? w[0] > 0 : w[0] < 0)) ?? why[0];
  return { score, label, reason: fits?.[1] ?? "Nothing in particular is on his mind." };
}

// ---------------------------------------------------------------------------
// Talk, goals, captains

export interface ActionResult {
  ok: boolean;
  message: string;
}

/** One conversation per player per week. How it lands depends on who he is. */
export function talk(c: Career, playerId: number): ActionResult & { delta: number } {
  const l = ensureLiving(c);
  const p = c.players[playerId];
  if (!p || p.teamId !== c.userTeam) return { ok: false, delta: 0, message: "He is not on your team." };
  if (l.talked[playerId] === weekKey(c)) return { ok: false, delta: 0, message: "You already spoke with him this week." };
  l.talked[playerId] = weekKey(c);
  const r = rngFor(c.seed, "talk", c.year, c.week, c.phase, playerId);
  let delta = 4;
  let how = "He appreciates the time.";
  if (has(p, "Short fuse") && r() < 0.5) { delta = -4; how = "He snaps at you: he wants action, not talk."; }
  else if (has(p, "Mercenary")) { delta = 1; how = "He nods, but what he wants is money."; }
  else if (has(p, "Leader") || has(p, "Loyal")) { delta = 6; how = "He takes it to heart."; }
  else if (has(p, "Quiet")) { delta = 2; how = "He listens and says little."; }
  if (delta > 0 && p.focus === "playing time" && !isStarter(c, p)) { delta = 1; how = "He says words are fine, but he wants snaps."; }
  if (p.morale + delta > 100) delta = 100 - p.morale;
  bump(p, delta);
  const message = `${fullName(p)}: ${how}`;
  addNews(c, `Talk with ${fullName(p)}`, message, { kind: "talk", playerId });
  return { ok: true, delta, message };
}

export const goalOf = (c: Career, playerId: number): GoalKind | null => ensureLiving(c).goals[playerId]?.kind ?? null;

/** Sets a season goal. Meeting it lifts his morale and earns growth points; missing it stings. */
export function setGoal(c: Career, playerId: number, kind: GoalKind): ActionResult {
  const l = ensureLiving(c);
  const p = c.players[playerId];
  if (!p || p.teamId !== c.userTeam) return { ok: false, message: "He is not on your team." };
  if (l.goals[playerId]?.year === c.year) return { ok: false, message: "He already has a goal for this season." };
  l.goals[playerId] = { kind, year: c.year };
  bump(p, 2);
  const message = `${fullName(p)}'s goal: ${GOAL_LABEL[kind].toLowerCase()}.`;
  addNews(c, `New goal for ${fullName(p)}`, message, { kind: "goal", playerId });
  return { ok: true, message };
}

export const MAX_CAPTAINS = 3;
export const captains = (c: Career): Player[] => teamPlayers(c.userTeam, c.players, true).filter((p) => p.captain).sort(byOvr);

/** Names a captain, or removes the armband if he already has it. */
export function nameCaptain(c: Career, playerId: number): ActionResult {
  const p = c.players[playerId];
  if (!p || p.teamId !== c.userTeam || p.ps) return { ok: false, message: "Captains come from your active roster." };
  let message: string;
  if (p.captain) {
    p.captain = false;
    bump(p, -8);
    message = `${fullName(p)} is no longer a captain.`;
  } else {
    if (captains(c).length >= MAX_CAPTAINS) return { ok: false, message: `You already have ${MAX_CAPTAINS} captains.` };
    p.captain = true;
    bump(p, has(p, "Leader") ? 10 : 8);
    for (const x of roster(c)) if (x.id !== p.id && POS_GROUP[x.pos] === POS_GROUP[p.pos]) bump(x, has(p, "Leader") ? 2 : 1);
    message = `${fullName(p)} is named captain.`;
  }
  addNews(c, message, message, { kind: "captain", playerId });
  return { ok: true, message };
}

// ---------------------------------------------------------------------------
// Growth

export interface GrowthOption {
  attr: AttrKey;
  label: string;
  value: number;
  cost: number;
  blocked?: string;
}
export interface Growth {
  points: number;
  overall: number;
  potential: number;
  options: GrowthOption[];
}

/** Past 99 there is no ceiling, only a price: 5 points for the first one, and 3 more for each after it. */
const growthCost = (value: number) => (value >= 99 ? 5 + 3 * (value - 99) : value >= 85 ? 2 : 1);

/** A player's unspent growth points and the ratings they can raise. Only ratings that matter for his position are offered. */
export function growthOf(_c: Career, p: Player): Growth {
  const points = p.growth ?? 0;
  const rating = overall(p.pos, p.attrs);
  const options = (Object.keys(OVR_WEIGHTS[p.pos]) as AttrKey[]).map((attr): GrowthOption => {
    const value = p.attrs[attr];
    const cost = growthCost(value);
    const after = overall(p.pos, { ...p.attrs, [attr]: value + 1 });
    const blocked = value < 99 && (rating >= p.pot || after > p.pot) ? "He has reached his potential." : points < cost ? "Not enough points." : undefined;
    return { attr, label: ATTR_LABELS[attr], value, cost, blocked };
  });
  return { points, overall: rating, potential: p.pot, options };
}

/** Spends points on one rating, within his potential. */
export function spendGrowth(c: Career, playerId: number, attr: AttrKey): ActionResult {
  const p = c.players[playerId];
  if (!p || p.teamId !== c.userTeam) return { ok: false, message: "He is not on your team." };
  const o = growthOf(c, p).options.find((x) => x.attr === attr);
  if (!o) return { ok: false, message: "That rating does not matter at his position." };
  if (o.blocked) return { ok: false, message: o.blocked };
  p.attrs[attr]++;
  p.growth = (p.growth ?? 0) - o.cost;
  p.pot = Math.max(p.pot, overall(p.pos, p.attrs));
  return { ok: true, message: `${fullName(p)}: ${o.label} is now ${p.attrs[attr]}.` };
}

/** Spends everything on the ratings that count most for his position. */
export function autoSpendGrowth(p: Player) {
  const weights = OVR_WEIGHTS[p.pos];
  const keys = (Object.keys(weights) as AttrKey[]).sort((a, b) => weights[b]! - weights[a]!);
  let turn = 0;
  for (let guard = 0; guard < 60 && (p.growth ?? 0) > 0 && (overall(p.pos, p.attrs) < p.pot || keys.some((k) => p.attrs[k] >= 99)); guard++) {
    const k = keys[turn++ % keys.length];
    const cost = growthCost(p.attrs[k]);
    if ((p.growth ?? 0) < cost || (p.attrs[k] < 99 && overall(p.pos, { ...p.attrs, [k]: p.attrs[k] + 1 }) > p.pot)) continue;
    p.attrs[k]++;
    p.growth! -= cost;
  }
}

// ---------------------------------------------------------------------------
// Coordinators

export interface CoordinatorIdentity {
  coachId: number;
  name: string;
  role: "OC" | "DC";
  scheme: string;
  style: string;
  /** Offense: how much more often than average he passes (-0.12..0.12). */
  passLean: number;
  deepRate: number;
  playActionRate: number;
  screenRate: number;
  /** Defense. */
  blitzRate: number;
  manRate: number;
}

const OFF_LEAN: Record<string, [number, number, number, number]> = {
  "West Coast": [0.03, 0.1, 0.2, 0.12], "Air Raid": [0.09, 0.2, 0.14, 0.1], "Power Run": [-0.1, 0.11, 0.3, 0.06], Spread: [0.04, 0.14, 0.18, 0.13], "Pro-Style": [0, 0.13, 0.23, 0.08],
};

/** A coordinator's own habits, fixed for as long as he coaches. */
export function coordinatorIdentity(coach: Coach): CoordinatorIdentity {
  const role = coach.role === "DC" ? "DC" : "OC";
  const r = rngFor("coord", coach.id, coach.name);
  const j = () => r() * 0.06 - 0.03;
  const scheme = coach.scheme ?? (role === "OC" ? "Pro-Style" : "4-3");
  const [lean, deep, pa, screen] = OFF_LEAN[scheme] ?? OFF_LEAN["Pro-Style"];
  const blitzRate = 0.16 + r() * 0.26;
  const manRate = 0.25 + r() * 0.45;
  const style = role === "OC" ? pick(r, ["Aggressive", "Patient", "Creative", "Physical"]) : blitzRate > 0.32 ? "Pressure" : manRate > 0.55 ? "Man-to-man" : "Shell";
  return {
    coachId: coach.id, name: coach.name, role, scheme, style,
    passLean: lean + j(), deepRate: deep + j() + (style === "Aggressive" ? 0.03 : 0), playActionRate: pa + j() + (style === "Creative" ? 0.03 : 0), screenRate: screen + j(),
    blitzRate, manRate,
  };
}

export interface Tendencies {
  teamId: number;
  passRate: number;
  deepRate: number;
  playActionRate: number;
  screenRate: number;
  qbRunRate: number;
  blitzRate: number;
  manRate: number;
  fourthDownAggression: number;
  /** Who the offense looks for first. */
  featured: number[];
  notes: string[];
}

/** The AI's play mix: its coordinators' habits bent toward what its quarterback and stars do well. Pure. */
export function teamTendencies(c: Career, teamId: number): Tendencies {
  const t = c.teams[teamId];
  const oc = t.staff.OC ? coordinatorIdentity(t.staff.OC) : null;
  const dc = t.staff.DC ? coordinatorIdentity(t.staff.DC) : null;
  const healthy = teamPlayers(teamId, c.players).filter((p) => !p.injury);
  const first = (pos: Pos) => (t.depth[pos as DepthSlot] ?? []).map((id) => c.players[id]).find((p) => p && p.teamId === teamId && !p.injury) ?? healthy.filter((p) => p.pos === pos).sort(byOvr)[0];
  const qb = first("QB");
  const notes: string[] = [];
  let passRate = t.plan.passRatio / 100 + (oc?.passLean ?? 0);
  let deepRate = oc?.deepRate ?? 0.13;
  let qbRunRate = 0.03;
  const playActionRate = oc?.playActionRate ?? 0.2;
  if (qb) {
    const q = ovr(qb);
    passRate += (q - 72) * 0.003;
    deepRate += (qb.attrs.tad - 75) * 0.0025;
    if (qb.archetype === "Scrambler") { qbRunRate = 0.12; notes.push(`${fullName(qb)} is a threat to run.`); }
    if (qb.abilities?.includes("deep_sight")) { deepRate += 0.03; notes.push(`They look deep for ${fullName(qb)}.`); }
    if (q >= 82) notes.push(`The offense runs through ${fullName(qb)}.`);
    if (q < 66) notes.push("They protect their quarterback and lean on the run.");
  }
  const rb = first("RB");
  if (rb && ovr(rb) >= 82) { passRate -= 0.05; notes.push(`${fullName(rb)} gets fed.`); }
  const skill = healthy.filter((p) => ["WR", "TE", "RB"].includes(p.pos) && !p.ps);
  const appeal = (p: Player) => ovr(p) + (p.abilities?.length ?? 1) * 2;
  const featured = skill.sort((a, b) => appeal(b) - appeal(a) || a.id - b.id).slice(0, 3).map((p) => p.id);
  const star = c.players[featured[0]];
  if (star && star.pos === "WR" && star.attrs.spd >= 90) deepRate += 0.02;
  const rushers = healthy.filter((p) => (p.pos === "DE" || p.pos === "DT" || p.pos === "OLB") && ovr(p) >= 80).length;
  // A front that gets home on its own blitzes less.
  const blitzRate = (t.plan.blitz / 100 + (dc?.blitzRate ?? 0.28)) / 2 - rushers * 0.015;
  const corners = healthy.filter((p) => p.pos === "CB").sort(byOvr).slice(0, 2);
  const manRate = (dc?.manRate ?? 0.45) + corners.reduce((s, p) => s + (p.attrs.mcv - p.attrs.zcv) * 0.004, 0);
  return {
    teamId,
    passRate: clamp(passRate, 0.35, 0.72),
    deepRate: clamp(deepRate, 0.05, 0.28),
    playActionRate: clamp(playActionRate, 0.08, 0.38),
    screenRate: clamp(oc?.screenRate ?? 0.09, 0.03, 0.18),
    qbRunRate,
    blitzRate: clamp(blitzRate, 0.08, 0.5),
    manRate: clamp(manRate, 0.15, 0.8),
    fourthDownAggression: t.plan.aggression / 100,
    featured,
    notes,
  };
}

/** Coordinators on winning teams get hired away. Returns how many left. */
function coachCarousel(c: Career, st: Record<number, Standing>): number {
  const r = rngFor(c.seed, "carousel", c.year);
  let n = 0;
  for (const t of c.teams) {
    if (pct(st[t.id].w, st[t.id].l, st[t.id].t) < 0.65) continue;
    for (const role of ["OC", "DC"] as StaffRole[]) {
      const coach = t.staff[role];
      if (!coach || coach.rating < 68 || r() >= 0.35) continue;
      const user = t.id === c.userTeam;
      const next = makeCoach(r, 600000 + c.year * 100 + n++, role, user ? 56 : 63);
      t.staff[role] = next;
      if (!user) {
        if (role === "OC" && next.scheme) t.offScheme = next.scheme as typeof t.offScheme;
        if (role === "DC" && next.scheme) t.defBase = next.scheme as typeof t.defBase;
      }
      const body = `${coach.name}, the ${teamName(c, t.id)} ${role}, leaves for a bigger job. ${next.name} takes over${user ? " for now; you can hire someone else" : ""}.`;
      addNews(c, `${coach.name} is hired away`, body, { kind: "coach", teamId: t.id });
      if (user) inbox(c, "news", "Front office", `${coach.name} is hired away`, body);
    }
  }
  return n;
}

// ---------------------------------------------------------------------------
// Wear and tear

/**
 * Adds wear from a watched game. Each value is the total hit force a player took, in kilonewtons summed over hits
 * (a busy running back takes roughly 80). Simulated games are estimated from the box score instead.
 */
export function addWear(c: Career, forces: Record<number, number>) {
  const l = ensureLiving(c);
  for (const k in forces) {
    const p = c.players[Number(k)];
    const f = forces[k as unknown as number];
    if (!p || !(f > 0)) continue;
    addWearTo(p, f * 0.12 * (1 + p.injProne / 200));
    l.watched[p.id] = true;
  }
}

export const wearLabel = (p: Player): string => ((p.wear ?? 0) >= 70 ? "Battered" : (p.wear ?? 0) >= 45 ? "Banged up" : (p.wear ?? 0) >= 20 ? "Sore" : "Fresh");
/** Weekly chance that wear turns into an injury after a game. */
export const wearInjuryRisk = (p: Player): number => Math.max(0, (p.wear ?? 0) - 55) * 0.001;

const LINE_POS = new Set<Pos>(["OT", "OG", "C", "DE", "DT"]);
/** Hit force estimate for one player in a simulated game. */
export function estimateHits(p: Player, s: StatLine | undefined): number {
  const line = LINE_POS.has(p.pos) ? 34 : 14;
  return s ? line + s.rAtt * 4 + s.rec * 4 + s.sacked * 8 + s.tkl * 3 + s.pAtt * 0.3 : line;
}

/** Hook: called for every finished game. */
export function livingAfterResult(c: Career, g: ScheduledGame, result: GameResult) {
  const l = ensureLiving(c);
  mindsAfterGame(c, g, result);
  for (const x of playsAfterGame(c, g, result)) {
    if (x.team !== c.userTeam) continue;
    const word = mondayWord(x, c.teams[x.team].name);
    if (word) inbox(c, "news", "The locker room", word.title, word.body);
    for (const u of x.upgrades) { addNews(c, `${fullName(u.p)} gets better`, `${u.name}. What he does on Sundays is making him.`, { kind: "ability", playerId: u.p.id, teamId: x.team }); inbox(c, "news", "Coaching staff", `${fullName(u.p)}: ${u.name}`, "He earned it on the field."); }
  }
  delete result.plays;
  for (const inj of result.injuries ?? []) {
    const p = c.players[inj.playerId];
    if (p?.teamId === c.userTeam) addNews(c, `${fullName(p)} is hurt`, `${inj.name}: out ${inj.weeks} week${inj.weeks === 1 ? "" : "s"}.`, { kind: "injury", playerId: p.id, teamId: c.userTeam, gameId: g.id });
  }
  for (const teamId of [g.home, g.away]) {
    const t = c.teams[teamId];
    const played = new Set<number>(Object.keys(result.players ?? {}).map(Number));
    for (const slot of ["LT", "LG", "C", "RG", "RT", "LE", "DT", "RE"] as DepthSlot[]) for (const id of (t.depth[slot] ?? []).slice(0, SLOT_STARTERS[slot])) played.add(id);
    for (const id of played) {
      const p = c.players[id];
      if (p && p.teamId === teamId) l.hits[id] = estimateHits(p, result.players?.[id]);
    }
  }
  if (g.home === c.userTeam || g.away === c.userTeam) {
    const [h, a] = result.score;
    const mine = g.home === c.userTeam ? h : a;
    const theirs = g.home === c.userTeam ? a : h;
    const opp = c.teams[g.home === c.userTeam ? g.away : g.home];
    const mvp = result.mvp ? c.players[result.mvp] : undefined;
    addNews(c, `${userTeam(c).name} ${mine > theirs ? "beat" : mine < theirs ? "fall to" : "tie"} ${opp.name}`, `Final: ${mine}-${theirs}.${mvp ? ` ${fullName(mvp)} was the player of the game.` : ""}`, { kind: "game", gameId: g.id, teamId: opp.id, playerId: mvp?.id });
  }
}

function weekOfWear(c: Career, r: Rng) {
  const l = ensureLiving(c);
  for (const p of Object.values(c.players)) {
    if (p.teamId === null) continue;
    const force = l.hits[p.id];
    if (force && !l.watched[p.id]) addWearTo(p, force * 0.12 * (1 + p.injProne / 200));
    const played = !!force || !!l.watched[p.id];
    if (played && !p.injury && r() < wearInjuryRisk(p)) {
      const weeks = 1 + Math.floor(r() * 2);
      // This week's injury countdown has already run, so he misses the full number of games.
      setInjury(p, "Wear and tear strain", weeks);
      if (p.teamId === c.userTeam) inbox(c, "injury", "Team doctor", `${fullName(p)} breaks down`, `The hits have added up. ${fullName(p)} will miss ${weeks} week(s).`);
      if (p.teamId === c.userTeam) addNews(c, `${fullName(p)} breaks down`, `Heavy wear cost ${fullName(p)} ${weeks} week(s).`, { kind: "wear", playerId: p.id, teamId: p.teamId });
      else autoDepth(c.teams[p.teamId], c.players);
    }
    if (p.wear) {
      const rest = (p.age <= 25 ? 9 : p.age >= 31 ? 5 : 7) + (p.teamId === c.userTeam && c.training.focus === "Conditioning" ? 4 : 0);
      addWearTo(p, -rest);
    }
  }
  l.hits = {};
  l.watched = {};
}

// ---------------------------------------------------------------------------
// Holdouts and trade demands

const wantsMoney = (p: Player) => has(p, "Mercenary") || has(p, "Showman") || has(p, "Short fuse") || p.focus === "money";

function startHoldouts(c: Career) {
  const l = ensureLiving(c);
  const r = rngFor(c.seed, "holdout", c.year);
  let cpu = 0;
  for (const p of Object.values(c.players)) {
    if (p.teamId === null || p.ps || p.retired || p.injury || p.contract.rookie || ovr(p) < 78 || !wantsMoney(p)) continue;
    const market = marketValue(p.pos, ovr(p), p.age);
    if (capHit(p) >= market * 0.65) continue;
    const user = p.teamId === c.userTeam;
    if (r() >= (user ? 0.4 : 0.12) || (!user && cpu >= 3)) continue;
    const perYear = askingSalary(c, p);
    setInjury(p, "Holdout", user ? 3 : 1 + Math.floor(r() * 2));
    if (user) {
      l.holdouts[p.id] = { perYear, refused: 0 };
      inbox(c, "agent", "Agent", `${fullName(p)} is holding out`, `${fullName(p)} will not play until he is paid. He wants about $${perYear}M a year.`);
    } else cpu++;
    addNews(c, `${fullName(p)} holds out`, `${fullName(p)} (${p.pos}, ${c.teams[p.teamId].abbr}) is staying away until he gets a new deal.`, { kind: "holdout", playerId: p.id, teamId: p.teamId });
  }
}

/** Hook: a new contract ends a holdout. */
export function endHoldout(c: Career, p: Player) {
  const l = ensureLiving(c);
  if (p.injury?.name === "Holdout") p.injury = null;
  if (l.holdouts[p.id]) {
    delete l.holdouts[p.id];
    addNews(c, `${fullName(p)} reports`, `${fullName(p)} has a new deal and is back with the team.`, { kind: "holdout", playerId: p.id, teamId: p.teamId ?? undefined });
  }
}

/** Hook: a player was released or traded, so ties to his old club end. */
export function livingMoved(c: Career, p: Player, from?: number | null) {
  const l = ensureLiving(c);
  mindsMoved(c, p, from);
  p.captain = false;
  if (p.injury?.name === "Holdout") p.injury = null;
  delete l.holdouts[p.id];
  delete l.goals[p.id];
  l.demands = l.demands.filter((id) => id !== p.id);
  l.decisions = l.decisions.filter((d) => d.resolved || (d.playerId !== p.id && d.otherId !== p.id));
}

function demandTrade(c: Career, p: Player) {
  const l = ensureLiving(c);
  l.demands.push(p.id);
  const body = `${fullName(p)} (${p.pos}, ${c.teams[p.teamId!].abbr}) wants out. ${moodOf(c, p).reason}`;
  addNews(c, `${fullName(p)} asks for a trade`, body, { kind: "demand", playerId: p.id, teamId: p.teamId! });
  if (p.teamId === c.userTeam) inbox(c, "agent", "Agent", `${fullName(p)} asks for a trade`, body);
}

function weeklyDemands(c: Career) {
  const l = ensureLiving(c);
  if (c.phase !== "regular") return;
  // Holdouts whose clock ran out come back without a deal.
  for (const k of Object.keys(l.holdouts)) {
    const p = c.players[Number(k)];
    if (p && p.teamId === c.userTeam && p.injury?.name === "Holdout") continue;
    delete l.holdouts[Number(k)];
    if (!p || p.teamId !== c.userTeam) continue;
    bump(p, -15);
    addNews(c, `${fullName(p)} ends his holdout`, `${fullName(p)} is back without a new deal, and he is not happy.`, { kind: "holdout", playerId: p.id, teamId: p.teamId });
  }
  l.demands = l.demands.filter((id) => c.players[id] && c.players[id].teamId !== null && !c.players[id].retired);
  const r = rngFor(c.seed, "demand", c.year, c.week);
  const st = computeStandings(c.teams, c.schedule);
  for (const p of Object.values(c.players)) {
    if (p.teamId === null || p.ps || l.demands.includes(p.id) || has(p, "Loyal") || !wantsMoney(p)) continue;
    if (p.teamId === c.userTeam) {
      if (ovr(p) >= 72 && p.morale < 40 && r() < 0.2) demandTrade(c, p);
    } else if (c.week > 4 && ovr(p) >= 80 && pct(st[p.teamId].w, st[p.teamId].l, st[p.teamId].t) < 0.3 && r() < 0.03) demandTrade(c, p);
  }
}

// ---------------------------------------------------------------------------
// CPU trades

/** One trade between two computer teams, if a sensible one exists. Sellers are losing, buyers are winning and have a need. */
export function cpuTrade(c: Career, r: Rng): boolean {
  const l = ensureLiving(c);
  if (!tradeWindowOpen(c)) return false;
  const st = computeStandings(c.teams, c.schedule);
  const last = c.history[c.history.length - 1]?.standings;
  const record = (id: number) => {
    if (st[id].w + st[id].l + st[id].t >= 3) return pct(st[id].w, st[id].l, st[id].t);
    const p = last?.find((x) => x.teamId === id);
    return p ? pct(p.w, p.l, p.t) : 0.5;
  };
  const cpu = shuffle(r, c.teams.filter((t) => t.id !== c.userTeam).map((t) => t.id));
  const sellers = cpu.filter((id) => record(id) <= 0.45 || l.demands.some((pid) => c.players[pid]?.teamId === id));
  const buyers = cpu.filter((id) => record(id) >= 0.5);
  const stocks = new Map<number, Player[]>();
  const stockOf = (id: number) => stocks.get(id) ?? stocks.set(id, teamPlayers(id, c.players)).get(id)!;
  for (const buyer of buyers) {
    const theirs = teamPlayers(buyer, c.players);
    const room = capSpace(c, buyer) - 1; // costs a scan of the league, so once per buyer
    const best = (pos: Pos) => theirs.filter((p) => p.pos === pos && !p.injury).reduce((m, p) => Math.max(m, ovr(p)), 0);
    for (const seller of sellers) {
      if (seller === buyer) continue;
      const stock = stockOf(seller)
        .filter((p) => !p.injury && (l.demands.includes(p.id) || (p.age >= 26 && p.pos !== "QB")) && ovr(p) >= 70 && ovr(p) >= best(p.pos) + 3 && capHit(p) <= room)
        .sort(byOvr);
      const target = stock[0];
      if (!target) continue;
      const value = playerTradeValue(target) * (l.demands.includes(target.id) ? 0.8 : 1);
      const picks = c.picks.filter((p) => p.owner === buyer && p.playerId === undefined).sort((a, b) => pickValue(c, b) - pickValue(c, a));
      const paid = [];
      let sum = 0;
      for (const pk of picks) {
        if (paid.length >= 3 || sum >= value * 0.85) break;
        if (sum + pickValue(c, pk) <= value * 1.25) { paid.push(pk); sum += pickValue(c, pk); }
      }
      if (sum < value * 0.75) continue;
      // Keep the roster at size: the man he replaces goes the other way.
      let back: Player | undefined;
      if (theirs.length >= rosterLimit(c)) {
        back = theirs.filter((p) => p.pos === target.pos).sort(byOvr).pop() ?? theirs.slice().sort(byOvr).pop();
        if (back && capHit(back) > capSpace(c, seller) + capHit(target)) continue;
      }
      for (const [p, from, to] of [[target, seller, buyer], ...(back ? [[back, buyer, seller]] : [])] as Array<[Player, number, number]>) {
        removeFromDepth(c.teams[from], p.id);
        livingMoved(c, p);
        p.teamId = to;
        p.ps = false;
      }
      for (const pk of paid) pk.owner = seller;
      autoDepth(c.teams[buyer], c.players);
      autoDepth(c.teams[seller], c.players);
      const body = `${teamName(c, buyer)} get ${target.pos} ${fullName(target)} (${ovr(target)}) from ${teamName(c, seller)} for ${paid.map((p) => pickLabel(p, c.teams)).join(", ")}${back ? ` and ${back.pos} ${fullName(back)}` : ""}.`;
      addNews(c, `Trade: ${fullName(target)} to ${c.teams[buyer].abbr}`, body, { kind: "trade", playerId: target.id, teamId: buyer });
      if (ovr(target) >= 78) inbox(c, "news", (c.mode === "nfl" ? "NFL Network" : "Zuno Sports Network"), `${c.teams[buyer].name} trade for ${fullName(target)}`, body);
      return true;
    }
  }
  return false;
}

/** Hook: draft day is busy. */
export function livingDraftDay(c: Career) {
  const r = rngFor(c.seed, "drafttrades", c.year);
  for (let i = 0; i < 4; i++) if (r() < 0.6) cpuTrade(c, r);
}

// ---------------------------------------------------------------------------
// Undrafted rookies

/** Hook: the draft is over; whoever was not picked can be called during camp. */
export function livingUndrafted(c: Career, ids: number[]) {
  const l = ensureLiving(c);
  l.undrafted = ids.filter((id) => c.players[id]);
  const best = l.undrafted.map((id) => c.players[id]).sort(byOvr)[0];
  if (best) addNews(c, "Undrafted rookies are on the phone", `${l.undrafted.length} rookies went undrafted. The best of them is ${best.pos} ${fullName(best)} (${ovr(best)}). Sign them before camp ends.`, { kind: "rookie", playerId: best.id });
}

/** Undrafted rookies you can still sign, best first. Empty outside training camp. */
export function undraftedWindow(c: Career): Player[] {
  if (c.phase !== "camp") return [];
  return ensureLiving(c).undrafted.map((id) => c.players[id]).filter((p) => p && p.teamId === null).sort(byOvr);
}

export function signUndrafted(c: Career, playerId: number): ActionResult {
  if (!undraftedWindow(c).some((p) => p.id === playerId)) return { ok: false, message: "He is not available as an undrafted rookie." };
  const p = c.players[playerId];
  let message = signToPs(c, playerId);
  if (p.teamId !== c.userTeam) {
    const res = signPlayer(c, playerId, c.userTeam, { years: 1, salary: 0.9, guarantee: 0, incentives: 0 }, true);
    if (!res.ok) return res;
    message = res.message;
  }
  ensureLiving(c).undrafted = ensureLiving(c).undrafted.filter((id) => id !== playerId);
  addNews(c, `${fullName(p)} signs`, message, { kind: "rookie", playerId, teamId: c.userTeam });
  return { ok: true, message };
}

// ---------------------------------------------------------------------------
// Weekly decisions

const ch = (id: string, label: string, effect: string, disabled?: string): Choice => ({ id, label, effect, disabled });
const who = (p: Player) => `${p.pos} ${fullName(p)}`;

function losingStreak(c: Career): number {
  return -Math.min(0, computeStandings(c.teams, c.schedule)[c.userTeam].streak);
}

/** A starter at his position who is behind him, if any. */
function manAhead(c: Career, p: Player): { slot: DepthSlot; starter: Player } | null {
  const depth = userTeam(c).depth;
  for (const k in depth) {
    const slot = k as DepthSlot;
    if (slot === "KR" || slot === "PR") continue;
    const list = depth[slot]!;
    const at = list.indexOf(p.id);
    if (at < SLOT_STARTERS[slot]) continue;
    const starter = c.players[list[SLOT_STARTERS[slot] - 1]];
    if (starter && starter.pos === p.pos) return { slot, starter };
  }
  return null;
}

type Candidate = { priority: number; d: Omit<Decision, "id"> };

function candidates(c: Career): Candidate[] {
  const l = ensureLiving(c);
  const out: Candidate[] = [];
  const mine = roster(c).sort(byOvr);
  const tradeClosed = tradeWindowOpen(c) ? undefined : "The trade deadline has passed.";
  const cannotPay = (p: Player, perYear: number) => (refusesTeam(c, p.id) ? "He walked away from talks this season." : perYear - capHit(p) > capSpace(c, c.userTeam) + 0.01 ? "Not enough cap space." : undefined);
  const push = (priority: number, d: Omit<Decision, "id">) => out.push({ priority, d });

  for (const k in l.holdouts) {
    const p = c.players[Number(k)];
    if (!p || p.teamId !== c.userTeam) continue;
    const { perYear } = l.holdouts[p.id];
    push(100, { kind: "holdout", playerId: p.id, title: `${fullName(p)} is holding out`, stakes: `He misses games until this ends. He wants about $${perYear}M a year and earns $${capHit(p)}M.`, choices: [
      ch("pay", "Pay him", `New deal at $${perYear}M a year. He plays again and his morale rises.`, cannotPay(p, perYear)),
      ch("stand", "Stand firm", "He stays out and his morale drops. The owner likes the discipline."),
      ch("shop", "Shop him", "Ask around for a trade offer. His morale rises a little.", tradeClosed),
    ] });
  }
  for (const id of l.demands) {
    const p = c.players[id];
    if (!p || p.teamId !== c.userTeam || l.holdouts[id]) continue;
    push(90, { kind: "demand", playerId: id, title: `${fullName(p)} wants a trade`, stakes: moodOf(c, p).reason, choices: [
      ch("shop", "Look for a trade", "Ask around for offers. He calms down while you do.", tradeClosed),
      ch("promise", "Promise him a bigger role", "He withdraws the request and you owe him a starting job this season."),
      ch("refuse", "Refuse", "The request is closed, but his morale drops hard."),
    ] });
  }
  const streak = losingStreak(c);
  if (streak >= 2) push(80, { kind: "losses", title: `${streak} straight losses`, stakes: "The locker room is waiting to see what you do.", choices: [
    ch("meeting", "Players-only meeting", "Everyone's morale +5, but the long week adds a little fatigue."),
    ch("hard", "Harder practices", "Hard training: more growth for young players, more injury risk, morale -3."),
    ch("rest", "Give them rest", "Light training: wear and fatigue drop, morale +2, veterans study film."),
  ] });
  const worn = mine.filter((p) => (p.wear ?? 0) >= 45 && !p.injury).sort((a, b) => (b.wear ?? 0) - (a.wear ?? 0))[0];
  if (worn) push(75, { kind: "wear", playerId: worn.id, title: `${fullName(worn)} is ${wearLabel(worn).toLowerCase()}`, stakes: `Wear ${Math.round(worn.wear!)} of 100. Over 55 he risks a strain every game.`, choices: [
    ch("rest", "Sit him this week", "Wear -30 and he drops to backup for now. He does not love it."),
    ch("manage", "Limit his practice", "Wear -12 and fresh legs on game day."),
    ch("play", "Play him as usual", "Morale +4 and a growth point, wear +8."),
  ] });
  const hurt = mine.filter((p) => p.injury && !p.injury.ir && p.injury.name !== "Holdout" && ovr(p) >= (c.level === "hs" ? 50 : c.level ? 62 : 68))[0];
  if (hurt) push(70, { kind: "injury", playerId: hurt.id, title: `${fullName(hurt)}: ${hurt.injury!.name.toLowerCase()}`, stakes: `Out ${hurt.injury!.weeks} week(s). He is rated ${ovr(hurt)}.`, choices: [
    ch("play", "Ask him to play through it", "He plays at lower ratings and could make it worse.", hurt.injury!.weeks > 6 ? "Too badly hurt." : undefined),
    ch("rest", "Let him heal", "Morale +3 and a growth point from film study."),
    ...(c.level ? [] : [ch("ir", "Injured reserve", "Frees his roster spot.", hurt.injury!.weeks < 4 ? "Needs an injury of 4 weeks or more." : undefined)]),
  ] });
  const expiring = c.week <= 12 ? mine.filter((p) => p.contract.years.length === 1 && ovr(p) >= 72 && p.age <= 32 && !p.contract.tagged)[0] : undefined;
  if (expiring) {
    const ask = askingSalary(c, expiring);
    push(60, { kind: "contract", playerId: expiring.id, title: `${fullName(expiring)}'s deal is ending`, stakes: `He is rated ${ovr(expiring)} and asks $${ask}M a year over ${askingYears(expiring)}.`, choices: [
      ch("extend", "Extend him now", `Signs for $${ask}M a year. Morale +8.`, cannotPay(expiring, ask)),
      ch("prove", "Make him prove it", "He gets a production goal for the season. Morale -4."),
      ch("shop", "Listen to offers", "Ask around for a trade. Morale -8.", tradeClosed),
    ] });
  }
  for (const p of mine) {
    if (isStarter(c, p) || p.injury || ovr(p) < (p.focus === "playing time" ? 64 : 68) - (c.level === "hs" ? 16 : c.level ? 6 : 0)) continue;
    const ahead = manAhead(c, p);
    if (!ahead || ovr(p) < ovr(ahead.starter) - (p.focus === "playing time" ? 7 : 4)) continue;
    push(55, { kind: "snaps", playerId: p.id, otherId: ahead.starter.id, title: `${fullName(p)} wants more snaps`, stakes: `He is rated ${ovr(p)}; ${fullName(ahead.starter)} starts ahead of him at ${ovr(ahead.starter)}.`, choices: [
      ch("start", "Give him the job", `He starts. ${fullName(ahead.starter)} moves to the bench and is unhappy.`),
      ch("rotate", "Promise him a rotation", "Morale +3, a growth point and a goal to earn the job."),
      ch("bench", "Keep things as they are", `His morale drops. ${fullName(ahead.starter)} grows in confidence.`),
    ] });
    break;
  }
  for (const s of storiesFor(c, userGame(c)).slice(0, 2)) push(s.weight, { kind: "story", tale: s.tale, playerId: s.playerId, otherId: s.otherId, title: s.title, stakes: s.stakes, choices: s.choices.map((x) => ch(x.id, x.label, x.effect)) });
  if (captains(c).length === 0 && mine.length >= 2) {
    const pool = mine.slice().sort((a, b) => (has(b, "Leader") ? 8 : 0) + ovr(b) - (has(a, "Leader") ? 8 : 0) - ovr(a)).slice(0, 2);
    push(52, { kind: "captain", playerId: pool[0].id, otherId: pool[1].id, title: "Name a captain", stakes: "A captain is happier and lifts his position group.", choices: [
      ch("first", who(pool[0]), "Captain: his morale +8 or more, his group +1."),
      ch("second", who(pool[1]), "Captain: his morale +8 or more, his group +1."),
      ch("wait", "Not yet", "The two of them compete for it: a growth point each."),
    ] });
  }
  const young = mine.filter((p) => p.yrs <= 2 && p.age <= 25 && !p.injury && ovr(p) < p.pot).sort((a, b) => b.pot - ovr(b) - (a.pot - ovr(a)) || a.id - b.id)[c.week % 3];
  if (young) {
    const mentor = mine.find((p) => p.id !== young.id && POS_GROUP[p.pos] === POS_GROUP[young.pos] && (c.level ? p.yrs >= 3 : p.age >= 28));
    push(30, { kind: "young", playerId: young.id, otherId: mentor?.id, title: `A plan for ${fullName(young)}`, stakes: `Rated ${ovr(young)} with room to reach ${young.pot}.`, choices: [
      ch("reps", "Extra reps", "2 growth points, wear +6."),
      ch("mentor", "Pair him with a veteran", mentor ? `1 growth point, and ${fullName(mentor)} enjoys teaching.` : "1 growth point.", mentor ? undefined : "No veteran at his position."),
      ch("pace", "Bring him along slowly", "Morale +4 and 1 growth point, no extra wear."),
    ] });
  }
  push(10, { kind: "practice", title: "This week's practice", stakes: `Current focus: ${c.training.focus}. Pick where the work goes.`, choices: [
    ch("offense", "Offense", "Focus on offense; a growth point for its two best young players."),
    ch("defense", "Defense", "Focus on defense; a growth point for its two best young players."),
    ch("recovery", "Recovery", "Conditioning week: wear -8 for everyone, fatigue gone."),
  ] });
  return out;
}

function campCandidates(c: Career): Candidate[] {
  return undraftedWindow(c).slice(0, 2).map((p) => ({ priority: 50, d: { kind: "undrafted" as const, playerId: p.id, title: `Undrafted: ${who(p)}`, stakes: `Rated ${ovr(p)}. Other clubs sign him if you wait until camp ends.`, choices: [
    ch("sign", "Sign him", "He joins your practice squad or roster."),
    ch("pass", "Pass", "He is off your list."),
  ] } }));
}

/** This week's decisions: two to four of them in season, built from your team's actual state. */
export function weeklyDecisions(c: Career): Decision[] {
  const l = ensureLiving(c);
  const key = weekKey(c);
  if (l.key === key) return l.decisions;
  const inSeason = c.phase === "regular" || (c.phase === "playoffs" && !!userGame(c));
  const pool = c.phase === "camp" ? (c.level ? [] : campCandidates(c)) : inSeason ? candidates(c) : [];
  const r = rngFor(c.seed, "decisions", c.year, c.week, c.phase);
  const scored = pool.map((x) => ({ d: x.d, score: x.priority + r() * 8 - (l.lastKinds.includes(x.d.kind) && x.priority < 90 ? 35 : 0), urgent: x.priority >= 50 }));
  scored.sort((a, b) => b.score - a.score);
  const count = clamp(scored.filter((x) => x.urgent).length, 2, 4);
  l.decisions = scored.slice(0, count).map(({ d }) => ({ ...d, id: `${key}:${d.kind}${d.tale ?? ""}:${d.playerId ?? 0}` }));
  l.lastKinds = l.decisions.map((d) => d.kind);
  l.key = key;
  return l.decisions;
}

/** Puts the other club's offer for one of your players on the table. */
function solicitOffer(c: Career, p: Player): string {
  const r = rngFor(c.seed, "shop", c.year, c.week, p.id);
  const want = playerTradeValue(p);
  for (const t of shuffle(r, c.teams.filter((x) => x.id !== c.userTeam))) {
    const picks = c.picks.filter((x) => x.owner === t.id && x.playerId === undefined).sort((a, b) => pickValue(c, b) - pickValue(c, a));
    const get: string[] = [];
    let v = 0;
    for (const pk of picks) if (get.length < 3 && v < want * 0.8 && v + pickValue(c, pk) <= want * 1.15) { get.push(pickKey(pk)); v += pickValue(c, pk); }
    if (!get.length || capSpace(c, t.id) < capHit(p)) continue;
    const id = c.nextId++;
    c.offers.push({ id, fromTeam: t.id, give: { players: [p.id], picks: [] }, get: { players: [], picks: get } });
    inbox(c, "trade", `${t.city} GM`, `Offer for ${fullName(p)}`, `${t.city} make an offer for ${fullName(p)}. Open Trades to see it.`, id);
    return `${t.city} make an offer. You can answer it under Trades.`;
  }
  return "Nobody is willing to make an offer yet.";
}

function startAhead(c: Career, p: Player, over: Player) {
  const depth = userTeam(c).depth;
  for (const k in depth) {
    const list = depth[k as DepthSlot]!;
    const a = list.indexOf(p.id);
    const b = list.indexOf(over.id);
    if (a > b && b >= 0) { list[a] = over.id; list[b] = p.id; }
  }
}

function moveDown(c: Career, p: Player) {
  const depth = userTeam(c).depth;
  for (const k in depth) {
    const slot = k as DepthSlot;
    const list = depth[slot]!;
    const a = list.indexOf(p.id);
    const need = SLOT_STARTERS[slot];
    if (a >= 0 && a < need && list.length > need) { list[a] = list[need]; list[need] = p.id; }
  }
}

function apply(c: Career, d: Decision, choice: string): ActionResult {
  const l = ensureLiving(c);
  const p = d.playerId !== undefined ? c.players[d.playerId] : undefined;
  const other = d.otherId !== undefined ? c.players[d.otherId] : undefined;
  const ok = (message: string): ActionResult => ({ ok: true, message });
  const mine = roster(c);
  if (d.kind === "story") { const said = p && d.tale ? tellStory(c, d.tale, choice, p, other, userGame(c)) : null; return said ? ok(said) : { ok: false, message: "That moment has passed." }; }
  const young = (filter: (x: Player) => boolean, n: number) => mine.filter((x) => x.age <= 26 && !x.injury && filter(x)).sort(byOvr).slice(0, n);
  switch (`${d.kind}:${choice}`) {
    case "holdout:pay": {
      const perYear = l.holdouts[p!.id].perYear;
      const res = signPlayer(c, p!.id, c.userTeam, { years: askingYears(p!), salary: perYear, guarantee: 0.5, incentives: 0 }, true);
      if (!res.ok) return res;
      // The raise starts now, not only when the old year runs out.
      const year = p!.contract.years[0];
      year.cap = Math.max(year.cap, perYear);
      bump(p!, 12);
      return ok(res.message);
    }
    case "holdout:stand":
      l.holdouts[p!.id].refused++;
      bump(p!, -8);
      c.jobSecurity = clamp(c.jobSecurity + 1, 0, 100);
      return ok(`${fullName(p!)} stays away.`);
    case "holdout:shop": { bump(p!, 4); l.holdouts[p!.id].refused++; return ok(solicitOffer(c, p!)); }
    case "demand:shop": { bump(p!, 4); l.demands = l.demands.filter((id) => id !== p!.id); return ok(solicitOffer(c, p!)); }
    case "demand:promise":
      l.demands = l.demands.filter((id) => id !== p!.id);
      l.goals[p!.id] = { kind: "starter", year: c.year };
      bump(p!, 10);
      return ok(`${fullName(p!)} takes you at your word.`);
    case "demand:refuse":
      l.demands = l.demands.filter((id) => id !== p!.id);
      bump(p!, -12);
      return ok(`${fullName(p!)} is told he is staying.`);
    case "losses:meeting":
      for (const x of mine) { bump(x, 5); x.fatigue = Math.min(100, x.fatigue + 3); }
      return ok("The players clear the air.");
    case "losses:hard":
      c.training.intensity = "Hard";
      for (const x of mine) bump(x, -3);
      for (const x of young(() => true, 6)) earn(x, 1);
      return ok("Practices are tougher now.");
    case "losses:rest":
      c.training.intensity = "Light";
      for (const x of mine) { bump(x, 2); x.fatigue = 0; addWearTo(x, -6); if (x.age >= 29) earn(x, 1); }
      return ok("Everyone gets a lighter week.");
    case "wear:rest": addWearTo(p!, -30); bump(p!, -3); moveDown(c, p!); return ok(`${fullName(p!)} rests.`);
    case "wear:manage": addWearTo(p!, -12); p!.fatigue = 0; return ok(`${fullName(p!)} practices lightly.`);
    case "wear:play": addWearTo(p!, 8); bump(p!, 4); earn(p!, 1); return ok(`${fullName(p!)} keeps playing.`);
    case "injury:play": return { ok: !!p!.injury, message: playThrough(c, p!.id) };
    case "injury:rest": bump(p!, 3); earn(p!, 1); return ok(`${fullName(p!)} concentrates on getting healthy.`);
    case "injury:ir": { const message = toggleIR(c, p!.id); return { ok: !!p!.injury?.ir, message }; }
    case "contract:extend": {
      const res = signPlayer(c, p!.id, c.userTeam, { years: askingYears(p!), salary: askingSalary(c, p!), guarantee: 0.5, incentives: 0 }, true);
      return res;
    }
    case "contract:prove": bump(p!, -4); l.goals[p!.id] = { kind: "produce", year: c.year }; return ok(`${fullName(p!)} has something to prove.`);
    case "contract:shop": { bump(p!, -8); l.goals[p!.id] = { kind: "produce", year: c.year }; return ok(solicitOffer(c, p!)); }
    case "snaps:start":
      startAhead(c, p!, other!);
      bump(p!, 8);
      bump(other!, -7);
      return ok(`${fullName(p!)} is the new starter.`);
    case "snaps:rotate": bump(p!, 3); earn(p!, 1); l.goals[p!.id] = { kind: "starter", year: c.year }; return ok(`${fullName(p!)} accepts the challenge.`);
    case "snaps:bench": bump(p!, -6); earn(other!, 1); return ok("The depth chart stays.");
    case "captain:first": return nameCaptain(c, p!.id);
    case "captain:second": return nameCaptain(c, other!.id);
    case "captain:wait": earn(p!, 1); earn(other!, 1); return ok("The armband stays in the drawer.");
    case "young:reps": earn(p!, 2); addWearTo(p!, 6); return ok(`${fullName(p!)} gets extra work.`);
    case "young:mentor": earn(p!, 1); bump(other!, 4); earn(other!, 1); return ok(`${fullName(other!)} takes him under his wing.`);
    case "young:pace": bump(p!, 4); earn(p!, 1); return ok(`${fullName(p!)} is brought along steadily.`);
    case "practice:offense":
    case "practice:defense": {
      const offense = choice === "offense";
      c.training.focus = offense ? "Offense" : "Defense";
      const groups = offense ? ["QB", "RB", "WR", "OL"] : ["DL", "LB", "DB"];
      const picked = young((x) => groups.includes(POS_GROUP[x.pos]), 2);
      for (const x of picked.length ? picked : mine.slice(0, 1)) earn(x, 1);
      return ok(`Practice leans to the ${choice}.`);
    }
    case "practice:recovery":
      c.training.focus = "Conditioning";
      for (const x of mine) { addWearTo(x, -8); x.fatigue = 0; }
      return ok("A recovery week.");
    case "undrafted:sign": return signUndrafted(c, p!.id);
    case "undrafted:pass": l.undrafted = l.undrafted.filter((id) => id !== p!.id); return ok(`You pass on ${fullName(p!)}.`);
    default: return { ok: false, message: "That is not one of the choices." };
  }
}

/** Makes one of this week's decisions. A failed or disabled choice leaves the decision open. */
export function decide(c: Career, id: string, choice: string): ActionResult {
  const d = weeklyDecisions(c).find((x) => x.id === id);
  if (!d) return { ok: false, message: "That decision has passed." };
  if (d.resolved) return { ok: false, message: "Already decided." };
  const option = d.choices.find((x) => x.id === choice);
  if (!option) return { ok: false, message: "That is not one of the choices." };
  if (option.disabled) return { ok: false, message: option.disabled };
  const res = apply(c, d, choice);
  if (!res.ok) return res;
  d.resolved = choice;
  d.result = res.message;
  addNews(c, `${d.title}: ${option.label}`, res.message, { kind: d.kind === "story" ? "story" : "decision", playerId: d.playerId, teamId: c.userTeam });
  return res;
}

// ---------------------------------------------------------------------------
// Delegation

export interface StaffPlan {
  decisionId: string;
  choiceId: string;
  label: string;
  /** What will happen if you let them. */
  preview: string;
  why: string;
}

/** What your staff would do with a decision. Changes nothing. */
export function staffPlan(c: Career, decision: Decision | string): StaffPlan | null {
  const d = typeof decision === "string" ? weeklyDecisions(c).find((x) => x.id === decision) : decision;
  if (!d || d.resolved) return null;
  const p = d.playerId !== undefined ? c.players[d.playerId] : undefined;
  const t = userTeam(c);
  const offense = !p || ["QB", "RB", "WR", "OL"].includes(POS_GROUP[p.pos]);
  const coach = t.staff[offense ? "OC" : "DC"];
  const name = coach?.name ?? "Your staff";
  const want = ((): [string, string] => {
    switch (d.kind) {
      case "holdout": return p && ovr(p) >= 82 ? ["pay", "he is too good to lose"] : ["stand", "nobody is bigger than the team"];
      case "demand": return ["promise", "he is worth keeping"];
      case "losses": return c.training.intensity === "Hard" ? ["rest", "they are tired"] : ["meeting", "the room needs to talk"];
      case "wear": return (p?.wear ?? 0) >= 65 ? ["rest", "one week off beats a month off"] : ["manage", "he can play if practice is light"];
      case "injury": return (p?.injury?.weeks ?? 0) >= 4 ? ["ir", "we need the roster spot"] : ["rest", "there is no sense risking it"];
      case "contract": return p && ovr(p) >= 78 ? ["extend", "he will only get dearer"] : ["prove", "let him earn it"];
      case "snaps": return p && d.otherId !== undefined && ovr(p) > ovr(c.players[d.otherId]) ? ["start", "he is the better player"] : ["rotate", "competition is good for both"];
      case "captain": return ["first", "the room already follows him"];
      case "young": return d.choices.some((x) => x.id === "mentor" && !x.disabled) ? ["mentor", "he learns fastest beside a veteran"] : ["pace", "no need to rush him"];
      case "practice": return roster(c).some((x) => (x.wear ?? 0) >= 40) ? ["recovery", "too many players are sore"] : (coach?.rating ?? 60) % 2 ? ["offense", "the offense needs the work"] : ["defense", "the defense needs the work"];
      case "story": {
        // The staff pick what suits the man.
        const best = d.choices.slice().sort((a, b) => ["This could", "He will not", "Hard to", "He should", "He will love"].findIndex((x) => b.effect.includes(x)) - ["This could", "He will not", "Hard to", "He should", "He will love"].findIndex((x) => a.effect.includes(x)))[0];
        return [best.id, "that is the way to reach him"];
      }
      case "undrafted": return p && p.pot >= 68 ? ["sign", "there is upside here"] : ["pass", "we have better options"];
    }
  })();
  const option = d.choices.find((x) => x.id === want[0] && !x.disabled) ?? d.choices.filter((x) => !x.disabled).pop();
  if (!option) return null;
  return { decisionId: d.id, choiceId: option.id, label: option.label, preview: option.effect, why: option.id === want[0] ? `${name} says ${want[1]}.` : `${name} would take the only workable option.` };
}

/** Lets the staff make the call they previewed. */
export function delegate(c: Career, decision: Decision | string): ActionResult {
  const plan = staffPlan(c, decision);
  if (!plan) return { ok: false, message: "There is nothing to hand over." };
  return decide(c, plan.decisionId, plan.choiceId);
}

// ---------------------------------------------------------------------------
// Season flow

function weeklyGrowth(c: Career, r: Rng) {
  if (c.phase !== "regular") return;
  for (const p of Object.values(c.players)) {
    if (p.teamId === null || p.injury || p.retired) continue;
    const coach = c.teams[p.teamId].staff[POS_GROUP[p.pos] as StaffRole];
    const ageF = p.age <= 24 ? 1.4 : p.age <= 27 ? 1 : p.age <= 30 ? 0.5 : 0.2;
    const hard = p.teamId === c.userTeam && c.training.intensity === "Hard" ? 1.25 : 1;
    const chance = 0.07 * (0.5 + p.work / 100) * ageF * (1 + (coach?.dev ?? 1) * 0.08) * (c.seasonStats[p.id] ? 1.3 : 1) * (has(p, "Grinder") ? 1.25 : 1) * hard;
    if (r() < chance) earn(p, 1);
  }
}

function weeklyMorale(c: Career) {
  const st = computeStandings(c.teams, c.schedule)[c.userTeam];
  const winPct = pct(st.w, st.l, st.t);
  const leaders = new Set(captains(c).filter((p) => has(p, "Leader") || has(p, "Mentor")).map((p) => POS_GROUP[p.pos]));
  for (const p of roster(c)) {
    if (p.focus === "playing time" && ovr(p) >= 66 && !isStarter(c, p)) bump(p, -2);
    else if (p.focus === "winning" && st.w + st.l >= 3) bump(p, winPct >= 0.6 ? 1 : winPct <= 0.35 ? -1 : 0);
    else if (!c.level && p.focus === "money" && ovr(p) >= 74 && capHit(p) < marketValue(p.pos, ovr(p), p.age) * 0.65) bump(p, -1);
    if (p.morale < 60 && leaders.has(POS_GROUP[p.pos])) bump(p, 1);
  }
}

/** Hook: the end of every regular season and playoff week. */
export function livingWeekEnd(c: Career) {
  const r = rngFor(c.seed, "living", c.year, c.week, c.phase);
  weekOfWear(c, r);
  mindsAfterWeek(c);
  playsAfterWeek(c);
  weeklyGrowth(c, r);
  if (c.phase !== "regular") return;
  weeklyMorale(c);
  // Nobody at a school can be traded, or ask to be.
  if (c.level) return;
  weeklyDemands(c);
  const deadline = c.week >= TRADE_DEADLINE_WEEK - 2;
  if (c.week < TRADE_DEADLINE_WEEK) for (let i = 0; i < (deadline ? 3 : 1); i++) if (r() < (deadline ? 0.55 : 0.15)) cpuTrade(c, r);
}

/** How much a player produced this season, on a scale that only compares within a position. */
function production(p: Player, s: StatLine): number {
  switch (POS_GROUP[p.pos]) {
    case "QB": return s.pYds / 25 + s.pTd * 4 - s.pInt * 3 + s.rYds / 15;
    case "RB": case "WR": return (s.rYds + s.recYds) / 10 + (s.rTd + s.recTd) * 6;
    case "DL": case "LB": case "DB": return s.tkl * 0.8 + s.sck * 4 + s.dInt * 5 + s.pd * 1.5 + s.ff * 3;
    case "ST": return s.fgm * 3 + s.puntYds / 200;
    default: return ovr(p); // linemen have no box score
  }
}

/** Abilities are earned, upgraded and lost on performance, coaching and age. */
function progressAbilities(c: Career) {
  const r = rngFor(c.seed, "abilities", c.year);
  const played: Partial<Record<Pos, Array<{ p: Player; v: number }>>> = {};
  const onTeam = Object.values(c.players).filter((p) => p.teamId !== null && !p.retired);
  for (const p of onTeam) {
    const s = c.seasonStats[p.id];
    const line = POS_GROUP[p.pos] === "OL" && isStarter(c, p);
    if ((s && s.gp >= 8) || line) (played[p.pos] ??= []).push({ p, v: s ? production(p, s) : ovr(p) });
  }
  const rank = new Map<number, number>(); // share of his position he out-produced
  for (const list of Object.values(played)) {
    list.sort((a, b) => a.v - b.v || a.p.id - b.p.id);
    list.forEach((x, i) => rank.set(x.p.id, list.length > 1 ? i / (list.length - 1) : 1));
  }
  const report = (p: Player, title: string, body: string, always = false) => {
    if (p.teamId !== c.userTeam && !always) return;
    addNews(c, title, body, { kind: "ability", playerId: p.id, teamId: p.teamId! });
    if (p.teamId === c.userTeam) inbox(c, "news", "Coaching staff", title, body);
  };
  for (const p of onTeam) {
    const share = rank.get(p.id) ?? 0;
    const coach = c.teams[p.teamId!].staff[POS_GROUP[p.pos] as StaffRole];
    const teaching = 0.7 + (coach?.dev ?? 1) * 0.1;
    const have = p.abilities ?? [];
    const learned = have.filter((id) => abilityOf(id)?.tier === "ability");
    const big = have.find((id) => abilityOf(id)?.tier === "takeover");
    const great = share >= 0.88 && ovr(p) >= (c.level === "hs" ? 56 : c.level ? 66 : 70);
    const breakout = p.age <= 25 && share >= 0.6 && p.work >= 70;
    if (learned.length < ABILITY_SLOTS[p.dev] && r() < (great ? 0.45 : breakout ? 0.1 : 0) * teaching) {
      const a = nextAbility(p, have);
      if (a) {
        p.abilities = [...have, a.id];
        report(p, `${fullName(p)} earns ${a.name}`, a.text);
      }
      continue;
    }
    const honours = p.awards.filter((x) => /All-(Pro|American|State)/.test(x)).length;
    if (great && p.age <= 29 && p.dev === "Normal" && learned.length >= 1 && r() < 0.2 * teaching) {
      p.dev = "Star";
      report(p, `${fullName(p)} is now a Star`, `${fullName(p)} has taken the next step and can learn another ability.`);
    } else if (great && p.age <= 29 && p.dev === "Star" && honours >= 2 && ovr(p) >= 84 && r() < 0.35 * teaching) {
      p.dev = "Superstar";
      const t = takeoverFor(p);
      if (t && !big) p.abilities = [...have, t.id];
      report(p, `${fullName(p)} becomes a Superstar`, t ? `New takeover: ${t.name}. ${t.text}` : "He is among the very best.", true);
    } else if (p.age >= 31 && share < 0.6 && r() < 0.25 + (p.age - 31) * 0.1) {
      const lost = big ?? learned[learned.length - 1];
      if (!lost) continue;
      p.abilities = have.filter((id) => id !== lost);
      if (big) p.dev = "Star";
      report(p, `${fullName(p)} loses ${abilityOf(lost)!.name}`, `At ${p.age}, ${fullName(p)} can no longer do it the way he did.`);
    }
  }
}

function judgeGoals(c: Career, st: Record<number, Standing>) {
  const l = ensureLiving(c);
  for (const k of Object.keys(l.goals)) {
    const p = c.players[Number(k)];
    const g = l.goals[Number(k)];
    delete l.goals[Number(k)];
    if (!p || p.teamId !== c.userTeam || g.year !== c.year) continue;
    const s = c.seasonStats[p.id];
    const met =
      g.kind === "starter" ? isStarter(c, p)
      : g.kind === "win" ? st[c.userTeam].w > st[c.userTeam].l
      : g.kind === "healthy" ? (s?.gp ?? 0) >= (c.level === "hs" ? 8 : c.level ? 10 : 14)
      : !!s && production(p, s) > 0 && Object.values(c.players).filter((x) => x.pos === p.pos && x.teamId !== null && c.seasonStats[x.id] && production(x, c.seasonStats[x.id]) > production(p, s)).length < 10;
    bump(p, met ? 8 : -5);
    if (met) earn(p, 3);
    addNews(c, `${fullName(p)} ${met ? "met" : "missed"} his goal`, `${GOAL_LABEL[g.kind]}: ${met ? "done" : "not this season"}.`, { kind: "goal", playerId: p.id, teamId: c.userTeam });
  }
}

/** Hook: the championship has been played. Runs before the offseason ages anyone. */
export function livingSeasonEnd(c: Career, st: Record<number, Standing>) {
  const l = ensureLiving(c);
  judgeGoals(c, st);
  progressAbilities(c);
  coachCarousel(c, st);
  // Computer teams spend their growth points; yours wait for you.
  for (const p of Object.values(c.players)) if (p.teamId !== null && p.teamId !== c.userTeam && p.growth) autoSpendGrowth(p);
  for (const p of Object.values(c.players)) if (p.wear) p.wear = Math.round(p.wear * 2) / 10;
  l.holdouts = {};
  l.demands = [];
}

/** Hook: training camp opens. Unhappy stars decide whether to show up. */
export function livingCamp(c: Career) {
  startHoldouts(c);
}

/** Hook: a new regular season. Drops references to players who have left the league. */
export function livingNewSeason(c: Career) {
  const l = ensureLiving(c);
  l.undrafted = [];
  mindsForSeason(c);
  playsNewSeason(c);
  // Everybody's abilities are looked at again, and fitted to what he is good at now.
  if (!c.road) for (const k in c.players) if (!c.players[k].retired) refit(c.players[k], ABILITY_LIST);
  l.talked = {};
  l.hits = {};
  l.watched = {};
  l.demands = l.demands.filter((id) => c.players[id]);
  for (const k of Object.keys(l.holdouts)) if (!c.players[Number(k)]) delete l.holdouts[Number(k)];
  // Free agents arrive rested and without an armband.
  for (const p of Object.values(c.players)) if (p.teamId === null) { p.wear = 0; p.captain = false; }
}
