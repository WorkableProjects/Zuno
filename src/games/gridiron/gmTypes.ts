/** Shared data shapes for Gridiron GM: players, teams, schedule, games and the career save. */
import type { CustomPlay } from "./gmCustomPlays";
import type { CustomPlayRecord } from "../../game-files/schema/gridiron";
import type { GameRules } from "./gmRules";
import type { MoveName } from "./sim/log/playlog";

export const POSITIONS = ["QB", "RB", "FB", "WR", "TE", "OT", "OG", "C", "DE", "DT", "OLB", "MLB", "CB", "FS", "SS", "K", "P", "LS"] as const;
export type Pos = (typeof POSITIONS)[number];

export interface Attrs {
  spd: number; // Speed
  str: number; // Strength
  agi: number; // Agility
  awr: number; // Awareness
  cat: number; // Catching
  rte: number; // Route running
  thp: number; // Throw power
  tas: number; // Throw accuracy short
  tam: number; // medium
  tad: number; // deep
  rbk: number; // Run block
  pbk: number; // Pass block
  prs: number; // Pass rush
  tak: number; // Tackle
  mcv: number; // Man coverage
  zcv: number; // Zone coverage
  bcv: number; // Ball carrier vision
  kpw: number; // Kick power
  kac: number; // Kick accuracy
}
export type AttrKey = keyof Attrs;

export const ATTR_LABELS: Record<AttrKey, string> = {
  spd: "Speed", str: "Strength", agi: "Agility", awr: "Awareness", cat: "Catching", rte: "Route Running",
  thp: "Throw Power", tas: "Short Acc", tam: "Medium Acc", tad: "Deep Acc", rbk: "Run Block", pbk: "Pass Block",
  prs: "Pass Rush", tak: "Tackle", mcv: "Man Cover", zcv: "Zone Cover", bcv: "BC Vision", kpw: "Kick Power", kac: "Kick Acc",
};

export type DevTrait = "Normal" | "Star" | "Superstar";

/** One season of a contract. Index 0 of Contract.years is the current league year. */
export interface ContractYear {
  cap: number; // cap hit, $M
  guar: number; // guaranteed money still owed for this year, $M
}
export interface Contract {
  years: ContractYear[];
  tagged?: boolean;
  rookie?: boolean;
}

export type InjurySeverity = "day" | "weeks" | "season";

export interface Injury {
  name: string;
  weeks: number;
  ir: boolean;
  /** 5.0: how bad it is. Absent on older saves (treat as "weeks"). */
  severity?: InjurySeverity;
  /** 5.0: playing hurt; ratings are reduced by this many points while > 0. */
  hurtPenalty?: number;
}

/** 5.0: a free-form receiver route, in yards relative to the receiver's alignment (x lateral, y downfield). */
export interface RouteWaypoint { x: number; y: number }
/** One route per eligible receiver slot (index matches the formation's receiver order). Max 4 points each. */
export type CustomRoutes = Array<RouteWaypoint[] | null>;

/** 5.0: an open contract negotiation with a free agent or own player. */
export interface Negotiation {
  playerId: number;
  /** Rounds used so far (max 3 counters). */
  round: number;
  /** 0 (walks away) to 100 (delighted). */
  mood: number;
  ask: { years: number; perYear: number; guar: number };
  lastOffer?: { years: number; perYear: number; guar: number };
  status: "open" | "signed" | "walked";
}

/** 5.0: end-of-season summary shown on the recap screen. */
export interface SeasonRecap extends SeasonRecord {
  gmGrade: string;
  leaders: Array<{ stat: string; playerId: number; name: string; value: number }>;
  moments: string[];
}

export interface StatLine {
  gp: number;
  pAtt: number; pCmp: number; pYds: number; pTd: number; pInt: number; sacked: number;
  rAtt: number; rYds: number; rTd: number; fum: number;
  tgt: number; rec: number; recYds: number; recTd: number;
  tkl: number; sck: number; dInt: number; pd: number; ff: number; defTd: number;
  fgm: number; fga: number; xpm: number; xpa: number; punts: number; puntYds: number; longFg: number;
}

