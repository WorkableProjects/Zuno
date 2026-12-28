import { FOULS } from "./sim/rules/fouls";
/**
 * Gridiron GM play-by-play engine. Pure and deterministic: all randomness comes from a mulberry32 state stored
 * in the game, so the same seed and the same calls give the same game. Every snap is resolved into a PlaySpec,
 * which gmPlayScript turns into the 22-player animation.
 */
import { iceIt, kickNerve, openingSpirit, playDone, pressure, sideEdge, wouldIce, type PlayMark } from "./gmPlays";
import { climateOf } from "./gmSky";
import { carried, swing } from "./gmMomentum";
import { crewFor, DEAD_BALL, type Foul } from "./sim/rules/fouls";
import { afterSnap, bodyOf, breather, guessed, start } from "./gmBody";
import { OFF_CATALOG } from "./gmPlayCatalog";
import { KEEPERS, PUSHES } from "./sim/plan/league";
import { picked } from "./gmSpecialists";
import { defName, playName, type Situation } from "./gmPlaybook";
import { winProb } from "./gmLeague";
import { emptyStats, ovr, shortName } from "./gmPlayers";
import type { Heat } from "./gmHot";
import { addPast, aiTrick, emptyTally, type PastCall, type PastTally, type TrickSit } from "./plays/trickCalls";
import { describePlay } from "./gmPlayText";
import { callOf, fakeSnap, kickEdge, pickSpecial, planOfSpecial, quickFake, type KickSit } from "./gmSpecial";
import type { SpecialPlan, SpecialUse } from "./sim/plan/special";
import { clamp, hashSeed, rngFor } from "./gmRandom";
import type { PlayResult } from "./sim/play/result";
import { chanceOf } from "./sim/rules/verdict";
import { canKneelOut, chooseChallenge, chooseDefense, chooseFourth, chooseKickoff, chooseOffense, chooseSpike, chooseTimeout, chooseTry, modelCtx, rostersChanged, paceFor, runoffFor, situationOf, type Pace, type CloseCall, type Tendencies } from "./sim/brain/coach";
import { DRIVE } from "./sim/brain/coachValue";
import { noteKey } from "./sim/fast/desk";
import { exponential, logistic, normal } from "./sim/fast/fastmath";
import { defenseUnit, keptUnit, kickRange, offenseUnit, onField, other, rate, slotPlayers, teamOf } from "./sim/fast/lineups";
import { COEF, expected, pressuredCatch } from "./sim/fast/model";
import type {
  DefCallFull, DepthSlot, SpecialJob, GameResult, OffCall, Player, PlaySpec, PlayOutcome, SpecialCall, SpecialKind, StatLine, Team, TeamGameStats, Weather,
} from "./gmTypes";
import { edge, overtimeOf, overtimeSecs, quarterSecs, validateRules, type GameRules } from "./gmRules";

export interface PlayRecord {
  /** The hits on this snap people will talk about, hardest first. */
  blows?: import("./gmBody").Blow[];
  /** What PLAYS made of it. Missing: an ordinary snap. */
  mark?: PlayMark;
  n: number;
  quarter: number;
  clock: number; // clock at the snap
  poss: 0 | 1;
  down: number;
  dist: number;
  ballOn: number;
  score: [number, number]; // after the play
  wp: number; // home win probability after the play
  text: string;
  spec: PlaySpec;
  big: boolean;
  scoring: boolean;
  drive: number;
  /** Engine state once the play was applied. The engine mutates the game synchronously, so a UI that animates the
   * play should show the snap situation (down/dist/ballOn above) until the animation ends, then this. */
  after?: PlayAfter;
  /** Set when this record replaced a reviewed call. `spec.filmed` holds what the replay shows. */
  overturned?: { from: string; to: string; words?: string };
  /** Set when the replay booth corrected the call before the next snap. */
  booth?: { from: string; to: string; words: string };
  /** Thrown out of the game after this play. */
  ejected?: number;
}

export interface PlayAfter {
  down: number;
  dist: number;
  ballOn: number; // from the (new) offense's own goal
  poss: 0 | 1;
  phase: GameState["phase"];
  quarter: number;
  clock: number;
  score: [number, number];
  firstDown: boolean;
  turnoverOnDowns: boolean;
}

export interface Drive {
  team: 0 | 1;
  start: number; // ballOn
  plays: number;
  yards: number;
  result: string;
  quarter: number;
  startClock: number;
}

export type Decision =
  | { kind: "kickoff"; team: 0 | 1 }
  | { kind: "play"; team: 0 | 1 }
  | { kind: "fourth"; team: 0 | 1; fgDist: number }
  | { kind: "pat"; team: 0 | 1 }
  | { kind: "challenge"; team: 0 | 1; text: string }
  | { kind: "final" };

export interface StepInput {
  off?: OffCall;
  def?: DefCallFull;
  fourth?: "go" | "punt" | "fg";
  pat?: "kick" | "two";
  onside?: boolean;
  timeout?: 0 | 1; // team calling a timeout before the snap
  challenge?: boolean;
  /** What you told your quarterback for this snap. Only a snap played out in 3D can follow it. */
  qb?: import("./sim/brain/pocket").QbOrders;
  /** How fast you want your offense to go before this snap. Left out, the staff decides. */
  pace?: Pace;
  /** A snap that was already played out by the physics. The engine applies it instead of deciding the result itself. */
  forced?: PlayResult;
  /** Somebody is watching: a flag that is the user's to take or turn down is kept for him. See flagChoice(). */
  ask?: boolean;
  /** Special teams: the play the kicking side runs, and the one the other side answers with. */
  kick?: SpecialCall;
  ret?: SpecialCall;
}

interface Review {
  team: 0 | 1; // team that may challenge
  /** The game as it was before the play. A string in saves from older versions. */
  snapshot: Snapshot | string;
  alt: PlayOutcome;
  altText: string;
  callText: string;
  ctx: Ctx;
  /** What the booth can see: how likely a reversal is, and what it would change. */
  close: CloseCall;
  /** Physics plays: what the replay shows. No chance is involved. */
  ruling?: { overturn: boolean; words: string; from: string; to: string };
}

interface Ctx {
  special: SpecialKind | null;
  off: OffCall | null;
  def: DefCallFull | null;
  offIds: number[];
  defIds: number[];
  why?: PlaySpec["why"];
  kick?: SpecialPlan;
  ret?: SpecialPlan;
  fake?: PlaySpec["fake"];
}

export interface GameState {
  /** Somebody is playing it with a controller. Nobody moves early by a roll of the dice then: he snaps the ball, and a flag comes from what happens after that. */
  byHand?: boolean;
  /** God Mode: the side that has to win. */
  fate?: 0 | 1;
  /** How often time was put back for it. */
  again?: number;
  seed: number;
  rs: number; // rng state
  home: Team;
  away: Team;
  players: Record<number, Player>;
  playoff: boolean;
  neutral: boolean;
  weather: Weather;
  score: [number, number];
  qScores: [number[], number[]];
  quarter: number; // 5+ = overtime
  clock: number;
  poss: 0 | 1;
  ballOn: number;
  down: number;
  dist: number;
  timeouts: [number, number];
  challenges: [number, number];
  phase: "kickoff" | "play" | "pat" | "final";
  openingKick: 0 | 1;
  /** The opening coin toss, once somebody has called it: who won, and whether they took the ball instead of deferring. */
  toss?: { winner: 0 | 1; takes: boolean };
  running: boolean;
  runoff: number;
  /** Seconds of that which already ran while the play was being picked. */
  burned?: number;
  /** How fast the offense came to the line for this snap. */
  pace?: Pace;
  warned: boolean;
  ot: {
    possessions: [number, number]; first: 0 | 1 | null;
    /** College rules: whose turn it is from the 25, and whether he is first or second this round. No clock runs. */
    college?: { round: number; team: 0 | 1; second: boolean };
  } | null;
  stats: Record<number, StatLine>;
  team: [TeamGameStats, TeamGameStats];
  plays: PlayRecord[];
  drives: Drive[];
  out: number[]; // injured during this game
  injuries: Array<{ playerId: number; name: string; weeks: number }>;
  fatigue: Record<number, number>;
  /** What the hits have done to each man today, 0 to 100: see gmBody. */
  body?: Record<number, number>;
  /** Plays until a man who was hit very hard is himself again. */
  dazed?: Record<number, number>;
  /** -100 to 100: which way the game is leaning. Up is the home side. See gmMomentum. */
  momentum?: number;
  /** PLAYS: composure won or lost by each man today, how each sideline feels (-100 to 100), what everybody's plays came to, and the last timeout called before a snap. */
  calm?: Record<number, number>;
  spirit?: [number, number];
  ledger?: Record<number, number>;
  iced?: { side: 0 | 1; n: number; done?: boolean };
  /** Off the field for a breather, by the staff; told to sit, or to stay in, by the coach. `shift` counts the changes. */
  rest?: number[];
  sit?: number[];
  keep?: number[];
  shift?: number;
  review: Review | null;
  userTeam: 0 | 1 | null; // side whose decisions come from the caller
  /** The coach's own club, whether or not he is calling this game. Sliders are read by it. */
  mine: 0 | 1 | null;
  /** Habits of each staff, when the league keeps them. */
  tendencies?: [Tendencies | undefined, Tendencies | undefined];
  safetyKick: boolean;
  /** Yards the next kickoff is moved by a foul on or after a score: forward for the kicking team when more than 0. */
  kickShift?: number;
  /** Watched games: takeovers in progress and the hits each player has taken. */
  heat?: Heat;
  log: string[];
  /** Calls looked at again, and how many of them were changed. */
  reviewed?: [number, number];
  /** Unsportsmanlike fouls by man. A second one and he is done for the day. */
  temper?: Record<number, number>;
  rules: GameRules;
}

const emptyTeamStats = (): TeamGameStats => ({ firstDowns: 0, totalYds: 0, passYds: 0, rushYds: 0, turnovers: 0, penalties: 0, penYds: 0, top: 0, sacks: 0, thirdAtt: 0, thirdConv: 0 });

export interface GameInput {
  /** God Mode: the side that has to win, and which roll of the dice this is. */
  fate?: 0 | 1 | null;
  reroll?: number;
  home: Team;
  away: Team;
  players: Record<number, Player>;
  seed: number;
  playoff?: boolean;
  neutral?: boolean;
  week?: number;
  /** Weather that was picked. */
  sky?: Weather;
  userTeam?: 0 | 1 | null;
  /** Called once at the half of a simulated game, for the staffs to adjust. */
  halftime?: (g: GameState) => void;
  mine?: 0 | 1 | null;
  tendencies?: [Tendencies | undefined, Tendencies | undefined];
  rules?: GameRules;
}

/**
 * The weather of one game. More than half of the games outdoors have some, and what it is belongs to the city and the time of year. `stormy`
 * is a league that asked for more: hardly a clear day in it. A roof is a roof either way.
 */
export function pickWeather(home: Team, seed: number, week: number, stormy = false): Weather {
  if (home.dome) return "Dome";
  const r = hashSeed(seed, "wx", week) / 4294967296;
  const cold = week >= 9 || week === 0;
  const [snow, rain, wind] = climateOf(home.city), parts = [cold ? 0.21 * snow : 0, (cold ? 0.24 : 0.36) * rain, 0.16 * wind], sum = parts[0] + parts[1] + parts[2];
  // Never every single day, however bad the place is.
  const k = stormy ? 0.95 / Math.max(0.01, sum) : Math.min(1, 0.85 / Math.max(0.01, sum)), a = parts[0] * k, b = a + parts[1] * k, c = b + parts[2] * k;
  if (r < a) return "Snow";
  if (r < b) return "Rain";
  if (r < c) return "Wind";
  return "Clear";
}

/** What can be picked, and what was, if it can be had there. */
export const OPEN_SKIES = ["Clear", "Rain", "Snow", "Wind"] as const satisfies readonly Weather[];
export const pickedSky = (sky: Weather | undefined, home: Pick<Team, "dome">): Weather | null => (sky && !home.dome && (OPEN_SKIES as readonly string[]).includes(sky) ? sky : null);

export function createGame(input: GameInput): GameState {
  const seed = input.seed >>> 0;
  const rules = validateRules(input.rules);
  const weather = pickedSky(input.sky, input.home) ?? (rules.weatherMode === "dome" ? "Dome"
    : rules.weatherMode === "dynamic" || rules.weatherMode === "stormy" ? pickWeather(input.home, seed, input.week ?? 1, rules.weatherMode === "stormy")
    : rules.weatherMode === "clear" ? "Clear"
    : rules.weatherMode === "rain" ? "Rain"
    : rules.weatherMode === "snow" ? "Snow"
    : "Wind");
  const g: GameState = {
    seed,
    ...(input.fate === 0 || input.fate === 1 ? { fate: input.fate } : {}),
    rs: input.reroll ? hashSeed(seed, "again", input.reroll) : seed ^ 0x5bd1e995,
    home: input.home,
    away: input.away,
    players: input.players,
    playoff: !!input.playoff,
    neutral: !!input.neutral,
    weather,
    score: [0, 0],
    qScores: [[0, 0, 0, 0], [0, 0, 0, 0]],
    quarter: 1,
    clock: quarterSecs(rules),
    poss: 0,
    ballOn: 35,
    down: 1,
    dist: rules.yardsToGain,
    timeouts: [rules.timeoutsPerHalf, rules.timeoutsPerHalf],
    challenges: [rules.challenges, rules.challenges],
    phase: "kickoff",
    openingKick: 0,
    running: false,
    runoff: 0,
    warned: false,
    ot: null,
    stats: {},
    team: [emptyTeamStats(), emptyTeamStats()],
    plays: [],
    drives: [],
    out: [],
    injuries: [],
    fatigue: {},
    review: null,
    userTeam: input.userTeam ?? null,
    mine: input.mine ?? input.userTeam ?? null,
    safetyKick: false,
    log: [],
    rules,
  };
  if (input.tendencies) g.tendencies = input.tendencies;
  // Coin toss: the winner defers, so the loser kicks... the toss winner receives the second-half kick.
  g.openingKick = rand(g) < 0.5 ? 0 : 1;
  g.poss = g.openingKick;
  if (rules.fatigue) for (const t of [input.home, input.away]) for (const l of Object.values(t.depth)) for (const id of l ?? []) { const v = start(input.players[id]); if (v) (g.body ??= {})[id] = v; }
  g.spirit = openingSpirit(g);
  return g;
}

export type Coin = "heads" | "tails";
/** How the coin lands. The visitors call it. */
export const coinFace = (g: GameState): Coin => (rngFor(g.seed, "coin")() < 0.5 ? "heads" : "tails");
/** The visitors' call when the computer makes it. */
export const coinCall = (g: GameState): Coin => (rngFor(g.seed, "coin call")() < 0.5 ? "heads" : "tails");
/** Settles the toss before the first kickoff. The winner takes the ball now, or defers and gets it after halftime. */
export function settleToss(g: GameState, winner: 0 | 1, takes: boolean) {
  if (g.plays.length || g.quarter !== 1 || g.phase !== "kickoff") return;
  g.toss = { winner, takes };
  g.openingKick = takes ? other(winner) : winner;
  g.poss = g.openingKick;
}

// ---------------------------------------------------------------------------
// Randomness (state lives in the game so a snapshot restores it exactly)

