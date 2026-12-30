/**
 * Three save slots in IndexedDB with a localStorage fallback, plus export/import as a .zuno.json file.
 * Follows Tidewater/Kithward guarantees: a write is reported only once storage confirms it,
 * the newest readable copy wins on load, corrupt slots are kept and reported (never wiped silently),
 * and untrusted JSON is migrated with defaults for every missing field.
 *
 * Save format history:
 *   v1: initial Cold Aisle release (T04).
 */
import { CURRENT_SCHEMA_VERSION } from "../../../game-files/schema/common";
import { COLDAISLE_SAVE_VERSION, COLDAISLE_TYPE, checkColdAisleSave } from "../../../game-files/schema/coldaisle";
import { validateGameFileText } from "../../../game-files/schema/validateGameFile";
import { LIMIT } from "../sim/math";
import { act, createState } from "../sim";
import { createDefaultEnginesState, createDefaultRoomLayout, type GodSpeed } from "../sim/schema";
import { PARTS } from "../data";
import type { PartDef, SlotKind,
  EraId,
  FeatBest,
  FeatCounter,
  GameState,
  MissableId,
  SkillId,
  StepId,
} from "../types";

const DB = "zuno-coldaisle";
const STORE = "saves";
const LS_PREFIX = "zuno.coldaisle.slot";
export const SLOTS = [1, 2, 3] as const;

export const STEP_IDS: readonly StepId[] = [
  "market", "design", "gather", "clean", "buy", "assemble", "rack", "power",
  "train", "evaluate", "tune", "compress", "serve", "operate", "reinvest",
];
export const SKILL_IDS: readonly SkillId[] = [
  "chat", "translation", "voice", "code", "math", "computerUse", "files", "vision", "audio",
  "imageGen", "video", "music", "reasoning", "webSearch", "memory", "science",
  "tools", "agents", "robotics", "worldModels", "safety", "speed",
];
export const FEAT_COUNTERS: readonly FeatCounter[] = [
  "predictions", "throttles", "breakerTrips", "apiCustomers", "trainingRuns", "serversAssembled", "firstTryBoots",
  "missingPartBoots", "wrongSocketTries", "perfectPastes", "partsBurned", "stableOverclocks", "blueprintsSaved",
  "usedBought", "fakesSpotted", "oversizeStarts", "leaderboardTops", "runsRecovered", "outagesSurvivedOnBackup",
  "nodesBought", "keystonesBought", "respecs", "autoBuyersHired", "offlineCollects", "fullCapCollects",
  "perfectSurges", "incidentsFixedByHand", "forecastsWon", "wrongAnswersCaught", "enterpriseSigned",
  "politeWords", "ransomwareRestores", "fullDenoises", "solarFields", "reactors", "dayCycles",
];
export const FEAT_BESTS: readonly FeatBest[] = [
  "era", "hardwareRank", "oneHardwareOwned", "serversAtOnce", "rackRow", "fibreRacks", "coolantLoops", "highUtilS",
  "fiveNinesS", "plots", "campuses", "continents", "contextTokens", "denoiseSteps", "branchesDone",
  "weightsBanked", "serverRestarts", "topClockS", "builtFromBlueprint", "pM", "ii", "trainingRunS", "agentsOnOneJob",
];
export const MISSABLE_IDS: readonly MissableId[] = [
  "speedrun", "firstWords", "dayOneBeliever", "noBurnouts", "firstTry", "bootstrapped", "honestMachine", "byHand",
  "theOriginal", "theOffer", "foundingData", "blackoutHero", "oneShotLaunch", "secretKeeper", "deadlineLegend", "greenFromDayOne",
];

/** Envelope persisted in browser storage alongside the GameState. */
export interface StoredSave {
  saveVersion: number;
  slot: number;
  updatedAt: number;
  label: string;
  state: GameState;
}