export interface Player {
  id: number;
  first: string;
  last: string;
  pos: Pos;
  archetype: string;
  age: number;
  yrs: number;
  num: number;
  college: string;
  attrs: Attrs;
  // Hidden
  pot: number;
  injProne: number;
  clutch: number;
  work: number;
  dev: DevTrait;
  contract: Contract;
  morale: number; // 0-100
  /** PLAYS: confidence he carries from week to week, -100 to 100, and plays made toward his next ability tier. See gmPlays. */
  form?: number;
  made?: number;
  fatigue: number; // 0-100, 0 = fresh
  injury: Injury | null;
  teamId: number | null; // null = free agent / prospect
  ps: boolean; // practice squad
  draft: { year: number; round: number; pick: number; teamId: number } | null;
  career: Array<{ year: number; teamId: number; stats: StatLine }>;
  awards: string[];
  retired?: boolean;
  /** 6.0: size. Absent on older saves; read it through heightOf / weightOf in gmPhysique. */
  heightIn?: number;
  weightLb?: number;
  /** 6.0: ability ids (see sim/abilities). Every player has at least a trait. */
  abilities?: string[];
  /** 6.0: what he cares about most, and how he is as a person. */
  focus?: Focus;
  persona?: Persona[];
  /** What is on his mind lately: see gmPersona. */
  minds?: import("./gmPersona").Mind[];
  captain?: boolean;
  /** 6.0: wear from hits, 0 (fresh) to 100, carried across weeks. */
  wear?: number;
  /** 6.0: development points waiting to be spent. */
  growth?: number;
  /** Pieces of equipment his coach chose for him. Everything else he picks himself: see gmGear. */
  gear?: Partial<import("./gmGear").Gear>;
  /** Quarterbacks: the stance and throwing motion his coach gave him. Left out, he keeps his own: see gmMotion. */
  motion?: import("./gmMotion").QbMotion;
  /** Quarterbacks: what he says at the line. Left out, he has one of his own: see gmCadence. */
  cadence?: import("./gmCadence").Cadence;
  /** His face, where it is known. The rest of it still comes from his id: see shell/portrait. */
  look?: { skin: number; hair?: string; beard?: string; /** Drawn by hand: 0 to 4 each, 2 in the middle. */ jaw?: number; cheek?: number; nose?: number; brow?: number; lips?: number; ears?: number; /** One of the hair colors. */ tint?: number; /** Or any color, by its code. */ dye?: string; scar?: boolean; /** Ink on his arms. */ ink?: "none" | "left" | "right" | "both" };
  /** How he runs, catches, blocks or kicks, when his coach has shaped it: see gmGait. */
  gait?: Partial<import("./gmGait").Gait>;
  /** Seasons at a school before this league, oldest first: see ladder/sides. */
  before?: import("./ladder/sides").PastRow[];
}

export type Focus = "winning" | "money" | "playing time" | "awards" | "loyalty";
export type Persona = "Leader" | "Quiet" | "Fiery" | "Loyal" | "Mercenary" | "Showman" | "Grinder" | "Homebody" | "Mentor" | "Short fuse"
  | "Big game" | "Chip on his shoulder" | "Perfectionist" | "Road warrior" | "Front runner" | "Ice cold" | "Film junkie" | "Mudder";

export type OffScheme = "West Coast" | "Air Raid" | "Power Run" | "Spread" | "Pro-Style";
export type DefBase = "4-3" | "3-4";
export type Coverage = "Cover 1" | "Cover 2" | "Cover 3" | "Man Blitz";
export const OFF_SCHEMES: OffScheme[] = ["West Coast", "Air Raid", "Power Run", "Spread", "Pro-Style"];
export const DEF_BASES: DefBase[] = ["4-3", "3-4"];
export const COVERAGES: Coverage[] = ["Cover 1", "Cover 2", "Cover 3", "Man Blitz"];

export interface GamePlan {
  passRatio: number; // 0-100, % of plays called as passes on neutral downs
  aggression: number; // 0-100, 4th-down aggression
  blitz: number; // 0-100
  tempo: number; // 0-100, higher = faster pace
  twoPoint: "Never" | "Situational" | "Always";
}

/** Depth chart slots. Positions plus returners and snappers. */
export const DEPTH_SLOTS = ["QB", "RB", "FB", "WR", "TE", "LT", "LG", "C", "RG", "RT", "LE", "DT", "RE", "LOLB", "MLB", "ROLB", "CB", "FS", "SS", "K", "P", "LS", "KR", "PR"] as const;
export const SPECIAL_JOBS = ["kr", "kr2", "pr", "kos", "k", "p", "ls", "h"] as const;
export type SpecialJob = (typeof SPECIAL_JOBS)[number];
export type DepthSlot = (typeof DEPTH_SLOTS)[number];

