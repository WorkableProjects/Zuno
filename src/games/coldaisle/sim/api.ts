/**
 * The only door between the page and the simulation: the page sends Actions and receives Views, Pulses and
 * SimEvents. It never computes a rule. Wall-clock time enters only as an action argument.
 * The engine mutates the GameState it is given; views and events are fresh plain objects (they cross a worker).
 */
import type {
  BlueprintId, BootCode, BranchId, CableRoute, CableRunId, CampusId, CodexId, ContractState, CoolingKind, CrateState, DataKind, DataSource,
  DatasetState, EraId, FeatFlag, FeatureId, ForecastState, GameState, HardwareId, IncidentState, LimitId, MarketState, MissableId,
  MissableState, ModelState, NodeId, NoteId, OfflineReport, PartId, PartItem, PlotId, PowerKind, Precision, ResearchId,
  ResetLayer, SaveSettings, ScaleId, ServerState, SkillId, SkillLevel, SlotKind, StepId, StoryChoiceId, TileFace, TrainingJob, TuningAxis,
} from "../types";

export type BuyAmount = 1 | 10 | 100 | "max";

export type Action =
  // market
  | { type: "acceptContract"; uid: number }
  | { type: "dropContract"; uid: number }
  // design, data
  | { type: "designModel"; pM: number; skills: SkillId[]; name?: string }
  | { type: "gatherData"; kind: DataKind; source: DataSource; amountTB: number }
  | { type: "cleanData"; uid: number; quality: number }
  | { type: "deleteData"; uid: number }
  // buy
  | { type: "buyPart"; partId: PartId }
  | { type: "inspectUsed"; uid: number }
  | { type: "reportFake"; uid: number }
  | { type: "buyUsed"; uid: number }
  | { type: "unlockPart"; uid: number }
  | { type: "scrapPart"; uid: number }
  /** deliver: it comes in a crate and works once that is unpacked. Without it, it stands on the floor at once. */
  | { type: "buyHardware"; hardwareId: HardwareId; amount: BuyAmount; deliver?: boolean }
  | { type: "unpack"; uid: number }
  // assemble
  | { type: "newServer" }
  | { type: "selectServer"; uid: number | null }
  | { type: "fitPart"; serverUid: number; partUid: number; index?: number }
  | { type: "removePart"; serverUid: number; slot: SlotKind; index?: number }
  /** quality 0..1, measured by the page's paste gesture. */
  | { type: "paste"; serverUid: number; quality: number }
  | { type: "cable"; serverUid: number; run: CableRunId; plugged: boolean; route: CableRoute }
  | { type: "closeCase"; serverUid: number; closed: boolean }
  | { type: "power"; serverUid: number; on: boolean }
  | { type: "installSystem"; serverUid: number }
  | { type: "overclock"; serverUid: number; clock: number }
  | { type: "removeMalware"; serverUid: number }
  // blueprints, racks
  | { type: "saveBlueprint"; serverUid: number; name: string }
  | { type: "deleteBlueprint"; id: BlueprintId }
  | { type: "stamp"; id: BlueprintId; amount: BuyAmount }
  | { type: "upgradeFleet"; id: BlueprintId; partUid: number }
  | { type: "linkFibre"; campus: CampusId; racks: number }
  | { type: "arrangeRack"; campus: CampusId; row: number; cell: number; filled: boolean }
  | { type: "setLamp"; campus: CampusId; index: number; lamp: "off" | "dot" | "dash" }
  // space, power, cooling
  | { type: "buyPlot"; plotId: PlotId }
  | { type: "openCampus"; campusId: CampusId }
  | { type: "buildPower"; kind: PowerKind; amount: BuyAmount; deliver?: boolean }
  | { type: "buildCooling"; kind: CoolingKind; campus: CampusId; amount: BuyAmount; deliver?: boolean }
  // train, evaluate, tune, compress, serve
  | { type: "startTraining"; datasetUids: number[]; computeShare: number }
  | { type: "setComputeShare"; share: number }
  | { type: "checkpoint" }
  | { type: "recoverTraining" }
  | { type: "stopTraining" }
  | { type: "benchmark" }
  | { type: "tune"; axis: TuningAxis; value: number }
  | { type: "safetyTest" }
  | { type: "quantize"; precision: Precision }
  | { type: "distill"; pM: number }
  | { type: "deploy" }
  | { type: "setPrice"; price: number }
  /** Serve one prompt by hand. */
  | { type: "serve" }
  /** The letter-odds prediction of the first era. */
  | { type: "predict" }
  | { type: "flagAnswer"; uid: number }
  // run operations
  | { type: "fixIncident"; uid: number }
  | { type: "surgeServe" }
  | { type: "forecast"; uid: number; option: number }
  | { type: "useFeedback" }
  // reinvest
  | { type: "research"; id: ResearchId }
  | { type: "buyNode"; id: NodeId }
  | { type: "respec" }
  | { type: "reset"; layer: ResetLayer }
  | { type: "automate"; step: StepId; on: boolean }
  | { type: "choose"; choice: StoryChoiceId; option: string }
  // the model, the room, secrets
  | { type: "talk"; text: string; localHour: number }
  | { type: "readFirstWords" }
  | { type: "watchModel"; watching: boolean }
  | { type: "watchDenoise"; seed: number; steps: number; complete: boolean }
  | { type: "keepImage"; seed: number; steps: number }
  | { type: "visit"; hardwareId: HardwareId }
  /** Something clicked in the room. */
  | { type: "secret"; secret: "window" | "cat" | "duck" | "basement" | "hauntedRack" | "rivalCampus" | "oldLaptop" }
  | { type: "thermostat"; code: string }
  | { type: "decodeSignal"; answer: string }
  | { type: "findNote"; id: NoteId }
  | { type: "readCodex"; id: CodexId }
  // save and clock
  | { type: "settings"; settings: Partial<SaveSettings> }
  | { type: "trophiesKnown"; ids: string[] }
  | { type: "wake"; offlineSeconds: number; localHour: number }
  // 0.2 room layout & shipping
  | { type: "moveRoomObject"; id: string; x: number; z: number; yaw?: number }
  | { type: "queueShipping"; tier: "ground" | "express" | "freight_liftgate"; sku: string; qty: number; weightKg: number; boxType: "small" | "medium" | "large" | "pallet"; fragile?: boolean; isPreBuilt?: boolean }
  // 0.2 God mode (QA & bug-hunting progression accelerator)
  | { type: "godGrantMoney"; amount: number }
  | { type: "godGrantResearch"; amount: number }
  | { type: "godSetEra"; era: EraId }
  | { type: "godAdvanceTime"; seconds: number }
  | { type: "godUnpackAll" }
  | { type: "godCompleteTraining" }
  | { type: "godFillBench" }
  | { type: "godRepairAll" }
  | { type: "godSetSpeed"; speed: 1 | 5 | 25 | 100 };