export interface SlotInfo {
  slot: number;
  label: string;
  era: EraId;
  money: number;
  playedS: number;
  modelName: string;
  servers: number;
  updatedAt: number;
  corrupt?: string;
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const num = (x: unknown, d: number, lo = 0, hi = LIMIT): number =>
  typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d;

function isQuota(e: unknown): boolean {
  const x = e as { name?: string; code?: number } | null;
  return !!x && (x.name === "QuotaExceededError" || x.name === "NS_ERROR_DOM_QUOTA_REACHED" || x.code === 22 || x.code === 1014);
}

/** New-save defaults come from the simulation so counters and starting state stay honest. */
export function defaultGameState(seed = 104729, modelName = "Bench-1"): GameState {
  const state = createState(seed);
  state.model.name = modelName;
  return state;
}

/** A new room: an old computer waits on the bench with everything in it but its memory stick, which lies beside it. */
export function newGameState(seed = 104729, modelName = "Bench-1"): GameState {
  const state = defaultGameState(seed, modelName);
  const cheapest = (slot: SlotKind, ok: (p: PartDef) => boolean = () => true) => PARTS.filter((p) => p.era === 1 && p.slot === slot && ok(p)).sort((a, b) => a.price - b.price)[0];
  const board = cheapest("board");
  const gives = (def: PartDef) => {
    const uid = state.nextUid++;
    state.inventory.push({ uid, partId: def.id, wear: 0, used: true, locked: false, fake: false, ransomware: false, burned: false });
    return uid;
  };
  act(state, { type: "newServer" });
  const uid = state.benchUid!;
  const parts = [cheapest("chassis"), board, cheapest("processor", (p) => p.slot === "processor" && board.slot === "board" && p.socket === board.socket), cheapest("cooler"), cheapest("drive"), cheapest("psu"), cheapest("cable")];
  for (const def of parts) act(state, { type: "fitPart", serverUid: uid, partUid: gives(def) });
  act(state, { type: "paste", serverUid: uid, quality: 0.6 });
  const server = state.servers.find((s) => s.uid === uid)!;
  server.name = "Old computer";
  for (const run of ["boardPower", "cpuPower", "drivePower", "driveData", "frontPanel"] as const) act(state, { type: "cable", serverUid: uid, run, plugged: true, route: "tidy" });
  server.systemInstalled = true;
  gives(cheapest("memory", (p) => p.slot === "memory" && board.slot === "board" && p.memoryGen === board.memoryGen));
  // Nothing of this was done by the player.
  state.feats = createState(seed).feats;
  state.settings.tutorial = 0;
  return state;
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<{ ok: boolean; value: T | null; quota: boolean }> {
  const db = await openDb();
  if (!db) return { ok: false, value: null, quota: false };
  return new Promise((resolve) => {
    let value: T | null = null;
    try {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      req.onsuccess = () => (value = (req.result as T) ?? null);
      tx.oncomplete = () => {
        db.close();
        resolve({ ok: true, value, quota: false });
      };
      const fail = () => {
        const quota = isQuota(tx.error) || isQuota(req.error);
        try {
          db.close();
        } catch {
          /* ignore */
        }
        resolve({ ok: false, value: null, quota });
      };
      tx.onerror = fail;
      tx.onabort = fail;
    } catch (e) {
      resolve({ ok: false, value: null, quota: isQuota(e) });
    }
  });
}

// ---------------------------------------------------------------------------
// Migration

export type MigrateResult = { ok: true; record: StoredSave; notes: string[] } | { ok: false; error: string };

/**
 * Upgrades an untrusted save object (either a raw GameState or a StoredSave envelope)
 * to the current shape, filling defaults for every missing field. Never throws.
 */
export function migrateSave(raw: unknown, slot?: number): MigrateResult {
  try {
    return migrateInner(raw, slot);
  } catch {
    return { ok: false, error: "The save could not be read." };
  }
}

function migrateInner(raw: unknown, slot?: number): MigrateResult {
  if (!isObj(raw)) return { ok: false, error: "The saved room must be an object." };
  const isEnvelope = isObj(raw.state);
  const stateRaw = isEnvelope ? raw.state : raw;
  const why = checkColdAisleSave(stateRaw);
  if (why) return { ok: false, error: why };

  const notes: string[] = [];
  const src = JSON.parse(JSON.stringify(stateRaw)) as Record<string, unknown>;
  const seed = Math.floor(num(src.seed, 104729, 0, 0xffffffff)) >>> 0;
  const base = defaultGameState(seed);

  const fromVersion = isEnvelope ? num(raw.saveVersion, 1, 1) : num(src.saveVersion, 1, 1);
  if (fromVersion < COLDAISLE_SAVE_VERSION) notes.push(`Upgraded from save format ${fromVersion} to ${COLDAISLE_SAVE_VERSION}.`);

  const merged: GameState = {
    ...base,
    ...src,
    version: 1,
    seed,
    rng: isObj(src.rng) && typeof src.rng.a === "number" ? { a: src.rng.a >>> 0 } : base.rng,
    era: Math.floor(num(src.era, 1, 1, 10)) as EraId,
    money: num(src.money, base.money, 0, LIMIT),
    researchPoints: num(src.researchPoints, 0, 0, LIMIT),
    nextUid: Math.max(1, Math.floor(num(src.nextUid, 1, 1))),
    clock: {
      tick: Math.floor(num((src.clock as Record<string, unknown> | undefined)?.tick, 0, 0)),
      playedS: num((src.clock as Record<string, unknown> | undefined)?.playedS, 0, 0),
      day: num((src.clock as Record<string, unknown> | undefined)?.day, base.clock.day, 0, 1),
      days: Math.floor(num((src.clock as Record<string, unknown> | undefined)?.days, 0, 0)),
    },
    lifetime: {
      ...base.lifetime,
      ...(isObj(src.lifetime) ? (src.lifetime as Partial<GameState["lifetime"]>) : {}),
    },
    inventory: Array.isArray(src.inventory) ? (src.inventory as GameState["inventory"]) : [],
    usedMarket: Array.isArray(src.usedMarket) ? (src.usedMarket as GameState["usedMarket"]) : [],
    servers: Array.isArray(src.servers) ? (src.servers as GameState["servers"]) : [],
    benchUid: typeof src.benchUid === "number" ? src.benchUid : null,
    blueprints: Array.isArray(src.blueprints) ? (src.blueprints as GameState["blueprints"]) : [],
    fleet: Array.isArray(src.fleet) ? (src.fleet as GameState["fleet"]) : [],
    hardware: isObj(src.hardware) ? (src.hardware as GameState["hardware"]) : {},
    crates: Array.isArray(src.crates) ? (src.crates as GameState["crates"]) : undefined,
    plots: Array.isArray(src.plots) ? src.plots.filter((p): p is string => typeof p === "string") : [...base.plots],
    campuses: Array.isArray(src.campuses) && src.campuses.length ? (src.campuses as GameState["campuses"]) : base.campuses,
    power: {
      sources: isObj((src.power as Record<string, unknown> | undefined)?.sources)
        ? ((src.power as Record<string, unknown>).sources as GameState["power"]["sources"])
        : { ...base.power.sources },
      storedJ: num((src.power as Record<string, unknown> | undefined)?.storedJ, 0, 0, LIMIT),
      outageS: num((src.power as Record<string, unknown> | undefined)?.outageS, 0, 0),
    },
    cooling: {
      units: isObj((src.cooling as Record<string, unknown> | undefined)?.units)
        ? ((src.cooling as Record<string, unknown>).units as GameState["cooling"]["units"])
        : { ...base.cooling.units },
      roomC: num((src.cooling as Record<string, unknown> | undefined)?.roomC, 22, -40, 120),
    },
    datasets: Array.isArray(src.datasets) ? (src.datasets as GameState["datasets"]) : [],
    model: {
      ...base.model,
      ...(isObj(src.model) ? (src.model as Partial<GameState["model"]>) : {}),
      skills: {
        ...base.model.skills,
        ...(isObj((src.model as Record<string, unknown> | undefined)?.skills)
          ? ((src.model as Record<string, unknown>).skills as Partial<GameState["model"]["skills"]>)
          : {}),
      },
      tuning: {
        ...base.model.tuning,
        ...(isObj((src.model as Record<string, unknown> | undefined)?.tuning)
          ? ((src.model as Record<string, unknown>).tuning as Partial<GameState["model"]["tuning"]>)
          : {}),
      },
      targetSkills: Array.isArray((src.model as Record<string, unknown> | undefined)?.targetSkills)
        ? ((src.model as Record<string, unknown>).targetSkills as SkillId[])
        : [...base.model.targetSkills],
    },
    training: isObj(src.training) ? (src.training as unknown as GameState["training"]) : null,
    market: {
      ...base.market,
      ...(isObj(src.market) ? (src.market as Partial<GameState["market"]>) : {}),
      offers: Array.isArray((src.market as Record<string, unknown> | undefined)?.offers)
        ? ((src.market as Record<string, unknown>).offers as GameState["market"]["offers"])
        : [],
      active: Array.isArray((src.market as Record<string, unknown> | undefined)?.active)
        ? ((src.market as Record<string, unknown>).active as GameState["market"]["active"])
        : [],
    },
    trust: {
      score: num((src.trust as Record<string, unknown> | undefined)?.score, base.trust.score, 0, 100),
      uptime: num((src.trust as Record<string, unknown> | undefined)?.uptime, base.trust.uptime, 0, 1),
    },
    incidents: Array.isArray(src.incidents) ? (src.incidents as GameState["incidents"]) : [],
    surge: isObj(src.surge) ? (src.surge as unknown as GameState["surge"]) : null,
    surgeInS: num(src.surgeInS, base.surgeInS, 0),
    forecast: isObj(src.forecast) ? (src.forecast as unknown as GameState["forecast"]) : null,
    automation: {
      ...base.automation,
      ...(isObj(src.automation) ? (src.automation as Partial<GameState["automation"]>) : {}),
    },
    tree: {
      owned: Array.isArray((src.tree as Record<string, unknown> | undefined)?.owned)
        ? ((src.tree as Record<string, unknown>).owned as string[])
        : [...base.tree.owned],
      respecReady: (src.tree as Record<string, unknown> | undefined)?.respecReady === true,
    },
    features: Array.isArray(src.features) ? (src.features as GameState["features"]) : [],
    research: Array.isArray(src.research) ? (src.research as GameState["research"]) : [],
    resets: {
      ...base.resets,
      ...(isObj(src.resets) ? (src.resets as Partial<GameState["resets"]>) : {}),
    },
    story: {
      ...base.story,
      ...(isObj(src.story) ? (src.story as Partial<GameState["story"]>) : {}),
      choices: isObj((src.story as Record<string, unknown> | undefined)?.choices)
        ? ((src.story as Record<string, unknown>).choices as GameState["story"]["choices"])
        : {},
    },
    secrets: {
      ...base.secrets,
      ...(isObj(src.secrets) ? (src.secrets as Partial<GameState["secrets"]>) : {}),
      notes: Array.isArray((src.secrets as Record<string, unknown> | undefined)?.notes)
        ? ((src.secrets as Record<string, unknown>).notes as string[])
        : [],
      codex: Array.isArray((src.secrets as Record<string, unknown> | undefined)?.codex)
        ? ((src.secrets as Record<string, unknown>).codex as string[])
        : [],
    },
    feats: {
      ...base.feats,
      ...(isObj(src.feats) ? (src.feats as Partial<GameState["feats"]>) : {}),
      count: {
        ...base.feats.count,
        ...(isObj((src.feats as Record<string, unknown> | undefined)?.count)
          ? ((src.feats as Record<string, unknown>).count as Partial<GameState["feats"]["count"]>)
          : {}),
      },
      best: {
        ...base.feats.best,
        ...(isObj((src.feats as Record<string, unknown> | undefined)?.best)
          ? ((src.feats as Record<string, unknown>).best as Partial<GameState["feats"]["best"]>)
          : {}),
      },
      streakS: {
        ...base.feats.streakS,
        ...(isObj((src.feats as Record<string, unknown> | undefined)?.streakS)
          ? ((src.feats as Record<string, unknown>).streakS as Partial<GameState["feats"]["streakS"]>)
          : {}),
      },
      bestSkill: {
        ...base.feats.bestSkill,
        ...(isObj((src.feats as Record<string, unknown> | undefined)?.bestSkill)
          ? ((src.feats as Record<string, unknown>).bestSkill as Partial<GameState["feats"]["bestSkill"]>)
          : {}),
      },
      missables: {
        ...base.feats.missables,
        ...(isObj((src.feats as Record<string, unknown> | undefined)?.missables)
          ? ((src.feats as Record<string, unknown>).missables as Partial<GameState["feats"]["missables"]>)
          : {}),
      },
      flags: isObj((src.feats as Record<string, unknown> | undefined)?.flags)
        ? ((src.feats as Record<string, unknown>).flags as GameState["feats"]["flags"])
        : {},
      eraAtS: isObj((src.feats as Record<string, unknown> | undefined)?.eraAtS)
        ? ((src.feats as Record<string, unknown>).eraAtS as GameState["feats"]["eraAtS"])
        : { 1: 0 },
      partsOwned: Array.isArray((src.feats as Record<string, unknown> | undefined)?.partsOwned)
        ? ((src.feats as Record<string, unknown>).partsOwned as string[])
        : [],
      visited: Array.isArray((src.feats as Record<string, unknown> | undefined)?.visited)
        ? ((src.feats as Record<string, unknown>).visited as string[])
        : [],
      gallery: Array.isArray((src.feats as Record<string, unknown> | undefined)?.gallery)
        ? ((src.feats as Record<string, unknown>).gallery as GameState["feats"]["gallery"])
        : [],
    },
    carried: {
      finishedBefore: (src.carried as Record<string, unknown> | undefined)?.finishedBefore === true,
      trophies: Array.isArray((src.carried as Record<string, unknown> | undefined)?.trophies)
        ? ((src.carried as Record<string, unknown>).trophies as string[])
        : [],
    },
    offline: {
      last: isObj((src.offline as Record<string, unknown> | undefined)?.last)
        ? ((src.offline as Record<string, unknown>).last as unknown as GameState["offline"]["last"])
        : null,
    },
    settings: {
      notation: (src.settings as Record<string, unknown> | undefined)?.notation === "scientific" ? "scientific" : "short",
      confirmResets: (src.settings as Record<string, unknown> | undefined)?.confirmResets !== false,
      ...(typeof (src.settings as Record<string, unknown> | undefined)?.tutorial === "number" &&
      Number.isFinite((src.settings as Record<string, unknown>).tutorial)
        ? { tutorial: Math.max(0, Math.floor((src.settings as Record<string, unknown>).tutorial as number)) }
        : {}),
    },
    roomLayout: isObj(src.roomLayout) && Array.isArray((src.roomLayout as Record<string, unknown>).objects)
      ? (src.roomLayout as unknown as GameState["roomLayout"])
      : createDefaultRoomLayout(false),
    engines: isObj(src.engines) && Array.isArray((src.engines as Record<string, unknown>).shippingQueue)
      ? {
          ...createDefaultEnginesState(),
          ...(src.engines as unknown as Partial<NonNullable<GameState["engines"]>>),
          shippingQueue: (src.engines as Record<string, unknown>).shippingQueue as NonNullable<GameState["engines"]>["shippingQueue"],
          commandLog: Array.isArray((src.engines as Record<string, unknown>).commandLog)
            ? ((src.engines as Record<string, unknown>).commandLog as NonNullable<GameState["engines"]>["commandLog"])
            : [],
        }
      : createDefaultEnginesState(),
    godMode: isObj(src.godMode)
      ? {
          used: (src.godMode as Record<string, unknown>).used === true,
          speed: ([1, 5, 25, 100].includes((src.godMode as Record<string, unknown>).speed as number)
            ? (src.godMode as Record<string, unknown>).speed
            : 1) as GodSpeed,
        }
      : { used: false, speed: 1 },
  };

  if (!Array.isArray(src.servers)) notes.push("Missing server list defaulted.");
  if (!isObj(src.feats)) notes.push("Missing feat counters defaulted.");
  if (!isObj(src.automation)) notes.push("Missing automation flags defaulted.");

  const chosenSlot = slot ?? Math.floor(num(isEnvelope ? raw.slot : 1, 1, 1, 3));
  const labelRaw = isEnvelope && typeof raw.label === "string" ? raw.label : merged.model.name || `Room ${chosenSlot}`;
  const record: StoredSave = {
    saveVersion: COLDAISLE_SAVE_VERSION,
    slot: chosenSlot,
    updatedAt: isEnvelope ? num(raw.updatedAt, 0, 0) : 0,
    label: labelRaw.trim().slice(0, 32) || `Room ${chosenSlot}`,
    state: merged,
  };
  return { ok: true, record, notes };
}

// ---------------------------------------------------------------------------
// Slots

const lsKey = (slot: number) => `${LS_PREFIX}${slot}`;

export async function writeSave(record: StoredSave): Promise<SaveResult> {
  if (!SLOTS.includes(record.slot as 1 | 2 | 3)) return { ok: false, error: "That save slot does not exist." };
  const prev = record.updatedAt;
  record.updatedAt = Date.now();
  record.saveVersion = COLDAISLE_SAVE_VERSION;
  let text: string;
  try {
    text = JSON.stringify(record);
  } catch {
    record.updatedAt = prev;
    return { ok: false, error: "The save could not be written." };
  }
  const w = await idb("readwrite", (st) => st.put(text, `slot${record.slot}`));
  if (w.ok) {
    try {
      localStorage.removeItem(lsKey(record.slot));
    } catch {
      /* ignore */
    }
    return { ok: true };
  }
  try {
    localStorage.setItem(lsKey(record.slot), text);
    await idb("readwrite", (st) => st.delete(`slot${record.slot}`));
    return { ok: true };
  } catch (e) {
    record.updatedAt = prev;
    return {
      ok: false,
      error: w.quota || isQuota(e)
        ? "Browser storage is full. Export your save to a file to keep it."
        : "Browser storage is blocked (private mode or site data off). Export your save to a file to keep it.",
    };
  }
}

async function readRaw(slot: number): Promise<string[]> {
  const out: string[] = [];
  const r = await idb<string>("readonly", (st) => st.get(`slot${slot}`));
  if (typeof r.value === "string" && r.value) out.push(r.value);
  try {
    const t = localStorage.getItem(lsKey(slot));
    if (t) out.push(t);
  } catch {
    /* ignore */
  }
  return out;
}

export type LoadResult =
  | { status: "ok"; record: StoredSave; notes: string[] }
  | { status: "empty" }
  | { status: "corrupt"; reason: string; raw: string };

export async function loadSave(slot: number): Promise<LoadResult> {
  const texts = await readRaw(slot);
  if (!texts.length) return { status: "empty" };
  let best: { record: StoredSave; notes: string[] } | null = null;
  let reason = "The save is damaged.";
  for (const t of texts) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(t);
    } catch {
      reason = "The save is not valid JSON (it may have been cut off while writing).";
      continue;
    }
    const m = migrateSave(parsed, slot);
    if (!m.ok) {
      reason = m.error;
      continue;
    }
    if (!best || m.record.updatedAt > best.record.updatedAt) best = { record: m.record, notes: m.notes };
  }
  return best ? { status: "ok", ...best } : { status: "corrupt", reason, raw: texts[0] };
}