function rand(g: GameState): number {
  g.rs = (g.rs + 0x6d2b79f5) >>> 0;
  let t = g.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const gauss = (g: GameState, mean: number, sd: number): number => { const u = rand(g); return normal(mean, sd, u, rand(g)); };
const expo = (g: GameState, mean: number): number => exponential(mean, rand(g));
function choose<T>(g: GameState, list: readonly T[]): T {
  return list[Math.floor(rand(g) * list.length)];
}
function weighted<T>(g: GameState, list: T[], w: (x: T) => number): T {
  const total = list.reduce((s, x) => s + Math.max(0.0001, w(x)), 0);
  let roll = rand(g) * total;
  for (const x of list) {
    roll -= Math.max(0.0001, w(x));
    if (roll <= 0) return x;
  }
  return list[list.length - 1];
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 50);

function stat(g: GameState, id: number): StatLine {
  return (g.stats[id] ??= emptyStats());
}

// ---------------------------------------------------------------------------
// Decisions

export const situation = (g: GameState): Situation => situationOf(g);

export const fgDistance = (ballOn: number) => Math.round(100 - ballOn + 17);

export function nextDecision(g: GameState): Decision {
  if (g.phase === "final") return { kind: "final" };
  if (g.review) return { kind: "challenge", team: g.review.team, text: g.review.callText };
  if (g.phase === "kickoff") return { kind: "kickoff", team: g.poss };
  if (g.phase === "pat") return { kind: "pat", team: g.poss };
  if (g.down === g.rules.downs) return { kind: "fourth", team: g.poss, fgDist: fgDistance(g.ballOn) };
  return { kind: "play", team: g.poss };
}

export function timeoutState(g: GameState, side: 0 | 1 | null, liveBall = false): { can: boolean; reason: string } {
  if (side === null) return { can: false, reason: "Timeouts are only available when you coach." };
  if (g.phase === "final") return { can: false, reason: "The game is over." };
  if (liveBall) return { can: false, reason: "The ball is live." };
  if (g.clock <= 0 && g.phase !== "pat") return { can: false, reason: "The period has ended." };
  if (g.timeouts[side] <= 0) return { can: false, reason: "No timeouts left." };
  return { can: true, reason: "" };
}

/** Spend a timeout now. It stops the between-play clock and cancels any planned runoff. */
export function callTimeout(g: GameState, side: 0 | 1): boolean {
  const state = timeoutState(g, side);
  if (!state.can) return false;
  g.timeouts[side]--;
  iceIt(g, side);
  g.running = false;
  g.runoff = 0;
  g.burned = 0;
  g.log.push(`Timeout, ${teamOf(g, side).name}.`);
  return true;
}

/** What the offense has run today, for setting up trick plays. */
const countsAsCall = (r: PlayRecord) => !r.spec.special && !!r.spec.off && r.spec.outcome.kind !== "penalty";
const pastCall = (r: PlayRecord): PastCall => ({ id: r.spec.playId, type: r.spec.off!.type, concept: r.spec.off!.concept, yards: r.spec.outcome.yards });
export const pastCalls = (g: GameState, side: 0 | 1 = g.poss): PastCall[] => g.plays.filter((r) => r.poss === side && countsAsCall(r)).map(pastCall);
/** The same, added up as the game goes. Counted again from the start when a play was taken back. */
interface Tallies { n: number; last: PlayRecord | null; side: [PastTally, PastTally] }
const tallies = noteKey<Tallies>();
function pastTally(g: GameState): PastTally {
  let t = tallies.get(g);
  if (!t || t.n > g.plays.length || (t.n > 0 && g.plays[t.n - 1] !== t.last)) tallies.set(g, (t = { n: 0, last: null, side: [emptyTally(), emptyTally()] }));
  for (; t.n < g.plays.length; t.n++) {
    const r = (t.last = g.plays[t.n]);
    if (countsAsCall(r)) addPast(t.side[r.poss], pastCall(r));
  }
  return t.side[g.poss];
}
export const trickSit = (g: GameState): TrickSit => ({ down: g.down, dist: g.dist, ballOn: g.ballOn, quarter: g.quarter, clock: g.clock, diff: g.score[g.poss] - g.score[other(g.poss)] });

// ---------------------------------------------------------------------------
// Main step

/** Seconds it takes to line up and spike the ball. */
const SPIKE_RUSH = 5;

/**
 * How much a side plays above itself when God Mode says it wins: hardly at all while things go its way, more and more as
 * time runs out on it.
 */
export function tilt(g: GameState, side: 0 | 1): number {
  const roll = carried(g.momentum, side) * sideEdge(g, side);
  if (g.fate === undefined || side !== g.fate) return roll;
  const q = g.rules.quarterMinutes * 60, gone = Math.min(1, ((Math.min(4, g.quarter) - 1) * q + Math.max(0, q - g.clock)) / (4 * q)), lead = g.score[side] - g.score[side === 0 ? 1 : 0];
  const short = Math.min(28, Math.max(0, 3 + 5 * gone - lead));
  return lead > 17 ? 1 : 1.04 + (short / 28) * (0.9 + 3.6 * gone * gone) + (g.quarter > 4 ? 0.5 : 0) + 0.25 * (g.again ?? 0);
}
/** The game is over and the wrong side won it, or nobody did. The officials find some time, and the right side has the ball. */
function reopen(g: GameState) {
  const f = g.fate!;
  g.phase = "play";
  if (g.clock <= 0) g.clock = 24;
  g.running = false;
  g.poss = f;
  g.again = (g.again ?? 0) + 1;
  g.ballOn = Math.min(95, 60 + 4 * g.again);
  g.down = 1;
  g.dist = Math.min(g.rules.yardsToGain, 100 - g.ballOn);
  if (g.timeouts[f] < 1) g.timeouts[f] = 1;
  g.log.push(`The officials put ${g.clock} seconds back on the clock.`);
}
const denied = (g: GameState) => g.phase === "final" && g.fate !== undefined && g.score[g.fate] <= g.score[g.fate === 0 ? 1 : 0];
export function step(g: GameState, input: StepInput = {}): PlayRecord | null {
  const r = oneStep(g, input);
  if (denied(g)) reopen(g);
  return r;
}
function oneStep(g: GameState, input: StepInput = {}): PlayRecord | null {
  asks.delete(g);
  if ((!input.forced && !input.ask) || g.userTeam === null || g.review) return advance(g, input);
  // Watched, with a coach in the chair: if there is a flag that is his to take or turn down, both endings are worked out.
  const before = snapshotOf(g);
  const note: Ruling = {};
  rulings.set(g, note);
  const rec = advance(g, input);
  rulings.delete(g);
  if (!rec || !note.seen || note.seen.side !== g.userTeam) return rec;
  const { playsLen, ...rest } = before;
  const other = { ...rest, home: g.home, away: g.away, players: g.players, plays: g.plays.slice(0, playsLen), review: null } as GameState;
  rulings.set(other, { force: !note.seen.natural });
  const alt = advance(other, input);
  rulings.delete(other);
  if (alt?.after) asks.set(g, { ...note.seen, rec, alt, game: other });
  return rec;
}

/** Which side may take or turn down a flag, and what the staff would do. */
interface Ruling { force?: boolean; seen?: { side: 0 | 1; name: string; on: "off" | "def"; natural: boolean } }
const rulings = new WeakMap<GameState, Ruling>();
interface Ask extends NonNullable<Ruling["seen"]> { rec: PlayRecord; alt: PlayRecord; game: GameState }
const asks = new WeakMap<GameState, Ask>();
/** True when the flag is taken. The staff's own answer stands unless a coach overrules it. */
function takes(g: GameState, side: 0 | 1, flag: { name: string; on: "off" | "def" }, natural: boolean): boolean {
  const r = rulings.get(g);
  if (!r) return natural;
  r.seen = { side, name: flag.name, on: flag.on, natural };
  return r.force ?? natural;
}
export interface FlagChoice { name: string; on: "off" | "def"; side: 0 | 1; /** What the staff would do. */ advice: "accept" | "decline"; accept: PlayRecord; decline: PlayRecord }
/** A flag on the last snap that the coach may still decide, with how the game goes on either way. */
export function flagChoice(g: GameState): FlagChoice | null {
  const a = asks.get(g);
  return a ? { name: a.name, on: a.on, side: a.side, advice: a.natural ? "accept" : "decline", accept: a.natural ? a.rec : a.alt, decline: a.natural ? a.alt : a.rec } : null;
}
/** The coach's answer. Returns the record that counts; the other one never happened. */
export function decideFlag(g: GameState, choice: "accept" | "decline"): PlayRecord | null {
  const a = asks.get(g);
  asks.delete(g);
  if (!a) return null;
  // A flag he turned down was still thrown, and everybody is told so.
  const kept = (choice === "accept") === a.natural ? a.rec : a.alt, said = kept.spec.outcome;
  if (choice === "decline" && !said.penalty && !said.declined) said.declined = { name: a.name, on: a.on };
  if ((choice === "accept") === a.natural) return a.rec;
  const { plays, home: _h, away: _a, players: _p, ...rest } = a.game;
  Object.assign(g, rest);
  g.plays.length = plays.length - 1;
  g.plays.push(a.alt);
  // The same snap, so the same film.
  const [s, t] = [a.rec.spec, a.alt.spec];
  Object.assign(t, { seed: s.seed, id: s.id, ballY: s.ballY, playId: s.playId, playName: s.playName, move: s.move, filmed: s.filmed });
  return a.alt;
}

function advance(g: GameState, input: StepInput): PlayRecord | null {
  if (g.phase === "final") return null;
  if (g.review) {
    const rec = resolveReview(g, input.challenge ?? chooseChallenge(g, g.review.close).choice === "challenge");
    if (g.ot?.college && !g.review) collegeTurn(g, g.clock);
    return rec;
  }
  if (g.clock <= 0 && g.phase !== "pat") {
    endOfPeriod(g);
    if ((g.phase as string) === "final") return null;
  }
  if (g.phase === "kickoff") return kickoff(g, input.onside ?? (input.kick ? planOfSpecial(input.kick, "kickoff").aim?.kind === "onside" : chooseKickoff(g).choice === "onside"), input);
  if (g.phase === "pat") return pat(g, input.pat ?? null, input);

  // Clock runs between snaps unless someone calls a timeout.
  let spiking = input.off?.type === "spike";
  const pace = input.pace;
  const planned = () => (pace ? runoffFor(situationOf(g), teamOf(g, g.poss).plan.tempo, pace) : g.runoff);
  g.pace = pace ?? paceFor(situationOf(g));
  if (g.running) {
    const caller = input.timeout ?? chooseTimeout(g)?.side;
    if (caller === undefined || !callTimeout(g, caller)) {
      if (!input.off && !input.fourth) spiking = chooseSpike(g, SPIKE_RUSH)?.choice === "spike";
      if (!runClock(g, spiking ? Math.min(SPIKE_RUSH, planned()) : planned())) return null; // the period ended while the clock ran
    }
  }
  g.running = false;
  g.burned = 0;

  const roll = () => rand(g);
  let whyFourth: string | undefined;
  // The coach may kick on any down. Left to the staff, it only comes up on the last one.
  const early = g.down < g.rules.downs;
  if ((early ? input.fourth === "punt" || input.fourth === "fg" : true) && !spiking) {
    const mine = input.fourth ? null : chooseFourth(g, roll);
    let choice = input.fourth ?? mine!.choice;
    whyFourth = mine?.why;
    if (g.ot?.college) {
      // Nobody punts from here, and the second team knows exactly what it needs.
      const need = g.score[other(g.poss)] - g.score[g.poss];
      if (!input.fourth) choice = g.ot.college.second && need > g.rules.fieldGoal ? "go" : choice === "punt" || (g.ot.college.second && need < g.rules.fieldGoal) ? "fg" : choice;
      else if (choice === "punt") choice = "fg";
    }
    if (choice === "punt") return punt(g, whyFourth, input);
    if (choice === "fg") return fieldGoal(g, whyFourth, input);
  }
  if (canKneelOut(g) || input.off?.type === "kneel") return kneel(g);
  if (spiking) return spike(g);
  // The offense lines up first; the defense answers the formation and personnel it sees, never the call.
  const heave = !input.off && lastHeave(g);
  const trick = input.off || heave ? null : aiTrick(roll, trickSit(g), pastTally(g), teamOf(g, g.poss).plan.aggression);
  const mine = input.off ? null : heave ? { call: heaveCall(), why: "Last chance. Everybody to the goal line." } : trick ? { call: trick, why: "They have earned a surprise." } : chooseOffense(g, roll);
  const off = input.off ?? mine!.call;
  const theirs = input.def ? null : chooseDefense(g, { formation: off.formation, personnel: off.personnel }, roll);
  const def = input.def ?? theirs!.call;
  const why: PlaySpec["why"] = {};
  if (mine) why.off = whyFourth ? `${whyFourth} ${mine.why}` : mine.why;
  if (theirs) why.def = theirs.why;
  const rec = scrimmage(g, off, def, why, input.forced);
  if (!input.forced) afterSnap(g, rec, guessed(g, rec));
  return rec;
}

// ---------------------------------------------------------------------------
// Play-definition hook (built-in and custom plays run through the exact same engine path as step())

/** Anything that resolves to an offensive call: a built-in OFF_PLAYS card, or a custom play's engine call. */
export interface PlayDefinition {
  id?: string; // stored on the PlaySpec as playId so stats/replays can name the play
  name?: string;
  call: OffCall;
}

const PERSONNEL = ["10", "11", "12", "21", "22"];
const PLAY_TYPES = ["run", "short", "medium", "deep", "screen", "playaction"];

/** Clamps a hand-built call into something the engine can resolve (unknown personnel/type fall back, runs get a gap and side). */
export function normalizeOffCall(call: OffCall): OffCall {
  const type = PLAY_TYPES.includes(call.type) || call.type === "kneel" || call.type === "spike" ? call.type : "short";
  const out: OffCall = { ...call, type, personnel: PERSONNEL.includes(call.personnel) ? call.personnel : "11", concept: call.concept || "Custom" };
  if (type === "run") {
    out.gap = call.gap && "ABCD".includes(call.gap) ? call.gap : "A";
    out.side = call.side === -1 ? -1 : 1;
  } else out.side = call.side === -1 ? -1 : 1;
  return out;
}

/**
 * Executes one snap for the team with the ball using a play definition. Same path as step({ off }): same RNG, penalties,
 * downs, clock, review and stat handling. Defaults 4th down to "go" (the caller chose a scrimmage play), and returns the
 * record (tagged with playId / playName) or null if the engine consumed the step without a snap (e.g. a challenge
 * resolution or the end of a period). If the game is not waiting on a scrimmage snap, the engine does what step() would.
 */
export function runPlay(g: GameState, play: PlayDefinition | OffCall, opts: Omit<StepInput, "off"> = {}): PlayRecord | null {
  const def: PlayDefinition = "call" in play ? play : { call: play };
  const call = normalizeOffCall(def.call);
  const wasPlay = g.phase === "play" && !g.review;
  const rec = step(g, { ...opts, off: call, fourth: opts.fourth ?? (g.down === g.rules.downs ? "go" : undefined) });
  if (rec && wasPlay && rec.spec.off === call) {
    if (def.id) rec.spec.playId = def.id;
    if (def.name) rec.spec.playName = def.name;
  }
  return rec;
}

/**
 * One second of the game clock while somebody picks a play. Nothing happens when the clock is stopped. "warning" is the two-minute
 * warning, which stops it; "last" leaves the final second to the snap that is not coming, so that a period only ever ends in one place.
 */
export function tickClock(g: GameState): "" | "ran" | "warning" | "last" {
  if (!g.running || g.phase !== "play" || g.ot?.college || g.clock <= 0) return "";
  if (g.clock === 1) return "last";
  g.clock--;
  g.burned = (g.burned ?? 0) + 1;
  g.team[g.poss].top++;
  if (g.rules.twoMinuteWarning && (g.quarter === 2 || g.quarter === 4) && !g.warned && g.clock === 120) {
    g.warned = true;
    g.running = false;
    g.burned = 0;
    g.log.push("Two-minute warning.");
    return "warning";
  }
  return "ran";
}

/** Runs the clock between snaps. Returns false if the quarter ended. */
function runClock(g: GameState, secs: number): boolean {
  if (g.ot?.college) return true;
  const before = g.clock;
  const planned = g.rules.clockMode === "accelerated" ? Math.round(secs * 1.35)
    : g.rules.clockMode === "running" ? (secs > 0 ? secs + 7 : 0)
    : secs;
  // What ran while the play was picked is already gone; walking up to the line still takes a moment.
  const clockSecs = g.burned ? Math.max(Math.min(planned, 2), planned - g.burned) : planned;
  g.burned = 0;
  g.clock = Math.max(0, g.clock - clockSecs);
  if (g.rules.twoMinuteWarning && (g.quarter === 2 || g.quarter === 4) && !g.warned && before > 120 && g.clock <= 120) {
    g.clock = 120;
    g.warned = true;
    g.log.push("Two-minute warning.");
  }
  g.team[g.poss].top += before - g.clock;
  if (g.clock <= 0) {
    endOfPeriod(g);
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Scrimmage plays

/** The name cards a play carries are the same all game, so every play shares them. */
const cardsOf = noteKey<Map<number, PlaySpec["offPlayers"][number]>>();
function baseSpec(g: GameState, ctx: Ctx, outcome: PlayOutcome, text: string, los = g.ballOn): PlaySpec {
  const offSide = g.poss;
  const dir = attackDir(g, offSide);
  const cards = cardsOf.get(g) ?? cardsOf.set(g, new Map());
  const pl = (id: number) => {
    const hit = cards.get(id);
    if (hit) return hit;
    const p = g.players[id];
    const card = { id, num: p?.num ?? 0, pos: p?.pos ?? "", name: p ? shortName(p) : "", spd: p?.attrs.spd ?? 60 };
    cards.set(id, card);
    return card;
  };
  const spec: PlaySpec = {
    id: `${g.seed}-${g.plays.length}`,
    seed: hashSeed(g.seed, g.plays.length, g.rs),
    dir,
    los,
    firstDownAt: clamp(los + g.dist, 0, 100),
    off: ctx.off,
    def: ctx.def,
    special: ctx.special,
    outcome,
    offTeam: teamOf(g, offSide).id,
    defTeam: teamOf(g, other(offSide)).id,
    offPlayers: ctx.offIds.map(pl),
    defPlayers: ctx.defIds.map(pl),
    text,
  };
  if (ctx.why && (ctx.why.off || ctx.why.def)) spec.why = ctx.why;
  if (ctx.kick) Object.assign(spec, { kick: callOf(ctx.kick), playId: ctx.kick.id, playName: ctx.kick.name });
  if (ctx.ret) spec.ret = callOf(ctx.ret);
  if (ctx.fake) spec.fake = ctx.fake;
  return spec;
}

/** Home attacks to the right in quarters 1 and 3 (and odd OT periods). */
export function attackDir(g: Pick<GameState, "quarter">, side: 0 | 1): 1 | -1 {
  const odd = g.quarter % 2 === 1;
  return (odd ? side === 0 : side === 1) ? 1 : -1;
}

function scrimmage(g: GameState, off: OffCall, def: DefCallFull, why?: PlaySpec["why"], forced?: PlayResult): PlayRecord {
  const o = g.poss;
  const d = other(o);
  const offU = offenseUnit(g, o, off.personnel);
  const defU = defenseUnit(g, d, def.pkg);
  const ctx: Ctx = { special: null, off, def, offIds: offU.players.map((p) => p.id), defIds: defU.players.map((p) => p.id), why };
  const snap = { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter };
  if (forced) return playedOut(g, ctx, forced, snap, off, offU.players, defU.players);
  const flags = COEF.flags;

  // Pre-snap penalties: somebody moves. How likely depends on who is out there, how loud it is and the count they go on.
  const calm = (list: Player[]) => list.reduce((n, p) => n + p.attrs.awr, 0) / Math.max(1, list.length);
  const line = offU.players.slice(1, 6);
  const rush = defU.players.filter((_, i) => defU.roles[i] === "DL" || defU.roles[i] === "EDGE");
  const count = (off as OffCall & { plan?: { count?: string } }).plan?.count;
  const jitter = clamp(1 + (63 - calm(line)) / 45, 0.45, 1.8) * (count === "hard" ? 1.35 : count === "first" ? 0.7 : 1) * (g.pace === "hurry" ? 0.85 : 1);
  const itch = clamp(1 + (61 - calm(rush)) / 45, 0.45, 1.8) * (count === "hard" ? 2.4 : count === "first" ? 0.5 : 1);
  /** The one who does it: the least aware more often than the rest, always the same man for the same snap. */
  const guilty = (list: Player[]) => list.map((p, i) => ({ p, w: (hashSeed(g.seed, g.plays.length, "flinch", i) / 4294967296) * (130 - p.attrs.awr) })).sort((a, b) => b.w - a.w)[0]?.p.id;
  // The dice are thrown either way, so the rest of the game stays the same game.
  const roll0 = rand(g), pen = g.byHand ? 2 : roll0;
  const start = g.rules.penalties && g.rules.falseStart ? (flags.falseStart + (!g.neutral && o === 1 ? flags.awayNoise * g.rules.homeField : 0)) * g.rules.penaltyRate * jitter : 0;
  if (pen < start) return deadBall(g, ctx, { name: "False start", on: "off", yards: -5, by: guilty(line) });
  const early = start + (g.rules.penalties ? flags.offside * itch * g.rules.penaltyRate : 0);
  if (pen < early) {
    // He touched somebody, he made somebody move, or he simply lined up over the ball.
    const how = seeded(g, "early");
    return deadBall(g, ctx, { name: how < 0.28 ? "Encroachment" : how < 0.62 ? "Neutral zone infraction" : "Offside", on: "def", yards: 5, by: guilty(rush.length ? rush : defU.players) });
  }
  // The play clock beats a slow quarterback, more so in somebody else's noise, and now and then the huddle has a man too many.
  if (g.rules.penalties && g.rules.falseStart) {
    const slow = 0.0036 * clamp(1 + (66 - offU.players[0].attrs.awr) / 40, 0.4, 1.9) * (!g.neutral && o === 1 ? 1 + 0.4 * g.rules.homeField : 1) * (g.pace === "chew" ? 1.8 : g.pace === "hurry" ? 0.3 : 1) * crewFor(g.seed).lean.order * g.rules.penaltyRate;
    if (pen < early + slow) return deadBall(g, ctx, { name: "Delay of game", on: "off", yards: -5, by: offU.players[0].id });
    if (pen < early + slow + 0.0005 * g.rules.penaltyRate) return deadBall(g, ctx, { name: "Illegal substitution", on: "off", yards: -5, by: offU.players[0].id });
  }

  // What this call should do against that one, with these players.
  const e = expected(off, def, onField(g, o, off.personnel, def.pkg), modelCtx(g, off));
  const qb = offU.players[0];
  const detail = COEF.detail;
  let out: PlayOutcome;
  let text = "";
  let clockStops = false;
  let duration = 5;
  let doubt = 0; // 0-1: how close the ruling was

  const attack = edge(g.rules, o, g.mine, "offense", g.neutral) * tilt(g, o);
  const resist = edge(g.rules, d, g.mine, "defense", g.neutral) * tilt(g, d);
  if (e.run) {
    const r = e.run;
    const push = (g.rules.rushing * attack) / resist;
    r.mean *= push;
    r.breakaway *= push;
    const carrierIdx = KEEPERS.has(off.concept) ? 0 : 6;
    const carrier = offU.players[carrierIdx];
    let yards = rand(g) < r.lossP ? -Math.round(1 + rand(g) * 3) : Math.round(gauss(g, r.mean, r.sd));
    if (rand(g) < r.breakaway) yards += Math.round(8 + expo(g, COEF.run.breakYards));
    yards = clamp(yards, -g.ballOn, 100 - g.ballOn);
    const tacklerIdx = pickTackler(g, defU.roles, false, yards);
    out = { kind: "run", yards, carrierIdx, tacklerIdx };
    if (rand(g) < r.fumbleP * g.rules.turnover) {
      const lost = rand(g) < COEF.run.fumbleLost;
      out = { ...out, kind: "fumble", recoveredByDefense: lost, defenderIdx: tacklerIdx };
    }
    clockStops = rand(g) < r.outP; // out of bounds
    duration = 4 + Math.min(6, Math.abs(yards) / 6);
    text = `${shortName(carrier)} ${PUSHES.has(off.concept) ? (off.concept === "Sneak" ? "sneaks" : "is pushed") : "runs"} ${dirWord(off)} for ${yardText(yards)}`;
    if (out.kind === "run" && yards < 15 && rand(g) < (g.rules.penalties ? flags.facemask * g.rules.penaltyRate : 0)) {
      if (takes(g, o, { name: "Facemask", on: "def" }, true)) return penaltyPlay(g, ctx, { name: "Facemask", on: "def", yards: 15, autoFirst: true });
      out.declined = { name: "Facemask", on: "def" };
    }
  } else {
    const pressured = rand(g) < Math.min(0.95, e.pressure * g.rules.sacks);
    const fate = pressured ? rand(g) * e.pressure : 1;
    if (fate < e.sackP) {
      const sackerIdx = weightedIdx(g, defU.roles, (r, i) => (r === "DL" || r === "EDGE" ? 3 : r === "LB" ? (def.call === "Blitz" ? 2.4 : 0.9) : def.call === "Blitz" ? 0.7 : 0.2) * rate(g, defU.players[i], "prs", d));
      const yards = -clamp(Math.round(gauss(g, COEF.sack.mean, COEF.sack.sd) ), 1, Math.min(15, g.ballOn));
      out = { kind: "sack", yards, defenderIdx: sackerIdx, carrierIdx: 0, tacklerIdx: sackerIdx };
      if (rand(g) < COEF.sack.fumble) out = { ...out, kind: "fumble", recoveredByDefense: rand(g) < COEF.sack.lost };
      text = `${shortName(qb)} sacked by ${shortName(defU.players[sackerIdx])} for ${yardText(yards)}`;
      duration = 4;
    } else if (fate < e.sackP + e.scrambleP) {
      const s = COEF.scramble;
      let yards = Math.round(gauss(g, s.mean + (rate(g, qb, "spd", o) - 70) * s.meanSpeed, s.sd));
      if (rand(g) < s.breakaway) yards += Math.round(expo(g, 12));
      yards = clamp(yards, -Math.min(2, g.ballOn), 100 - g.ballOn);
      const tacklerIdx = pickTackler(g, defU.roles, false, yards);
      out = { kind: "scramble", yards, carrierIdx: 0, tacklerIdx };
      text = `${shortName(qb)} scrambles for ${yardText(yards)}`;
      clockStops = rand(g) < 0.3;
      duration = 6;
    } else {
      // Value-weighted across every eligible receiver, then sharpened by quarterback awareness.
      let t = e.targets[e.targets.length - 1];
      const pick = rand(g);
      let left = pick;
      for (const x of e.targets) {
        if (left < x.weight) { t = x; break; }
        left -= x.weight;
      }
      const target = offU.players[t.player];
      const cover = defU.players[t.cover];
      const airYards = clamp(Math.round(t.depth + (rand(g) * 2 - 1) * t.spread), -g.ballOn + 1, 100 - g.ballOn);
      const depth = off.type === "screen" || airYards <= 0 ? "screen" : airYards >= 16 ? "deep" : airYards >= 8 ? "medium" : "short";
      const pc = clamp((pressured ? pressuredCatch(t.catchP) : t.catchP) * g.rules.passing * attack / resist, 0.01, 0.97);
      const ip = clamp(t.intP * (pressured ? COEF.int.pressured : 1) * g.rules.turnover, 0.001, 0.5);
      const roll = rand(g);
      duration = depth === "deep" ? 6 : 5;
      if (roll < ip) {
        const ret = Math.round(clamp(expo(g, 9) - 2, 0, 100));
        const spot = g.ballOn + airYards;
        const pickSix = spot - ret <= 0 || rand(g) < 0.06;
        const retYds = pickSix ? spot : Math.min(ret, spot - 1);
        out = { kind: "interception", yards: 0, airYards, targetIdx: t.player, defenderIdx: t.cover, returnYards: retYds, defTouchdown: pickSix };
        text = `${shortName(qb)} pass ${depthWord(depth)} intended for ${shortName(target)} INTERCEPTED by ${shortName(cover)}${pickSix ? ", returned for a TOUCHDOWN" : `, returned ${retYds} yards`}`;
        duration = 8;
      } else if (roll < ip + pc) {
        doubt = 1 - (ip + pc - roll) / detail.closeCall;
        let yac = off.type === "screen" ? gauss(g, t.yac, 3.5) : expo(g, t.yac);
        if (rand(g) < t.breakaway) yac += 8 + expo(g, COEF.yac.breakYards);
        const yards = clamp(Math.round(airYards + Math.max(off.type === "screen" ? -3 : 0, yac)), -g.ballOn + 1, 100 - g.ballOn);
        const tacklerIdx = pickTackler(g, defU.roles, true, yards, t.cover);
        out = { kind: "complete", yards, airYards, targetIdx: t.player, tacklerIdx, defenderIdx: t.cover };
        if (rand(g) < detail.catchFumble) out = { ...out, kind: "fumble", recoveredByDefense: rand(g) < 0.5, carrierIdx: t.player };
        text = `${shortName(qb)} pass ${depthWord(depth)} to ${shortName(target)} for ${yardText(yards)}`;
        clockStops = rand(g) < (depth === "deep" || depth === "medium" ? detail.outDeep : detail.outShort);
        duration = 5 + Math.min(4, yards / 10);
      } else {
        // Incomplete, unless the defense fouled him or the passer.
        const foul = rand(g);
        const dpi = off.type === "screen" ? 0 : flags.interference + flags.interferenceDepth * Math.max(0, airYards);
        const held = dpi * g.rules.penaltyRate + flags.contact * g.rules.penaltyRate;
        const called = !g.rules.penalties ? null
          : g.rules.passInterference && foul < dpi * g.rules.penaltyRate ? { name: "Defensive pass interference", on: "def" as const, yards: Math.max(5, Math.min(airYards, 99 - g.ballOn)), autoFirst: true }
          : g.rules.holding && foul < held ? { name: "Defensive holding", on: "def" as const, yards: 5, autoFirst: true }
          : g.rules.roughing && foul < held + (pressured ? flags.roughing * g.rules.penaltyRate * 5 : 0) ? { name: "Roughing the passer", on: "def" as const, yards: 15, autoFirst: true } : null;
        if (called && takes(g, o, called, true)) return penaltyPlay(g, ctx, called);
        doubt = 1 - (roll - ip - pc) / detail.closeCall;
        const dropped = doubt <= 0 && rand(g) < detail.dropped;
        const pd = !dropped && rand(g) < detail.broken;
        out = { kind: "incomplete", yards: 0, airYards, targetIdx: t.player, defenderIdx: t.cover, deflected: pd, dropped, ...(called ? { declined: { name: called.name, on: called.on } } : {}) };
        text = `${shortName(qb)} pass ${depthWord(depth)} to ${shortName(target)} incomplete${dropped ? ", dropped" : pd ? `, broken up by ${shortName(cover)}` : ""}`;
        clockStops = true;
      }
    }
  }

  // What was wrong before the snap, and what was said after the whistle.
  const paper = paperFoul(g, off, offU.players, defU.players, out);
  if (paper && !out.declined) {
    const by = paper.by < 11 ? offU.players[paper.by]?.id : defU.players[paper.by - 11]?.id;
    const bad = out.kind === "interception" || out.kind === "sack" || out.yards <= 0;
    if (!takes(g, paper.on === "off" ? d : o, paper, !!paper.after || (paper.on === "off" ? !bad : bad || (out.yards < 5 && !out.touchdown)))) out.declined = { name: paper.name, on: paper.on, by };
    else if (paper.after && (paper.on === "off" || out.yards > 0)) return addedOn(g, ctx, out, text, duration, snap, off, { name: paper.name, on: paper.on, yards: paper.yards, autoFirst: paper.autoFirst, after: true, by });
    else return penaltyPlay(g, ctx, { name: paper.name, on: paper.on, yards: paper.on === "off" ? -paper.yards : paper.yards, autoFirst: paper.after || undefined, by });
  }
  // Holding on the play (offense) wipes out a gain.
  if (g.rules.penalties && g.rules.holding && (out.kind === "run" || out.kind === "complete" || out.kind === "scramble") && out.yards > 0 && rand(g) < flags.holding * g.rules.penaltyRate) {
    if (takes(g, d, { name: "Offensive holding", on: "off" }, true)) return penaltyPlay(g, ctx, { name: "Offensive holding", on: "off", yards: -10 });
    out.declined = { name: "Offensive holding", on: "off" };
  }

  // Close calls can be reviewed.
  if (doubt > 0 && (out.kind === "complete" || out.kind === "incomplete")) {
    const alt: PlayOutcome = out.kind === "complete" ? { ...out, kind: "incomplete", yards: 0 } : { ...out, kind: "complete", yards: clamp(out.airYards ?? 5, -g.ballOn + 1, 100 - g.ballOn), tacklerIdx: out.defenderIdx };
    const altText = text.replace(/ for .*$| incomplete.*$/, "") + (alt.kind === "complete" ? ` for ${yardText(alt.yards)} (call reversed)` : " incomplete (call reversed)");
    const challenger = out.kind === "complete" ? d : o;
    const snapshot = snapshotOf(g);
    const rec = applyScrimmage(g, ctx, out, text, clockStops, duration, snap, off);
    if (g.phase !== "final" && g.challenges[challenger] > 0 && g.timeouts[challenger] > 0 && !(g.quarter >= 4 && g.clock < 120) && !(g.quarter === 2 && g.clock < 120)) {
      const seen = doubt > 0.7 ? "Very close call." : doubt > 0.35 ? "Close call." : "Close, but it looks right.";
      g.review = {
        team: challenger, snapshot, alt, altText, callText: `Ruled ${out.kind === "complete" ? "a catch" : "incomplete"}. ${seen}`, ctx,
        close: { team: challenger, overturn: 0.08 + 0.74 * doubt, before: { down: snap.down, dist: snap.dist, ballOn: snap.ballOn, clock: snap.clock, offense: o }, altYards: alt.yards, altComplete: alt.kind === "complete" },
      };
    }
    return rec;
  }
  return applyScrimmage(g, ctx, out, text, clockStops, duration, snap, off);
}

/** 0 to 1, the same for the same snap, without touching the game's own dice. */
const seeded = (g: GameState, what: string) => hashSeed(g.seed, g.plays.length, what) / 4294967296;
/**
 * For games nobody watches, where there are no bodies to look at. On the field the crew calls what it sees (sim/rules/crew.ts).
 * Fouls no body on the field can show: how they lined up, how many they were, and what somebody said when it was over. The
 * play goes on, and the other side may take it or leave it.
 */
function paperFoul(g: GameState, off: OffCall, offP: Player[], defP: Player[], out: PlayOutcome): Foul | undefined {
  const r = g.rules;
  if (!r.penalties) return undefined;
  const much = 1.3 * r.penaltyRate * crewFor(g.seed).lean.order;
  let roll = seeded(g, "paper");
  const hit = (p: number) => (roll -= p * much) < 0;
  if (r.falseStart) {
    const moves = !!(off as OffCall & { plan?: { players?: Array<{ motion?: unknown }> } }).plan?.players?.some((p) => p.motion);
    if (hit(0.0028)) return { name: "Illegal formation", on: "off", yards: 5, by: 1 };
    if (hit(moves ? 0.005 : 0.0009)) return { name: moves && roll % 0.002 < -0.001 ? "Illegal motion" : "Illegal shift", on: "off", yards: 5, by: 7 };
    if (hit(0.0012)) return { name: "Too many men on the field", on: "def", yards: 5, by: 11 };
  }
  if (!r.roughing || out.touchdown || out.kind === "fumble" || out.kind === "interception") return undefined;
  // Some men cannot help themselves after a big play.
  const mouth = (list: Player[], base: number) => list.map((p, i) => ({ i, w: (hashSeed(g.seed, g.plays.length, "mouth", i) / 4294967296) * (0.4 + (p.persona ?? []).filter((x) => x === "Showman" || x === "Fiery" || x === "Short fuse").length) })).sort((a, b) => b.w - a.w)[0].i + base;
  const name = seeded(g, "words") < 0.55 ? "Taunting" : "Unsportsmanlike conduct";
  if (out.yards >= 12 && hit(0.007)) return { name, on: "off", yards: 15, after: true, by: mouth(offP, 0) };
  if ((out.kind === "sack" || out.kind === "incomplete" || out.yards <= 0) && hit(0.0018)) return { name, on: "def", yards: 15, autoFirst: true, after: true, by: mouth(defP, 11) };
  return undefined;
}
/** A foul seen on the field, if this league calls it. */
/** The fouls this league's officials let go on the next snap. The men on the field are told before it, so no flag is thrown that nobody will call. */
export const letGo = (g: GameState): string[] => Object.keys(FOULS).filter((name) => !calledFoul(g, { name } as PlayResult["facts"]["flags"][number]));
function calledFoul(g: GameState, flag: PlayResult["facts"]["flags"][number] | undefined) {
  const r = g.rules;
  if (!flag || !r.penalties) return undefined;
  if (/holding|illegal (contact|block|use of hands)|chop block/i.test(flag.name) && !r.holding) return undefined;
  if (/interference/i.test(flag.name) && !r.passInterference) return undefined;
  if (/rough|running into|defenseless|lowering the head/i.test(flag.name) && !r.roughing) return undefined;
  // Fewer flags means the crew lets the smaller ones go, the same for the same play.
  return r.penaltyRate < 1 && seeded(g, flag.name) >= r.penaltyRate ? undefined : flag;
}

/** Applies a snap the physics already played: fouls, the call on the field, and whether anyone may challenge it. */
function playedOut(g: GameState, ctx: Ctx, res: PlayResult, snap: { down: number; dist: number; ballOn: number; clock: number; quarter: number }, off: OffCall, offP: Player[], defP: Player[]): PlayRecord {
  const o = g.poss;
  const d = other(o);
  const names = [offP.map(shortName), defP.map(shortName)] as const;
  const say = (x: PlayOutcome) => describePlay(x, off, names[0], names[1], { passer: x.passerIdx, move: res.facts.move });
  let out: PlayOutcome = { ...res.outcome };
  const lost = out.kind === "interception" || (out.kind === "fumble" && !!out.recoveredByDefense);
  const idOf = (i: number) => (i < 11 ? offP[i] : defP[i - 11])?.id;
  let flag = calledFoul(g, res.facts.flags[0]) as Foul | undefined;
  const second = flag && !flag.after ? res.facts.flags.find((x) => x.on !== flag!.on && !x.after) : undefined;
  if (flag && second && calledFoul(g, second)) {
    // Fouls on both sides cancel out, unless one is worth fifteen yards and the other five.
    if (flag.yards >= 15 && second.yards === 5) { /* only the major one counts */ }
    else if (second.yards >= 15 && flag.yards === 5) flag = second;
    else return penaltyPlay(g, ctx, { name: flag.name, on: flag.on, yards: 0, by: idOf(flag.by), offset: { name: second.name, on: second.on, by: idOf(second.by) } });
  }
  let tack: NonNullable<PlayOutcome["penalty"]> | null = null;
  /** The same, after a score or a takeaway. */
  let later: NonNullable<PlayOutcome["penalty"]> | null = null;
  if (flag) {
    const gained = lost || out.kind === "incomplete" ? 0 : out.yards;
    const first = gained >= snap.dist;
    const fourth = snap.down >= g.rules.downs;
    if (flag.on === "off" && flag.after) {
      // After the whistle: the play stands and it costs him from there.
      if (!takes(g, d, flag, true)) out.declined = { name: flag.name, on: "off", by: idOf(flag.by) };
      else if (lost || out.touchdown) later = { name: flag.name, on: "off", yards: flag.yards, after: true, by: idOf(flag.by) };
      else tack = { name: flag.name, on: "off", yards: flag.yards, after: true, by: idOf(flag.by) };
    } else if (flag.on === "off") {
      // The defense keeps the play when it liked it better: no gain, or the ball.
      const stopped = lost || (fourth && !first && !out.touchdown);
      if (takes(g, d, flag, !stopped && (!!flag.lossOfDown || gained > (snap.down >= 3 && !first ? 6 : 0)))) return penaltyPlay(g, ctx, { name: flag.name, on: "off", yards: -flag.yards, lossOfDown: flag.lossOfDown, by: idOf(flag.by) });
      out.declined = { name: flag.name, on: "off", by: idOf(flag.by) };
    } else {
      const spot = clamp(Math.round(flag.spotFoul ?? flag.yards), 1, 99 - g.ballOn);
      if (flag.after) {
        // Marked off from where the play ended. A takeaway comes first: a foul on the way to it gives the ball back.
        if (!takes(g, o, flag, true)) out.declined = { name: flag.name, on: "def", by: idOf(flag.by) };
        else if (out.touchdown || (lost && /roughness|taunting|unsportsmanlike|lowering/i.test(flag.name))) later = { name: flag.name, on: "def", yards: flag.yards, after: true, by: idOf(flag.by) };
        else if (lost) return penaltyPlay(g, ctx, { name: flag.name, on: "def", yards: flag.yards, autoFirst: true, by: idOf(flag.by) });
        else if (gained <= 0 || (fourth && !first)) return penaltyPlay(g, ctx, { name: flag.name, on: "def", yards: flag.yards, autoFirst: true, by: idOf(flag.by) });
        else tack = { name: flag.name, on: "def", yards: flag.yards, autoFirst: true, after: true, by: idOf(flag.by) };
      } else if (takes(g, o, flag, !out.touchdown && (lost || gained < spot))) return penaltyPlay(g, ctx, { name: flag.name, on: "def", yards: spot, autoFirst: flag.autoFirst, by: idOf(flag.by) });
      else out.declined = { name: flag.name, on: "def", by: idOf(flag.by) };
    }
  }
  if (tack) return addedOn(g, ctx, out, `${say(out)}`, clamp(Math.round(res.seconds), 2, 15), snap, off, tack);
  if (later) return walkedOff(g, applyScrimmage(g, ctx, out, say(out), true, clamp(Math.round(res.seconds), 2, 15), snap, off), later.on === "off" ? o : d, later, snap.quarter);
  const stops = res.outOfBounds || out.kind === "incomplete";
  const seconds = clamp(Math.round(res.seconds), 2, 15);
  const check = res.check;
  if (check && res.alt) {
    const scoring = !!(out.touchdown || res.alt.touchdown);
    const late = ((g.quarter === 2 || g.quarter === 4) && g.clock <= 120) || g.quarter > 4;
    const booth = scoring || lost || late;
    const from = out.kind === "incomplete" ? "Incomplete pass" : out.kind === "fumble" ? "Fumble" : out.touchdown ? "Touchdown" : "Catch";
    const to = res.alt.kind === "incomplete" ? "Incomplete pass" : res.alt.kind === "fumble" ? "Fumble" : res.alt.touchdown ? "Touchdown" : out.kind === "fumble" ? "Down by contact" : "Catch";
    if (booth) {
      // The booth looks at these on its own and fixes them before the next snap.
      if (check.verdict !== "overturned") return applyScrimmage(g, ctx, out, say(out), stops, seconds, snap, off);
      const filmed = out;
      out = { ...res.alt };
      const rec = applyScrimmage(g, ctx, out, `${say(out)} (changed by the replay booth)`, stops, seconds, snap, off);
      rec.spec.filmed = filmed;
      rec.booth = { from, to, words: check.words };
      g.reviewed = [(g.reviewed?.[0] ?? 0) + 1, (g.reviewed?.[1] ?? 0) + 1];
      return rec;
    }
    // The side hurt by the call may throw the flag.
    const helpsOffense = (x: PlayOutcome) => (x.kind === "incomplete" ? 0 : x.kind === "fumble" && x.recoveredByDefense ? -40 : x.yards + (x.touchdown ? 30 : 0));
    const team = helpsOffense(res.alt) > helpsOffense(out) ? o : d;
    const snapshot = snapshotOf(g);
    const rec = applyScrimmage(g, ctx, out, say(out), stops, seconds, snap, off);
    if (g.phase !== "final" && g.challenges[team] > 0 && g.timeouts[team] > 0) {
      const staff = teamOf(g, team).staff;
      const skill = clamp((((team === o ? staff.OC : staff.DC)?.rating ?? 60) - 40) / 59, 0, 1);
      const advice = chanceOf(check.verdict, skill);
      g.review = {
        team, snapshot, alt: res.alt, altText: `${say(res.alt)} (call reversed)`, ctx,
        callText: `Ruled ${from.toLowerCase()}. ${advice.say}`,
        close: { team, overturn: advice.chance, before: { down: snap.down, dist: snap.dist, ballOn: snap.ballOn, clock: snap.clock, offense: o }, altYards: res.alt.yards, altComplete: res.alt.kind === "complete" },
        ruling: { overturn: check.verdict === "overturned", words: check.words, from, to },
      };
    }
    return rec;
  }
  return applyScrimmage(g, ctx, out, say(out), stops, seconds, snap, off);
}

/** The play stands and a defensive foul is walked off from where it ended, with a new set of downs. */
function addedOn(g: GameState, ctx: Ctx, out: PlayOutcome, text: string, seconds: number, snap: { down: number; dist: number; ballOn: number; clock: number; quarter: number }, off: OffCall, pen: NonNullable<PlayOutcome["penalty"]>): PlayRecord {
  const o = g.poss;
  const at = clamp(snap.ballOn + out.yards, 1, 99);
  const mine = pen.on === "off", side = mine ? o : other(o);
  // Never more than half the way to the goal line it goes toward.
  const yards = Math.min(pen.yards, Math.floor((mine ? at : 100 - at) / 2));
  out.penalty = { ...pen, yards: mine ? -yards : yards };
  const rec = applyScrimmage(g, ctx, out, `${text}. PENALTY on ${teamOf(g, side).abbr}: ${pen.name}, ${yards} yards ${mine ? "marked off after the play" : "added"}`, true, seconds, snap, off);
  g.team[side].penalties++;
  g.team[side].penYds += yards;
  // The half ran out, or the ball changed hands some other way: the yards have nowhere to go.
  if (g.phase !== "play" || g.poss !== o || g.quarter !== snap.quarter) return rec;
  if (mine) {
    g.ballOn = clamp(g.ballOn - yards, 1, 99);
    g.dist = clamp(g.dist + yards, 1, 100 - g.ballOn);
    if (rec.after) Object.assign(rec.after, { dist: g.dist, ballOn: g.ballOn });
    return rec;
  }
  if (!out.firstDown) {
    out.firstDown = true;
    g.team[o].firstDowns++;
  }
  g.ballOn = clamp(g.ballOn + yards, 1, 99);
  g.down = 1;
  g.dist = Math.min(g.rules.yardsToGain, 100 - g.ballOn);
  if (rec.after) Object.assign(rec.after, { down: g.down, dist: g.dist, ballOn: g.ballOn, firstDown: true });
  return rec;
}

function snapshotOf(g: GameState): Snapshot {
  const { home: _h, away: _a, players: _p, plays: _pl, review: _r, ...rest } = g;
  return copyOf({ ...rest, playsLen: g.plays.length });
}
type Snapshot = Omit<GameState, "home" | "away" | "players" | "plays" | "review"> & { playsLen: number };
/** Stat lines hold numbers only, so each is copied in one go. */
function copyRows<T extends object>(rows: T): T {
  const out = { ...rows };
  for (const k in out) out[k] = { ...out[k] };
  return out;
}
/** A deep copy of plain data. Several times faster than going through text. */
function copyOf<T>(v: T): T {
  if (Array.isArray(v)) return v.map(copyOf) as T;
  if (v === null || typeof v !== "object") return v;
  const out = { ...v };
  for (const k in out) {
    const x = out[k];
    if (typeof x === "object" && x !== null) out[k] = k === "stats" ? copyRows(x) : copyOf(x);
  }
  return out;
}

function resolveReview(g: GameState, challenge: boolean): PlayRecord | null {
  const rv = g.review!;
  g.review = null;
  if (!challenge) return null;
  g.challenges[rv.team]--;
  const overturn = rv.ruling ? rv.ruling.overturn : rand(g) < rv.close.overturn;
  if (!overturn) {
    g.timeouts[rv.team] = Math.max(0, g.timeouts[rv.team] - 1);
    g.reviewed = [(g.reviewed?.[0] ?? 0) + 1, g.reviewed?.[1] ?? 0];
    g.log.push(`Challenge by ${teamOf(g, rv.team).name}: the call stands. Timeout charged.`);
    const last = g.plays[g.plays.length - 1];
    if (last) last.text += ` — Challenged: ${rv.ruling ? rv.ruling.words : "the ruling stands."}`;
    return null;
  }
  const snap = typeof rv.snapshot === "string" ? (JSON.parse(rv.snapshot) as Snapshot) : copyOf(rv.snapshot);
  const keepRs = g.rs;
  const { playsLen, ...rest } = snap;
  const shown = g.plays[playsLen];
  Object.assign(g, rest);
  g.rs = keepRs;
  g.plays.length = playsLen;
  g.reviewed = [(g.reviewed?.[0] ?? 0) + 1, (g.reviewed?.[1] ?? 0) + 1];
  g.log.push(`Challenge by ${teamOf(g, rv.team).name}: the call is reversed.`);
  const before = { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter };
  const rec = applyScrimmage(g, rv.ctx, rv.alt, rv.altText, rv.alt.kind === "incomplete", 5, before, rv.ctx.off!);
  if (shown) {
    // The play happened once. Keep its footage, so no replay can show a different ending.
    rec.spec.seed = shown.spec.seed;
    rec.spec.ballY = shown.spec.ballY;
    rec.spec.playId = shown.spec.playId;
    rec.spec.playName = shown.spec.playName;
    rec.spec.filmed = shown.spec.outcome;
  }
  rec.overturned = rv.ruling ? { from: rv.ruling.from, to: rv.ruling.to, words: rv.ruling.words } : rv.alt.kind === "incomplete" ? { from: "Catch", to: "Incomplete pass" } : { from: "Incomplete pass", to: "Catch" };
  return rec;
}

function dirWord(off: OffCall): string {
  if (off.gap === "A") return "up the middle";
  if (off.gap === "B") return off.side === -1 ? "left guard" : "right guard";
  if (off.gap === "C") return off.side === -1 ? "left tackle" : "right tackle";
  return off.side === -1 ? "around left end" : "around right end";
}
const depthWord = (d: string) => (d === "deep" ? "deep" : d === "medium" ? "over the middle" : d === "screen" ? "behind the line" : "short");
const yardText = (y: number) => (y === 0 ? "no gain" : y < 0 ? `a loss of ${-y}` : `${y} yard${y === 1 ? "" : "s"}`);

function weightedIdx(g: GameState, roles: string[], w: (role: string, i: number) => number): number {
  const idx = roles.map((_, i) => i);
  return weighted(g, idx, (i) => w(roles[i], i));
}

function pickTackler(g: GameState, roles: string[], pass: boolean, yards: number, cover?: number): number {
  if (pass && cover !== undefined && rand(g) < 0.45) return cover;
  return weightedIdx(g, roles, (r) => {
    if (yards > 15) return r === "FS" || r === "SS" ? 3 : r === "CB" || r === "NB" ? 2 : 0.5;
    if (pass) return r === "CB" || r === "NB" ? 2 : r === "LB" ? 2 : r === "FS" || r === "SS" ? 1.5 : 0.6;
    return r === "LB" ? 3 : r === "DL" || r === "EDGE" ? 2 : r === "SS" ? 1.4 : 0.6;
  });
}

/** A foul before the snap. Turned down, nobody moves and the down is played as it was. */
function deadBall(g: GameState, ctx: Ctx, pen: { by?: number; name: string; on: "off" | "def"; yards: number }): PlayRecord {
  if (takes(g, pen.on === "off" ? other(g.poss) : g.poss, pen, true)) return penaltyPlay(g, ctx, pen);
  const snap = { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter };
  const out: PlayOutcome = { kind: "penalty", yards: 0, penalty: { ...pen, yards: 0, waved: true }, declined: { name: pen.name, on: pen.on, by: pen.by } };
  const text = `${pen.name} on ${teamOf(g, pen.on === "off" ? g.poss : other(g.poss)).abbr}, declined`;
  return record(g, baseSpec(g, ctx, out, text), text, snap, false);
}

/** A foul after a score or a takeaway: the points or the ball stay where they are, and the yards count from there. */
function walkedOff(g: GameState, rec: PlayRecord, by: 0 | 1, pen: NonNullable<PlayOutcome["penalty"]>, quarter: number): PlayRecord {
  const say = (yards: number, where: string) => {
    rec.spec.outcome.penalty = { ...pen, yards: pen.on === "off" ? -yards : yards };
    rec.spec.text = rec.text = `${rec.text}. PENALTY on ${teamOf(g, by).abbr}: ${pen.name}, ${yards} yards ${where}`;
    g.team[by].penalties++;
    g.team[by].penYds += yards;
    return rec;
  };
  const wave = () => { rec.spec.outcome.declined = { name: pen.name, on: pen.on, by: pen.by }; return rec; };
  if (g.phase === "pat" || g.phase === "kickoff") {
    // Whoever has just scored kicks off next.
    g.kickShift = (g.kickShift ?? 0) + (by === g.poss ? -pen.yards : pen.yards);
    pen = { ...pen, later: true };
    return say(pen.yards, "on the kickoff");
  }
  if (g.phase !== "play" || g.quarter !== quarter) return wave();
  const mine = by === g.poss, yards = Math.min(pen.yards, Math.floor((mine ? g.ballOn : 100 - g.ballOn) / 2));
  g.ballOn = clamp(g.ballOn + (mine ? -yards : yards), 1, 99);
  g.dist = Math.min(g.dist, 100 - g.ballOn);
  if (rec.after) Object.assign(rec.after, { ballOn: g.ballOn, dist: g.dist });
  return say(yards, "from there");
}

function penaltyPlay(g: GameState, ctx: Ctx, pen: { by?: number; name: string; on: "off" | "def"; yards: number; autoFirst?: boolean; lossOfDown?: boolean; offset?: { name: string; on: "off" | "def"; by?: number } }): PlayRecord {
  const side = pen.on === "off" ? g.poss : other(g.poss);
  const snap = { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter };
  let yards = pen.yards;
  // Half the distance to the goal.
  if (yards < 0 && -yards > g.ballOn / 2) yards = -Math.floor(g.ballOn / 2);
  if (yards > 0 && (pen.name === "Defensive pass interference" ? g.ballOn + yards > 99 : yards > (100 - g.ballOn) / 2)) yards = Math.floor((100 - g.ballOn) / 2);
  yards = clamp(g.ballOn + yards, 1, 99) - g.ballOn; // never mark the ball off outside the field
  if (!pen.offset) g.team[side].penalties++;
  g.team[side].penYds += Math.abs(yards);
  const out: PlayOutcome = { kind: "penalty", yards, penalty: { ...pen, yards } };
  const text = pen.offset ? `OFFSETTING PENALTIES: ${pen.name} on ${teamOf(g, side).abbr}, ${pen.offset.name} on ${teamOf(g, other(side)).abbr}. The down is replayed` : `PENALTY on ${teamOf(g, side).abbr}: ${pen.name}, ${Math.abs(yards)} yards`;
  const spec = baseSpec(g, ctx, out, text);
  g.ballOn = clamp(g.ballOn + yards, 1, 99);
  if (pen.on === "def" && (pen.autoFirst || yards >= g.dist)) {
    g.down = 1;
    g.dist = Math.min(g.rules.yardsToGain, 100 - g.ballOn);
    g.team[g.poss].firstDowns++;
    out.firstDown = true;
  } else {
    // Distance follows the penalty yardage (not the nullified play) and stays consistent with the line to gain.
    g.dist = clamp(g.dist - yards, 1, 100 - g.ballOn);
    if (pen.lossOfDown) g.down = Math.min(g.rules.downs, g.down + 1);
  }
  if (!DEAD_BALL.has(pen.name)) g.clock = Math.max(0, g.clock - 4);
  return record(g, spec, text, snap, false);
}

function applyScrimmage(
  g: GameState, ctx: Ctx, out: PlayOutcome, text: string, clockStops: boolean, duration: number,
  snap: { down: number; dist: number; ballOn: number; clock: number; quarter: number }, off: OffCall,
): PlayRecord {
  const o = g.poss;
  const d = other(o);
  const spec = baseSpec(g, ctx, out, text, snap.ballOn);
  const offIds = ctx.offIds;
  const defIds = ctx.defIds;
  const ts = g.team[o];
  g.clock = Math.max(0, g.clock - Math.round(duration));
  ts.top += Math.round(duration);
  // No huddle means no rest and nobody coming on. The defense, which does not know what is next, feels it more.
  const [ours, theirs] = g.pace === "hurry" ? [1.35, 1.7] : g.pace === "chew" ? [0.8, 0.8] : [1, 1];
  if (g.rules.fatigue) for (const id of offIds) g.fatigue[id] = (g.fatigue[id] ?? 0) + ours;
  if (g.rules.fatigue) for (const id of defIds) g.fatigue[id] = (g.fatigue[id] ?? 0) + theirs;
  if (snap.down === g.rules.downs - 1) ts.thirdAtt++;

  // A fumble that already crossed a goal line is not a defensive recovery: the offense keeps the TD / concedes the safety.
  if (out.kind === "fumble" && out.recoveredByDefense && !out.live && (snap.ballOn + out.yards >= 100 || snap.ballOn + out.yards <= 0)) out.recoveredByDefense = false;

  const qbId = offIds[out.passerIdx ?? 0];
  let scored = false;
  let fullText = text;

  switch (out.kind) {
    case "run":
    case "scramble": {
      const cid = offIds[out.carrierIdx ?? 6];
      const s = stat(g, cid);
      s.rAtt++;
      s.rYds += out.yards;
      ts.rushYds += out.yards;
      ts.totalYds += out.yards;
      if (out.tacklerIdx !== undefined) stat(g, defIds[out.tacklerIdx]).tkl++;
      break;
    }
    case "complete": {
      const tid = offIds[out.targetIdx!];
      const q = stat(g, qbId);
      q.pAtt++; q.pCmp++; q.pYds += out.yards;
      const t = stat(g, tid);
      t.tgt++; t.rec++; t.recYds += out.yards;
      ts.passYds += out.yards;
      ts.totalYds += out.yards;
      if (out.tacklerIdx !== undefined) stat(g, defIds[out.tacklerIdx]).tkl++;
      break;
    }
    case "incomplete": {
      stat(g, qbId).pAtt++;
      stat(g, offIds[out.targetIdx!]).tgt++;
      if (out.deflected && out.defenderIdx !== undefined) stat(g, defIds[out.defenderIdx]).pd++;
      break;
    }
    case "interception": {
      const q = stat(g, qbId);
      q.pAtt++; q.pInt++;
      stat(g, offIds[out.targetIdx!]).tgt++;
      const dp = stat(g, defIds[out.defenderIdx!]);
      dp.dInt++;
      ts.turnovers++;
      break;
    }
    case "sack": {
      stat(g, qbId).sacked++;
      stat(g, defIds[out.defenderIdx!]).sck++;
      stat(g, defIds[out.defenderIdx!]).tkl++;
      g.team[d].sacks++;
      ts.totalYds += out.yards;
      ts.passYds += out.yards;
      break;
    }
    case "fumble": {
      const cid = offIds[out.carrierIdx ?? out.targetIdx ?? 6];
      stat(g, cid).fum++;
      if (out.defenderIdx !== undefined) stat(g, defIds[out.defenderIdx]).ff++;
      if (snapIsPass(off) && out.targetIdx !== undefined) {
        const q = stat(g, qbId);
        q.pAtt++; q.pCmp++; q.pYds += out.yards;
        const t = stat(g, cid);
        t.tgt++; t.rec++; t.recYds += out.yards;
        ts.passYds += out.yards;
      } else if (snapIsPass(off) && out.carrierIdx === 0 && out.defenderIdx !== undefined && out.yards < 0) {
        stat(g, qbId).sacked++;
        stat(g, defIds[out.defenderIdx]).sck++;
        g.team[d].sacks++;
        ts.passYds += out.yards;
      } else {
        const s = stat(g, cid);
        s.rAtt++; s.rYds += out.yards;
        ts.rushYds += out.yards;
      }
      ts.totalYds += out.yards;
      fullText = `${text}, FUMBLE${out.recoveredByDefense ? `, recovered by ${teamOf(g, d).abbr}` : ", recovered by the offense"}`;
      if (out.recoveredByDefense) {
        ts.turnovers++;
      }
      break;
    }
  }

  // Injuries.
  maybeInjure(g, [...offIds.slice(0, 7), out.targetIdx !== undefined ? offIds[out.targetIdx] : -1, out.tacklerIdx !== undefined ? defIds[out.tacklerIdx] : -1].filter((x) => x >= 0));

  const newSpot = snap.ballOn + out.yards;
  if (out.kind === "interception") {
    const spot = snap.ballOn + (out.airYards ?? 0);
    const defBall = 100 - spot + (out.returnYards ?? 0);
    const touchback = defBall < 1 && !out.defTouchdown;
    changePossession(g, touchback ? 20 : clamp(defBall, 1, 100));
    if (out.defTouchdown || defBall >= 100) {
      stat(g, defIds[out.defenderIdx!]).defTd++;
      fullText = `${text}`;
      touchdown(g);
      scored = true;
    } else if (touchback) {
      fullText = `${text}, touchback`;
    }
    return record(g, spec, fullText, snap, scored, true);
  }
  if (out.kind === "fumble" && out.recoveredByDefense) {
    // Fallen on in his own end zone, it comes out to the 20.
    const dead = !out.defTouchdown && newSpot >= 100;
    changePossession(g, dead ? 20 : clamp(100 - newSpot, 1, 99));
    if (out.defTouchdown) {
      stat(g, defIds[out.defenderIdx ?? 0]).defTd++;
      touchdown(g);
      return record(g, spec, `${fullText}, returned for a TOUCHDOWN`, snap, true, true);
    }
    return record(g, spec, dead ? `${fullText}, touchback` : fullText, snap, false, true);
  }

  if (newSpot >= 100) {
    // Touchdown.
    g.ballOn = 100;
    const cid = out.kind === "complete" || (out.kind === "fumble" && out.targetIdx !== undefined) ? offIds[out.targetIdx!] : offIds[out.carrierIdx ?? 6];
    if (out.kind === "complete") { stat(g, qbId).pTd++; stat(g, cid).recTd++; }
    else stat(g, cid).rTd++;
    out.touchdown = true;
    spec.outcome = { ...out, touchdown: true };
    fullText = `${text}, TOUCHDOWN`;
    touchdown(g);
    return record(g, spec, fullText, snap, true);
  }
  if (newSpot <= 0) {
    // Safety.
    spec.outcome = { ...out, safety: true };
    fullText = `${text}, SAFETY`;
    closeDrive(g, "Safety");
    g.score[d] += g.rules.safety;
    addQuarterScore(g, d, 2);
    g.safetyKick = true;
    g.phase = "kickoff";
    g.running = false;
    noteOtScore(g, d);
    return record(g, spec, fullText, snap, true);
  }

  g.ballOn = newSpot;
  if (out.kind === "incomplete" || out.kind === "spike") {
    clockStops = true;
  }
  if (out.yards >= g.dist && out.kind !== "incomplete" && out.kind !== "kneel" && out.kind !== "spike") {
    out.firstDown = true;
    g.down = 1;
    g.dist = Math.min(g.rules.yardsToGain, 100 - g.ballOn);
    ts.firstDowns++;
    if (snap.down === g.rules.downs - 1) ts.thirdConv++;
  } else {
    g.down++;
    g.dist = g.dist - (out.kind === "incomplete" ? 0 : out.yards);
    if (g.down > g.rules.downs) {
      fullText = `${text}. Turnover on downs`;
      out.turnoverOnDowns = true;
      changePossession(g, 100 - g.ballOn);
      return record(g, spec, fullText, snap, false, true);
    }
  }
  // Clock between plays.
  const lateHalf = (g.quarter === 2 && g.clock <= 120) || (g.quarter >= 4 && g.clock <= 300);
  g.running = !(clockStops && (out.kind === "incomplete" || lateHalf));
  if (out.kind === "incomplete") g.running = false;
  g.runoff = runoffFor(situationOf(g), teamOf(g, g.poss).plan.tempo);
  if ((snap.quarter === 2 || snap.quarter === 4) && !g.warned && snap.clock > 120 && g.clock <= 120) {
    g.warned = true;
    g.running = false;
    g.log.push("Two-minute warning.");
  }
  return record(g, spec, fullText, snap, false);
}

const snapIsPass = (off: OffCall | null) => !!off && off.type !== "run";

function maybeInjure(g: GameState, ids: number[]) {
  for (const id of ids) {
    const p = g.players[id];
    if (!p || g.out.includes(id)) continue;
    const chance = g.rules.injuries * 0.0021 * (0.5 + p.injProne / 60) * (0.82 + (g.fatigue[id] ?? 0) / 80 + bodyOf(g, id) / 38);
    if (rand(g) < chance) {
      const roll = rand(g);
      const usual = roll < 0.55 ? 1 : roll < 0.75 ? 2 : roll < 0.9 ? 2 + Math.floor(rand(g) * 5) : 6 + Math.floor(rand(g) * 12);
      const weeks = g.rules.injurySeverity === "light" ? Math.max(1, Math.round(usual / 2)) : g.rules.injurySeverity === "severe" ? Math.round(usual * 1.5) : usual;
      const name = choose(g, weeks > 6 ? ["Torn ACL", "Broken leg", "Torn pectoral", "Lisfranc"] : weeks > 2 ? ["High ankle sprain", "Hamstring strain", "Broken hand", "MCL sprain"] : ["Ankle sprain", "Concussion", "Shoulder bruise", "Knee bruise", "Hip pointer"]);
      g.out.push(id);
      rostersChanged(g, p.pos);
      g.injuries.push({ playerId: id, name, weeks });
      g.log.push(`Injury: ${shortName(p)} (${name}) is out for the game.`);
    }
  }
}

function changePossession(g: GameState, newBallOn: number) {
  closeDrive(g, "Turnover");
  g.poss = other(g.poss);
  g.ballOn = clamp(newBallOn, 1, 99);
  g.down = 1;
  g.dist = Math.min(g.rules.yardsToGain, 100 - g.ballOn);
  g.running = false;
  startDrive(g);
  if (g.ot) {
    g.ot.possessions[g.poss]++;
    checkOtEnd(g);
  }
}

function startDrive(g: GameState) {
  g.drives.push({ team: g.poss, start: g.ballOn, plays: 0, yards: 0, result: "", quarter: g.quarter, startClock: g.clock });
}

function closeDrive(g: GameState, result: string) {
  const dr = g.drives[g.drives.length - 1];
  if (dr && !dr.result) {
    dr.result = result;
    dr.yards = g.ballOn - dr.start;
  }
}

function addQuarterScore(g: GameState, side: 0 | 1, pts: number) {
  const qi = Math.min(g.quarter, 5) - 1;
  while (g.qScores[side].length <= qi) g.qScores[side].push(0);
  g.qScores[side][qi] += pts;
}

function touchdown(g: GameState) {
  g.score[g.poss] += g.rules.touchdown;
  addQuarterScore(g, g.poss, g.rules.touchdown);
  closeDrive(g, "Touchdown");
  g.running = false;
  // In overtime a touchdown on the second possession or later ends it; an untimed PAT isn't needed if it's decisive.
  if (g.ot && otDecided(g) && g.score[g.poss] > g.score[other(g.poss)]) {
    g.phase = "final";
    return;
  }
  g.phase = "pat";
}

/** Overtime is over once both teams have had the ball and the score is not level, or on any score in sudden death. */
function otDecided(g: GameState): boolean {
  if (!g.ot || g.ot.college) return false;
  if (overtimeOf(g.rules, g.playoff) === "sudden-death") return g.score[0] !== g.score[1];
  const [a, b] = g.ot.possessions;
  return a >= 1 && b >= 1 && g.score[0] !== g.score[1];
}

/** After a touchdown from the second round on, one point is not on offer. */
export const mustGoForTwo = (g: Pick<GameState, "ot">): boolean => (g.ot?.college?.round ?? 0) >= 2;
const COLLEGE_SPOT = 75;
/** Puts a team at the other side's 25, or at the two for the shootout that starts in the third round. */
function collegeStart(g: GameState, team: 0 | 1) {
  const c = g.ot!.college!;
  c.team = team;
  g.poss = team;
  g.ot!.possessions[team]++;
  g.running = false;
  g.safetyKick = false;
  if (c.round >= 3) {
    g.ballOn = 98;
    g.phase = "pat";
    return;
  }
  g.ballOn = COLLEGE_SPOT;
  g.down = 1;
  g.dist = Math.min(g.rules.yardsToGain, 100 - g.ballOn);
  g.phase = "play";
  startDrive(g);
}
/** Whose turn it is after a play under college rules: the same team's, the other's, a new round's, or nobody's. */
function collegeTurn(g: GameState, clock: number) {
  const c = g.ot!.college!;
  g.clock = clock;
  if (g.phase === "final") return;
  const o = other(c.team);
  // The defense scored, or the second team is already in front: there is nothing left to play for.
  if (g.phase === "pat" && (g.poss !== c.team || (c.second && g.score[c.team] > g.score[o]))) {
    g.phase = "final";
    return;
  }
  if (g.phase === "pat" || (g.phase === "play" && g.poss === c.team)) return;
  closeDrive(g, "End of possession");
  if (!c.second) {
    // A safety or a return settles it at once.
    if (g.score[o] > g.score[c.team]) { g.phase = "final"; return; }
    c.second = true;
    collegeStart(g, o);
  } else if (g.score[0] !== g.score[1]) g.phase = "final";
  else {
    // Whoever went second goes first in the next round.
    c.round++;
    c.second = false;
    g.quarter++;
    g.timeouts = [Math.min(1, g.rules.timeoutsPerHalf), Math.min(1, g.rules.timeoutsPerHalf)];
    g.log.push("Another overtime period.");
    collegeStart(g, c.team);
  }
}

function noteOtScore(g: GameState, _side: 0 | 1) {
  if (g.ot && otDecided(g)) g.phase = "final";
}

function checkOtEnd(g: GameState) {
  if (otDecided(g)) g.phase = "final";
}

/** Two unsportsmanlike fouls, or one hit that nobody can defend. Quarterbacks are left alone: it is never the end of your game. */
function thrownOut(g: GameState, spec: PlaySpec): number | null {
  const call = spec.outcome.penalty ?? spec.outcome.declined, id = call && "by" in call ? call.by : undefined, p = id === undefined ? undefined : g.players[id];
  if (!call || id === undefined || !p || p.pos === "QB" || g.out.includes(id)) return null;
  const mouth = /taunting|unsportsmanlike/i.test(call.name), rough = /unnecessary|roughing the passer/i.test(call.name);
  if (mouth) g.temper = { ...g.temper, [id]: (g.temper?.[id] ?? 0) + 1 };
  if (!(mouth && g.temper![id] >= 2) && !(rough && seeded(g, "flagrant") < 0.07)) return null;
  g.out.push(id);
  rostersChanged(g, p.pos);
  g.log.push(`${shortName(p)} has been ejected.`);
  return id;
}
function record(g: GameState, spec: PlaySpec, text: string, snap: { down: number; dist: number; ballOn: number; clock: number; quarter: number }, scoring: boolean, turnover = false): PlayRecord {
  spec.text = text;
  if (g.rules.twoMinuteWarning && (g.quarter === 2 || g.quarter === 4) && g.quarter === snap.quarter && !g.warned && snap.clock > 120 && g.clock <= 120 && g.clock > 0) {
    g.warned = true;
    g.running = false;
    g.log.push("Two-minute warning.");
  }
  const dr = g.drives[g.drives.length - 1];
  if (dr && spec.special === null) dr.plays++;
  const secsLeft = g.quarter <= 4 ? (4 - g.quarter) * quarterSecs(g.rules) + g.clock : g.clock;
  const wp = g.phase === "final" ? (g.score[0] > g.score[1] ? 1 : g.score[0] < g.score[1] ? 0 : 0.5) : winProb(g.score[0] - g.score[1], secsLeft, g.poss === 0, g.ballOn);
  const y = spec.outcome.yards;
  const big = scoring || turnover || spec.outcome.kind === "sack" || y >= 20 || spec.outcome.kind === "interception";
  const rec: PlayRecord = {
    n: g.plays.length,
    quarter: snap.quarter,
    clock: snap.clock,
    poss: spec.offTeam === g.home.id ? 0 : 1,
    down: snap.down,
    dist: snap.dist,
    ballOn: snap.ballOn,
    score: [g.score[0], g.score[1]],
    wp,
    text,
    spec,
    big: big && spec.special !== "pat" && (spec.special !== "kickoff" || scoring),
    scoring,
    drive: Math.max(0, g.drives.length - 1),
  };
  const gone = thrownOut(g, spec);
  if (gone !== null) rec.ejected = gone;
  if (rec.big) spec.label = scoring ? "Score" : turnover ? "Turnover" : spec.outcome.kind === "sack" ? "Sack" : "Big play";
  g.plays.push(rec);
  g.momentum = swing(g.momentum ?? 0, rec, snap.quarter);
  const last = g.plays[g.plays.length - 2]?.score ?? [0, 0];
  playDone(g, rec, { pressed: pressure({ ...g, quarter: snap.quarter, clock: snap.clock, score: last }), before: [last[0], last[1]] });
  if (g.ot?.college && !g.review) collegeTurn(g, snap.clock);
  if (g.clock <= 0 && g.phase === "play" && !g.review) endOfPeriod(g);
  rec.after = {
    down: g.down, dist: g.dist, ballOn: g.ballOn, poss: g.poss, phase: g.phase, quarter: g.quarter, clock: g.clock,
    score: [g.score[0], g.score[1]], firstDown: !!spec.outcome.firstDown, turnoverOnDowns: !!spec.outcome.turnoverOnDowns,
  };
  return rec;
}

// ---------------------------------------------------------------------------
// Special teams

function specialUnits(g: GameState, kicking: 0 | 1, kind: SpecialKind): Ctx {
  const off = keptUnit(g, `${kicking}${kind}k`, () => ({ players: kickUnits(g, kicking, kind).off, roles: [] }));
  const def = keptUnit(g, `${kicking}${kind}r`, () => ({ players: kickUnits(g, kicking, kind).def, roles: [] }));
  return { special: kind, off: null, def: null, offIds: off.players.map((p) => p.id), defIds: def.players.map((p) => p.id) };
}
/** The man the coach named for a special teams job, unless he is hurt or already busy. */
function named(g: GameState, side: 0 | 1, job: SpecialJob, used: number[] = []): Player | undefined {
  return picked(teamOf(g, side), job, g.players, (p) => !g.out.includes(p.id) && !used.includes(p.id));
}
/** Who kicks field goals and extra points. */
export const placeKicker = (g: GameState, side: 0 | 1): Player | undefined => named(g, side, "k") ?? slotPlayers(g, side, "K", 1)[0];
/** Who punts. */
export const punterOf = (g: GameState, side: 0 | 1): Player | undefined => named(g, side, "p") ?? slotPlayers(g, side, "P", 1)[0];
/** Who kicks off. */
export const kickoffMan = (g: GameState, side: 0 | 1): Player | undefined => named(g, side, "kos") ?? placeKicker(g, side);
/** The punter holds. Without one to spare, the backup quarterback. */
function holderOf(g: GameState, side: 0 | 1, used: number[]): Player | undefined {
  return named(g, side, "h", used) ?? slotPlayers(g, side, "P", 1, used)[0] ?? slotPlayers(g, side, "QB", 2, used).at(-1);
}
function kickUnits(g: GameState, kicking: 0 | 1, kind: SpecialKind): { off: Player[]; def: Player[] } {
  const recv = other(kicking);
  const boot = kind === "punt" ? punterOf(g, kicking) : kind === "fg" || kind === "pat" ? placeKicker(g, kicking) : kickoffMan(g, kicking);
  const kicker = boot ? [boot] : [];
  const ls = kind === "punt" || kind === "fg" || kind === "pat" ? [named(g, kicking, "ls", kicker.map((p) => p.id)) ?? slotPlayers(g, kicking, "LS", 1, kicker.map((p) => p.id))[0]].filter((p) => !!p) : [];
  const used = [...kicker, ...ls].map((p) => p.id);
  // The places special teams plays number their men by: see SpecialPlan.players.
  const spots: DepthSlot[] = kind === "fg" || kind === "pat" ? ["LT", "LG", "RG", "RT", "TE", "TE", "FB", "TE", "P"] : ["LOLB", "MLB", "MLB", "ROLB", "TE", "LE", "SS", "CB", "WR"];
  const found: Player[] = [];
  for (const slot of spots) {
    const p = slot === "P" ? holderOf(g, kicking, used) : slotPlayers(g, kicking, slot, 3, used).at(kind === "punt" && (slot === "CB" || slot === "WR") ? -1 : 0);
    if (!p) continue;
    found.push(p);
    used.push(p.id);
  }
  const offPlayers = [...kicker, ...found.slice(0, 2), ...ls, ...found.slice(2)];
  if (offPlayers.length < 11) for (const slot of ["LG", "TE", "SS", "CB", "WR", "RB"] as DepthSlot[]) for (const p of slotPlayers(g, kicking, slot, 4, used)) if (offPlayers.length < 11 && !used.includes(p.id)) { offPlayers.push(p); used.push(p.id); }
  const retSlot: DepthSlot = kind === "punt" ? "PR" : "KR";
  const ret = kind === "fg" || kind === "pat" ? slotPlayers(g, recv, "DT", 1) : [named(g, recv, kind === "punt" ? "pr" : "kr") ?? slotPlayers(g, recv, retSlot, 1)[0]].filter((p) => !!p);
  // The second man deep on kickoffs is the last of the eleven.
  const second = kind === "kickoff" || kind === "onside" ? named(g, recv, "kr2", ret.map((p) => p.id)) ?? slotPlayers(g, recv, "KR", 1, ret.map((p) => p.id))[0] : undefined;
  const rused = [...ret, ...(second ? [second] : [])].map((p) => p.id);
  const blockers = [...slotPlayers(g, recv, "MLB", 2, rused), ...slotPlayers(g, recv, "ROLB", 2, rused), ...slotPlayers(g, recv, "LE", 2, rused), ...slotPlayers(g, recv, "CB", 2, rused), ...slotPlayers(g, recv, "SS", 2, rused), ...slotPlayers(g, recv, "FS", 1, rused), ...slotPlayers(g, recv, "WR", 2, rused)];
  const defPlayers = [...ret];
  for (const p of blockers) if (defPlayers.length < (second ? 10 : 11) && !defPlayers.includes(p)) defPlayers.push(p);
  if (second) defPlayers.push(second);
  return { off: offPlayers, def: defPlayers };
}

export function kickProb(g: GameState, dist: number, kicker: Player | undefined, side: 0 | 1): number {
  return logistic((kickRange(g, side, kicker) + (g.rules.kicking - 1) * 20 - dist) / 4.6);
}

type Flag = PlayResult["facts"]["flags"][number];
type Penalty = NonNullable<PlayOutcome["penalty"]>;
/** Fouls on kicks nobody watched, at about the pro rate. `back` is how far the return came. */
function kickFoul(g: GameState, from: number, ball: number, back: number, punted: boolean): Flag | undefined {
  if (!g.rules.penalties) return undefined;
  const f = COEF.flags;
  const x = rand(g) / Math.max(0.01, g.rules.penaltyRate);
  if (punted && x < f.kicker) return { name: "Roughing the kicker", on: "def", yards: 15, by: 12, autoFirst: true };
  if (punted && x < f.kicker + f.fairCatch) return { name: "Kick catch interference", on: "off", yards: 15, by: 9, spotFoul: 100 - ball - from };
  if (back <= 0 || x > 1 - 1e-9) return undefined;
  // Somewhere along the way, so a long one costs most of what it gained.
  if (x < f.kicker + f.fairCatch + f.returnBlock) return { name: rand(g) < 0.55 ? "Illegal block in the back" : "Offensive holding", on: "def", yards: 10, by: 14, spotFoul: 100 - Math.round(ball - rand(g) * back) - from };
  return undefined;
}
/**
 * Walks off a foul on a kick. `ball` is where the receiving side would start, in its own yards, 100 for a touchdown.
 * Its own fouls count from the spot or the end of the return, whichever is worse for it; the kicking side's are added on.
 */
function kickPenalty(flag: Flag, ball: number, from: number, touchback: boolean): { ball: number; base: number; pen: Penalty | null } {
  const spot = flag.spotFoul === undefined ? ball : clamp(Math.round(100 - from - flag.spotFoul), 1, 99);
  const name = flag.name === "Offensive holding" ? "Holding" : flag.name;
  if (flag.name === "Kickoff out of bounds") return { ball: 40, base: 40, pen: { name, on: "off", yards: 0, after: true } };
  if (flag.on === "def") {
    const base = touchback ? ball : Math.min(ball, spot, 99);
    const yards = Math.min(flag.yards, Math.floor(base / 2));
    return { ball: Math.max(1, base - yards), base, pen: { name, on: "def", yards, after: true } };
  }
  if (ball >= 100) return { ball, base: ball, pen: null };
  const base = flag.name === "Kick catch interference" ? Math.max(ball, spot) : ball;
  const yards = Math.min(flag.yards, Math.floor((100 - base) / 2));
  return { ball: base + yards, base, pen: { name, on: "off", yards, after: true } };
}
/** Marks the foul on the result: the new spot, what the return is worth now, and the words. */
function keptKick(g: GameState, flag: Flag, k: 0 | 1, at: number, out: PlayOutcome, text: string): { keepAt: number; text: string } {
  const yards = Math.min(flag.yards, Math.floor((100 - at) / 2)), side = other(k);
  out.penalty = { name: flag.name, on: "def", yards, after: true };
  g.team[side].penalties++;
  g.team[side].penYds += yards;
  return { keepAt: at + yards, text: `${text}. PENALTY on ${teamOf(g, side).abbr}: ${flag.name}, ${yards} yards` };
}
function markKick(g: GameState, flag: Flag, k: 0 | 1, ball: number, from: number, out: PlayOutcome, text: string): { ball: number; text: string } {
  const w = kickPenalty(flag, ball, from, !!out.touchback);
  if (!w.pen) {
    // He scored anyway: the yards wait for the kickoff.
    if (!takes(g, other(k), flag, true)) out.declined = { name: flag.name, on: flag.on };
    else {
      g.kickShift = (g.kickShift ?? 0) + flag.yards;
      out.penalty = { name: flag.name, on: "off", yards: -flag.yards, after: true, later: true };
      g.team[k].penalties++;
      g.team[k].penYds += flag.yards;
      text += `. PENALTY on ${teamOf(g, k).abbr}: ${flag.name}, ${flag.yards} yards on the kickoff`;
    }
    return { ball, text };
  }
  const side = flag.on === "off" ? k : other(k);
  if (w.pen.name !== "Kickoff out of bounds" && !takes(g, other(side), { name: w.pen.name, on: w.pen.on }, true)) {
    out.declined = { name: w.pen.name, on: w.pen.on };
    return { ball, text };
  }
  out.penalty = w.pen;
  if (w.pen.on === "def" && !out.touchback) out.returnYards = (out.returnYards ?? 0) - (ball - w.base);
  delete out.touchdown;
  if (w.pen.name !== "Kickoff out of bounds") out.touchback = undefined;
  g.team[side].penalties++;
  g.team[side].penYds += w.pen.yards;
  const said = text.replace(/(, returned)? for a TOUCHDOWN/, "");
  return { ball: w.ball, text: `${said}. PENALTY on ${teamOf(g, side).abbr}: ${w.pen.name}${w.pen.yards ? `, ${w.pen.yards} yards` : ""}` };
}

/** Both sides' special teams calls: the coach's own where he made one, the staff's otherwise. */
function specialCalls(g: GameState, k: 0 | 1, use: "punt" | "fg" | "pat" | "kickoff", input: StepInput, onside = false): { kick: SpecialPlan; ret: SpecialPlan } {
  const back = use === "punt" ? "puntret" : use === "kickoff" ? "kickret" : "fgblock";
  const choice = (side: 0 | 1, which: SpecialUse, called: SpecialCall | undefined) => {
    if (called) return planOfSpecial(called, which, onside);
    return pickSpecial(which, kickSit(g, k, side, onside), hashSeed(g.seed, g.plays.length, g.quarter)).plan;
  };
  // A kick that has to go ten yards is an onside kick whatever was drawn, and the other way round.
  let kick = choice(k, use, input.kick);
  if (use === "kickoff" && (kick.aim?.kind === "onside") !== onside) kick = planOfSpecial(undefined, use, onside);
  return { kick, ret: choice(other(k), back, input.ret) };
}
/** Where a kick stands, for the staff on `side`. */
export function kickSit(g: GameState, k: 0 | 1, side: 0 | 1, onside = false): KickSit {
  const free = g.phase === "kickoff";
  return { down: g.down, dist: free ? 10 : g.dist, ballOn: free ? g.rules.kickoffSpot : g.ballOn, quarter: g.quarter, clock: g.clock, lead: g.score[side] - g.score[other(side)], aggression: teamOf(g, side).plan.aggression, onside, fakes: !g.ot?.college && k === side, shown: g.plays.filter((r) => r.poss === k && r.spec.fake).length };
}
/** They never meant to kick it. From here it is an ordinary snap by the men who were on for the kick. */
function fakeKick(g: GameState, use: "punt" | "fg", kick: SpecialPlan, ret: SpecialPlan, why: string | undefined, forced?: PlayResult): PlayRecord {
  const k = g.poss;
  const units = kickUnits(g, k, use);
  const f = fakeSnap(kick, ret);
  const ctx: Ctx = { special: null, off: f.off, def: { ...FAKE_DEF, plan: f.def } as DefCallFull, offIds: units.off.map((p) => p.id), defIds: units.def.map((p) => p.id), kick, ret, fake: use, why: { off: why ? `${why} They faked it.` : "They liked the look for a fake.", def: "Out there for the kick." } };
  const snap = { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter };
  if (forced) return playedOut(g, ctx, forced, snap, f.off, units.off, units.def);
  const out = quickFake(kick, ret, 100 - g.ballOn, g.ballOn, () => rand(g));
  if (out.kind === "interception" && g.ballOn + (out.airYards ?? 0) >= 100) out.airYards = 99 - g.ballOn;
  return applyScrimmage(g, ctx, out, describePlay(out, f.off, units.off.map(shortName), units.def.map(shortName), { passer: out.passerIdx }), out.kind === "incomplete", 6, snap, f.off);
}
const FAKE_DEF: DefCallFull = { pkg: "Base", call: "Zone", shell: "Cover 3" };

function kickoff(g: GameState, onside: boolean, input: StepInput): PlayRecord {
  const forced = input.forced;
  // g.poss is the kicking team here.
  if (!g.rules.onsideKicks) onside = false;
  const k = g.poss;
  const r = other(k);
  if (g.rules.noKickoff) {
    const ctx = specialUnits(g, k, "kickoff");
    const snap = { down: 0, dist: 0, ballOn: g.rules.touchbackSpot, clock: g.clock, quarter: g.quarter };
    const out: PlayOutcome = { kind: "kickoff", yards: 0, kickDistance: 0, touchback: true, returnYards: 0 };
    const text = `No kickoff. ${teamOf(g, r).abbr} start at their own ${g.rules.touchbackSpot}`;
    g.poss = r;
    g.ballOn = g.rules.touchbackSpot;
    g.down = 1;
    g.dist = g.rules.yardsToGain;
    g.phase = "play";
    g.running = false;
    g.safetyKick = false;
    g.kickShift = 0;
    startDrive(g);
    if (g.ot) {
      g.ot.possessions[r]++;
      if (g.ot.first === null) g.ot.first = r;
    }
    return record(g, baseSpec(g, ctx, out, text, g.rules.touchbackSpot), text, snap, false);
  }
  const ctx = specialUnits(g, k, onside ? "onside" : "kickoff");
  const calls = specialCalls(g, k, "kickoff", input, onside);
  Object.assign(ctx, calls);
  const lean = kickEdge(calls.kick, calls.ret);
  const kicker = g.players[ctx.offIds[0]];
  const snap = { down: 0, dist: 0, ballOn: clamp((g.safetyKick ? 20 : g.rules.kickoffSpot) + (g.kickShift ?? 0), 10, 65), clock: g.clock, quarter: g.quarter };
  const from = snap.ballOn;
  let out: PlayOutcome;
  let text: string;
  let recvBall: number;
  let kickerKeeps = false;
  let keepAt = from + 11;
  let flag: Flag | undefined;
  const real = forced?.facts.kick ? forced.facts : null;
  if (real) {
    const k2 = real.kick!;
    const who = kicker ? shortName(kicker) : teamOf(g, k).abbr;
    const dist = Math.max(1, Math.round(onside ? real.spot - from : (k2.touchback && k2.land < 90 ? 102 : Math.max(k2.land, from + 1)) - from));
    kickerKeeps = real.carrier >= 0 && real.carrier < 11;
    const keeperScores = kickerKeeps && real.end === "touchdown";
    if (kickerKeeps) keepAt = clamp(Math.round(real.spot), 1, 99);
    recvBall = k2.touchback ? g.rules.touchbackSpot : real.end === "touchdown" && !kickerKeeps ? 100 : clamp(Math.round(100 - real.spot), 1, 99);
    const caught = 100 - (from + dist);
    const man = real.carrier >= 11 ? g.players[ctx.defIds[real.carrier - 11]] : undefined;
    out = { kind: "kickoff", yards: dist, kickDistance: dist, touchback: k2.touchback || undefined, returnYards: k2.touchback || kickerKeeps ? 0 : recvBall - caught, touchdown: recvBall >= 100 || undefined, recoveredByDefense: onside ? !kickerKeeps : undefined };
    text = onside ? `Onside kick by ${who}${kickerKeeps ? ", RECOVERED by the kicking team!" : ", recovered by the receiving team"}`
      : `${who} kicks ${dist} yards${k2.touchback ? ", touchback" : kickerKeeps ? `, fumbled on the return and RECOVERED by ${teamOf(g, k).abbr}` : `, ${man ? shortName(man) : "returned"} returns ${yardText(recvBall - caught)}${recvBall >= 100 ? " for a TOUCHDOWN" : ` to the ${yardLine(recvBall)}`}`}`;
    if (keeperScores) keepAt = 99;
    flag = calledFoul(g, real.flags[0]);
    g.clock = Math.max(0, g.clock - (k2.touchback ? 0 : clamp(Math.round(real.seconds - 4), 1, 14)));
  } else if (onside) {
    const success = rand(g) < 0.1;
    recvBall = 100 - (from + 11);
    out = { kind: "kickoff", yards: 11, kickDistance: 11, recoveredByDefense: !success, returnYards: 0 };
    text = `Onside kick by ${kicker ? shortName(kicker) : teamOf(g, k).abbr}${success ? ", RECOVERED by the kicking team!" : ", recovered by the receiving team"}`;
    kickerKeeps = success;
    g.clock = Math.max(0, g.clock - 3);
  } else {
    const kpw = rate(g, kicker, "kpw", k);
    const dist = Math.round(gauss(g, 63 + (kpw - 75) / 5 - (g.safetyKick ? 15 : 0) + lean.yards, 4));
    const land = from + dist; // in kicking team's frame
    const tbChance = g.safetyKick ? 0 : land >= 100 ? 0.75 : lean.short ? 0.02 : 0.1;
    if (rand(g) < tbChance) {
      recvBall = g.rules.touchbackSpot;
      out = { kind: "kickoff", yards: dist, kickDistance: dist, touchback: true, returnYards: 0 };
      text = `${kicker ? shortName(kicker) : "Kickoff"} kicks ${dist} yards, touchback`;
    } else {
      const catchAt = Math.max(-8, 100 - land); // receiving team frame
      let ret = Math.max(0, Math.round(gauss(g, 23 + lean.back, 6 + lean.spread)));
      const retP = g.players[ctx.defIds[0]];
      if (rand(g) < 0.004 + ((retP?.attrs.spd ?? 70) - 80) / 5000) ret = 100 - catchAt;
      recvBall = clamp(catchAt + ret, 1, 100);
      out = { kind: "kickoff", yards: dist, kickDistance: dist, returnYards: recvBall - catchAt, touchdown: recvBall >= 100 };
      text = `${kicker ? shortName(kicker) : "Kickoff"} kicks ${dist} yards, ${retP ? shortName(retP) : "returned"} returns ${recvBall - catchAt} yards${recvBall >= 100 ? " for a TOUCHDOWN" : ` to the ${yardLine(recvBall)}`}`;
      flag = kickFoul(g, from, recvBall, recvBall - catchAt, false);
      g.clock = Math.max(0, g.clock - 6);
    }
  }
  if (flag && !onside) {
    // The kicking team fell on it. Its own foul gives the ball back; the other side's adds to it.
    if (kickerKeeps) {
      const mine = flag.on === "off";
      if (!takes(g, mine ? r : k, flag, true)) out.declined = { name: flag.name, on: flag.on };
      else if (mine) { kickerKeeps = false; ({ ball: recvBall, text } = markKick(g, flag, k, Math.min(recvBall, 99), from, out, text)); }
      else ({ keepAt, text } = keptKick(g, flag, k, keepAt, out, text));
    } else ({ ball: recvBall, text } = markKick(g, flag, k, recvBall, from, out, text));
  }
  if (recvBall >= 100 && !kickerKeeps) stat(g, ctx.defIds[real && real.carrier >= 11 ? real.carrier - 11 : 0]).defTd++;
  const spec = baseSpec(g, ctx, out, text, from);
  g.safetyKick = false;
  g.kickShift = 0;
  g.phase = "play";
  if (kickerKeeps) {
    g.ballOn = keepAt;
    g.down = 1;
    g.dist = Math.min(g.rules.yardsToGain, 100 - keepAt);
    startDrive(g);
  } else {
    g.poss = r;
    g.ballOn = recvBall;
    g.down = 1;
    g.dist = g.rules.yardsToGain;
    startDrive(g);
    if (g.ot) {
      g.ot.possessions[r]++;
      if (g.ot.first === null) g.ot.first = r;
    }
    if (recvBall >= 100) {
      g.ballOn = 100;
      touchdown(g);
      return record(g, spec, text, snap, true);
    }
  }
  g.running = false;
  return record(g, spec, text, snap, false);
}

/** A kick blocked before the last down that the kicking team fell on behind the line is still theirs: where, or null. */
function stillOurs(g: GameState, real: PlayResult["facts"]): number | null {
  if (g.down >= g.rules.downs || !real.kick || real.kick.blocked < 11 || real.carrier < 0 || real.carrier >= 11) return null;
  return clamp(Math.round(real.spot), 1, 99);
}
/** They keep the ball where they fell on it, with one down fewer. */
function nextDown(g: GameState, at: number, spec: PlaySpec, text: string, snap: { down: number; dist: number; ballOn: number; clock: number; quarter: number }): PlayRecord {
  const left = g.ballOn + g.dist - at;
  g.ballOn = at;
  if (left <= 0) { g.down = 1; g.dist = Math.min(g.rules.yardsToGain, 100 - at); }
  else { g.down++; g.dist = left; }
  g.running = false;
  return record(g, spec, `${text}. ${teamOf(g, g.poss).abbr} falls on it and keeps the ball`, snap, false);
}

function punt(g: GameState, why: string | undefined, input: StepInput): PlayRecord {
  const forced = input.forced;
  const k = g.poss;
  const calls = specialCalls(g, k, "punt", input);
  if (calls.kick.fake) return fakeKick(g, "punt", calls.kick, calls.ret, why, forced);
  const ctx = Object.assign(specialUnits(g, k, "punt"), calls);
  const lean = kickEdge(calls.kick, calls.ret);
  if (why) ctx.why = { off: why };
  const p = g.players[ctx.offIds[0]];
  const snap = { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter };
  let dist = Math.round(gauss(g, 46 + (rate(g, p, "kpw", k) - 75) / 5 - (g.weather === "Wind" ? 1.5 : 0) + lean.yards, 6));
  const land = g.ballOn + dist;
  let text: string;
  let out: PlayOutcome;
  let recvBall: number;
  let kept = -1;
  const real = forced?.facts.kick ? forced.facts : null;
  let flag = real ? calledFoul(g, real.flags[0]) : undefined;
  // The kicker went down: a first down, or five yards when that is enough for one. A muff they recovered is better than either.
  const muffedAway = !!real && real.carrier >= 0 && real.carrier < 11 && real.kick!.blocked < 0;
  if (flag && /the kicker$/.test(flag.name) && takes(g, k, flag, !muffedAway && (flag.name === "Roughing the kicker" || snap.dist <= 5))) return penaltyPlay(g, ctx, { name: flag.name, on: "def", yards: flag.yards, autoFirst: flag.autoFirst });
  if (real) {
    const k2 = real.kick!;
    const who = p ? shortName(p) : "Punt";
    const at = k2.touchback && k2.land < 90 ? 101 : Math.round(k2.land || real.spot);
    dist = Math.max(0, at - g.ballOn);
    recvBall = k2.touchback ? 20 : real.end === "touchdown" ? 100 : clamp(Math.round(100 - real.spot), 1, 99);
    const man = real.carrier >= 11 ? g.players[ctx.defIds[real.carrier - 11]] : undefined;
    // A muffed or fumbled return the punting team falls on stays theirs.
    if (real.carrier >= 0 && real.carrier < 11 && k2.blocked < 0) kept = clamp(Math.round(real.spot), 1, 99);
    const ret = recvBall - (100 - at);
    out = { kind: "punt", yards: dist, kickDistance: dist, touchback: k2.touchback || undefined, returnYards: k2.touchback || k2.fair || k2.downed ? 0 : ret, touchdown: recvBall >= 100 || undefined };
    text = k2.blocked >= 11 ? `${who} punt BLOCKED by ${shortName(g.players[ctx.defIds[k2.blocked - 11]])}${recvBall >= 100 ? ", returned for a TOUCHDOWN" : ""}`
      : `${who} punts ${dist} yards${k2.touchback ? ", touchback" : k2.fair ? `, fair catch by ${man ? shortName(man) : "the returner"}` : k2.downed ? `, downed at the ${yardLine(recvBall)}` : kept >= 0 ? `, ${k2.muffed ? "muffed" : "fumbled"} and RECOVERED by ${teamOf(g, k).abbr}` : real.end === "out" ? ", out of bounds" : `, ${man ? shortName(man) : "returned"} returns ${yardText(ret)}${recvBall >= 100 ? " for a TOUCHDOWN" : ""}`}`;
  } else if (lean.blocked && rand(g) < lean.blocked) {
    const by = g.players[ctx.defIds[1 + Math.floor(rand(g) * 6)]];
    dist = 0;
    recvBall = clamp(100 - g.ballOn + 8 + Math.floor(rand(g) * 5) + (rand(g) < 0.2 ? 100 : 0), 1, 100);
    out = { kind: "punt", yards: 0, kickDistance: 0, returnYards: recvBall - (100 - g.ballOn), touchdown: recvBall >= 100 || undefined };
    text = `${p ? shortName(p) : "The"} punt BLOCKED by ${shortName(by)}${recvBall >= 100 ? ", returned for a TOUCHDOWN" : ""}`;
  } else if (land >= 100) {
    if (rand(g) < 0.25 && g.ballOn > 50) {
      // Downed inside the 10.
      dist = Math.max(1, 100 - g.ballOn - 1 - Math.floor(rand(g) * 8));
      recvBall = Math.max(1, 100 - (g.ballOn + dist));
      out = { kind: "punt", yards: dist, kickDistance: dist, returnYards: 0 };
      text = `${p ? shortName(p) : "Punt"} punts ${dist} yards, downed at the ${yardLine(recvBall)}`;
    } else {
      recvBall = 20;
      out = { kind: "punt", yards: dist, kickDistance: dist, touchback: true, returnYards: 0 };
      text = `${p ? shortName(p) : "Punt"} punts ${dist} yards, touchback`;
    }
  } else {
    const fair = rand(g) < 0.45 + lean.fair;
    let ret = fair ? 0 : Math.max(0, Math.round(gauss(g, 9 + lean.back, 6 + lean.spread)));
    const catchAt = 100 - land;
    const pr = g.players[ctx.defIds[0]];
    if (!fair && rand(g) < 0.006) ret = 100 - catchAt;
    recvBall = clamp(catchAt + ret, 1, 100);
    out = { kind: "punt", yards: dist, kickDistance: dist, returnYards: recvBall - catchAt, touchdown: recvBall >= 100 };
    text = `${p ? shortName(p) : "Punt"} punts ${dist} yards${fair ? `, fair catch by ${pr ? shortName(pr) : "the returner"}` : `, ${pr ? shortName(pr) : "returned"} returns ${recvBall - catchAt} yards${recvBall >= 100 ? " for a TOUCHDOWN" : ""}`}`;
    flag = kickFoul(g, snap.ballOn, recvBall, recvBall - catchAt, true);
    if (flag?.name === "Roughing the kicker" && takes(g, k, flag, true)) return penaltyPlay(g, ctx, { name: flag.name, on: "def", yards: flag.yards, autoFirst: true });
  }
  if (flag) {
    if (kept >= 0 && flag.name === "Kick catch interference") kept = -1;
    if (/the kicker$/.test(flag.name)) out.declined = { name: flag.name, on: flag.on };
    else if (kept >= 0) {
      const mine = flag.on === "off";
      if (!takes(g, mine ? other(k) : k, flag, true)) out.declined = { name: flag.name, on: flag.on };
      else if (mine) { kept = -1; ({ ball: recvBall, text } = markKick(g, flag, k, Math.min(recvBall, 99), snap.ballOn, out, text)); }
      else ({ keepAt: kept, text } = keptKick(g, flag, k, kept, out, text));
    }
    else ({ ball: recvBall, text } = markKick(g, flag, k, recvBall, snap.ballOn, out, text));
  }
  if (recvBall >= 100 && kept < 0) stat(g, ctx.defIds[real && real.carrier >= 11 ? real.carrier - 11 : 0]).defTd++;
  if (p) {
    const s = stat(g, p.id);
    s.punts++;
    s.puntYds += dist;
  }
  const spec = baseSpec(g, ctx, out, text);
  g.clock = Math.max(0, g.clock - (real ? clamp(Math.round(real.seconds), 4, 15) : 8));
  const again = real ? stillOurs(g, real) : null;
  if (again !== null) return nextDown(g, again, spec, text, snap);
  if (kept >= 0) {
    closeDrive(g, "Punt");
    g.ballOn = kept;
    g.down = 1;
    g.dist = Math.min(g.rules.yardsToGain, 100 - kept);
    g.running = false;
    startDrive(g);
    return record(g, spec, text, snap, false, true);
  }
  closeDrive(g, "Punt");
  g.poss = other(k);
  g.ballOn = recvBall;
  g.down = 1;
  g.dist = Math.min(g.rules.yardsToGain, 100 - g.ballOn);
  g.running = false;
  startDrive(g);
  if (g.ot) {
    g.ot.possessions[g.poss]++;
    checkOtEnd(g);
  }
  if (recvBall >= 100) {
    g.ballOn = 100;
    touchdown(g);
    return record(g, spec, text, snap, true);
  }
  return record(g, spec, text, snap, false);
}

function fieldGoal(g: GameState, why: string | undefined, input: StepInput): PlayRecord {
  const forced = input.forced;
  const k = g.poss;
  const calls = specialCalls(g, k, "fg", input);
  if (calls.kick.fake) return fakeKick(g, "fg", calls.kick, calls.ret, why, forced);
  const ctx = Object.assign(specialUnits(g, k, "fg"), calls);
  if (why) ctx.why = { off: why };
  const kicker = g.players[ctx.offIds[0]];
  const dist = fgDistance(g.ballOn);
  // The other sideline lets him think about it.
  if (!forced && wouldIce(g, k)) callTimeout(g, k === 0 ? 1 : 0);
  const nerve = kickNerve(g, k, kicker);
  const snap = { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter };
  let prob = kickProb(g, dist, kicker, k) + kickEdge(calls.kick, calls.ret).make + nerve.by;
  if (g.quarter >= 4 && Math.abs(g.score[0] - g.score[1]) <= 3 && kicker) prob += (kicker.clutch - 50) / 1000;
  const real = forced?.facts.kick;
  const good = real ? !!real.good : rand(g) < prob;
  const missed = real ? (real.blocked >= 11 ? `BLOCKED by ${shortName(g.players[ctx.defIds[real.blocked - 11]])}` : real.miss === "post" ? "no good, off the upright" : real.miss === "short" ? "no good, short" : `no good, wide ${real.miss ?? "right"}`) : "";
  const flag = calledFoul(g, forced?.facts.kick ? forced.facts.flags[0] : undefined);
  // Points on the board are kept, unless a coach wants the new downs more.
  if (flag?.on === "def" && takes(g, k, flag, !good)) return penaltyPlay(g, ctx, { name: flag.name, on: "def", yards: flag.yards, autoFirst: flag.autoFirst });
  if (flag?.on === "off" && takes(g, other(k), flag, good)) return penaltyPlay(g, ctx, { name: flag.name === "Offensive holding" ? "Holding" : flag.name, on: "off", yards: -flag.yards });
  const out: PlayOutcome = { kind: "fg", yards: 0, kickDistance: dist, good };
  if (flag) out.declined = { name: flag.name, on: flag.on };
  const text = `${nerve.iced ? `${teamOf(g, k === 0 ? 1 : 0).name} take a timeout to ice him. ` : ""}${kicker ? shortName(kicker) : "The kicker"} ${dist}-yard field goal is ${good ? "GOOD" : missed || (rand(g) < 0.5 ? "no good, wide left" : "no good, wide right")}`;
  if (kicker) {
    const s = stat(g, kicker.id);
    s.fga++;
    if (good) { s.fgm++; s.longFg = Math.max(s.longFg, dist); }
  }
  const spec = baseSpec(g, ctx, out, text);
  g.clock = Math.max(0, g.clock - 5);
  if (good) {
    g.score[k] += g.rules.fieldGoal;
    addQuarterScore(g, k, g.rules.fieldGoal);
    closeDrive(g, "Field goal");
    g.phase = "kickoff";
    g.running = false;
    if (g.ot && otDecided(g)) g.phase = "final";
    return record(g, spec, text, snap, true);
  }
  const again = forced?.facts.kick ? stillOurs(g, forced.facts) : null;
  if (again !== null) return nextDown(g, again, spec, text, snap);
  closeDrive(g, "Missed FG");
  const spot = clamp(100 - (g.ballOn - 7), 20, 99);
  g.poss = other(k);
  g.ballOn = spot;
  g.down = 1;
  g.dist = g.rules.yardsToGain;
  g.running = false;
  startDrive(g);
  if (g.ot) {
    g.ot.possessions[g.poss]++;
    checkOtEnd(g);
  }
  return record(g, spec, text, snap, false);
}

const TWO_DEF: DefCallFull = { pkg: "Goal Line", call: "Run D", shell: "Cover 1" };
const twoChances = new WeakMap<GameState, [number, number]>();
/** Judged once per team, the first time it comes up. */
export function twoPointChance(g: GameState, k: 0 | 1): number {
  let c = twoChances.get(g);
  if (!c) twoChances.set(g, (c = [NaN, NaN]));
  if (Number.isNaN(c[k])) {
    const mean = (list: Player[]) => avg(list.map((p) => ovr(p)));
    c[k] = clamp(DRIVE.twoPoint + (mean(offenseUnit(g, k, "11").players) - mean(defenseUnit(g, other(k), TWO_DEF.pkg).players)) / 120, 0.2, 0.75);
  }
  return c[k];
}
function pat(g: GameState, asked: "kick" | "two" | null, input: StepInput): PlayRecord {
  const forced = input.forced;
  const k = g.poss;
  const kickP = Math.min(0.985, kickProb(g, g.rules.extraPointYards + 18, placeKicker(g, k), k) + 0.01);
  const twoP = twoPointChance(g, k);
  const staff = asked ? null : chooseTry(g, kickP, twoP);
  const choice = mustGoForTwo(g) ? "two" : asked ?? staff!.choice;
  const calls = choice === "kick" ? specialCalls(g, k, "pat", input) : null;
  // A fake try has to be snapped from where a try for two is.
  const trick = calls?.kick.fake ? fakeSnap(calls.kick, calls.ret) : null;
  const patSpot = choice === "kick" && !trick ? 100 - g.rules.extraPointYards : g.rules.twoPointRule === "from-5" ? 95 : g.rules.twoPointRule === "from-10" ? 90 : 98;
  const snap = { down: 0, dist: 0, ballOn: patSpot, clock: g.clock, quarter: g.quarter };
  let out: PlayOutcome;
  let text: string;
  let ctx: Ctx;
  if (calls && trick) {
    const units = kickUnits(g, k, "pat");
    ctx = { special: "twopoint", off: trick.off, def: { ...FAKE_DEF, plan: trick.def } as DefCallFull, offIds: units.off.map((p) => p.id), defIds: units.def.map((p) => p.id), ...calls, fake: "pat" };
    const f = forced?.facts;
    const quick = f ? null : quickFake(calls.kick, calls.ret, 100 - patSpot, patSpot, () => rand(g));
    const good = f ? f.end === "touchdown" && f.carrier < 11 : (quick!.kind === "run" || quick!.kind === "complete") && patSpot + quick!.yards >= 100;
    const thrown = f ? f.thrown : calls.kick.fake!.passer !== null;
    const who = f ? (thrown ? (f.target >= 0 && f.target < 11 ? f.target : calls.kick.fake!.reads[0]) : f.carrier >= 0 && f.carrier < 11 ? f.carrier : 10) : (quick!.targetIdx ?? quick!.carrierIdx ?? 10);
    out = { kind: "twopoint", yards: good ? 100 - patSpot : 0, good, carrierIdx: thrown ? undefined : who, targetIdx: thrown ? who : undefined, tacklerIdx: f ? (f.tackler >= 11 ? f.tackler - 11 : undefined) : quick!.tacklerIdx };
    text = `It's a FAKE. ${thrown ? `Pass to ${shortName(units.off[who])}` : `${shortName(units.off[who])} runs`} for two, ${good ? "GOOD" : "no good"}`;
    if (good) {
      g.score[k] += 2;
      addQuarterScore(g, k, 2);
    }
  } else if (choice === "kick") {
    ctx = Object.assign(specialUnits(g, k, "pat"), calls);
    const kicker = g.players[ctx.offIds[0]];
    const good = forced?.facts.kick ? !!forced.facts.kick.good : rand(g) < kickP + kickEdge(calls!.kick, calls!.ret).make;
    out = { kind: "pat", yards: 0, kickDistance: g.rules.extraPointYards + 18, good };
    text = `${kicker ? shortName(kicker) : "Extra point"} extra point is ${good ? "good" : "NO GOOD"}`;
    if (kicker) {
      const s = stat(g, kicker.id);
      s.xpa++;
      if (good) s.xpm++;
    }
    if (good) {
      g.score[k] += g.rules.extraPoint;
      addQuarterScore(g, k, g.rules.extraPoint);
    }
  } else {
    const isRun = rand(g) < 0.4;
    const call: OffCall = isRun ? { formation: "Goal Line", personnel: "22", type: "run", concept: "Power", gap: "B", side: 1 } : { formation: "Shotgun", personnel: "11", type: "short", concept: "Slant-Flat", side: 1 };
    const offU = offenseUnit(g, k, call.personnel);
    const defU = defenseUnit(g, other(k), TWO_DEF.pkg);
    ctx = { special: "twopoint", off: call, def: { ...TWO_DEF }, offIds: offU.players.map((p) => p.id), defIds: defU.players.map((p) => p.id) };
    const f = forced?.facts;
    const good = f ? f.end === "touchdown" && f.carrier < 11 : rand(g) < twoP;
    const ran = f ? !f.thrown : isRun;
    const tIdx = f && f.target >= 6 ? f.target : isRun ? 6 : 7;
    out = { kind: "twopoint", yards: good ? 2 : 0, good, carrierIdx: ran ? (f && f.carrier >= 0 && f.carrier < 11 ? f.carrier : 6) : undefined, targetIdx: ran ? undefined : tIdx, tacklerIdx: f ? (f.tackler >= 11 ? f.tackler - 11 : undefined) : 4 };
    text = `Two-point try: ${ran ? `${shortName(offU.players[out.carrierIdx ?? 6])} runs` : `pass to ${shortName(offU.players[tIdx])}`}, ${good ? "GOOD" : "no good"}`;
    if (good) {
      g.score[k] += 2;
      addQuarterScore(g, k, 2);
    }
  }
  if (staff && !trick) ctx.why = { off: staff.why };
  const spec = baseSpec(g, ctx, out, text, snap.ballOn);
  g.phase = "kickoff";
  g.running = false;
  if (g.ot && otDecided(g)) g.phase = "final";
  return record(g, spec, text, snap, !!out.good);
}

/** Found the first time it is needed. */
let heave_: OffCall | null = null;
const heaveCall = (): OffCall => (heave_ ??= OFF_CATALOG.find((p) => p.id === "hail-mary")!.call);
/** The last snap of a half, too far for a kick and near enough to reach, with something to gain. */
function lastHeave(g: GameState): boolean {
  const diff = g.score[g.poss] - g.score[other(g.poss)];
  return g.clock <= 8 && g.clock > 0 && !g.ot && g.ballOn >= 34 && g.ballOn <= 74 && (g.quarter === 2 || (g.quarter === 4 && diff < 0 && diff >= -(g.rules.touchdown + 2)));
}

function kneel(g: GameState): PlayRecord {
  const off: OffCall = { formation: "Shotgun", personnel: "11", type: "kneel", concept: "Kneel" };
  const offU = offenseUnit(g, g.poss, off.personnel);
  const defU = defenseUnit(g, other(g.poss), "Base");
  const ctx: Ctx = { special: null, off, def: { pkg: "Base", call: "Run D", shell: "Cover 3" }, offIds: offU.players.map((p) => p.id), defIds: defU.players.map((p) => p.id) };
  const out: PlayOutcome = { kind: "kneel", yards: -Math.min(1, Math.max(0, g.ballOn - 1)), carrierIdx: 0 };
  return applyScrimmage(g, ctx, out, `${shortName(offU.players[0])} kneels`, false, 2, { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter }, off);
}

function spike(g: GameState): PlayRecord {
  const off: OffCall = { formation: "Shotgun", personnel: "11", type: "spike", concept: "Spike" };
  const offU = offenseUnit(g, g.poss, off.personnel);
  const defU = defenseUnit(g, other(g.poss), "Dime");
  const ctx: Ctx = { special: null, off, def: { pkg: "Dime", call: "Zone", shell: "Cover 2" }, offIds: offU.players.map((p) => p.id), defIds: defU.players.map((p) => p.id) };
  const out: PlayOutcome = { kind: "spike", yards: 0 };
  const snap = { down: g.down, dist: g.dist, ballOn: g.ballOn, clock: g.clock, quarter: g.quarter };
  const spec = baseSpec(g, ctx, out, `${shortName(offU.players[0])} spikes the ball`);
  stat(g, offU.players[0].id).pAtt++;
  g.clock = Math.max(0, g.clock - 2);
  g.down++;
  g.running = false;
  if (g.down > g.rules.downs) {
    // Spiking away the final down is a turnover on downs.
    out.turnoverOnDowns = true;
    spec.text += ". Turnover on downs";
    changePossession(g, 100 - g.ballOn);
    return record(g, spec, spec.text, snap, false, true);
  }
  return record(g, spec, spec.text, snap, false);
}

// ---------------------------------------------------------------------------
// Periods

function endOfPeriod(g: GameState) {
  if (g.phase === "final") return;
  g.running = false;
  const q = g.quarter;
  if (q === 1 || q === 3) {
    g.quarter++;
    g.clock = quarterSecs(g.rules);
    g.log.push(`End of quarter ${q}.`);
    return;
  }
  if (q === 2) {
    closeDrive(g, "End of half");
    breather(g);
    g.quarter = 3;
    g.clock = quarterSecs(g.rules);
    g.timeouts = [g.rules.timeoutsPerHalf, g.rules.timeoutsPerHalf];
    g.warned = false;
    g.poss = other(g.openingKick);
    g.phase = "kickoff";
    g.log.push("Halftime.");
    return;
  }
  // End of regulation or an overtime period.
  closeDrive(g, q >= 4 ? "End of game" : "End of period");
  if (g.score[0] !== g.score[1]) {
    g.phase = "final";
    return;
  }
  if (!g.playoff && (q >= 5 || overtimeOf(g.rules, false) === "ties")) {
    g.phase = "final"; // a tie
    return;
  }
  // Overtime.
  g.quarter = q + 1;
  g.clock = overtimeSecs(g.rules, g.playoff);
  g.timeouts = [Math.min(g.rules.timeoutsPerHalf, 2), Math.min(g.rules.timeoutsPerHalf, 2)];
  g.warned = false;
  if (!g.ot && overtimeOf(g.rules, g.playoff) === "college") {
    const first = rand(g) < 0.5 ? 0 : 1;
    g.ot = { possessions: [0, 0], first, college: { round: 1, team: first, second: false } };
    g.timeouts = [Math.min(1, g.rules.timeoutsPerHalf), Math.min(1, g.rules.timeoutsPerHalf)];
    g.log.push("Overtime.");
    collegeStart(g, first);
    return;
  }
  if (!g.ot) {
    const kicker = rand(g) < 0.5 ? 0 : 1;
    g.ot = { possessions: [0, 0], first: null };
    g.poss = kicker;
  } else {
    // Playoff: keep the same possession going into the next period.
    return;
  }
  g.phase = "kickoff";
  g.log.push(q === 4 ? "Overtime." : "Another overtime period.");
}

export function yardLine(ballOn: number): string {
  if (ballOn === 50) return "50";
  return ballOn < 50 ? `own ${ballOn}` : `opp ${100 - ballOn}`;
}

export function clockText(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const quarterText = (q: number) => (q <= 4 ? `Q${q}` : q === 5 ? "OT" : `${q - 4}OT`);

// ---------------------------------------------------------------------------
// Whole games

export function simulateGame(input: GameInput): { result: GameResult; state: GameState } {
  const g = createGame({ ...input, userTeam: null });
  let guard = 0;
  let half = !input.halftime;
  while (g.phase !== "final" && guard++ < 1200) {
    if (!half && g.quarter >= 3) {
      half = true;
      // The plan changes for this game only, so it is changed on a copy of each club.
      g.home = { ...g.home, plan: { ...g.home.plan } };
      g.away = { ...g.away, plan: { ...g.away.plan } };
      input.halftime!(g);
    }
    step(g);
  }
  return { result: finishGame(g), state: g };
}

export function finishGame(g: GameState): GameResult {
  for (const side of [0, 1] as const) {
    const t = teamOf(g, side);
    for (const id of new Set([...Object.keys(g.stats).map(Number)])) {
      const p = g.players[id];
      if (p && p.teamId === t.id) g.stats[id].gp = 1;
    }
  }
  // Player of the game.
  let mvp: number | null = null;
  let best = -1;
  const winSide = g.score[0] >= g.score[1] ? 0 : 1;
  for (const k in g.stats) {
    const s = g.stats[k];
    const p = g.players[Number(k)];
    if (!p || p.teamId !== teamOf(g, winSide).id) continue;
    const v = s.pYds / 25 + s.pTd * 4 - s.pInt * 3 + s.rYds / 10 + s.rTd * 6 + s.recYds / 10 + s.recTd * 6 + s.sck * 4 + s.dInt * 5 + s.tkl * 0.6 + s.ff * 3 + s.fgm * 2 + s.defTd * 6;
    if (v > best) {
      best = v;
      mvp = p.id;
    }
  }
  return {
    score: [g.score[0], g.score[1]],
    quarters: g.qScores,
    ot: g.quarter > 4,
    team: g.team,
    players: g.stats,
    highlights: g.plays.filter((p) => p.big).slice(-14).map((p) => p.spec),
    injuries: g.injuries,
    ...(g.ledger ? { plays: g.ledger } : {}),
    weather: g.weather,
    ...(g.reviewed ? { reviews: g.reviewed } : {}),
    mvp,
    log: g.plays.filter((p) => p.scoring).map((p) => `${quarterText(p.quarter)} ${clockText(p.clock)} — ${p.text}`),
  };
}

export const playLabel = (spec: PlaySpec): string => (spec.off ? playName(spec.off) : spec.special ?? "") + (spec.def ? ` vs ${defName(spec.def)}` : "");