export type ActionType = Action["type"];

/** Why an action did nothing. The words shown for each live in the UI. */
export type ReasonCode =
  | "unknown" | "money" | "research" | "space" | "power" | "memory" | "storage" | "data" | "intelligence" | "compute"
  | "locked" | "era" | "needsFirst" | "owned" | "full" | "empty" | "noSlot" | "socket" | "memoryGen" | "form"
  | "caseClosed" | "caseOpen" | "notBooted" | "unstable" | "busy" | "notNow" | "invalid";

export type ActionResult = { ok: true } | { ok: false; reason: ReasonCode };

export type SimEvent =
  | { type: "partFitted"; serverUid: number; slot: SlotKind; index: number }
  | { type: "partRemoved"; serverUid: number; slot: SlotKind; index: number }
  | { type: "refused"; reason: ReasonCode }
  | { type: "boot"; serverUid: number; code: BootCode }
  | { type: "throttle"; serverUid: number | null; on: boolean }
  | { type: "burned"; serverUid: number | null; partId: PartId }
  | { type: "bought"; what: "part" | "hardware" | "server" | "power" | "cooling" | "node" | "research"; id: string; count: number }
  | { type: "unpacked"; what: CrateState["what"]; id: string; count: number }
  | { type: "token"; count: number }
  | { type: "predicted"; letter: string }
  | { type: "plot"; plotId: PlotId }
  | { type: "campus"; campusId: CampusId }
  | { type: "era"; era: EraId }
  | { type: "feature"; feature: FeatureId }
  | { type: "trainingDone"; ii: number }
  | { type: "trainingCrashed" }
  | { type: "benchmark"; ii: number; rank: number }
  | { type: "skill"; skill: SkillId; level: SkillLevel }
  | { type: "blackout"; on: boolean; onBackup: boolean }
  | { type: "incident"; uid: number; fixed: boolean }
  | { type: "surge"; phase: "start" | "won" | "over" }
  | { type: "forecast"; won: boolean }
  | { type: "contract"; uid: number; status: ContractState["status"] }
  | { type: "answer"; uid: number; text: string }
  | { type: "reply"; text: string }
  /** A counter or flag that trophies read has moved. */
  | { type: "fact"; flag: FeatFlag | null }
  | { type: "missable"; id: MissableId; state: MissableState }
  | { type: "offline"; report: OfflineReport }
  | { type: "reset"; layer: ResetLayer; gained: number };

