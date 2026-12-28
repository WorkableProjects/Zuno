/**
 * God mode's data layer. Every change is a plain value (`GodEdit`) that can be stored as JSON, and one function,
 * `applyEdits`, checks a list of them and returns either a new career or the reason nothing happened. The career
 * passed in is never touched, and a list is all or nothing, so a custom roster can later be a list of these edits.
 *
 * Out of range numbers are pulled into range and reported in `notes`; anything that makes no sense is refused.
 * After the edits, `settle` puts right whatever hangs off them: depth charts, trade offers, talks and the living league.
 */
import { heightOf, weightOf } from "./gmPhysique";
import { readCadence } from "./gmCadence";
import { cleanFates, MOST_RULES, WHEN_NAME } from "./gmFate";
import { bowlOf, LEVEL_NAME, type Level } from "./gmWords";
import { NotReady, takeJob } from "./ladder/jobs";
import { goalsAt } from "./ladder/season";
import { COUNT, levelOf, placeOf, teamTitle } from "./ladder/sides";
import { readStadium } from "./gmStadium";
import { MIND_LIST, PERSONA_LIST } from "./gmPersona";
import { readLogoImage } from "./gmLogoImage";
import { readDesign, type CrestDesign } from "./gmCrestDesign";
import { readUniform, type Uniform } from "./field3d/uniforms";
import { askingSalary, askingYears, hurtOf, packStats, PS_MAX, removeFromDepth, setInjury, teamName } from "./gmCareer";
import { pickKey } from "./gmDraft";
import { autoDepth, makeCoach, SLOT_POS, SLOT_STARTERS, teamPlayers, teamRating } from "./gmLeague";
import { addNews, endHoldout, ensureLiving, livingMoved, MAX_CAPTAINS } from "./gmLiving";
import { HEIGHT_RANGE, WEIGHT_RANGE } from "./gmPhysique";
import { ARCHETYPES, assignNumber, completePlayer, emptyStats, fullName, generatePlayer, makeContract, overall, OVR_WEIGHTS } from "./gmPlayers";
import { clamp, rngFor } from "./gmRandom";
import { abilitiesFor, abilityOf, takeoverFor, traitFor } from "./sim/abilities/defs";
import {
  ATTR_LABELS, COVERAGES, DEF_BASES, OFF_SCHEMES, POSITIONS, STAFF_ROLES,
  type AttrKey, type Attrs, type Career, type Coach, type DepthSlot, type DevTrait, type Focus, type GamePlan, type LogoSpec, type Persona, type Player, type Pos, type Prospect, type ScheduledGame, type StaffRole, type StatLine, type Team,
} from "./gmTypes";

// ---------------------------------------------------------------------------
// State

/** Present once god mode has ever been on. It is never removed, so the save stays marked. */
export interface GodState {
  /** Whether the tools show. */
  on: boolean;
  /** The league year it was first switched on. */
  since: number;
  /** How many edits have been made. */
  edits: number;
  /** Your team ignores the cap while the tools are on. */
  noCap?: boolean;
  /** Extra cap room by team, $M. */
  relief?: Record<number, number>;
  /** Games and seasons whose winner is already decided. */
  fates?: import("./gmFate").Fates;
}

/** Repairs the god mode state of a loaded career. A career without one is left alone. */
export function cleanGod(c: Career) {
  if (c.god === undefined) return;
  const g = (typeof c.god === "object" && c.god !== null ? c.god : {}) as Partial<GodState>;
  const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const relief: Record<number, number> = {};
  if (g.relief && typeof g.relief === "object") for (const t of c.teams) { const v = n(g.relief[t.id], 0); if (v) relief[t.id] = v; }
  c.god = { on: g.on === true, since: n(g.since, c.year), edits: n(g.edits, 0), noCap: g.noCap === true, relief };
  const fates = cleanFates(g.fates, c.teams.length, c.year);
  if (fates) c.god.fates = fates;
}

const godOf = (c: Career): GodState => (c.god ??= { on: false, since: c.year, edits: 0, noCap: false, relief: {} });
/** On or off, in the career itself: also in the middle of a game, which goes on with the same players. */
export const setGodMode = (c: Career, on: boolean): GodState => { const g = godOf(c); g.on = on; return g; };

const fatesOf = (c: Career) => { const g = godOf(c); if (!g.fates) g.fates = { rules: [], games: {}, year: c.year }; if (g.fates.year !== c.year) { g.fates.games = {}; g.fates.year = c.year; } return g.fates; };

// ---------------------------------------------------------------------------
// Edits

/** Where a player goes: a team (or its practice squad), free agency, or the coming draft class. */
export type Place = { team: number; ps?: boolean } | "fa" | "draft";
export interface PlayerPatch {
  first?: string; last?: string; pos?: Pos; archetype?: string; age?: number; yrs?: number; num?: number; college?: string; heightIn?: number; weightLb?: number;
  attrs?: Partial<Attrs>;
  pot?: number; dev?: DevTrait; injProne?: number; clutch?: number; work?: number; morale?: number; fatigue?: number; wear?: number; growth?: number;
  abilities?: string[]; focus?: Focus; persona?: Persona[]; minds?: import("./gmPersona").Mind[]; captain?: boolean; awards?: string[];
  draft?: Player["draft"];
}
export interface ContractSpec { years: Array<{ cap: number; guar: number }>; tagged?: boolean; rookie?: boolean }
export interface InjurySpec { name: string; weeks: number; ir?: boolean }
/** A whole player. Whatever is left out is made up to suit his position. */
export interface PlayerSpec extends PlayerPatch { pos: Pos; overall?: number; contract?: ContractSpec; injury?: InjurySpec }
export interface CoachPatch { name?: string; role?: StaffRole; rating?: number; dev?: number; scheme?: string; salary?: number; age?: number }
export interface TeamPatch {
  city?: string; name?: string; abbr?: string; colors?: [string, string]; logo?: Partial<Pick<LogoSpec, "shape" | "glyph">> & { design?: CrestDesign | null; image?: import("./gmLogoImage").LogoImage | null }; uniform?: Uniform | null; stadium?: string; arena?: Partial<import("./gmStadium").StadiumDesign> | null; dome?: boolean; market?: Team["market"]; ownerPatience?: number;
  offScheme?: Team["offScheme"]; defBase?: Team["defBase"]; coverage?: Team["coverage"]; plan?: Partial<GamePlan>;
}
export interface ProspectPatch { rank?: number; scouted?: number; starred?: boolean; proDay?: boolean; combine?: Partial<Prospect["combine"]> }
export interface CareerPatch { coachName?: string; jobSecurity?: number; scoutPoints?: number; goal?: string; cap?: number }
export interface TradeHalf { players: number[]; picks: string[] }

export type GodEdit =
  /** What a quarterback says at the line. Null gives him his own back. */
  | { op: "player.cadence"; id: number; cadence: import("./gmCadence").Cadence | null }
  | { op: "player.set"; id: number; patch: PlayerPatch }
  | { op: "player.overall"; id: number; target: number }
  | { op: "player.contract"; id: number; contract: ContractSpec }
  | { op: "player.injury"; id: number; injury: InjurySpec | null }
  /** `year: null` is the season in progress; `stats: null` removes that season from his career. */
  | { op: "player.stats"; id: number; year: number | null; team?: number; stats: Partial<StatLine> | null }
  | { op: "player.create"; player: PlayerSpec; to: Place }
  | { op: "player.duplicate"; id: number; to?: Place }
  | { op: "player.move"; id: number; to: Place }
  | { op: "player.retire"; id: number }
  | { op: "player.delete"; id: number }
  | { op: "player.max"; id: number }
  | { op: "trade"; a: number; b: number; aGives: TradeHalf; bGives: TradeHalf }
  | { op: "team.set"; id: number; patch: TeamPatch }
  | { op: "team.deadCap"; id: number; years: number[] }
  | { op: "team.relief"; id: number; amount: number }
  | { op: "team.depth"; id: number }
  | { op: "team.max"; id: number }
  | { op: "team.control"; id: number }
  /** Every man of one club goes to the other, with his contract, and the other way round. */
  | { op: "team.swap"; a: number; b: number }
  | { op: "coach.set"; id: number; patch: CoachPatch }
  | { op: "coach.create"; coach: CoachPatch & { role: StaffRole }; team: number | null }
  | { op: "coach.hire"; id: number; team: number }
  | { op: "coach.fire"; id: number }
  | { op: "coach.delete"; id: number }
  | { op: "career.set"; patch: CareerPatch }
  | { op: "pick.owner"; key: string; owner: number }
  | { op: "prospect.set"; id: number; patch: ProspectPatch }
  | { op: "prospects.reveal" }
  | { op: "game.score"; id: number; home: number; away: number }
  | { op: "fate.game"; id: number; winner: number | null }
  | { op: "fate.add"; team: number; win: boolean; when: import("./gmFate").FateWhen; from?: number; to?: number; every?: boolean }
  | { op: "fate.remove"; id: number }
  | { op: "fate.clear" }
  | { op: "record.set"; key: string; value: number; year: number; player: number }
  | { op: "record.remove"; key: string }
  | { op: "trophy.add"; year: number; title: string }
  | { op: "trophy.remove"; index: number }
  | { op: "hall.add"; player: number; year: number }
  | { op: "hall.remove"; player: number }
  | { op: "heal.all"; team?: number }
  | { op: "morale.max"; team?: number }
  /** The same change to everybody it fits. */
  | { op: "players.bulk"; who: Crowd; change: BulkChange }
  /** His ratings, build, abilities and character become the other man's. The name, the number and the contract stay his. */
  | { op: "player.like"; id: number; from: number }
  | { op: "league.scenario"; id: Scenario; team?: number }
  /** The way up: how big a team is, what people think of you, who calls, who won a league you were not in, and a job of your choice. */
  | { op: "ladder.prestige"; level: Level; team: number; value: number }
  | { op: "ladder.rep"; value: number }
  | { op: "ladder.offer"; level: Level; team: number }
  | { op: "ladder.champion"; level: Level; year: number; team: number; over: number }
  | { op: "ladder.job"; level: Level; team: number }
  | { op: "god.mode"; on: boolean }
  | { op: "god.noCap"; on: boolean };

