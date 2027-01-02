/**
 * Cold Aisle's data shapes: id unions, table rows and the save. Types only, no runtime code.
 * Units everywhere: money in dollars, power and heat in W, memory in GB, storage and data in TB,
 * bandwidth in GB/s, compute in TF (invented TFLOPs), model size in pM (millions of parameters), time in seconds.
 * Table rows are readonly. GameState is plain JSON that the engine mutates in place.
 */
import type { RngState } from "./sim/math";
import type { EnginesState, GodModeState, RoomLayoutState } from "./sim/schema";

// ───────────────────────── Ids ─────────────────────────

export type EraId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type LimitId = "intelligence" | "compute" | "memory" | "storage" | "bandwidth" | "data" | "power" | "cooling" | "space" | "trust";
export type ScaleId = "bench" | "rack" | "aisle" | "hall" | "building" | "campus" | "region" | "world" | "orbit" | "moon" | "sunRing";
export type SlotKind = "chassis" | "board" | "processor" | "cooler" | "memory" | "accelerator" | "drive" | "psu" | "network" | "cable";
/** The design's table names 22 skills. */
export type SkillId =
  | "chat" | "translation" | "voice"
  | "code" | "math" | "computerUse"
  | "files" | "vision" | "audio"
  | "imageGen" | "video" | "music"
  | "reasoning" | "webSearch" | "memory" | "science"
  | "tools" | "agents" | "robotics" | "worldModels"
  | "safety" | "speed";
export type SkillLevel = 0 | 1 | 2 | 3 | 4 | 5;
export type BranchId = "silicon" | "model" | "thermals" | "grid" | "business" | "automation";
export type ResetLayer = "release" | "relaunch" | "paradigm";
/** The 15 steps of the core loop, in order. "reinvest" is never automated. */
export type StepId =
  | "market" | "design" | "gather" | "clean" | "buy" | "assemble" | "rack" | "power"
  | "train" | "evaluate" | "tune" | "compress" | "serve" | "operate" | "reinvest";
export type Metal = "bronze" | "silver" | "gold" | "platinum";
/**
 * Features a group tile of the skill tree opens. data/ gives each group tile one and need not use them all;
 * a feature with a tile is locked until that tile is bought.
 */
export type FeatureId =
  | "overclocking" | "usedMarket" | "customChips" | "clusterNetwork"
  | "compression" | "imageGeneration" | "speechAndAudio" | "videoGeneration" | "reasoning" | "webSearch" | "robotics" | "worldModels"
  | "containment" | "liquidLoops" | "immersion" | "heatReuse"
  | "solarFields" | "batteryBackup" | "reactors" | "orbitLaunch"
  | "enterprise" | "forecasting" | "campuses"
  | "blueprints" | "autoBuyers" | "autoTraining" | "agents" | "offlineOps";
export type TileKind = "start" | "upgrade" | "group" | "keystone";
export type ContinentId = "northAmerica" | "southAmerica" | "europe" | "africa" | "asia" | "oceania" | "antarctica";
export type BodyId = "earth" | "orbit" | "moon" | "sun";

/** Row ids are plain strings owned by data/; the aliases say which table is meant. */
export type PartId = string;
export type HardwareId = string;
export type PlotId = string;
export type CampusId = string;
export type NodeId = string;
export type ResearchId = string;
export type IncidentId = string;
export type CodexId = string;
export type NoteId = string;
export type ContractTemplateId = string;
export type BlueprintId = string;

export type SocketId = "s1" | "s2" | "s3" | "s4" | "s5" | "s6" | "s7" | "s8";
export type MemoryGen = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type FormFactor = "tower" | "openBench" | "u1" | "u4" | "blade" | "liquidSled" | "immersionTank" | "orbitalModule";
export type CableRunId = "boardPower" | "cpuPower" | "acceleratorPower" | "drivePower" | "driveData" | "frontPanel" | "network";
export type PartTier = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type DataKind =
  | "text" | "code" | "math" | "translation" | "documents" | "image" | "audio" | "speech" | "video" | "music"
  | "web" | "science" | "actions" | "sensor" | "safety" | "feedback" | "manual";