export interface LogoSpec {
  shape: "shield" | "circle" | "diamond" | "hex" | "star" | "bolt";
  glyph: string; // 1-2 letters
  /** A logo made by hand in God Mode. */
  design?: import("./gmCrestDesign").CrestDesign;
  /** A picture used as the logo. It goes before everything else. */
  image?: import("./gmLogoImage").LogoImage;
}

export interface Team {
  id: number;
  city: string;
  name: string;
  abbr: string;
  colors: [string, string];
  logo: LogoSpec;
  /** One of the 32 real clubs (NFL mode): its uniforms, building, playbook and songs come from ./nfl. */
  nfl?: boolean;
  /** NFL mode: which of the club's uniforms it has on today, by its place in ./nfl/uniforms. Only set on the copy that plays. */
  wear?: number;
  /** The coach picks what they wear before each game. Off: the club decides, and nothing is asked. */
  picksKit?: boolean;
  /** The uniforms the coach laid out for home and road games. Left out, the usual ones. */
  closet?: { home?: number; away?: number };
  /** Helmet and uniforms made by hand in God Mode. */
  uniform?: import("./field3d/uniforms").Uniform;
  conf: 0 | 1;
  div: 0 | 1 | 2 | 3;
  stadium: string;
  /** The building, when the coach or God Mode drew one. Left out, the club has its own: see gmStadium. */
  arena?: Partial<import("./gmStadium").StadiumDesign>;
  dome: boolean;
  /** A school in Road to Glory: its field is marked its own way. */
  level?: "hs" | "college";
  /** College: its place among the best twenty-five this week. */
  rank?: number;
  /** College: its place in the list of a hundred schools. */
  school?: number;
  ownerPatience: number; // 0-100
  market: "Small" | "Medium" | "Large";
  offScheme: OffScheme;
  defBase: DefBase;
  coverage: Coverage;
  plan: GamePlan;
  depth: Partial<Record<DepthSlot, number[]>>;
  /** Men the coach picked for special teams jobs. A job left out is Auto: the depth chart decides. */
  specialists?: Partial<Record<SpecialJob, number>>;
  staff: Staff;
  /** NFL mode: the head coach as he really is. Your own club has you instead. */
  coach?: { name: string; rating: number; age: number };
  /** Its head coach, when somebody has drawn him. */
  coachLook?: import("./gmCoachLook").CoachLook;
}

export type StaffRole = "OC" | "DC" | "ST" | "QB" | "RB" | "WR" | "OL" | "DL" | "LB" | "DB";
export const STAFF_ROLES: StaffRole[] = ["OC", "DC", "ST", "QB", "RB", "WR", "OL", "DL", "LB", "DB"];
export interface Coach {
  id: number;
  name: string;
  role: StaffRole;
  rating: number; // 40-99
  dev: number; // development bonus 0-5
  scheme?: OffScheme | DefBase;
  salary: number;
  age: number;
  /** What he looks like, when somebody has drawn him. */
  look?: import("./gmCoachLook").CoachLook;
}
export type Staff = Partial<Record<StaffRole, Coach>>;

export interface TeamGameStats {
  firstDowns: number;
  totalYds: number;
  passYds: number;
  rushYds: number;
  turnovers: number;
  penalties: number;
  penYds: number;
  top: number; // seconds
  sacks: number;
  thirdAtt: number;
  thirdConv: number;
}

export interface GameResult {
  score: [number, number]; // [home, away]
  quarters: [number[], number[]];
  ot: boolean;
  team: [TeamGameStats, TeamGameStats];
  players: Record<number, StatLine>;
  /** The best man on offense and on defense, kept for every game when the full lines are not. */
  stars?: Array<{ id: number; line: StatLine }>;
  highlights: PlaySpec[];
  /** PLAYS: what each man's plays came to, good or bad. Only read when the game ends. */
  plays?: Record<number, number>;
  injuries: Array<{ playerId: number; name: string; weeks: number }>;
  weather: Weather;
  /** Calls looked at again, and how many were changed. */
  reviews?: [number, number];
  mvp: number | null;
  log: string[];
}