/** Which players: a team or the whole league, a side of the ball or a position, and between which overalls and ages. */
export interface Crowd { team?: number | "fa"; group?: "all" | "offense" | "defense" | Pos; min?: number; max?: number; older?: number; younger?: number }
export interface BulkChange { add?: number; overall?: number; age?: number; pot?: number; growth?: number; dev?: DevTrait; morale?: number; fresh?: boolean; pay?: number; ability?: string }
export type Scenario = "shuffle" | "level" | "young" | "super" | "stars" | "speed" | "giants" | "arms" | "legs" | "wild" | "old" | "upside" | "mirror" | "sieve" | "wall";
export const SCENARIOS: Array<[Scenario, string, string]> = [
  ["shuffle", "Shuffle the league", "Every team gets a new roster, position by position, as if they had all been drafted again."],
  ["level", "Dead even", "Every team's best is as good as every other team's best, all the way down the depth chart."],
  ["young", "Year one", "Nobody is older than 24, and everybody still has room to grow."],
  ["super", "Superteam", "The team you choose trades like for like until it has the best man at every spot."],
  ["stars", "League of legends", "Every starter is a Superstar with a takeover."],
  ["speed", "Track meet", "Everybody gains 15 speed and 12 agility. Try to stay in front of one of them."],
  ["giants", "Land of giants", "Everybody grows five inches, 45 pounds and 12 strength, and loses 6 speed."],
  ["arms", "Air league", "Every quarterback has a 99 arm and every receiver has sure hands. Nobody runs."],
  ["legs", "1925", "Every quarterback throws like a guard. Every back and every lineman is better than ever."],
  ["wild", "Any given Sunday", "Every rating of every man moves up or down by as much as 15."],
  ["old", "The old guard", "Nobody is younger than 32. They have lost nothing yet. Next year they will."],
  ["upside", "Upside down", "The worst man at each spot has the ratings of the best, and the other way round."],
  ["mirror", "Hall of mirrors", "Every team plays exactly as well as the team you choose, man for man."],
  ["sieve", "Last one with the ball", "Every defense loses 14 at everything. First to seventy."],
  ["wall", "Three yards and a cloud", "Every defense gains 12 at everything. First to six."],
];
const OFFENSE: Pos[] = ["QB", "RB", "FB", "WR", "TE", "OT", "OG", "C"];
/** Everybody a bulk edit would touch. */
export function crowdOf(c: Career, w: Crowd): Player[] {
  const drafted = new Set(c.prospects.map((p) => p.playerId));
  return Object.values(c.players).filter((p) => {
    if (p.retired || drafted.has(p.id) || (w.team === "fa" ? p.teamId !== null : w.team === undefined ? p.teamId === null : p.teamId !== w.team)) return false;
    const off = OFFENSE.includes(p.pos), kick = p.pos === "K" || p.pos === "P" || p.pos === "LS";
    if (w.group && w.group !== "all" && (w.group === "offense" ? !off : w.group === "defense" ? off || kick : p.pos !== w.group)) return false;
    const o = overall(p.pos, healthyAttrs(p));
    return o >= (w.min ?? -Infinity) && o <= (w.max ?? Infinity) && p.age >= (w.older ?? -Infinity) && p.age <= (w.younger ?? Infinity);
  });
}

export type EditResult = { ok: true; career: Career; message: string; notes: string[] } | { ok: false; reason: string; at: number };

// ---------------------------------------------------------------------------
// Limits, shared with the forms

type Range = readonly [number, number];
export const LIMITS = {
  rating: [1, 1_000_000] as Range, trait: [1, 99] as Range, share: [0, 100] as Range, growth: [0, 9999] as Range, age: [13, 50] as Range, yrs: [0, 30] as Range, num: [0, 99] as Range, height: HEIGHT_RANGE as Range, weight: WEIGHT_RANGE as Range,
  capHit: [0, 150] as Range, weeks: [1, 52] as Range, cap: [50, 2000] as Range, deadCap: [0, 500] as Range, relief: [-500, 1000] as Range, scoutPoints: [0, 9999] as Range,
  coachRating: [40, 99] as Range, coachDev: [0, 5] as Range, coachSalary: [0, 50] as Range, coachAge: [25, 90] as Range, score: [0, 99] as Range,
  contractYears: 7, name: 24, text: 60,
};
/** Most players a team can hold outside the practice squad, the same as in the offseason. */
export const TEAM_MAX = 90;
/** Fewest healthy active players an edit may leave a team with. */
export const TEAM_MIN = 30;
export const DEV_TRAITS: DevTrait[] = ["Normal", "Star", "Superstar"];
export const FOCUSES: Focus[] = ["winning", "money", "playing time", "awards", "loyalty"];
export const PERSONAS: Persona[] = PERSONA_LIST;
export const LOGO_SHAPES: LogoSpec["shape"][] = ["shield", "circle", "diamond", "hex", "star", "bolt"];
export const MARKETS: Team["market"][] = ["Small", "Medium", "Large"];
export const TWO_POINT: GamePlan["twoPoint"][] = ["Never", "Situational", "Always"];
/** The goals an owner can set. They are matched by their first words when the season is judged. */
export const goalsOf = (c: Career): readonly string[] => c.level ? goalsAt(c) : [`Win the ${bowlOf(c)}`, "Make the playoffs", "Finish .500 or better", "Show progress: win 6 games"];
export const RECORD_KEYS = ["Passing yards (season)", "Passing TDs (season)", "Rushing yards (season)", "Receiving yards (season)", "Sacks (season)", "Interceptions (season)"];
export const STAT_LABELS: Record<keyof StatLine, string> = {
  gp: "Games", pAtt: "Pass attempts", pCmp: "Completions", pYds: "Passing yards", pTd: "Passing touchdowns", pInt: "Interceptions thrown", sacked: "Times sacked",
  rAtt: "Carries", rYds: "Rushing yards", rTd: "Rushing touchdowns", fum: "Fumbles", tgt: "Targets", rec: "Catches", recYds: "Receiving yards", recTd: "Receiving touchdowns",
  tkl: "Tackles", sck: "Sacks", dInt: "Interceptions", pd: "Passes broken up", ff: "Forced fumbles", defTd: "Defensive touchdowns",
  fgm: "Field goals made", fga: "Field goals tried", xpm: "Extra points made", xpa: "Extra points tried", punts: "Punts", puntYds: "Punt yards", longFg: "Longest field goal",
};
const ATTRS = Object.keys(ATTR_LABELS) as AttrKey[];

// ---------------------------------------------------------------------------
// Checking values

class Refused extends Error {}
function no(why: string): never { throw new Refused(why); }

/** The career being built, plus what has to be put right at the end. */
interface Draft {
  c: Career;
  owned: Set<number>;
  teams: Set<number>;
  notes: string[];
}

function num(d: Draft, v: unknown, [lo, hi]: Range, label: string, dp = 0): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return no(`${label} needs a number.`);
  const x = Math.round(clamp(v, lo, hi) * 10 ** dp) / 10 ** dp;
  if (v < lo || v > hi) d.notes.push(`${label} goes from ${lo} to ${hi}, so it was set to ${x}.`);
  return x;
}
function text(v: unknown, label: string, max = LIMITS.text): string {
  if (typeof v !== "string") return no(`${label} needs text.`);
  const s = v.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return no(`${label} can't be empty.`);
  if (s.length > max) return no(`${label} can be ${max} characters at most.`);
  return s;
}
function one<T extends string>(v: unknown, list: readonly T[], label: string): T {
  return list.includes(v as T) ? (v as T) : no(`${label} has to be one of: ${list.join(", ")}.`);
}
const flag = (v: unknown, label: string): boolean => (typeof v === "boolean" ? v : no(`${label} is either on or off.`));
function fields(patch: unknown, allowed: readonly string[], what: string) {
  if (typeof patch !== "object" || patch === null || Array.isArray(patch)) no(`${what} needs a set of values.`);
  const odd = Object.keys(patch as object).find((k) => !allowed.includes(k));
  if (odd !== undefined) no(`${what} has no "${odd.slice(0, 30)}".`);
}
const listOf = (v: unknown, label: string): unknown[] => (Array.isArray(v) ? v : no(`${label} needs a list.`));

function team(d: Draft, id: unknown): Team {
  return (typeof id === "number" ? d.c.teams[id] : undefined) ?? no("That team doesn't exist.");
}
/** A player this draft may change. He is copied first, so the original career keeps its own. */
function own(d: Draft, id: unknown): Player {
  const p = typeof id === "number" ? d.c.players[id] : undefined;
  if (!p) return no("That player isn't in the league any more.");
  if (d.owned.has(p.id)) return p;
  d.owned.add(p.id);
  if (p.teamId !== null) d.teams.add(p.teamId);
  return (d.c.players[p.id] = structuredClone(p));
}

// ---------------------------------------------------------------------------
// Players

/** His ratings when healthy. A player who is playing hurt carries lowered ones until he heals. */
export function healthyAttrs(p: Player): Attrs {
  const h = hurtOf(p), out = { ...p.attrs };
  if (h) for (const k in h.delta) out[k as AttrKey] = clamp(out[k as AttrKey] + (h.delta[k as AttrKey] ?? 0), 1, Infinity);
  return out;
}
function writeAttrs(p: Player, next: Attrs) {
  const h = hurtOf(p);
  for (const k of ATTRS) {
    p.attrs[k] = h ? Math.max(1, next[k] - h.penalty) : next[k];
    if (h) h.delta[k] = next[k] - p.attrs[k];
  }
}

/** The ratings that count at his position, moved together until the overall reads `target`. */
export function attrsForOverall(pos: Pos, attrs: Attrs, target: number): Attrs {
  const out = { ...attrs }, keys = Object.keys(OVR_WEIGHTS[pos]) as AttrKey[];
  for (let guard = 0; guard < 120; guard++) {
    const now = overall(pos, out);
    if (now === target) break;
    // One point on every rating moves the average by a point at most, so the target is never jumped over.
    for (const k of keys) out[k] = Math.min(target > 99 ? Infinity : Math.max(99, out[k]), Math.max(1, out[k] + (target - now)));
  }
  return out;
}

/** Keeps the one trait that suits him and drops abilities his position can't have. */
function refitAbilities(p: Player) {
  p.abilities = [traitFor(p.pos, p.archetype).id, ...(p.abilities ?? []).filter((id) => { const a = abilityOf(id); return a && a.tier !== "trait" && a.pos.includes(p.pos); })];
}

const PLAYER_FIELDS = ["first", "last", "pos", "archetype", "age", "yrs", "num", "college", "heightIn", "weightLb", "attrs", "pot", "dev", "injProne", "clutch", "work", "morale", "fatigue", "wear", "growth", "abilities", "focus", "persona", "minds", "captain", "awards", "draft"];