export type DataSource = "crawl" | "license" | "buy" | "make" | "users";
export type StoryChoiceId = "loan" | "buyout" | "baseload" | "customerFile";
/** The 16 trophies with one chance per save. */
export type MissableId =
  | "speedrun" | "firstWords" | "dayOneBeliever" | "noBurnouts" | "firstTry" | "bootstrapped" | "honestMachine" | "byHand"
  | "theOriginal" | "theOffer" | "foundingData" | "blackoutHero" | "oneShotLaunch" | "secretKeeper" | "deadlineLegend" | "greenFromDayOne";
export type MissableState = "open" | "won" | "lost";

// ───────────────────────── Effects ─────────────────────────

/** Every number that the tree, research, keystones and eras may change. The engine applies them in one place. */
export type StatId =
  | "compute" | "trainSpeed" | "serveSpeed" | "clock" | "memory" | "storage" | "bandwidth" | "space"
  | "power" | "powerSupply" | "heat" | "cooling"
  | "dataRate" | "dataQuality" | "modelSize" | "iiBonus" | "contextLength" | "safety"
  | "tokenPrice" | "tokenCost" | "demand" | "queueSize" | "contractPay" | "trust" | "uptime" | "incidentRate"
  | "buildCost" | "hardwareCost" | "hardwareOutput" | "researchRate" | "offlineHours" | "autoSpeed" | "weightsGain";

/** "add" sums into the base first, then every "mul" multiplies it. */
export interface Effect {
  readonly stat: StatId;
  readonly op: "add" | "mul";
  readonly value: number;
}

// ───────────────────────── Table rows ─────────────────────────

interface PartBase {
  readonly id: PartId;
  readonly name: string;
  /** Invented brand. */
  readonly brand: string;
  readonly flavour: string;
  readonly tier: PartTier;
  readonly era: EraId;
  readonly price: number;
}
export interface ChassisPart extends PartBase {
  readonly slot: "chassis";
  readonly form: FormFactor;
  /** Most accelerators and drives that physically fit. */
  readonly acceleratorBays: number;
  readonly driveBays: number;
  /** Heat the case itself lets out, in W. */
  readonly airflow: number;
}
export interface BoardPart extends PartBase {
  readonly slot: "board";
  readonly socket: SocketId;
  readonly memoryGen: MemoryGen;
  readonly memorySlots: number;
  readonly acceleratorSlots: number;
  readonly driveSlots: number;
  readonly watts: number;
}
export interface ProcessorPart extends PartBase {
  readonly slot: "processor";
  readonly socket: SocketId;
  readonly watts: number;
  readonly compute: number;
  /** How fast it feeds the accelerators, GB/s. */
  readonly bandwidth: number;
  /** Clock multiplier above which it is not stable; 1 is stock. */
  readonly maxClock: number;
}
export interface CoolerPart extends PartBase {
  readonly slot: "cooler";
  /** Heat it removes at full fan, W. Fan load is heat divided by this. */
  readonly coolingW: number;
  readonly watts: number;
  readonly maxClock: number;
  readonly liquid: boolean;
}
export interface MemoryPart extends PartBase {
  readonly slot: "memory";
  readonly memoryGen: MemoryGen;
  readonly memoryGB: number;
  readonly bandwidth: number;
  readonly watts: number;
}
export interface AcceleratorPart extends PartBase {
  readonly slot: "accelerator";
  readonly compute: number;
  readonly memoryGB: number;
  readonly watts: number;
  readonly maxClock: number;
}
export interface DrivePart extends PartBase {
  readonly slot: "drive";
  readonly storageTB: number;
  /** Read speed; limits training. */
  readonly bandwidth: number;
  readonly watts: number;
}
export interface PsuPart extends PartBase {
  readonly slot: "psu";
  readonly capacityW: number;
  /** Share of wall power that reaches the parts, 0..1. */
  readonly rating: number;
}
export interface NetworkPart extends PartBase {
  readonly slot: "network";
  readonly bandwidth: number;
  readonly watts: number;
}
export interface CablePart extends PartBase {
  readonly slot: "cable";
  /** Most the runs carry, GB/s. */
  readonly bandwidth: number;
}
export type PartDef =
  | ChassisPart | BoardPart | ProcessorPart | CoolerPart | MemoryPart
  | AcceleratorPart | DrivePart | PsuPart | NetworkPart | CablePart;