export async function deleteSave(slot: number): Promise<void> {
  await idb("readwrite", (st) => st.delete(`slot${slot}`));
  try {
    localStorage.removeItem(lsKey(slot));
  } catch {
    /* ignore */
  }
}

export async function listSlots(): Promise<Array<SlotInfo | null>> {
  const out: Array<SlotInfo | null> = [];
  for (const slot of SLOTS) {
    const r = await loadSave(slot);
    if (r.status === "ok") out.push(slotInfo(r.record));
    else if (r.status === "corrupt") {
      out.push({
        slot,
        label: "Unreadable save",
        era: 1,
        money: 0,
        playedS: 0,
        modelName: "",
        servers: 0,
        updatedAt: 0,
        corrupt: r.reason,
      });
    } else out.push(null);
  }
  return out;
}

export function slotInfo(r: StoredSave): SlotInfo {
  return {
    slot: r.slot,
    label: r.label,
    era: r.state.era,
    money: r.state.money,
    playedS: r.state.clock.playedS,
    modelName: r.state.model.name,
    servers: r.state.servers.length,
    updatedAt: r.updatedAt,
  };
}

/** Raw text of a slot, kept so a corrupt save can be exported and never silently wiped. */
export async function rawSlotText(slot: number): Promise<string | null> {
  return (await readRaw(slot))[0] ?? null;
}