function setPlayer(d: Draft, p: Player, x: PlayerPatch) {
  fields(x, PLAYER_FIELDS, "A player");
  if (x.first !== undefined) p.first = text(x.first, "First name", LIMITS.name);
  if (x.last !== undefined) p.last = text(x.last, "Last name", LIMITS.name);
  if (x.college !== undefined) p.college = text(x.college, "College", 40);
  if (x.pos !== undefined || x.archetype !== undefined) {
    const pos = x.pos === undefined ? p.pos : one(x.pos, POSITIONS, "Position");
    const types = ARCHETYPES[pos].map(([n]) => n);
    p.archetype = x.archetype !== undefined ? one(x.archetype, types, `Archetype for ${pos}`) : types.includes(p.archetype) ? p.archetype : types[0];
    p.pos = pos;
    refitAbilities(p);
  }
  if (x.age !== undefined) p.age = num(d, x.age, LIMITS.age, "Age");
  if (x.yrs !== undefined) p.yrs = num(d, x.yrs, LIMITS.yrs, "Experience");
  if (x.heightIn !== undefined) p.heightIn = num(d, x.heightIn, LIMITS.height, "Height");
  if (x.weightLb !== undefined) p.weightLb = num(d, x.weightLb, LIMITS.weight, "Weight");
  if (x.num !== undefined) {
    const n = num(d, x.num, LIMITS.num, "Jersey number");
    const other = p.teamId === null ? undefined : teamPlayers(p.teamId, d.c.players, true).find((o) => o.id !== p.id && o.num === n);
    if (other) no(`${fullName(other)} already wears ${n}.`);
    p.num = n;
  }
  if (x.attrs !== undefined) {
    fields(x.attrs, ATTRS, "Ratings");
    const next = healthyAttrs(p);
    for (const k of Object.keys(x.attrs) as AttrKey[]) next[k] = num(d, x.attrs[k], LIMITS.rating, ATTR_LABELS[k]);
    writeAttrs(p, next);
  }
  for (const [k, label] of [["pot", "Potential"], ["injProne", "Injury proneness"], ["clutch", "Clutch"], ["work", "Work ethic"]] as const) if (x[k] !== undefined) p[k] = num(d, x[k], k === "pot" ? LIMITS.rating : LIMITS.trait, label);
  for (const [k, label] of [["morale", "Morale"], ["fatigue", "Fatigue"], ["wear", "Wear"]] as const) if (x[k] !== undefined) p[k] = num(d, x[k], LIMITS.share, label);
  if (x.growth !== undefined) p.growth = num(d, x.growth, LIMITS.growth, "Growth points");
  if (x.dev !== undefined) p.dev = one(x.dev, DEV_TRAITS, "Development");
  if (x.focus !== undefined) p.focus = one(x.focus, FOCUSES, "What he wants");
  if (x.persona !== undefined) {
    const list = [...new Set(listOf(x.persona, "Personality").map((v) => one(v, PERSONAS, "Personality")))];
    if (!list.length || list.length > 3) no("Pick one to three personality traits.");
    p.persona = list;
  }
  if (x.minds !== undefined) {
    const list = listOf(x.minds, "Mindset").slice(0, 3).map((v) => { const k = v as { id?: unknown; weeks?: unknown; team?: unknown }; return { id: one(k.id, MIND_LIST, "Mindset"), weeks: num(d, k.weeks, [1, 40], "Weeks"), ...(typeof k.team === "number" && d.c.teams[k.team] ? { team: k.team } : {}) }; });
    if (list.length) p.minds = list;
    else delete p.minds;
  }
  if (x.abilities !== undefined) {
    const list = [...new Set(listOf(x.abilities, "Abilities").map((v) => (typeof v === "string" ? abilityOf(v) : undefined) ?? no("That ability doesn't exist.")))];
    const wrong = list.find((a) => !a.pos.includes(p.pos));
    if (wrong) no(`${wrong.name} isn't an ability for a ${p.pos}.`);
    if (list.filter((a) => a.tier === "takeover").length > 1) no("A player can have one takeover.");
    p.abilities = [(list.find((a) => a.tier === "trait") ?? traitFor(p.pos, p.archetype)).id, ...list.filter((a) => a.tier !== "trait").map((a) => a.id)];
  }
  if (x.captain !== undefined) {
    if (flag(x.captain, "Captain") && !p.captain) {
      if (p.teamId !== d.c.userTeam || p.ps) no("Captains come from your active roster.");
      if (teamPlayers(d.c.userTeam, d.c.players, true).filter((o) => o.captain).length >= MAX_CAPTAINS) no(`You already have ${MAX_CAPTAINS} captains.`);
    }
    p.captain = x.captain;
  }
  if (x.awards !== undefined) {
    const list = listOf(x.awards, "Awards");
    if (list.length > 80) no("That is more awards than fit.");
    p.awards = list.map((v) => text(v, "An award"));
  }
  if (x.draft !== undefined) {
    if (x.draft === null) p.draft = null;
    else {
      fields(x.draft, ["year", "round", "pick", "teamId"], "Draft details");
      p.draft = { year: num(d, x.draft.year, [1950, 9999], "Draft year"), round: num(d, x.draft.round, [1, 7], "Draft round"), pick: num(d, x.draft.pick, [1, 300], "Draft pick"), teamId: team(d, x.draft.teamId).id };
    }
  }
}

/** Drops open questions, offers and talks about a player whose situation has just changed. */
function forget(d: Draft, id: number) {
  const l = ensureLiving(d.c);
  l.decisions = l.decisions.filter((x) => x.resolved || (x.playerId !== id && x.otherId !== id));
  if (d.c.negotiations) delete d.c.negotiations[id];
}

function setContract(d: Draft, p: Player, spec: ContractSpec) {
  fields(spec, ["years", "tagged", "rookie"], "A contract");
  if (p.teamId === null) return no(`${fullName(p)} isn't on a team, so he has no contract.`);
  const years = listOf(spec.years, "A contract") as ContractSpec["years"];
  if (!years.length || years.length > LIMITS.contractYears) no(`A contract runs from 1 to ${LIMITS.contractYears} years.`);
  if (spec.tagged) {
    const other = teamPlayers(p.teamId, d.c.players, true).find((o) => o.id !== p.id && o.contract.tagged);
    if (other) no(`${fullName(other)} already has the franchise tag. A team can tag one player.`);
  }
  p.contract = {
    years: years.map((y, i) => {
      fields(y, ["cap", "guar"], "A contract year");
      const cap = num(d, y.cap, LIMITS.capHit, `Year ${i + 1} cap hit`, 1);
      return { cap, guar: num(d, y.guar, [0, cap], `Year ${i + 1} guarantee`, 1) };
    }),
    ...(spec.tagged ? { tagged: true } : {}), ...(spec.rookie ? { rookie: true } : {}),
  };
  endHoldout(d.c, p);
  forget(d, p.id);
}

function clearHurt(p: Player) {
  const h = hurtOf(p);
  if (!h) return;
  for (const k in h.delta) p.attrs[k as AttrKey] = clamp(p.attrs[k as AttrKey] + (h.delta[k as AttrKey] ?? 0), 1, Infinity);
  (p as Player & { hurt?: null }).hurt = null;
}

function retirePlayer(c: Career, p: Player) {
  if (p.teamId !== null) removeFromDepth(c.teams[p.teamId], p.id);
  p.retired = true;
  p.teamId = null;
  p.ps = false;
  p.contract = { years: [] };
}

function seasonGoal(c: Career): string {
  const ratings = c.teams.map((t) => ({ id: t.id, rating: teamRating(t, c.players).ovr })).sort((a, b) => b.rating - a.rating);
  const rank = ratings.findIndex((x) => x.id === c.userTeam);
  return goalsOf(c)[rank < 6 ? 0 : rank < 14 ? 1 : rank < 24 ? 2 : 3];
}

function heal(d: Draft, p: Player) {
  if (p.injury?.name === "Holdout") endHoldout(d.c, p);
  p.injury = null;
  clearHurt(p);
}

function setHurt(d: Draft, p: Player, spec: InjurySpec) {
  fields(spec, ["name", "weeks", "ir"], "An injury");
  const name = text(spec.name, "Injury", 40);
  if (/^holdout$/i.test(name)) no("A holdout isn't an injury. Lower his morale instead.");
  const weeks = num(d, spec.weeks, LIMITS.weeks, "Weeks out");
  if (spec.ir && weeks < 4) no("Injured reserve needs an injury of 4 weeks or more.");
  if (p.injury?.name === "Holdout") endHoldout(d.c, p);
  setInjury(p, name, weeks);
  p.injury!.ir = !!spec.ir;
}

/** Takes a player out of wherever he is: team, chart, class, talks. His contract stays with him. */
function lift(d: Draft, p: Player) {
  if (p.teamId !== null) removeFromDepth(d.c.teams[p.teamId], p.id);
  d.c.prospects = d.c.prospects.filter((x) => x.playerId !== p.id);
  livingMoved(d.c, p);
  forget(d, p.id);
  const l = ensureLiving(d.c);
  l.undrafted = l.undrafted.filter((x) => x !== p.id);
  p.teamId = null;
  p.retired = false;
}

function put(d: Draft, p: Player, to: Place) {
  const { c } = d;
  if (to === "fa" || to === "draft") {
    if (to === "draft" && (c.phase === "camp" || c.phase === "cutdown")) no("There is no draft class until the new season starts.");
    lift(d, p);
    p.ps = false;
    p.contract = { years: [] };
    if (to === "fa") return;
    p.yrs = 0;
    p.draft = null;
    const a = healthyAttrs(p);
    if (c.level && c.ladder?.board) c.ladder.board.rows[p.id] ??= { stars: 3, like: 0, rivals: [[(placeOf(c, c.userTeam) + 1) % COUNT[c.level], 60]] };
    c.prospects.push({
      playerId: p.id, rank: c.prospects.length + 1, scouted: 3, proDay: false,
      combine: { forty: Math.round((4.22 + (99 - a.spd) * 0.0125) * 100) / 100, bench: Math.max(4, Math.round(a.str / 3.6)), vertical: Math.round((24 + a.agi / 7) * 2) / 2, cone: Math.round((6.55 + (99 - a.agi) * 0.012) * 100) / 100 },
    });
    return;
  }
  fields(to, ["team", "ps"], "A destination");
  const t = team(d, to.team), ps = !!to.ps, was = p.teamId, squad = p.ps;
  d.teams.add(t.id);
  if (was !== t.id) lift(d, p);
  else { removeFromDepth(t, p.id); forget(d, p.id); if (ps) p.captain = false; }
  // Somebody new needs a deal; so does a man going down to the practice squad or coming up from it.
  if (ps && !squad) p.contract = makeContract(0.25, 1, 0);
  else if (!p.contract.years.length || (squad && !ps)) p.contract = makeContract(Math.max(0.9, askingSalary(c, p)), askingYears(p), 0.4);
  if (p.contract.tagged && was !== t.id) p.contract = { ...p.contract, tagged: false };
  // Nobody is paid at a school.
  if (c.level) p.contract = { years: [] };
  p.teamId = t.id;
  p.ps = c.level ? false : ps;
  const taken = new Set(teamPlayers(t.id, c.players, true).filter((o) => o.id !== p.id).map((o) => o.num));
  if (p.num < 1 || taken.has(p.num)) assignNumber(rngFor(c.seed, "godnum", p.id, t.id), p, taken);
}