/** One of the 40 things bought in bulk, four per era. */
export interface HardwareDef {
  readonly id: HardwareId;
  readonly name: string;
  readonly flavour: string;
  readonly era: EraId;
  /** 1..40, the order they unlock in. */
  readonly rank: number;
  readonly baseCost: number;
  /** Per unit. */
  readonly compute: number;
  readonly watts: number;
  readonly memoryGB: number;
  readonly storageTB: number;
  readonly bandwidth: number;
  /** Floor spaces one unit takes. */
  readonly space: number;
}

export interface EraDef {
  readonly id: EraId;
  readonly name: string;
  /** Model size and II that open the era. */
  readonly pM: number;
  readonly ii: number;
  readonly aiIdea: string;
  readonly mechanic: string;
  readonly unlocksSteps: readonly StepId[];
  /** Steps that can be automated from this era on. */
  readonly automatesSteps: readonly StepId[];
  readonly scale: ScaleId;
  readonly effects: readonly Effect[];
}

export interface SkillNeed {
  readonly ii: number;
  readonly dataKind: DataKind;
  readonly dataTB: number;
  /** TF-seconds of training. */
  readonly compute: number;
  /** A part that must be fitted somewhere. */
  readonly partId?: PartId;
}
export interface SkillDef {
  readonly id: SkillId;
  readonly name: string;
  readonly group: "talk" | "build" | "takeIn" | "make" | "think" | "act" | "care";
  readonly era: EraId;
  /** Index 0 is level I. */
  readonly levels: readonly [SkillNeed, SkillNeed, SkillNeed, SkillNeed, SkillNeed];
}

export interface SkillRequirement {
  readonly skill: SkillId;
  readonly level: SkillLevel;
}
/** A recipe for contracts; the market rolls numbers within these ranges. */
export interface ContractTemplate {
  readonly id: ContractTemplateId;
  readonly client: string;
  readonly text: string;
  readonly era: EraId;
  readonly enterprise: boolean;
  readonly skills: readonly SkillRequirement[];
  readonly ii: readonly [number, number];
  /** Requests to serve. */
  readonly requests: readonly [number, number];
  readonly pay: readonly [number, number];
  readonly deadlineS: readonly [number, number];
  readonly trust: number;
}
/** A hand-written contract with fixed numbers (first customer, story). */
export interface ContractDef {
  readonly id: ContractTemplateId;
  readonly client: string;
  readonly text: string;
  readonly era: EraId;
  readonly enterprise: boolean;
  readonly skills: readonly SkillRequirement[];
  readonly ii: number;
  readonly requests: number;
  readonly pay: number;
  readonly deadlineS: number | null;
  readonly trust: number;
}

/** A tile's place and face. */
export interface TileFace {
  readonly id: NodeId;
  /** "main", or the id of the group tile whose inner map this is on. */
  readonly map: "main" | NodeId;
  /** Axial hex coordinates, flat-top. Neighbors on the same map are the links. */
  readonly q: number;
  readonly r: number;
  readonly kind: TileKind;
  readonly branch: BranchId | "core";
  readonly name: string;
  readonly text: string;
  /** Key of a drawing the UI owns. */
  readonly icon: string;
  /** Upgrades I, II, III... share a chain; step counts from 1. */
  readonly chain?: string;
  readonly step?: number;
}
export interface TreeNodeDef extends TileFace {
  /** Not for sale before this era. */
  readonly era: EraId;
  /** Research points. */
  readonly cost: number;
  readonly effects: readonly Effect[];
  /** Group tiles only. */
  readonly feature?: FeatureId;
  /** Keystones only: the real price, also listed as effects. */
  readonly downside?: { readonly text: string; readonly effects: readonly Effect[] };
}

