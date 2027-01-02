/**
 * Fixture View and Pulse snapshots for T04 (before the live sim worker arrives).
 * Also powers src/games/coldaisle/dev/index.html with era and scale query flags.
 */
import type { Pulse, View } from "../sim/api";
import type { EraId, LimitId, ScaleId, SkillId, SkillLevel, StepId } from "../types";

const LIMIT_IDS: readonly LimitId[] = [
  "intelligence", "compute", "memory", "storage", "bandwidth", "data", "power", "cooling", "space", "trust",
];
const STEP_IDS: readonly StepId[] = [
  "market", "design", "gather", "clean", "buy", "assemble", "rack", "power",
  "train", "evaluate", "tune", "compress", "serve", "operate", "reinvest",
];
const SKILL_IDS: readonly SkillId[] = [
  "chat", "translation", "voice", "code", "math", "computerUse", "files", "vision", "audio",
  "imageGen", "video", "music", "reasoning", "webSearch", "memory", "science",
  "tools", "agents", "robotics", "worldModels", "safety", "speed",
];

export const LIMIT_META: Record<LimitId, { label: string; unit: string; temp?: boolean }> = {
  intelligence: { label: "Intelligence", unit: "II" },
  compute: { label: "Compute", unit: "TF" },
  memory: { label: "Memory", unit: "GB" },
  storage: { label: "Storage", unit: "TB" },
  bandwidth: { label: "Bandwidth", unit: "GB/s" },
  data: { label: "Data", unit: "TB" },
  power: { label: "Power", unit: "W" },
  cooling: { label: "Cooling", unit: "W", temp: true },
  space: { label: "Space", unit: "slots" },
  trust: { label: "Trust", unit: "%" },
};

export interface FixturePartCard {
  id: string;
  name: string;
  brand: string;
  slot: string;
  stat: string;
  cost: number;
  note: string;
}

export const FIXTURE_TRAY_ITEMS: readonly FixturePartCard[] = [
  { id: "chassis-bench", name: "Bench Tower", brand: "Halcyon Sheet", slot: "Chassis", stat: "2 bays · 95 W airflow", cost: 45, note: "Enamel shell with brass thumbscrews." },
  { id: "cpu-kestrel", name: "Kestrel-4", brand: "Northbridge", slot: "Processor", stat: "0.4 TF · 65 W", cost: 110, note: "Steady clock under stock air." },
  { id: "cooler-fin", name: "FinBlock 92", brand: "Draftworks", slot: "Cooler", stat: "120 W cooling", cost: 32, note: "Stamped copper baseplate." },
  { id: "mem-16", name: "16 GB Stick", brand: "Parity Lab", slot: "Memory", stat: "16 GB · Gen 1", cost: 58, note: "Matched timing pair." },
  { id: "psu-350", name: "Supply 350", brand: "Busbar Co.", slot: "PSU", stat: "350 W · 82%", cost: 64, note: "Braided harness, clean rail." },
];