export interface ScheduledGame {
  id: number;
  week: number; // 1-18 regular season, 19+ playoffs
  home: number;
  away: number;
  round?: "WC" | "DIV" | "CONF" | "BOWL";
  neutral?: boolean;
  /** College: a game after the season that is not in the playoff, by its name. It counts in no table. */
  special?: string;
  /** The weather somebody picked for it before kickoff. Missing: what the city and the week bring. A roof is a roof either way. */
  sky?: Weather;
  result?: GameResult;
}

export type Weather = "Clear" | "Rain" | "Snow" | "Wind" | "Dome";

// ---------------------------------------------------------------------------
// Plays

export type PlayType = "run" | "short" | "medium" | "deep" | "screen" | "playaction" | "kneel" | "spike";
export type DefCall = "Run D" | "Blitz" | "Man" | "Zone";
export type Formation = "Shotgun" | "Singleback" | "I-Form" | "Pistol" | "Empty" | "Goal Line";
export type Personnel = "11" | "12" | "21" | "10" | "22";
export type DefPackage = "Base" | "Nickel" | "Dime" | "Goal Line";

export interface OffCall {
  formation: Formation;
  personnel: Personnel;
  type: PlayType;
  concept: string;
  gap?: "A" | "B" | "C" | "D";
  side?: -1 | 1;
}

/** How the front seven lines up, when the call says more than the package does. */
export type DefFront = "4-3" | "3-4" | "Bear" | "46" | "Tite" | "Quarter";
/** The exact coverage. `shell` is its family: it is what older saves and the quick model know. */
export type DefCover = "0" | "1" | "1 Robber" | "2" | "2 Man" | "Tampa 2" | "3" | "3 Match" | "4" | "6" | "8" | "Prevent";
/** Who comes beyond the front. `sim` shows one more and drops a lineman instead. */
export type DefBlitz = "a-gap" | "double-a" | "sam" | "edge" | "corner" | "nickel" | "safety" | "overload" | "fire" | "sim" | "run";
export type DefStunt = "tex" | "et" | "twist" | "pinch" | "slant-strong" | "slant-weak";

export interface DefCallFull {
  pkg: DefPackage;
  call: DefCall;
  shell: Coverage;
  front?: DefFront;
  /** When set, the defense is built from these fields, not from `call` and `shell` alone. */
  cover?: DefCover;
  blitz?: DefBlitz;
  stunt?: DefStunt;
  spy?: boolean;
  press?: boolean;
}

export type SpecialKind = "kickoff" | "onside" | "punt" | "fg" | "pat" | "twopoint";

/** Everything needed to regenerate a play's animation. Stored for highlights. */
export interface SpecialCall { id: string; name: string; plan?: import("./sim/plan/special").SpecialPlan }

export interface PlaySpec {
  id: string;
  seed: number;
  dir: 1 | -1; // offense drives toward +x (1) or -x (-1) in field coordinates
  los: number; // line of scrimmage, yards from offense's goal line (0-100)
  firstDownAt: number; // yards from offense goal line
  off: OffCall | null;
  def: DefCallFull | null;
  special: SpecialKind | null;
  outcome: PlayOutcome;
  offTeam: number;
  defTeam: number;
  offPlayers: Array<{ id: number; num: number; pos: string; name: string; spd: number }>;
  defPlayers: Array<{ id: number; num: number; pos: string; name: string; spd: number }>;
  text: string;
  label?: string;
  /** Set when the snap was run through a play definition (built-in or custom) via runPlay(). */
  playId?: string;
  playName?: string;
  /** Where across the field the ball was snapped, yards, in the offense's own frame (see nextBallY). */
  ballY?: number;
  /** 6.0: who coordinated what and why, for the picker, commentary and tests. */
  why?: { off?: string; def?: string };
  /** The special teams plays both sides ran. `plan` is there when it is not one from the book. */
  kick?: SpecialCall;
  ret?: SpecialCall;
  /** They lined up to kick and did not. The snap itself is an ordinary one (or a try for two). */
  fake?: "punt" | "fg" | "pat";
  /** Set when a review reversed the call: what was really seen on the field. Replays show this, never the new ruling. */
  filmed?: PlayOutcome;
  /** The move worth talking about on a snap that was played out in 3D. */
  move?: MoveName;
}