export interface PlotDef {
  readonly id: PlotId;
  readonly campus: CampusId;
  readonly price: number;
  /** Grid cell on the campus map. */
  readonly x: number;
  readonly z: number;
  readonly space: number;
  readonly needs: PlotId | null;
}
export interface CampusDef {
  readonly id: CampusId;
  readonly name: string;
  readonly body: BodyId;
  readonly continent: ContinentId | null;
  readonly era: EraId;
  readonly price: number;
}
export interface ResearchDef {
  readonly id: ResearchId;
  readonly name: string;
  readonly text: string;
  readonly era: EraId;
  readonly cost: number;
  readonly needs: readonly ResearchId[];
  readonly effects: readonly Effect[];
  /** Marks research the rules ask about. */
  readonly tag?: "batching" | "attention" | "oneStep" | "quantize" | "distill" | "moe";
}
export interface IncidentDef {
  readonly id: IncidentId;
  readonly name: string;
  readonly text: string;
  readonly era: EraId;
  readonly limit: LimitId;
  readonly kind: "hardware" | "power" | "cooling" | "network" | "security" | "model" | "training";
  /** Seconds before it does its damage unfixed. */
  readonly graceS: number;
  readonly weight: number;
}
export interface CodexDef {
  readonly id: CodexId;
  readonly title: string;
  readonly body: string;
  readonly era: EraId;
}
export interface NoteDef {
  readonly id: NoteId;
  readonly text: string;
  readonly scale: ScaleId;
}
export interface StoryChoiceDef {
  readonly id: StoryChoiceId;
  readonly title: string;
  readonly text: string;
  readonly era: EraId;
  readonly options: readonly { readonly id: string; readonly label: string; readonly text: string; readonly money: number; readonly effects: readonly Effect[] }[];
}

// ───────────────────────── State ─────────────────────────

/** One physical part the player holds. */
export interface PartItem {
  uid: number;
  partId: PartId;
  /** 0 new .. 1 dead. */
  wear: number;
  used: boolean;
  locked: boolean;
  fake: boolean;
  ransomware: boolean;
  burned: boolean;
}

export type CableRoute = "loose" | "tidy" | "crossed";
export interface CableRun {
  plugged: boolean;
  route: CableRoute;
}

export type BootCode =
  | "ok" | "noChassis" | "noBoard" | "noProcessor" | "socketMismatch" | "noCooler" | "noMemory" | "memoryMismatch"
  | "noDrive" | "noPsu" | "psuTooSmall" | "missingCable" | "caseOpen" | "noSystem" | "lockedPart" | "deadPart" | "ransomware";

export interface ServerSlots {
  chassis: PartItem | null;
  board: PartItem | null;
  processor: PartItem | null;
  cooler: PartItem | null;
  psu: PartItem | null;
  network: PartItem | null;
  cable: PartItem | null;
  /** One entry per physical slot, null when empty. */
  memory: (PartItem | null)[];
  accelerator: (PartItem | null)[];
  drive: (PartItem | null)[];
}

/** A server built by hand. */
export interface ServerState {
  uid: number;
  name: string;
  slots: ServerSlots;
  cables: Record<CableRunId, CableRun>;
  /** 0..1, null before paste is applied. */
  paste: number | null;
  closed: boolean;
  systemInstalled: boolean;
  powered: boolean;
  lastBoot: BootCode | null;
  bootAttempts: number;
  restarts: number;
  /** Clock multiplier; 1 is stock. */
  overclock: number;
  /** Seconds held at the highest stable overclock. */
  topClockS: number;
  /** °C. */
  temperature: number;
  throttled: boolean;
  uptimeS: number;
}