export function createFixtureView(opts: { era?: EraId; scale?: ScaleId; money?: number; ownedPlots?: string[] } = {}): View {
  const era = opts.era ?? 1;
  const scale = opts.scale ?? "bench";
  const mult = Math.pow(3.2, era - 1);
  const ownedSet = new Set(opts.ownedPlots ?? ["desk-0"]);

  const skills = Object.fromEntries(SKILL_IDS.map((s) => [s, (s === "chat" ? 1 : 0) as SkillLevel])) as Record<SkillId, SkillLevel>;
  const steps = Object.fromEntries(
    STEP_IDS.map((s) => [s, { open: era >= 2 || ["buy", "assemble", "power", "serve"].includes(s), automation: { unlocked: era >= 3, on: false } }]),
  ) as View["steps"];

  const limits: View["limits"] = {
    intelligence: { id: "intelligence", used: +(1.2 * mult).toFixed(1), cap: +(2.0 * mult).toFixed(1), share: 0.6 },
    compute: { id: "compute", used: +(0.34 * mult).toFixed(2), cap: +(0.5 * mult).toFixed(2), share: 0.68 },
    memory: { id: "memory", used: 12 * era, cap: 16 * era, share: 0.75 },
    storage: { id: "storage", used: 0.4 * era, cap: 1.0 * era, share: 0.4 },
    bandwidth: { id: "bandwidth", used: 14 * era, cap: 24 * era, share: 0.58 },
    data: { id: "data", used: 0.18 * era, cap: 0.5 * era, share: 0.36 },
    power: { id: "power", used: 225 * era, cap: 350 * era, share: 0.64 },
    cooling: { id: "cooling", used: 262 * era, cap: 310 * era, share: 0.845 },
    space: { id: "space", used: 1 + Math.max(0, ownedSet.size - 1), cap: 3 + ownedSet.size, share: 0.42 },
    trust: { id: "trust", used: 72, cap: 100, share: 0.72 },
  };

  let tightest: LimitId = "cooling";
  let highest = -1;
  for (const id of LIMIT_IDS) {
    if (id === "trust") continue;
    if (limits[id].share > highest) {
      highest = limits[id].share;
      tightest = id;
    }
  }

  return {
    era,
    money: opts.money ?? Math.round(420 * mult),
    researchPoints: 4 * era,
    playedS: 128 * era,
    rates: {
      cashPerS: +(4.8 * mult).toFixed(1),
      tokensPerS: +(14.2 * mult).toFixed(1),
      computeTF: +(0.4 * mult).toFixed(2),
      drawW: 225 * era,
      supplyW: 350 * era,
      pue: 1.24,
      utilisation: 0.74,
    },
    limits,
    tightest,
    steps,
    bench: {
      server: {
        uid: 1,
        name: "Rig 01",
        slots: {
          chassis: { uid: 1, partId: "chassis-bench", wear: 0.08, used: false, locked: false, fake: false, ransomware: false, burned: false },
          board: { uid: 2, partId: "board-b1", wear: 0.05, used: false, locked: false, fake: false, ransomware: false, burned: false },
          processor: { uid: 3, partId: "cpu-kestrel", wear: 0.07, used: false, locked: false, fake: false, ransomware: false, burned: false },
          cooler: { uid: 4, partId: "cooler-fin", wear: 0.06, used: false, locked: false, fake: false, ransomware: false, burned: false },
          psu: { uid: 5, partId: "psu-350", wear: 0.04, used: false, locked: false, fake: false, ransomware: false, burned: false },
          network: null,
          cable: { uid: 6, partId: "cable-std", wear: 0.03, used: false, locked: false, fake: false, ransomware: false, burned: false },
          memory: [{ uid: 7, partId: "mem-16", wear: 0.05, used: false, locked: false, fake: false, ransomware: false, burned: false }],
          accelerator: [],
          drive: [{ uid: 8, partId: "drive-1t", wear: 0.05, used: false, locked: false, fake: false, ransomware: false, burned: false }],
        },
        cables: {
          boardPower: { plugged: true, route: "tidy" },
          cpuPower: { plugged: true, route: "tidy" },
          acceleratorPower: { plugged: false, route: "loose" },
          drivePower: { plugged: true, route: "tidy" },
          driveData: { plugged: true, route: "tidy" },
          frontPanel: { plugged: true, route: "tidy" },
          network: { plugged: true, route: "tidy" },
        },
        paste: 0.92,
        closed: true,
        systemInstalled: true,
        powered: true,
        lastBoot: "ok",
        bootAttempts: 1,
        restarts: 1,
        overclock: 1.0,
        topClockS: 0,
        temperature: 68,
        throttled: false,
        uptimeS: 128,
      },
      computeTF: +(0.4 * mult).toFixed(2),
      memoryGB: 16 * era,
      storageTB: 1 * era,
      bandwidth: 24 * era,
      drawW: 225 * era,
      supplyW: 350 * era,
      heatW: 262 * era,
      coolingW: 310 * era,
      fanLoad: 0.845,
      maxClock: 1.18,
      problems: [],
      fitting: [],
    },
    servers: [{ uid: 1, name: "Rig 01", powered: true, throttled: false }],
    inventory: [],
    parts: FIXTURE_TRAY_ITEMS.map((p) => ({ partId: p.id, cost: p.cost, affordable: (opts.money ?? 420) >= p.cost, unlocked: true, held: 1, fits: true })),
    usedMarket: [],
    hardware: [],
    crates: [],
    blueprints: [],
    datasets: [],
    model: {
      model: {
        name: era === 1 ? "Bench-1" : `Aisle-${era}`,
        family: 1,
        version: era,
        pM: 12 * era,
        precision: 16,
        dataQuality: 0.68,
        progress: 0.62,
        researchII: 0.2 * era,
        skills,
        targetSkills: ["chat"],
        tuning: { helpfulness: 0.7, honesty: 0.65, caution: 0.5, warmth: 0.6 },
        contextTokens: 512 * era,
        personality: "plain",
        firstWords: "Hello from the spare room.",
        deployed: true,
        safetyTested: true,
      },
      ii: +(1.2 * mult).toFixed(1),
      iiParts: { size: 0.5, quality: 0.68, progress: 0.62, research: 0.2 },
      holdGB: 4 * era,
      trainGB: 12 * era,
      haveGB: 16 * era,
      tokensPerS: +(14.2 * mult).toFixed(1),
      costPerToken: 0.0004,
      nextSkills: [],
    },
    training: {
      pM: 12 * era,
      datasetUids: [1],
      computeShare: 0.65,
      elapsedS: 48,
      doneTF: 16,
      needTF: 26,
      loss: [3.2, 2.9, 2.65, 2.42, 2.25, 2.11],
      bestStopS: 60,
      checkpointS: 30,
      crashed: false,
      progress: 0.62,
      leftS: 28,
    },
    market: {
      price: 0.02,
      demand: 1.4,
      queue: 2,
      rivalII: 1.8 * mult,
      answer: null,
      offers: [],
      active: [],
      trust: 72,
      uptime: 0.992,
    },
    incidents: [],
    forecast: null,
    research: { done: [], open: [] },
    tree: { nodes: [], owned: 1, total: 193, branchesDone: [], respecReady: false },
    features: [],
    resets: {
      release: { open: false, gain: 0, banked: 0, count: 0 },
      relaunch: { open: false, gain: 0, banked: 0, count: 0 },
      paradigm: { open: false, gain: 0, banked: 0, count: 0 },
    },
    choices: [],
    notes: [],
    codex: [],
    firstWords: "Hello from the spare room.",
    layout: {
      scale,
      scales: ["bench", "rack", "aisle", "hall", "building", "campus", "region", "world", "orbit", "moon", "sunRing"],
      plots: [
        { id: "plot-east", campus: "spare-room", x: 1, z: 0, space: 4, cost: 180, affordable: true, owned: ownedSet.has("plot-east"), open: true },
        { id: "plot-south", campus: "spare-room", x: 0, z: 1, space: 4, cost: 240, affordable: true, owned: ownedSet.has("plot-south"), open: true },
        { id: "plot-se", campus: "spare-room", x: 1, z: 1, space: 6, cost: 360, affordable: false, owned: ownedSet.has("plot-se"), open: false },
      ],
      hardware: era >= 2 ? [{ id: "hw-rack-1", count: Math.min(8, era * 2), busy: 1, heat: 0.52 }] : [],
      fleet: [],
      campuses: [{ id: "spare-room", containedAisles: 0, coolantLoops: 0, fibreRacks: 0, floor: [1], lamps: ["dot"] }],
      power: { circuit: 1 },
      cooling: { fan: 1 },
      secrets: { notes: ["first-checklist"], cat: false, hauntedRack: false, rivalCampus: false },
    },
    offline: null,
    settings: { notation: "short", confirmResets: true },
  };
}

export function createFixturePulse(view: View): Pulse {
  return {
    tick: Math.floor(view.playedS * 10),
    money: view.money,
    cashPerS: view.rates.cashPerS,
    tokens: view.playedS * view.rates.tokensPerS,
    tokensPerS: view.rates.tokensPerS,
    queue: view.market.queue,
    day: 0.38,
    training: view.training ? { progress: view.training.progress, loss: view.training.loss.at(-1) ?? 2.1 } : null,
    flow: { bench: 0.72, fleet: view.layout.hardware.length ? 0.55 : 0, fibre: 0, model: 0.78 },
    benchC: view.bench?.server.temperature ?? 62,
    heatShare: view.limits.cooling.share,
    surge: null,
  };
}