const placeText = (c: Career, to: Place) => (to === "fa" ? "is a free agent" : to === "draft" ? "is in the draft class" : `joins the ${c.teams[to.team].name}${to.ps ? " practice squad" : ""}`);

function create(d: Draft, spec: PlayerSpec, to: Place): Player {
  const { c } = d;
  fields(spec, [...PLAYER_FIELDS, "overall", "contract", "injury"], "A new player");
  const { overall: target, contract, injury, num: number, captain, ...patch } = spec;
  const pos = one(spec.pos, POSITIONS, "Position");
  const quality = target === undefined ? 65 : num(d, target, LIMITS.rating, "Overall");
  const id = c.nextId++;
  const p = generatePlayer(rngFor(c.seed, "god", id), { pos, quality: clamp(quality, 40, 90), id, teamId: null, age: typeof spec.age === "number" && Number.isFinite(spec.age) ? clamp(Math.round(spec.age), 18, 50) : 24 });
  c.players[id] = p;
  d.owned.add(id);
  p.contract = { years: [] };
  setPlayer(d, p, patch);
  if (target !== undefined && !patch.attrs) p.attrs = attrsForOverall(p.pos, p.attrs, quality);
  if (patch.pot === undefined) p.pot = Math.max(p.pot, overall(p.pos, p.attrs));
  if (number !== undefined) { p.num = 0; put(d, p, to); setPlayer(d, p, { num: number }); } else put(d, p, to);
  if (captain) setPlayer(d, p, { captain });
  if (contract) setContract(d, p, contract);
  if (injury) setHurt(d, p, injury);
  return p;
}

function maxOut(d: Draft, p: Player) {
  heal(d, p);
  forget(d, p.id);
  for (const k of Object.keys(OVR_WEIGHTS[p.pos]) as AttrKey[]) p.attrs[k] = 99;
  Object.assign(p, { pot: 99, work: 99, clutch: 99, injProne: 1, morale: 100, fatigue: 0, wear: 0, dev: "Superstar" as DevTrait });
  const big = takeoverFor(p);
  p.abilities = [traitFor(p.pos, p.archetype).id, ...abilitiesFor(p.pos, "ability").slice(0, 3).map((a) => a.id), ...(big ? [big.id] : [])];
}

/** Whether the record books, this season's games or a draft still point at a player. */
export function isReferenced(c: Career, id: number): boolean {
  return !!c.seasonStats[id] || c.hallOfFame.some((h) => h.playerId === id) || Object.values(c.records).some((r) => r.playerId === id)
    || c.history.some((h) => h.allPro.includes(id) || Object.values(h.awards).some((a) => a.playerId === id))
    || (c.recaps ?? []).some((r) => r.leaders.some((l) => l.playerId === id)) || c.picks.some((k) => k.playerId === id)
    || c.schedule.some((g) => g.result && (g.result.mvp === id || !!g.result.players[id] || g.result.injuries.some((x) => x.playerId === id)));
}

// ---------------------------------------------------------------------------
// Staff

/** Schemes a coach in this job can run. Position coaches have none. */
export const schemesFor = (role: StaffRole): readonly string[] => (role === "OC" ? OFF_SCHEMES : role === "DC" ? DEF_BASES : []);
interface Job { coach: Coach; team: Team | null }
/** Finds a coach on any staff or in the pool. */
export function findCoach(c: Career, id: number): Job | null {
  for (const t of c.teams) for (const r of STAFF_ROLES) if (t.staff[r]?.id === id) return { coach: t.staff[r]!, team: t };
  const coach = c.coachPool.find((x) => x.id === id);
  return coach ? { coach, team: null } : null;
}
const job = (d: Draft, id: number): Job => findCoach(d.c, id) ?? no("That coach isn't in the league any more.");

/** Gives a coordinator a scheme that suits the job, and his team that scheme. */
function fitScheme(coach: Coach, t: Team | null) {
  const list = schemesFor(coach.role);
  if (!list.length) delete coach.scheme;
  else if (!coach.scheme || !list.includes(coach.scheme)) coach.scheme = (t ? (coach.role === "OC" ? t.offScheme : t.defBase) : list[0]) as Coach["scheme"];
  if (t && coach.role === "OC") t.offScheme = coach.scheme as Team["offScheme"];
  if (t && coach.role === "DC") t.defBase = coach.scheme as Team["defBase"];
}

function setCoach(d: Draft, { coach, team: t }: Job, patch: CoachPatch) {
  fields(patch, ["name", "role", "rating", "dev", "scheme", "salary", "age"], "A coach");
  if (patch.name !== undefined) coach.name = text(patch.name, "Name", 40);
  if (patch.rating !== undefined) coach.rating = num(d, patch.rating, LIMITS.coachRating, "Rating");
  if (patch.dev !== undefined) coach.dev = num(d, patch.dev, LIMITS.coachDev, "Development");
  if (patch.salary !== undefined) coach.salary = num(d, patch.salary, LIMITS.coachSalary, "Salary", 1);
  if (patch.age !== undefined) coach.age = num(d, patch.age, LIMITS.coachAge, "Age");
  if (patch.role !== undefined && patch.role !== coach.role) {
    const role = one(patch.role, STAFF_ROLES, "Job"), old = coach.role;
    if (t) {
      // The two of them trade jobs, so nobody is lost.
      const other = t.staff[role];
      delete t.staff[old];
      if (other) { other.role = old; t.staff[old] = other; fitScheme(other, t); }
      t.staff[role] = coach;
    }
    coach.role = role;
  }
  if (patch.scheme !== undefined && schemesFor(coach.role).length) coach.scheme = one(patch.scheme, schemesFor(coach.role), "Scheme") as Coach["scheme"];
  if (t && (patch.role !== undefined || patch.scheme !== undefined)) d.teams.add(t.id);
  if (patch.role !== undefined || patch.scheme !== undefined) fitScheme(coach, t);
}

function hire(d: Draft, coach: Coach, t: Team) {
  const old = t.staff[coach.role];
  d.c.coachPool = d.c.coachPool.filter((x) => x.id !== coach.id);
  if (old) d.c.coachPool.push(old);
  t.staff[coach.role] = coach;
  fitScheme(coach, t);
  d.teams.add(t.id);
}

// ---------------------------------------------------------------------------
// Teams and the league

function setTeam(d: Draft, t: Team, x: TeamPatch) {
  fields(x, ["city", "name", "abbr", "colors", "logo", "uniform", "stadium", "arena", "dome", "market", "ownerPatience", "offScheme", "defBase", "coverage", "plan"], "A team");
  if (x.city !== undefined) t.city = text(x.city, "City", 30);
  if (x.name !== undefined) t.name = text(x.name, "Nickname", 30);
  if (x.stadium !== undefined) t.stadium = text(x.stadium, "Stadium", 40);
  if (x.abbr !== undefined) {
    const abbr = text(x.abbr, "Abbreviation", 4).toUpperCase();
    if (!/^[A-Z]{2,4}$/.test(abbr)) no("An abbreviation is 2 to 4 letters.");
    const other = d.c.teams.find((o) => o.id !== t.id && o.abbr === abbr);
    if (other) no(`The ${other.name} already use ${abbr}.`);
    t.abbr = abbr;
  }
  if (x.colors !== undefined) {
    const list = listOf(x.colors, "Colours");
    if (list.length !== 2 || !list.every((v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v))) no("A team needs two colours, written like #1d4ed8.");
    const [a, b] = list.map((v) => (v as string).toLowerCase());
    if (a === b) no("The two colours have to be different.");
    t.colors = [a, b];
  }
  if (x.logo !== undefined) {
    fields(x.logo, ["shape", "glyph", "design", "image"], "A logo");
    t.logo = { ...t.logo };
    if (x.logo.image === null) delete t.logo.image;
    else if (x.logo.image !== undefined) t.logo.image = readLogoImage(x.logo.image) ?? no("That picture cannot be used as a logo.");
    if (x.logo.design === null) delete t.logo.design;
    else if (x.logo.design !== undefined) t.logo.design = readDesign(x.logo.design) ?? no("A logo needs at least one layer that can be drawn.");
    if (x.logo.shape !== undefined) t.logo.shape = one(x.logo.shape, LOGO_SHAPES, "Logo shape");
    if (x.logo.glyph !== undefined) {
      const g = text(x.logo.glyph, "Logo letters", 2).toUpperCase();
      if (!/^[A-Z0-9]{1,2}$/.test(g)) no("Logo letters are one or two letters or digits.");
      t.logo.glyph = g;
    }
  }
  if (x.uniform === null) delete t.uniform;
  else if (x.uniform !== undefined) t.uniform = readUniform(x.uniform) ?? no("That uniform is missing something.");
  if (x.arena === null) delete t.arena;
  else if (x.arena !== undefined) t.arena = readStadium(x.arena) ?? no("That stadium has nothing in it.");
  if (x.dome !== undefined) t.dome = flag(x.dome, "Dome");
  if (x.market !== undefined) t.market = one(x.market, MARKETS, "Market");
  if (x.ownerPatience !== undefined) t.ownerPatience = num(d, x.ownerPatience, LIMITS.share, "Owner patience");
  if (x.offScheme !== undefined) { t.offScheme = one(x.offScheme, OFF_SCHEMES, "Offense"); d.teams.add(t.id); }
  if (x.defBase !== undefined) { t.defBase = one(x.defBase, DEF_BASES, "Defensive front"); d.teams.add(t.id); }
  if (x.coverage !== undefined) t.coverage = one(x.coverage, COVERAGES, "Coverage");
  if (x.plan !== undefined) {
    fields(x.plan, ["passRatio", "aggression", "blitz", "tempo", "twoPoint"], "A game plan");
    for (const [k, label] of [["passRatio", "Pass share"], ["aggression", "Fourth down"], ["blitz", "Blitz"], ["tempo", "Tempo"]] as const) if (x.plan[k] !== undefined) t.plan[k] = num(d, x.plan[k], LIMITS.share, label);
    if (x.plan.twoPoint !== undefined) t.plan.twoPoint = one(x.plan.twoPoint, TWO_POINT, "Two-point tries");
  }
}