export interface BlueprintState {
  id: BlueprintId;
  name: string;
  chassis: PartId;
  board: PartId;
  processor: PartId;
  cooler: PartId;
  psu: PartId;
  network: PartId | null;
  cable: PartId;
  memory: PartId[];
  accelerator: PartId[];
  drive: PartId[];
  overclock: number;
  /** Servers ever stamped from it. */
  built: number;
}
export interface FleetGroup {
  blueprintId: BlueprintId;
  count: number;
}

export interface CampusState {
  id: CampusId;
  containedAisles: number;
  coolantLoops: number;
  fibreRacks: number;
  /** Arranged racks: one bit mask per floor row (up to 30 cells a row). */
  floor: number[];
  /** Status lamps the player set, one per rack of the lamp row. */
  lamps: ("off" | "dot" | "dash")[];
}

export type PowerKind = "circuit" | "substation" | "solar" | "wind" | "battery" | "fossil" | "reactor" | "orbital";
export type CoolingKind = "fan" | "containment" | "coolantLoop" | "immersion" | "radiator" | "heatReuse";
export interface PowerState {
  sources: Partial<Record<PowerKind, number>>;
  /** Battery charge, joules. */
  storedJ: number;
  /** Seconds left of a grid outage, 0 when the grid is up. */
  outageS: number;
}
/** PUE = (IT power + cooling and losses) / IT power. */
export interface CoolingState {
  units: Partial<Record<CoolingKind, number>>;
  /** Room temperature, °C. */
  roomC: number;
}

export interface DatasetState {
  uid: number;
  kind: DataKind;
  source: DataSource;
  amountTB: number;
  /** Share that is clean, 0..1. */
  quality: number;
  licensed: boolean;
  /** Made from what users sent. */
  fromUsers: boolean;
  /** Still being gathered or cleaned. */
  job: { kind: "gather" | "clean"; leftS: number; totalS: number } | null;
  /** Cleaned, merged or deleted from: false while as first gathered. */
  touched: boolean;
}

export type Precision = 16 | 8 | 4 | 2;
export type TuningAxis = "helpfulness" | "honesty" | "caution" | "warmth";
export interface ModelState {
  name: string;
  /** Counts up with each paradigm or renamed line. */
  family: number;
  version: number;
  /** The model that is there and may be selling. */
  pM: number;
  /** The size on the drawing board, when it is another one. It takes over when its training is done. */
  designPM?: number;
  precision: Precision;
  /** Parts of II: II = size x quality x progress + research. */
  dataQuality: number;
  /** Training progress, 0..1. */
  progress: number;
  researchII: number;
  skills: Record<SkillId, SkillLevel>;
  /** Skills picked at design time for the next run. */
  targetSkills: SkillId[];
  /** Each 0..1. */
  tuning: Record<TuningAxis, number>;
  contextTokens: number;
  personality: string;
  firstWords: string | null;
  deployed: boolean;
  safetyTested: boolean;
}

export interface TrainingJob {
  pM: number;
  datasetUids: number[];
  /** Share of compute given to training, 0..1. */
  computeShare: number;
  elapsedS: number;
  doneTF: number;
  needTF: number;
  /** Sampled loss curve, oldest first, at most 120 points. */
  loss: number[];
  /** Elapsed time at which stopping gives the best model. */
  bestStopS: number;
  checkpointS: number | null;
  crashed: boolean;
}

export interface ContractState {
  uid: number;
  templateId: ContractTemplateId;
  enterprise: boolean;
  ii: number;
  skills: SkillRequirement[];
  requests: number;
  served: number;
  pay: number;
  /** Game time it must be done by, null without a deadline. */
  dueS: number | null;
  status: "offered" | "active" | "done" | "failed";
}