export interface PlayOutcome {
  kind:
    | "run" | "complete" | "incomplete" | "interception" | "sack" | "scramble" | "fumble"
    | "kneel" | "spike" | "punt" | "fg" | "kickoff" | "pat" | "twopoint" | "penalty" | "safety";
  yards: number; // net yards gained by the offense (from LOS)
  airYards?: number;
  targetIdx?: number; // index into offPlayers of the target / ball carrier
  carrierIdx?: number;
  tacklerIdx?: number; // index into defPlayers
  defenderIdx?: number; // interceptor / sacker / recoverer
  returnYards?: number; // for INT, punt and kick returns, measured toward the defense's goal
  touchdown?: boolean;
  defTouchdown?: boolean;
  good?: boolean; // FG/PAT/2pt success
  touchback?: boolean;
  recoveredByDefense?: boolean;
  /** `after`: the play counted and this was added to the end of it. `lossOfDown`: the down was used up as well. */
  penalty?: { name: string; on: "off" | "def"; yards: number; autoFirst?: boolean; after?: boolean; lossOfDown?: boolean; /** Who did it, by player id. */ by?: number; /** Walked off on the next kickoff, after a score. */ later?: boolean; /** Before the snap, and turned down: nobody moved. */ waved?: boolean; /** The other side fouled as well, and the two cancel out. */ offset?: { name: string; on: "off" | "def"; by?: number } };
  /** A flag that was thrown and turned down: the other side liked the play better. */
  declined?: { name: string; on: "off" | "def"; by?: number };
  kickDistance?: number;
  /** Additive v3 flags, set by the engine so replays and the UI never have to infer them. */
  firstDown?: boolean; // the play earned a new set of downs
  turnoverOnDowns?: boolean; // failed on 4th down, possession changed
  safety?: boolean; // the offense was tackled (or fumbled) into its own end zone
  deflected?: boolean; // incomplete: broken up by a defender
  dropped?: boolean; // incomplete: the target dropped it
  /** 6.0: who threw it, when it was not the quarterback spot. */
  passerIdx?: number;
  /** 6.0: the ball was live on the ground for real, so where it was recovered is where it was recovered. */
  live?: boolean;
}

/** The ball always has exactly one of these states. Allowed changes are listed in gmBall.ts. */
export type BallState = "held" | "air" | "loose" | "dead";

/** One frame per 0.1 s: [x, y] for 22 players (0-10 offense, 11-21 defense), then the ball. Field coords in yards: x 0..120 (end zones 0-10, 110-120), y 0..53.3. */
export interface PlayScript {
  dt: number;
  frames: Float32Array[];
  ballHeight: number[]; // yards above the turf
  ball: BallState[]; // who controls the ball, per frame
  carrier: number[]; // player with the ball per frame (kept after the whistle), -1 = nobody
  events: Array<{ t: number; kind: "snap" | "handoff" | "throw" | "catch" | "tackle" | "whistle" | "sack" | "kick" | "tip" | "interception" | "touchdown" | "pancake" | "incomplete" | "fumble" | "recovery" | "flag" | "move"; /** On a move: which one, and the man who made it (0 to 21). */ move?: MoveName; who?: number; text: string; at?: [number, number]; clean?: number }>;
  /** The moments people feel, hardest contact first in time: see impacts. */
  impacts?: import("./sim/log/impacts").Impact[];
  reads: number[]; // offense indexes the QB looks at
  routes: Array<{ idx: number; points: Array<[number, number]> }>;
  blocks: Array<[number, number]>; // [offIdx, defIdx]
  zones: Array<{ idx: number; at: [number, number] }>;
  labels: string[]; // 22 jersey labels
  names: string[];
  positions: string[];
  finalX: number; // official spot after the play, field coords
  spotY: number; // the same spot across the field, in this offense's frame, before the hash rule
}

// ---------------------------------------------------------------------------
// Career

export type Phase = "preseason" | "regular" | "playoffs" | "resign" | "combine" | "fa" | "draft" | "camp" | "cutdown";

export interface DraftPick {
  year: number;
  round: number;
  orig: number; // original team
  owner: number;
  overall?: number;
  playerId?: number;
}

export interface Prospect {
  playerId: number;
  rank: number; // consensus rank
  scouted: number; // 0-3 scouting levels
  combine: { forty: number; bench: number; vertical: number; cone: number };
  proDay: boolean;
  starred?: boolean;
}