/** You take over another team. What was personal to the old job is closed. */
function takeOver(d: Draft, t: Team) {
  const { c } = d;
  if (t.id === c.userTeam) no(`You already run the ${t.name}.`);
  const l = ensureLiving(c);
  for (const p of teamPlayers(c.userTeam, c.players, true)) if (p.captain) own(d, p.id).captain = false;
  d.teams.add(c.userTeam);
  d.teams.add(t.id);
  c.userTeam = t.id;
  c.offers = [];
  c.negotiations = {};
  c.pressPending = false;
  Object.assign(l, { key: "", decisions: [], goals: {}, talked: {}, holdouts: {} });
  for (const p of teamPlayers(t.id, c.players, true)) if (p.injury?.name === "Holdout") l.holdouts[p.id] = { perYear: askingSalary(c, p), refused: 0 };
  c.goal = seasonGoal(c);
}

/** Why a game's score can't be changed any more, or null when it can. */
export function scoreLocked(c: Career, g: ScheduledGame): string | null {
  if (!g.result) return "That game hasn't been played.";
  if (!g.round && c.phase !== "regular") return "The playoffs were drawn from these results, so they are final.";
  if (g.round && (c.phase !== "playoffs" || g.week !== c.week)) return "Later games were drawn from this result, so it is final.";
  return null;
}

/** Spreads a new total over the quarters, latest first, so the line score still adds up. */
function requarter(q: number[], total: number): number[] {
  const out = q.length ? q.slice() : [0, 0, 0, 0];
  let gap = total - out.reduce((s, x) => s + x, 0);
  for (let i = out.length - 1; i >= 0 && gap; i--) { const next = Math.max(0, out[i] + gap); gap -= next - out[i]; out[i] = next; }
  return out;
}

const ladder = (d: Draft) => d.c.ladder ?? no("This career does not follow the other leagues.");
const spot = (_d: Draft, level: Level, i: unknown): number => { return typeof i === "number" && COUNT[level] && Number.isInteger(i) && i >= 0 && i < COUNT[level] ? i : no("That team doesn't exist."); };
const freePick = (d: Draft, key: unknown) => d.c.picks.find((k) => pickKey(k) === key && k.playerId === undefined) ?? no("That pick doesn't exist or has been used.");
const people = (c: Career, on: number | undefined) => Object.values(c.players).filter((p) => (on === undefined ? !p.retired : p.teamId === on));