/** Sent ten times a second: only what visibly moves. */
export interface Pulse {
  tick: number;
  money: number;
  cashPerS: number;
  tokens: number;
  tokensPerS: number;
  queue: number;
  day: number;
  training: { progress: number; loss: number } | null;
  /** Data moving on each link, 0..1: the light in the cables. */
  flow: { bench: number; fleet: number; fibre: number; model: number };
  /** Hottest °C on the bench and share of cooling in use. */
  benchC: number;
  heatShare: number;
  surge: { leftS: number; queued: number; dropped: number } | null;
}

export interface LimitView {
  id: LimitId;
  used: number;
  cap: number;
  /** used / cap. */
  share: number;
}
export interface Priced {
  cost: number;
  affordable: boolean;
}
export interface HardwareView {
  id: HardwareId;
  owned: number;
  unlocked: boolean;
  /** For each buy amount: how many it buys and what they cost. */
  buy: Record<`${BuyAmount}`, Priced & { count: number }>;
  outputPerS: number;
  /** Units to the next doubling, null past the last. */
  toNextDouble: number | null;
}
export interface PartView extends Priced {
  partId: PartId;
  unlocked: boolean;
  held: number;
  /** Fits the server on the bench. */
  fits: boolean;
}
export interface BenchView {
  server: ServerState;
  computeTF: number;
  memoryGB: number;
  storageTB: number;
  bandwidth: number;
  drawW: number;
  supplyW: number;
  heatW: number;
  coolingW: number;
  fanLoad: number;
  /** Highest stable clock. */
  maxClock: number;
  /** Everything that would stop a boot now; empty when it would post. */
  problems: BootCode[];
  /** Inventory part uids that go in a free slot here. */
  fitting: number[];
}
export interface ModelView {
  model: ModelState;
  ii: number;
  iiParts: { size: number; quality: number; progress: number; research: number };
  /** Memory the model needs to hold and to train, and what is linked. */
  holdGB: number;
  trainGB: number;
  haveGB: number;
  tokensPerS: number;
  costPerToken: number;
  nextSkills: { skill: SkillId; level: SkillLevel; ready: boolean; missing: LimitId[] }[];
}
export interface ContractView extends ContractState {
  client: string;
  text: string;
  /** served / requests. */
  progress: number;
  dueInS: number | null;
  qualified: boolean;
}
/**
 * One tile the player can see. Tiles that are neither for sale nor next to a tile for sale or a group are left out.
 * An unknown tile carries its place only, never its name or terms.
 */
export type NodeView =
  | (TileFace & { state: "owned" })
  | (TileFace & Priced & { state: "forSale" })
  /** A bought group tile; badge counts the tiles inside that can be bought now. */
  | (TileFace & { state: "group"; badge: number })
  | (Pick<TileFace, "id" | "map" | "q" | "r"> & { state: "unknown" });