export interface MarketState {
  /** Dollars per 1,000 tokens the player asks. */
  price: number;
  /** Requests per second wanted and waiting. */
  demand: number;
  queue: number;
  offers: ContractState[];
  active: ContractState[];
  /** Best II on the public leaderboard. */
  rivalII: number;
  /** An answer on screen that the player may flag as wrong. */
  answer: { uid: number; wrong: boolean; leftS: number } | null;
}

export interface TrustState {
  /** 0..100. */
  score: number;
  /** Share of time serving, 0..1, over the last hour. */
  uptime: number;
}

export interface IncidentState {
  uid: number;
  id: IncidentId;
  serverUid: number | null;
  campus: CampusId | null;
  ageS: number;
}
export interface SurgeState {
  leftS: number;
  queued: number;
  dropped: number;
}
export interface ForecastState {
  uid: number;
  options: string[];
  chosen: number | null;
  resolvesS: number;
}

export interface AutomationState {
  unlocked: boolean;
  on: boolean;
}

export interface ResetState {
  weights: number;
  patents: number;
  insights: number;
  releases: number;
  relaunches: number;
  paradigms: number;
  /** Model families released. */
  families: number;
}

export interface LifetimeCounters {
  tokens: number;
  money: number;
  requestsServed: number;
  requestsRejected: number;
  dataTB: number;
  contractsDone: number;
}

/** Things that happened, counted for ever in this save. */
export type FeatCounter =
  | "predictions" | "throttles" | "breakerTrips" | "apiCustomers" | "trainingRuns" | "serversAssembled" | "firstTryBoots"
  | "missingPartBoots" | "wrongSocketTries" | "perfectPastes" | "partsBurned" | "stableOverclocks" | "blueprintsSaved"
  | "usedBought" | "fakesSpotted" | "oversizeStarts" | "leaderboardTops" | "runsRecovered" | "outagesSurvivedOnBackup"
  | "nodesBought" | "keystonesBought" | "respecs" | "autoBuyersHired" | "offlineCollects" | "fullCapCollects"
  | "perfectSurges" | "incidentsFixedByHand" | "forecastsWon" | "wrongAnswersCaught" | "enterpriseSigned"
  | "politeWords" | "ransomwareRestores" | "fullDenoises" | "solarFields" | "reactors" | "dayCycles";

/** High-water marks that survive resets. */
export type FeatBest =
  | "era" | "hardwareRank" | "oneHardwareOwned" | "serversAtOnce" | "rackRow" | "fibreRacks" | "coolantLoops" | "highUtilS"
  | "fiveNinesS" | "plots" | "campuses" | "continents" | "contextTokens" | "denoiseSteps" | "branchesDone"
  | "weightsBanked" | "serverRestarts" | "topClockS" | "builtFromBlueprint" | "pM" | "ii" | "trainingRunS" | "agentsOnOneJob";

export type FeatFlag =
  // loop and model
  | "batching" | "attention" | "oneStep" | "shippedBigram" | "shippedChat" | "sixFingers" | "fiveFingers" | "losslessHalving"
  | "smallButMighty" | "allSkillsThree" | "unfilteredRun" | "cleanRun" | "licensedRun" | "overfit" | "earlyStop" | "manualRun"
  // machines and sites
  | "containedAisle" | "silentBuild" | "cleanCables" | "crossedCables" | "flagship" | "fullEightCard" | "liquidSled"
  | "immersionTank" | "offGrid" | "hallAutomated" | "allNodes" | "moonHall" | "sunRing" | "lastHardware"
  // secrets
  | "window" | "cat" | "cheatCode" | "threeAm" | "duck" | "basement" | "laptopInOrbit" | "rememberFirstWords" | "whoAreYou"
  | "blueScreen" | "fortyTwo" | "idleWatch" | "hauntedRack" | "orbitSignal" | "rivalCampus" | "pixelPicture" | "morseRack";