export interface InboxItem {
  id: number;
  week: string;
  from: string;
  subject: string;
  body: string;
  read: boolean;
  kind: "news" | "agent" | "trade" | "owner" | "media" | "injury";
  tradeId?: number;
}

export interface TradeOffer {
  id: number;
  fromTeam: number;
  give: { players: number[]; picks: string[] }; // what the user gives
  get: { players: number[]; picks: string[] }; // what the user gets
}

export interface SeasonRecord {
  year: number;
  champion: number | null;
  runnerUp: number | null;
  awards: Record<string, { playerId: number | null; teamId: number | null; name: string }>;
  allPro: number[];
  userRecord: [number, number, number];
  userFinish: string;
  standings: Array<{ teamId: number; w: number; l: number; t: number }>;
}

export interface Standing {
  teamId: number;
  w: number;
  l: number;
  t: number;
  pf: number;
  pa: number;
  divW: number; divL: number; divT: number;
  confW: number; confL: number; confT: number;
  streak: number;
}

export interface Career {
  /** The Road to Glory: its players grow in their own way, so nothing is upgraded by PLAYS. */
  road?: boolean;
  version: 1;
  /** Which league this is. Left out, it is the Zuno league. */
  mode?: "nfl";
  /** You coach a school. Left out, a club in the pros. */
  level?: import("./gmWords").SchoolLevel;
  /** The way up: the leagues you are not in, your name in the game, offers and every season you have coached. Absent on older saves. */
  ladder?: import("./ladder/sides").Ladder;
  seed: number;
  slot: number;
  coachName: string;
  /** What you look like. Left out, it comes from your name: see gmCoachLook. */
  coachLook?: import("./gmCoachLook").CoachLook;
  userTeam: number;
  year: number;
  phase: Phase;
  week: number; // current regular-season week (1-18) or playoff week (19-22)
  cap: number; // current cap, $M
  teams: Team[];
  players: Record<number, Player>;
  nextId: number;
  schedule: ScheduledGame[];
  seasonStats: Record<number, StatLine>;
  picks: DraftPick[];
  prospects: Prospect[];
  scoutPoints: number;
  /** Free agency: how many hours of the first day have gone by, and who signed in them. */
  market?: { year: number; hour: number; done: Array<{ player: number; team: number; hour: number }> };
  inbox: InboxItem[];
  offers: TradeOffer[];
  coachPool: Coach[];
  history: SeasonRecord[];
  hallOfFame: Array<{ playerId: number; year: number; name: string; pos: Pos }>;
  records: Record<string, { value: number; playerId: number; year: number; name: string }>;
  trophies: Array<{ year: number; title: string }>;
  jobSecurity: number;
  goal: string;
  training: { focus: "Balanced" | "Offense" | "Defense" | "Rookies" | "Conditioning"; intensity: "Light" | "Normal" | "Hard" };
  deadCap: Record<number, number[]>; // teamId -> dead money by league year offset
  pressPending: boolean;
  /** What you have told the press, and how each reporter feels about you: see gmPress. */
  press?: import("./gmPress").PressState;
  log: string[];
  /** The user's own play designs (see gmCustomPlays). Absent on older saves. */
  customPlays?: CustomPlay[] | CustomPlayRecord[];
  /** 5.0: open contract talks keyed by player id. */
  negotiations?: Record<number, Negotiation>;
  /** 5.0: recaps of finished seasons, newest last. */
  recaps?: SeasonRecap[];
  /** 6.0: living-league state, owned by gmLiving. */
  living?: import("./gmLiving").LivingState;
  /** 8.0: the business side of your club, and whose it is. Opened the first time it is read. */
  club?: import("./gmOwner").Club;
  clubTeam?: number;
  /** 8.0: this summer's position battles. */
  camp?: import("./gmCamp").CampState;
  updatedAt: number;
  /** 7.0: optional. Missing on old saves and treated as the Pro defaults. */
  rules?: GameRules;
  /** Who does each job: you, you with a plan from the staff, or the computer. Missing means every job is yours. */
  auto?: import("./gmAuto").AutoState;
  /** Present once God Mode has been enabled on this career. Optional for old saves. */
  god?: import("./gmGod").GodState;
}