export interface LayoutView {
  scale: ScaleId;
  /** Every scale reached, for zooming back. */
  scales: ScaleId[];
  plots: (Priced & { id: PlotId; campus: CampusId; x: number; z: number; space: number; owned: boolean; open: boolean })[];
  hardware: { id: HardwareId; count: number; busy: number; heat: number }[];
  fleet: { blueprintId: BlueprintId; count: number }[];
  campuses: { id: CampusId; containedAisles: number; coolantLoops: number; fibreRacks: number; floor: number[]; lamps: ("off" | "dot" | "dash")[] }[];
  power: Partial<Record<PowerKind, number>>;
  cooling: Partial<Record<CoolingKind, number>>;
  /** Clickable secrets present now. */
  secrets: { notes: NoteId[]; cat: boolean; hauntedRack: boolean; rivalCampus: boolean };
}

/** Sent when something changed, at most four times a second: everything else the UI and 3D show. */
export interface View {
  era: EraId;
  money: number;
  researchPoints: number;
  playedS: number;
  rates: { cashPerS: number; tokensPerS: number; computeTF: number; drawW: number; supplyW: number; pue: number; utilisation: number };
  limits: Record<LimitId, LimitView>;
  tightest: LimitId;
  steps: Record<StepId, { open: boolean; automation: { unlocked: boolean; on: boolean } }>;
  bench: BenchView | null;
  servers: { uid: number; name: string; powered: boolean; throttled: boolean }[];
  inventory: PartItem[];
  parts: PartView[];
  usedMarket: (Priced & { item: PartItem; inspected: boolean })[];
  hardware: HardwareView[];
  /** Waiting to be unpacked, oldest first. */
  crates: CrateState[];
  blueprints: { id: BlueprintId; name: string; count: number; unitCost: number; buildable: number }[];
  datasets: DatasetState[];
  model: ModelView;
  training: (TrainingJob & { progress: number; leftS: number }) | null;
  market: Omit<MarketState, "offers" | "active"> & { offers: ContractView[]; active: ContractView[]; trust: number; uptime: number };
  incidents: (IncidentState & { leftS: number })[];
  forecast: ForecastState | null;
  research: { done: ResearchId[]; open: (Priced & { id: ResearchId })[] };
  /** "owned of total unlocked". */
  tree: { nodes: NodeView[]; owned: number; total: number; branchesDone: BranchId[]; respecReady: boolean };
  features: FeatureId[];
  resets: Record<ResetLayer, { open: boolean; gain: number; banked: number; count: number }>;
  choices: StoryChoiceId[];
  notes: NoteId[];
  codex: CodexId[];
  firstWords: string | null;
  layout: LayoutView;
  offline: OfflineReport | null;
  settings: SaveSettings;
  /** 0.2+: active God mode speed multiplier & usage flag. */
  godMode?: { used: boolean; speed: 1 | 5 | 25 | 100 };
  /** 0.2+: queued physical shipments awaiting arrival. */
  shippingQueueCount?: number;
  /** 0.2+: count of movable objects in roomLayout. */
  roomObjectCount?: number;
}

export interface NewGameOptions {
  /** Another slot has finished the game. */
  finishedBefore?: boolean;
  trophies?: string[];
}

export type CreateState = (seed: number, options?: NewGameOptions) => GameState;
/** Advances one tick of 0.1 s. */
export type StepFn = (state: GameState) => SimEvent[];
export type ActFn = (state: GameState, action: Action) => { result: ActionResult; events: SimEvent[] };
export type ViewFn = (state: GameState) => View;
export type PulseFn = (state: GameState) => Pulse;
/** Pays for time away, up to the cap. */
export type OfflineFn = (state: GameState, seconds: number) => OfflineReport;

export interface SimListener {
  pulse?(pulse: Pulse): void;
  view?(view: View): void;
  events?(events: SimEvent[]): void;
}

/** The page's handle on the sim, whether it runs in a worker or in the page. */
export interface SimClient {
  send(action: Action): Promise<ActionResult>;
  /** Returns the way to stop listening. A new listener gets the latest view at once. */
  subscribe(listener: SimListener): () => void;
  load(state: GameState): Promise<void>;
  /** A copy of the state for saving. */
  snapshot(): Promise<GameState>;
  stop(): void;
}