/** Runs one edit on the draft and says what it did. */
function run(d: Draft, e: GodEdit): string {
  const { c } = d;
  switch (e.op) {
    case "player.set": { const p = own(d, e.id); setPlayer(d, p, e.patch); return `${fullName(p)} updated.`; }
    case "player.overall": {
      const p = own(d, e.id), target = num(d, e.target, LIMITS.rating, "Overall");
      writeAttrs(p, attrsForOverall(p.pos, healthyAttrs(p), target));
      p.pot = Math.max(p.pot, target);
      return `${fullName(p)} is now ${target} overall.`;
    }
    case "player.contract": { const p = own(d, e.id); setContract(d, p, e.contract); return `${fullName(p)} has a new contract.`; }
    case "team.swap": {
      const a = team(d, e.a), b = team(d, e.b);
      if (a.id === b.id) no("Choose two different teams.");
      const men = [a, b].map((t) => Object.values(c.players).filter((p) => p.teamId === t.id).map((p) => p.id));
      men.forEach((ids, i) => { for (const x of ids) { const p = own(d, x), to = i ? a : b; removeFromDepth(c.teams[p.teamId!], x); livingMoved(c, p); forget(d, x); p.captain = false; p.teamId = to.id; } });
      d.teams.add(a.id); d.teams.add(b.id);
      return `The ${a.name} and the ${b.name} have changed rosters.`;
    }
    case "player.cadence": {
      const p = own(d, e.id);
      if (p.pos !== "QB") no("Only a quarterback has a cadence.");
      if (e.cadence === null) delete p.cadence; else p.cadence = readCadence(e.cadence) ?? no("There is nothing in that cadence.");
      return `${fullName(p)} has a new cadence.`;
    }
    case "player.injury": {
      const p = own(d, e.id);
      if (p.retired) no(`${fullName(p)} has retired.`);
      if (e.injury === null) heal(d, p); else setHurt(d, p, e.injury);
      forget(d, p.id);
      return e.injury === null ? `${fullName(p)} is healthy.` : `${fullName(p)} is out for ${p.injury!.weeks} ${p.injury!.weeks === 1 ? "week" : "weeks"}.`;
    }
    case "player.stats": {
      const p = own(d, e.id), line = emptyStats();
      Object.assign(line, e.year === null ? c.seasonStats[p.id] : p.career.find((x) => x.year === e.year)?.stats);
      if (e.stats) {
        fields(e.stats, Object.keys(STAT_LABELS), "A stat line");
        for (const k of Object.keys(e.stats) as Array<keyof StatLine>) line[k] = num(d, e.stats[k], [/Yds$/.test(k) ? -999 : 0, k === "gp" ? 22 : 9999], STAT_LABELS[k], k === "sck" ? 1 : 0);
        if (line.pCmp > line.pAtt || line.fgm > line.fga || line.xpm > line.xpa) no("He can't have made more than he tried.");
      }
      if (e.year === null) {
        c.seasonStats = { ...c.seasonStats };
        if (e.stats) c.seasonStats[p.id] = line; else delete c.seasonStats[p.id];
        return `${fullName(p)}'s ${c.year} numbers updated.`;
      }
      const year = num(d, e.year, [1950, c.year], "Season"), at = p.career.findIndex((x) => x.year === year);
      const teamId = e.team !== undefined ? team(d, e.team).id : at >= 0 ? p.career[at].teamId : p.teamId ?? -1;
      if (at >= 0) p.career.splice(at, 1);
      if (e.stats) p.career.push({ year, teamId, stats: packStats(line) });
      p.career.sort((a, b) => a.year - b.year);
      return `${fullName(p)}'s ${year} numbers updated.`;
    }
    case "player.create": { const p = create(d, e.player, e.to); return `${fullName(p)} ${placeText(c, e.to)}.`; }
    case "player.duplicate": {
      const from = c.players[e.id] ?? no("That player isn't in the league any more."), to = e.to ?? "fa";
      const p = completePlayer({ ...structuredClone(from), id: c.nextId++, teamId: null, ps: false, captain: false, career: [], awards: [], draft: null, retired: false });
      clearHurt(p);
      p.injury = null;
      p.contract = { years: [] };
      c.players[p.id] = p;
      d.owned.add(p.id);
      put(d, p, to);
      return `A copy of ${fullName(p)} ${placeText(c, to)}.`;
    }
    case "player.move": { const p = own(d, e.id); put(d, p, e.to); return `${fullName(p)} ${placeText(c, e.to)}.`; }
    case "player.retire": {
      const p = own(d, e.id), was = p.teamId;
      if (p.retired) no(`${fullName(p)} has already retired.`);
      lift(d, p);
      p.teamId = was;
      retirePlayer(c, p);
      p.ps = false;
      return `${fullName(p)} retires.`;
    }
    case "player.delete": {
      const p = own(d, e.id);
      lift(d, p);
      if (isReferenced(c, p.id)) {
        Object.assign(p, { retired: true, ps: false, contract: { years: [] } });
        return `${fullName(p)} has games or honours on file, so he was retired and taken off every team instead of erased.`;
      }
      delete c.players[p.id];
      const l = ensureLiving(c);
      l.news = l.news.filter((n) => n.playerId !== p.id);
      return `${fullName(p)} is gone from the league.`;
    }
    case "player.max": { const p = own(d, e.id); maxOut(d, p); return `${fullName(p)} is as good as it gets.`; }
    case "trade": {
      const a = team(d, e.a), b = team(d, e.b);
      if (a.id === b.id) no("A trade needs two different teams.");
      const side = (t: Team, h: TradeHalf) => {
        fields(h, ["players", "picks"], "A side of the trade");
        const ps = [...new Set(listOf(h.players, "Players"))].map((id) => own(d, id)), ks = [...new Set(listOf(h.picks, "Picks"))].map((k) => freePick(d, k));
        for (const p of ps) if (p.teamId !== t.id) no(`${fullName(p)} isn't on the ${t.name}.`);
        for (const k of ks) if (k.owner !== t.id) no(`The ${t.name} don't own the ${pickKey(k)} pick.`);
        return { ps, ks };
      };
      const x = side(a, e.aGives), y = side(b, e.bGives);
      if (!x.ps.length && !x.ks.length && !y.ps.length && !y.ks.length) no("Add something to trade.");
      for (const p of x.ps) put(d, p, { team: b.id, ps: p.ps });
      for (const p of y.ps) put(d, p, { team: a.id, ps: p.ps });
      for (const k of x.ks) k.owner = b.id;
      for (const k of y.ks) k.owner = a.id;
      const says = (s: typeof x) => [...s.ps.map(fullName), ...s.ks.map(pickKey)].join(", ") || "nothing";
      addNews(c, `Trade: ${a.abbr} and ${b.abbr}`, `${teamName(c, a.id)} send ${says(x)} to ${teamName(c, b.id)} for ${says(y)}.`, { kind: "trade", teamId: a.id, playerId: (x.ps[0] ?? y.ps[0])?.id });
      return `Trade made between the ${a.name} and the ${b.name}.`;
    }
    case "team.set": { const t = team(d, e.id); setTeam(d, t, e.patch); return `${t.city} ${t.name} updated.`; }
    case "team.deadCap": {
      const t = team(d, e.id), list = listOf(e.years, "Dead cap");
      if (list.length > 4) no("Dead cap covers this year and the next three.");
      const next = list.map((v, i) => num(d, v, LIMITS.deadCap, `Dead cap, year ${i + 1}`, 1));
      while (next.length < 2) next.push(0);
      c.deadCap[t.id] = next;
      return `Dead cap updated for the ${t.name}.`;
    }
    case "team.relief": {
      const t = team(d, e.id), v = num(d, e.amount, LIMITS.relief, "Extra cap room", 1), g = godOf(c);
      g.relief = { ...g.relief };
      if (v) g.relief[t.id] = v; else delete g.relief[t.id];
      return v ? `The ${t.name} have ${v > 0 ? `$${v.toFixed(1)}M more` : `$${(-v).toFixed(1)}M less`} cap room than the league.` : `The ${t.name} are back to the league cap.`;
    }
    case "team.depth": { const t = team(d, e.id); t.depth = {}; d.teams.add(t.id); return `Depth chart set from ratings for the ${t.name}.`; }
    case "team.max": { const t = team(d, e.id); for (const p of teamPlayers(t.id, c.players, true)) maxOut(d, own(d, p.id)); return `Everyone on the ${t.name} is as good as it gets.`; }
    case "team.control": { const t = team(d, e.id); if (c.level === "college" && t.conf !== 0) no(`${t.city} play in another conference. Take that job under Your way up: you arrive for the next season.`); takeOver(d, t); return `You now run the ${t.city} ${t.name}. Your goal: ${c.goal}.`; }
    case "coach.set": { const j = job(d, e.id); setCoach(d, j, e.patch); return `${j.coach.name} updated.`; }
    case "coach.create": {
      const role = one(e.coach?.role, STAFF_ROLES, "Job");
      while (findCoach(c, c.nextId)) c.nextId++;
      const coach = makeCoach(rngFor(c.seed, "godcoach", c.nextId), c.nextId, role);
      c.nextId++;
      setCoach(d, { coach, team: null }, e.coach);
      if (e.team === null) c.coachPool.push(coach); else hire(d, coach, team(d, e.team));
      return e.team === null ? `${coach.name} is available for hire.` : `${coach.name} joins the ${c.teams[e.team].name}.`;
    }
    case "coach.hire": {
      const { coach, team: from } = job(d, e.id), t = team(d, e.team);
      if (from?.id === t.id) no(`${coach.name} already works for the ${t.name}.`);
      if (from) delete from.staff[coach.role];
      hire(d, coach, t);
      return `${coach.name} joins the ${t.name}.`;
    }
    case "coach.fire": {
      const { coach, team: t } = job(d, e.id);
      if (!t) return no(`${coach.name} doesn't have a job.`);
      delete t.staff[coach.role];
      c.coachPool.push(coach);
      return `${coach.name} is let go. The job is open.`;
    }
    case "coach.delete": {
      const { coach, team: t } = job(d, e.id);
      if (t) delete t.staff[coach.role]; else c.coachPool = c.coachPool.filter((x) => x.id !== coach.id);
      return `${coach.name} is gone from the league.`;
    }
    case "career.set": {
      const x = e.patch;
      fields(x, ["coachName", "jobSecurity", "scoutPoints", "goal", "cap"], "A career");
      if (x.coachName !== undefined) c.coachName = text(x.coachName, "Coach name", 40);
      if (x.jobSecurity !== undefined) c.jobSecurity = num(d, x.jobSecurity, LIMITS.share, "Job security");
      if (x.scoutPoints !== undefined) c.scoutPoints = num(d, x.scoutPoints, LIMITS.scoutPoints, "Scouting points");
      if (x.goal !== undefined) c.goal = one(x.goal, goalsOf(c), "Goal");
      if (x.cap !== undefined) c.cap = num(d, x.cap, LIMITS.cap, "League cap", 1);
      return "Career updated.";
    }
    case "pick.owner": { const k = freePick(d, e.key), t = team(d, e.owner); k.owner = t.id; return `The ${t.name} own the ${c.teams[k.orig].abbr} ${k.year} round ${k.round} pick.`; }
    case "prospect.set": {
      const pr = c.prospects.find((x) => x.playerId === e.id) ?? no("That player isn't in the draft class."), x = e.patch;
      fields(x, ["rank", "scouted", "starred", "proDay", "combine"], "A prospect");
      if (x.scouted !== undefined) pr.scouted = num(d, x.scouted, [0, 3], "Scouting level");
      if (x.starred !== undefined) pr.starred = flag(x.starred, "On your board");
      if (x.proDay !== undefined) pr.proDay = flag(x.proDay, "Pro day");
      if (x.combine !== undefined) {
        fields(x.combine, ["forty", "bench", "vertical", "cone"], "Combine results");
        for (const [k, r, label] of [["forty", [4, 6.5], "40-yard dash"], ["bench", [0, 60], "Bench press"], ["vertical", [15, 50], "Vertical jump"], ["cone", [6, 9], "Three-cone drill"]] as const) if (x.combine[k] !== undefined) pr.combine[k] = num(d, x.combine[k], r, label, k === "bench" ? 0 : 2);
      }
      if (x.rank !== undefined) {
        const rest = c.prospects.filter((o) => o !== pr).sort((a, b) => a.rank - b.rank);
        rest.splice(num(d, x.rank, [1, c.prospects.length], "Rank") - 1, 0, pr);
        rest.forEach((o, i) => { o.rank = i + 1; });
      }
      return `Scouting report updated for ${fullName(c.players[pr.playerId])}.`;
    }
    case "prospects.reveal": for (const pr of c.prospects) pr.scouted = 3; return "Every prospect is fully scouted.";
    case "game.score": {
      const at = c.schedule.findIndex((g) => g.id === e.id), g = c.schedule[at] ?? no("That game isn't on the schedule."), locked = scoreLocked(c, g);
      if (locked) no(locked);
      const home = num(d, e.home, LIMITS.score, "Home score"), away = num(d, e.away, LIMITS.score, "Away score"), r = g.result!;
      if (g.round && home === away) no("A playoff game needs a winner.");
      c.schedule[at] = { ...g, result: { ...r, score: [home, away], quarters: [requarter(r.quarters?.[0] ?? [], home), requarter(r.quarters?.[1] ?? [], away)] } };
      return `Final changed: ${c.teams[g.away].abbr} ${away}, ${c.teams[g.home].abbr} ${home}.`;
    }
    case "fate.game": {
      const g = c.schedule.find((x) => x.id === e.id) ?? no("That game isn't on the schedule.");
      if (g.result) no("That game has been played. Change its score instead.");
      const f = fatesOf(c);
      if (e.winner === null) { delete f.games[g.id]; return "That game is decided on the field."; }
      if (e.winner !== g.home && e.winner !== g.away) no("Pick one of the two teams.");
      f.games[g.id] = e.winner;
      return `The ${c.teams[e.winner].name} will win that game.`;
    }
    case "fate.add": {
      if (!c.teams[e.team]) no("Pick a team.");
      const f = fatesOf(c), when = one(e.when, ["season", "regular", "playoffs", "weeks"] as const, "When");
      if (f.rules.length >= MOST_RULES) no("That is as many rules as there is room for. Remove one first.");
      const span = when === "weeks" ? { from: num(d, e.from, [1, 22], "From week"), to: num(d, e.to, [1, 22], "To week") } : {};
      if (span.from !== undefined && span.to! < span.from) no("The last week comes before the first.");
      f.rules.push({ id: 1 + Math.max(0, ...f.rules.map((r) => r.id)), team: e.team, win: e.win === true, when, ...span, year: e.every ? null : c.year });
      return `The ${c.teams[e.team].name} will ${e.win ? "win" : "lose"}: ${when === "weeks" ? `weeks ${span.from} to ${span.to}` : WHEN_NAME[when].toLowerCase()}, ${e.every ? "every season" : c.year}.`;
    }
    case "fate.remove": { const f = fatesOf(c), at = f.rules.findIndex((r) => r.id === e.id); if (at < 0) no("That rule isn't there."); f.rules.splice(at, 1); return "Rule removed."; }
    case "fate.clear": delete godOf(c).fates; return "Every game is decided on the field again.";
    case "record.set": {
      const key = one(e.key, RECORD_KEYS, "Record"), p = c.players[e.player] ?? no("Pick who holds the record.");
      c.records[key] = { value: num(d, e.value, [1, 9999], "Record"), playerId: p.id, year: num(d, e.year, [1950, c.year], "Year"), name: fullName(p) };
      return `${key}: ${fullName(p)}, ${c.records[key].value}.`;
    }
    case "record.remove": if (!Object.hasOwn(c.records, e.key)) no("That record isn't set."); delete c.records[e.key]; return "Record cleared.";
    case "trophy.add": {
      if (c.trophies.length >= 200) no("The trophy room is full.");
      c.trophies.push({ year: num(d, e.year, [1950, c.year], "Year"), title: text(e.title, "Trophy", 40) });
      c.trophies.sort((a, b) => a.year - b.year);
      return "Trophy added.";
    }
    case "trophy.remove": if (!c.trophies[e.index]) no("That trophy isn't there."); c.trophies.splice(e.index, 1); return "Trophy removed.";
    case "hall.add": {
      const p = c.players[e.player] ?? no("That player isn't in the league any more.");
      if (c.hallOfFame.some((h) => h.playerId === p.id)) no(`${fullName(p)} is already in.`);
      c.hallOfFame.push({ playerId: p.id, year: num(d, e.year, [1950, c.year + 10], "Year"), name: fullName(p), pos: p.pos });
      return `${fullName(p)} is in the Hall of Fame.`;
    }
    case "hall.remove":
      if (!c.hallOfFame.some((h) => h.playerId === e.player)) no("He isn't in the Hall of Fame.");
      c.hallOfFame = c.hallOfFame.filter((h) => h.playerId !== e.player);
      return "Removed from the Hall of Fame.";
    case "heal.all": {
      if (e.team !== undefined) team(d, e.team);
      let n = 0;
      for (const x of people(c, e.team)) {
        if (!x.injury && !hurtOf(x) && !x.wear && !x.fatigue) continue;
        const p = own(d, x.id);
        if (p.injury || hurtOf(p)) { n++; forget(d, p.id); }
        heal(d, p);
        p.wear = 0;
        p.fatigue = 0;
      }
      return n ? `${n} ${n === 1 ? "player" : "players"} healed. Everyone is fresh.` : "Everyone is healthy and fresh.";
    }
    case "morale.max": if (e.team !== undefined) team(d, e.team); for (const x of people(c, e.team)) if (x.morale < 100) own(d, x.id).morale = 100; return "Morale is at 100.";
    case "players.bulk": {
      fields(e.who, ["team", "group", "min", "max", "older", "younger"], "The group");
      fields(e.change, ["add", "overall", "age", "pot", "growth", "dev", "morale", "fresh", "pay", "ability"], "The change");
      if (!Object.keys(e.change).length) no("Pick something to change.");
      if (typeof e.who.team === "number") team(d, e.who.team);
      const list = crowdOf(c, e.who), x = e.change, ability = x.ability === undefined ? undefined : abilityOf(x.ability) ?? no("That ability doesn't exist.");
      const fit = ability ? list.filter((p) => ability.pos.includes(p.pos)) : list;
      if (!fit.length) no("No players match that.");
      for (const { id } of fit) {
        const p = own(d, id), now = () => overall(p.pos, healthyAttrs(p));
        if (x.overall !== undefined) writeAttrs(p, attrsForOverall(p.pos, healthyAttrs(p), Math.round(clamp(x.overall, ...LIMITS.rating))));
        if (x.add !== undefined) writeAttrs(p, attrsForOverall(p.pos, healthyAttrs(p), Math.round(clamp(now() + x.add, ...LIMITS.rating))));
        if (x.pot !== undefined) p.pot = Math.round(clamp(p.pot + x.pot, ...LIMITS.rating));
        p.pot = Math.max(p.pot, now());
        if (x.age !== undefined) p.age = Math.round(clamp(p.age + x.age, ...LIMITS.age));
        if (x.growth !== undefined) p.growth = Math.round(clamp((p.growth ?? 0) + x.growth, ...LIMITS.growth));
        if (x.dev !== undefined) p.dev = one(x.dev, DEV_TRAITS, "Development");
        if (x.morale !== undefined) p.morale = Math.round(clamp(x.morale, ...LIMITS.share));
        if (x.fresh) { heal(d, p); p.wear = 0; p.fatigue = 0; }
        if (x.pay !== undefined) p.contract = { ...p.contract, years: p.contract.years.map((y) => { const k = clamp(x.pay!, 0, 500) / 100, cap = Math.round(clamp(y.cap * k, ...LIMITS.capHit) * 10) / 10; return { cap, guar: Math.min(cap, Math.round(y.guar * k * 10) / 10) }; }) };
        if (ability && !(p.abilities ?? []).includes(ability.id)) p.abilities = [...(p.abilities ?? []).filter((a) => ability.tier !== "takeover" || abilityOf(a)?.tier !== "takeover"), ability.id];
      }
      const by = (n: number) => `${n > 0 ? "+" : ""}${n}`;
      const what = [x.add !== undefined && `overall ${by(x.add)}`, x.overall !== undefined && `overall set to ${x.overall}`, x.pot !== undefined && `potential ${by(x.pot)}`, x.age !== undefined && `age ${by(x.age)}`, x.growth !== undefined && `${by(x.growth)} upgrade points`, x.dev && `development ${x.dev}`, x.morale !== undefined && `morale set to ${x.morale}`, x.fresh && "healed and rested", x.pay !== undefined && `pay at ${x.pay}%`, ability && ability.name].filter(Boolean).join(", ");
      return `${fit.length} player${fit.length === 1 ? "" : "s"}: ${what}.`;
    }
    case "player.like": {
      const p = own(d, e.id), from = c.players[e.from] ?? no("That player isn't in the league any more.");
      if (p.id === from.id) no("Pick somebody else to copy.");
      p.pos = from.pos;
      p.archetype = from.archetype;
      writeAttrs(p, healthyAttrs(from));
      for (const k of ["pot", "dev", "work", "clutch", "injProne", "heightIn", "weightLb"] as const) (p as unknown as Record<string, unknown>)[k] = from[k];
      p.abilities = [...(from.abilities ?? [])];
      if (from.persona) p.persona = [...from.persona];
      return `${fullName(p)} plays like ${fullName(from)} now.`;
    }
    case "league.scenario": return scenario(d, one(e.id, SCENARIOS.map(([id]) => id), "The scenario"), e.team);
    case "ladder.prestige": { const l = ladder(d), at = spot(d, e.level, e.team); l.sides[e.level].p[at] = num(d, e.value, [1, 5], "Prestige", 2); return `${teamTitle(l, e.level, at)}: prestige ${l.sides[e.level].p[at]}.`; }
    case "ladder.rep": { const l = ladder(d); l.rep = num(d, e.value, LIMITS.share, "Reputation"); return `Your reputation is ${l.rep}.`; }
    case "ladder.offer": {
      const l = ladder(d), at = spot(d, e.level, e.team);
      if (e.level === levelOf(c) && at === placeOf(c, c.userTeam)) no("You have that job.");
      if (l.offers.some((o) => o.level === e.level && o.team === at)) no("They have called already.");
      l.offers.push({ level: e.level, team: at, why: "They will not take no for an answer" });
      return `${teamTitle(l, e.level, at)} offer you the job.`;
    }
    case "ladder.champion": {
      const l = ladder(d), at = spot(d, e.level, e.team), over = spot(d, e.level, e.over), h = l.sides[e.level].champs.find((x) => x.year === e.year);
      if (!h) return no("That season has no champion yet.");
      if (at === over) no("Nobody beats himself in a final.");
      Object.assign(h, { team: at, over });
      return `${teamTitle(l, e.level, at)} are the ${e.year} champions of ${LEVEL_NAME[e.level].toLowerCase()} football.`;
    }
    case "ladder.job": {
      const l = ladder(d), at = spot(d, e.level, e.team);
      if (e.level === levelOf(c) && at === placeOf(c, c.userTeam)) no("You have that job.");
      // A summer may be played on the way there, so nothing is shared with the career this came from.
      const own2 = structuredClone(c);
      try { takeJob(own2, e.level, at, "moved"); } catch (x) { if (x instanceof NotReady) no(x.message); throw x; }
      for (const k of Object.keys(c)) if (!(k in own2)) delete (c as unknown as Record<string, unknown>)[k];
      Object.assign(c, own2);
      mend(d);
      return `You coach ${teamTitle(l, e.level, at)} now.`;
    }
    case "god.mode": { const g = setGodMode(c, flag(e.on, "God mode")); return g.on ? "God mode is on. This career is marked." : "God mode is off. The mark stays on this career."; }
    case "god.noCap": {
      const g = godOf(c), l = ensureLiving(c);
      g.noCap = flag(e.on, "No cap");
      // Open decisions quote the old cap room. Ask again, unless one has been answered this week.
      if (!l.decisions.some((x) => x.resolved)) l.key = "";
      return g.noCap ? "Your team no longer has a salary cap." : "The salary cap counts again.";
    }
    default: return no("That isn't an edit this version knows.");
  }
}