// ---------------------------------------------------------------------------
// Export and import

export function buildExportFile(r: StoredSave) {
  const copy = JSON.parse(JSON.stringify(r.state)) as GameState;
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: COLDAISLE_TYPE,
    metadata: {
      title: `${r.label} · Era ${copy.era}`,
      description: `${r.label} Cold Aisle save`,
      author: "Cold Aisle",
      coverImage: null,
    },
    appearance: { accentColor: "#2F7FD1", backgroundPreset: "horizon" },
    content: { save: copy },
    settings: {},
  };
}

export const exportText = (r: StoredSave): string => JSON.stringify(buildExportFile(r), null, 2);

export function exportFileName(r: StoredSave): string {
  const slug = r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "room";
  return `coldaisle-${slug}-era${r.state.era}.zuno.json`;
}

export type ImportResult = { ok: true; record: StoredSave; warnings: string[] } | { ok: false; errors: string[] };

export function importText(text: string): ImportResult {
  const v = validateGameFileText(text, COLDAISLE_TYPE);
  if (!v.ok) return { ok: false, errors: v.errors };
  const s = (v.file as { content: { save: unknown } }).content.save;
  if (!s) return { ok: false, errors: ["This file has no saved room in it."] };
  const m = migrateSave(s);
  if (!m.ok) return { ok: false, errors: [m.error] };
  return { ok: true, record: m.record, warnings: [...(v.warnings ?? []), ...m.notes] };
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