export interface FeatState {
  count: Record<FeatCounter, number>;
  best: Record<FeatBest, number>;
  /** Lowest PUE a hall has run at, null before the first hall. */
  bestPue: number | null;
  /** Unbroken seconds running now; the best of each is in `best`. */
  streakS: { highUtil: number; fiveNines: number };
  /** Highest level each skill ever had. */
  bestSkill: Record<SkillId, SkillLevel>;
  flags: Partial<Record<FeatFlag, true>>;
  missables: Record<MissableId, MissableState>;
  /** Play time in seconds when each era was first reached. */
  eraAtS: Partial<Record<EraId, number>>;
  partsOwned: PartId[];
  /** Hardware kinds the camera has flown over. */
  visited: HardwareId[];
  /** Distinct generated images kept. */
  gallery: { seed: number; steps: number }[];
}

export interface OfflineReport {
  seconds: number;
  /** Seconds paid, after the cap. */
  paidS: number;
  money: number;
  tokens: number;
  trainingS: number;
}

export interface SaveSettings {
  notation: "short" | "scientific";
  confirmResets: boolean;
  /** Next step of the tutorial; missing (older saves) or past the last one means it is over. */
  tutorial?: number;
}

/** Something that was delivered and still has to be unpacked by hand. It does nothing until then. */
export interface CrateState {
  uid: number;
  what: "hardware" | "power" | "cooling";
  /** A HardwareId, PowerKind or CoolingKind. */
  id: string;
  count: number;
}

export interface GameState {
  version: 1;
  seed: number;
  rng: RngState;
  clock: {
    tick: number;
    playedS: number;
    /** Game time of day, 0..1, and days passed. */
    day: number;
    days: number;
  };
  era: EraId;
  money: number;
  researchPoints: number;
  lifetime: LifetimeCounters;
  nextUid: number;

  /** Parts in the drawer, not fitted. */
  inventory: PartItem[];
  /** Used-market listings. */
  usedMarket: { item: PartItem; price: number; inspected: boolean }[];
  servers: ServerState[];
  /** Server on the bench. */
  benchUid: number | null;
  blueprints: BlueprintState[];
  fleet: FleetGroup[];
  /** Bulk hardware owned in this run. */
  hardware: Partial<Record<HardwareId, number>>;
  /** Delivered, not unpacked. Missing in older saves. */
  crates?: CrateState[];

  plots: PlotId[];
  campuses: CampusState[];
  power: PowerState;
  cooling: CoolingState;

  datasets: DatasetState[];
  model: ModelState;
  training: TrainingJob | null;
  market: MarketState;
  trust: TrustState;
  incidents: IncidentState[];
  surge: SurgeState | null;
  /** Seconds until the next surge may come. */
  surgeInS: number;
  forecast: ForecastState | null;

  automation: Record<StepId, AutomationState>;
  /** Bought tiles. */
  tree: { owned: NodeId[]; respecReady: boolean };
  /** Opened by group tiles; kept through a respec. */
  features: FeatureId[];
  research: ResearchId[];
  resets: ResetState;
  story: {
    /** Chosen option id per choice. */
    choices: Partial<Record<StoryChoiceId, string>>;
    loanOwed: number;
    /** The first paying customer's contract uid, and whether they left. */
    firstCustomer: { uid: number; lost: boolean } | null;
    finished: boolean;
  };
  secrets: {
    notes: NoteId[];
    codex: CodexId[];
    /** Seconds the player has watched the idle model without a break. */
    watchingS: number | null;
  };
  feats: FeatState;
  /** Told to this save from outside it. */
  carried: { finishedBefore: boolean; trophies: string[] };
  offline: { last: OfflineReport | null };
  settings: SaveSettings;
  /** Cold Aisle 0.2+: movable room furniture & physics boxes. Missing in 0.1 saves. */
  roomLayout?: RoomLayoutState;
  /** Cold Aisle 0.2+: modular 24-engine envelope, shipping queue, command log, 2.0 expansion hook. Missing in 0.1 saves. */
  engines?: EnginesState;
  /** Cold Aisle 0.2+: QA / God mode speed and usage flag. Missing in 0.1 saves. */
  godMode?: GodModeState;
}