// ---------------------------------------------------------------------------
// Putting things right

const listed = (p: Player, slot: DepthSlot) => SLOT_POS[slot].includes(p.pos) || slot === "KR" || slot === "PR" || slot === "LS";
const LINES: DepthSlot[][] = [["LT", "RT", "LG", "RG", "C"], ["LE", "RE", "DT"], ["MLB", "LOLB", "ROLB"], ["CB", "FS", "SS"]];

/** Computer teams get a fresh chart. Yours keeps your order: men who left come out, gaps are filled from below. */
/** The league as it might have been. Players are swapped like for like, so every team keeps enough men at every position. */
function scenario(d: Draft, id: Scenario, who?: number): string {
  const { c } = d, all = c.teams.flatMap((t) => teamPlayers(t.id, c.players, true).filter((p) => !p.ps).map((p) => p.id));
  const at = (pid: number) => c.players[pid], rate = (pid: number) => overall(at(pid).pos, healthyAttrs(at(pid)));
  if (id === "young") { for (const x of all) { const p = own(d, x); if (p.age > 24) { p.age = 21 + (p.id % 4); p.yrs = Math.min(p.yrs, p.age - 21); } p.pot = Math.max(p.pot, rate(x) + 6); } return "Nobody is older than 24."; }
  if (id === "stars") {
    let n = 0;
    for (const t of c.teams) for (const [slot, ids] of Object.entries(t.depth)) for (const x of (ids ?? []).slice(0, SLOT_STARTERS[slot as DepthSlot] ?? 1)) {
      const p = own(d, x), big = takeoverFor(p);
      p.dev = "Superstar"; n++;
      if (big && !(p.abilities ?? []).some((a) => abilityOf(a)?.tier === "takeover")) p.abilities = [...(p.abilities ?? []), big.id];
    }
    return `${n} starters are Superstars.`;
  }
  const everybody = (say: string, how: (p: Player) => void) => { for (const x of all) { const p = own(d, x), a = { ...healthyAttrs(p) }; writeAttrs(p, a); how(p); p.pot = Math.max(p.pot, rate(x)); } return say; };
  const shift = (p: Player, by: Partial<Record<AttrKey, number>>) => { for (const [k, v] of Object.entries(by) as Array<[AttrKey, number]>) p.attrs[k] = Math.max(20, Math.min(120, p.attrs[k] + v)); }, whole = (p: Player, by: number) => { for (const k of Object.keys(p.attrs) as AttrKey[]) p.attrs[k] = Math.max(20, Math.min(99, p.attrs[k] + by)); };
  const DEF: Pos[] = ["DE", "DT", "OLB", "MLB", "CB", "FS", "SS"];
  switch (id) {
    case "speed": return everybody("Everybody is faster.", (p) => shift(p, { spd: 15, agi: 12 }));
    case "giants": return everybody("Everybody is bigger.", (p) => { shift(p, { str: 12, spd: -6 }); p.heightIn = Math.min(LIMITS.height[1], heightOf(p) + 5); p.weightLb = Math.min(LIMITS.weight[1], weightOf(p) + 45); });
    case "arms": return everybody("The ball is in the air.", (p) => { if (p.pos === "QB") { p.attrs.thp = Math.max(99, p.attrs.thp); shift(p, { tas: 10, tam: 10, tad: 14 }); } if (["WR", "TE"].includes(p.pos)) shift(p, { cat: 16, rte: 8 }); if (p.pos === "RB" || p.pos === "FB") shift(p, { bcv: -10 }); });
    case "legs": return everybody("Nobody throws it.", (p) => { if (p.pos === "QB") for (const k of ["thp", "tas", "tam", "tad"] as const) p.attrs[k] = Math.max(30, p.attrs[k] - 34); if (["RB", "FB"].includes(p.pos)) shift(p, { bcv: 10, spd: 5, str: 8 }); if (["OT", "OG", "C", "TE"].includes(p.pos)) shift(p, { rbk: 14, str: 6 }); });
    case "wild": { const w = rngFor(c.seed, "wild", c.god?.edits ?? 0); return everybody("Nobody knows anything any more.", (p) => { for (const k of Object.keys(p.attrs) as AttrKey[]) p.attrs[k] = Math.max(20, Math.min(99, p.attrs[k] + Math.round(w() * 30 - 15))); }); }
    case "old": return everybody("Nobody is younger than 32.", (p) => { if (p.age < 32) { const by = 32 + (p.id % 5) - p.age; p.age += by; p.yrs += by; } });
    case "sieve": return everybody("Nobody can stop anybody.", (p) => { if (DEF.includes(p.pos)) whole(p, -14); });
    case "wall": return everybody("Nobody can move the ball.", (p) => { if (DEF.includes(p.pos)) whole(p, 12); });
    case "upside": case "mirror": {
      const model = team(d, who ?? c.userTeam);
      for (const pos of POSITIONS) {
        const men = all.filter((x) => at(x).pos === pos).sort((a, b) => rate(b) - rate(a)), was = new Map(men.map((x) => [x, { ...healthyAttrs(at(x)) }])), mine = men.filter((x) => at(x).teamId === model.id);
        const set = (x: number, from: number) => { const p = own(d, x); writeAttrs(p, { ...was.get(from)! }); p.pot = Math.max(p.pot, rate(x)); };
        if (id === "upside") men.forEach((x, i) => set(x, men[men.length - 1 - i]));
        else if (mine.length) for (const t of c.teams) if (t.id !== model.id) men.filter((x) => at(x).teamId === t.id).forEach((x, i) => set(x, mine[Math.min(i, mine.length - 1)]));
      }
      return id === "upside" ? "The last are first." : `Every team plays like the ${model.name}.`;
    }
  }
  /** Two men change places: team, number and contract are the place's, the rest is the man's. */
  const swap = (a: number, b: number) => {
    const p = own(d, a), q = own(d, b), [ta, tb] = [p.teamId!, q.teamId!];
    if (ta === tb) return;
    for (const x of [p, q]) { removeFromDepth(c.teams[x.teamId!], x.id); livingMoved(c, x); forget(d, x.id); x.captain = false; }
    [p.teamId, q.teamId] = [tb, ta]; [p.num, q.num] = [q.num, p.num]; [p.contract, q.contract] = [q.contract, p.contract];
    d.teams.add(ta); d.teams.add(tb);
  };
  if (id === "super") {
    const t = team(d, who ?? c.userTeam), mine = new Set(all.filter((x) => at(x).teamId === t.id));
    for (const pos of POSITIONS) {
      const best = all.filter((x) => at(x).pos === pos).sort((a, b) => rate(b) - rate(a)), have = [...mine].filter((x) => at(x).pos === pos), want = best.slice(0, have.length);
      const leave = have.filter((x) => !want.includes(x));
      want.filter((x) => !mine.has(x)).forEach((x, i) => swap(leave[i], x));
    }
    return `The ${t.name} have the best man at every spot.`;
  }
  const r = rngFor(c.seed, "scenario", c.god?.edits ?? 0, c.year);
  for (const pos of POSITIONS) {
    const men = all.filter((x) => at(x).pos === pos);
    if (id === "level") {
      // Ranked inside each team; every rank gets the league's average for it.
      const byTeam = c.teams.map((t) => men.filter((x) => at(x).teamId === t.id).sort((a, b) => rate(b) - rate(a)));
      for (let k = 0; k < Math.max(...byTeam.map((l) => l.length)); k++) {
        const row = byTeam.map((l) => l[k]).filter((x) => x !== undefined), mean = Math.round(row.reduce((n, x) => n + rate(x), 0) / row.length);
        for (const x of row) { const p = own(d, x); writeAttrs(p, attrsForOverall(p.pos, healthyAttrs(p), mean)); p.pot = Math.max(p.pot, mean); }
      }
    } else for (let i = men.length - 1; i > 0; i--) swap(men[i], men[Math.floor(r() * (i + 1))]);
  }
  return id === "level" ? "Every team is as good as the next." : "Every team has a new roster.";
}
function settleDepth(c: Career, t: Team) {
  const old = t.depth;
  autoDepth(t, c.players);
  if (t.id !== c.userTeam) return;
  for (const slot of Object.keys(t.depth) as DepthSlot[]) {
    const fresh = t.depth[slot]!;
    const kept = [...new Set(old[slot] ?? [])].filter((id) => { const p = c.players[id]; return p && p.teamId === t.id && !p.ps && !p.retired && listed(p, slot); });
    t.depth[slot] = [...kept, ...fresh.filter((id) => !kept.includes(id))];
  }
  // One man can't start at two spots on the same line.
  for (const line of LINES) {
    const taken = new Set<number>();
    for (const slot of line) {
      const list = t.depth[slot]!, first = list.filter((id) => !taken.has(id)).slice(0, SLOT_STARTERS[slot]);
      t.depth[slot] = [...first, ...list.filter((id) => !first.includes(id))];
      first.forEach((id) => taken.add(id));
    }
  }
}

function settle(d: Draft, before: Career) {
  const { c } = d;
  const size = (x: Career, id: number) => { const all = teamPlayers(id, x.players, true), active = all.filter((p) => !p.ps); return { active: active.length, squad: all.length - active.length, fit: active.filter((p) => !p.injury).length }; };
  for (const id of d.teams) {
    const t = c.teams[id], now = size(c, id), was = size(before, id);
    if (now.active > TEAM_MAX && now.active > was.active) no(`The ${t.name} would have ${now.active} active players. A team can hold ${TEAM_MAX}.`);
    if (now.squad > PS_MAX && now.squad > was.squad) no(`The practice squad is full. The ${t.name} can keep ${PS_MAX} there.`);
    if (now.fit < TEAM_MIN && now.fit < was.fit) no(`That would leave the ${t.name} with ${now.fit} healthy players. A team needs ${TEAM_MIN} to play.`);
    settleDepth(c, t);
  }
  c.prospects.sort((a, b) => a.rank - b.rank).forEach((p, i) => { p.rank = i + 1; });
  const owns = (h: TradeHalf, id: number) => h.players.every((x) => c.players[x]?.teamId === id) && h.picks.every((k) => c.picks.some((x) => pickKey(x) === k && x.owner === id && x.playerId === undefined));
  c.offers = c.offers.filter((o) => owns(o.give, c.userTeam) && owns(o.get, o.fromTeam));
  const l = ensureLiving(c);
  l.demands = l.demands.filter((id) => c.players[id] && c.players[id].teamId !== null);
  for (const k of Object.keys(l.goals)) if (c.players[Number(k)]?.teamId !== c.userTeam) delete l.goals[Number(k)];
  for (const k of Object.keys(l.holdouts)) if (c.players[Number(k)]?.injury?.name !== "Holdout") delete l.holdouts[Number(k)];
}

function assertInvariant(c: Career) {
  const seen = new Set<number>();
  for (const [key, p] of Object.entries(c.players)) {
    if (!Number.isFinite(p.id) || p.id !== Number(key) || seen.has(p.id)) no("The player ids are not unique.");
    seen.add(p.id);
    if (p.teamId !== null && (!c.teams[p.teamId] || p.teamId < 0 || p.teamId >= c.teams.length)) no("A player points at a team that doesn't exist.");
    if (!Array.isArray(p.contract?.years)) no("A player has a damaged contract.");
    for (const year of p.contract.years) {
      if (!Number.isFinite(year.cap) || !Number.isFinite(year.guar) || year.cap < 0 || year.guar < 0 || year.guar > year.cap) no("A contract is damaged.");
    }
  }
  for (const team of c.teams) {
    const nums = new Set<number>();
    for (const p of teamPlayers(team.id, c.players, true).filter((x) => !x.ps)) {
      if (nums.has(p.num)) no(`${team.name} has two players with jersey ${p.num}.`);
      nums.add(p.num);
    }
    for (const ids of Object.values(team.depth)) for (const id of ids ?? []) {
      const p = c.players[id];
      if (!p || p.teamId !== team.id || p.ps || p.retired) no(`${team.name}'s depth chart has a bad player.`);
    }
  }
  for (const prospect of c.prospects) if (!c.players[prospect.playerId]) no("The draft has a prospect that doesn't exist.");
  for (const pick of c.picks) if (!c.teams[pick.owner] || !c.teams[pick.orig]) no("A draft pick points at a damaged team.");
  const finite = (value: unknown): boolean => {
    if (typeof value === "number") return Number.isFinite(value);
    if (Array.isArray(value)) return value.every(finite);
    if (value && typeof value === "object") return Object.values(value).every(finite);
    return true;
  };
  if (!finite(c)) no("An edit left a number that can't be saved.");
  cleanGod(c);
}

/** A copy that shares only what edits never write to in place: players (copied when touched), games, stats and history. */
function fork(c: Career): Career {
  const { players, schedule, seasonStats, history, recaps, customPlays, ...rest } = c;
  return { ...structuredClone(rest), players: { ...players }, schedule: schedule.slice(), seasonStats, history, ...(recaps ? { recaps } : {}), ...(customPlays ? { customPlays } : {}) } as Career;
}

/** Puts right what the league itself can leave behind (two men in one jersey, a name on the wrong depth chart), so it never blocks an edit. */
function mend(d: Draft) {
  const { c } = d;
  for (const t of c.teams) {
    const taken = new Set<number>();
    for (const x of teamPlayers(t.id, c.players, true).filter((p) => !p.ps)) {
      if (taken.has(x.num)) {
        const all = new Set(teamPlayers(t.id, c.players, true).map((p) => p.num));
        const p = own(d, x.id);
        assignNumber(rngFor(c.seed, "godnum", p.id, t.id), p, all);
      }
      taken.add(c.players[x.id].num);
    }
    const lost = Object.values(t.depth).some((ids) => (ids ?? []).some((id) => { const p = c.players[id]; return !p || p.teamId !== t.id || p.ps || p.retired; }));
    if (lost) settleDepth(c, t);
  }
}

/** Applies a list of edits in order. Either all of them happen or none do. */
export function applyEdits(c: Career, edits: readonly GodEdit[]): EditResult {
  const d: Draft = { c: fork(c), owned: new Set(), teams: new Set(), notes: [] };
  let at = 0;
  try {
    ensureLiving(d.c);
    mend(d);
    const said = edits.map((e, i) => { at = i; return run(d, e); });
    settle(d, c);
    assertInvariant(d.c);
    if (d.c.god) d.c.god.edits += edits.filter((e) => !e.op.startsWith("god.")).length;
    return { ok: true, career: d.c, message: said.length === 1 ? said[0] : `${said.length} changes made.`, notes: d.notes };
  } catch (e) {
    if (e instanceof Refused) return { ok: false, reason: e.message, at };
    // Edits can come from files one day, so a malformed one is refused like any other.
    if (e instanceof TypeError) return { ok: false, reason: `That edit is damaged and can't be read: ${e.message}`, at };
    throw e;
  }
}
export const applyEdit = (c: Career, edit: GodEdit): EditResult => applyEdits(c, [edit]);

/** Turns the live career into another one. Screens hold on to the object itself, so it is refilled in place. */
export function become(c: Career, next: Career) {
  for (const k of Object.keys(c)) if (!(k in next)) delete (c as unknown as Record<string, unknown>)[k];
  Object.assign(c, next, { updatedAt: Date.now() });
}
