/** What a server built from parts does: starving, clock, heat, throttling and burning. And how many of them work as one. */
import { clamp, powInt, sqrt } from "../sim/math";
import type {
  AcceleratorPart, BoardPart, CablePart, ChassisPart, CoolerPart, DrivePart, EraId, MemoryPart, NetworkPart, PartTier, ProcessorPart, PsuPart, SlotKind,
} from "../types";
import { round3 } from "./curves";
import { firstRank, rowCompute, rowCost } from "./eras";
import { HARDWARE_BUDGET } from "./hardware";

export interface ServerParts {
  readonly chassis: ChassisPart;
  readonly board: BoardPart;
  readonly processor: ProcessorPart;
  readonly cooler: CoolerPart;
  readonly psu: PsuPart;
  readonly cable: CablePart;
  readonly network: NetworkPart | null;
  readonly memory: readonly MemoryPart[];
  readonly accelerator: readonly AcceleratorPart[];
  readonly drive: readonly DrivePart[];
}

const root8 = (x: number): number => sqrt(sqrt(sqrt(x)));
/** GB/s that must reach accelerators of this compute. An eighth root: a tier up asks for two to five times more. */
export const feedNeed = (acceleratorTF: number): number => 4 * root8(acceleratorTF);
/** Shares of feedNeed that the other links must carry. */
export const LINK_SHARE = { processor: 1, memory: 1, cable: 1, network: 0.25, drive: 0.1 } as const;

export const ROOM_C = 22;
/** °C at which a server slows down, and at which parts may burn. */
export const THROTTLE_C = 85;
export const BURN_C = 100;
const RISE_C = 60;
/** Chance per second of burning a part, for each °C above BURN_C. */
export const BURN_PER_DEGREE_S = 0.0004;

/** Heat above the cooling is what counts: 82 °C when they are equal. */
export const temperature = (heatW: number, coolingW: number, roomC = ROOM_C): number => roomC + (RISE_C * heatW) / Math.max(1e-9, coolingW);
/** Share of the clock left at this temperature. */
export const throttleAt = (celsius: number): number => (celsius <= THROTTLE_C ? 1 : clamp(1 - (celsius - THROTTLE_C) / 50, 0.25, 1));
export const burnChance = (celsius: number, seconds: number): number => clamp((celsius - BURN_C) * BURN_PER_DEGREE_S * seconds, 0, 1);
/** Speed rises with the clock, power with its cube. */
export const clockHeat = (clock: number): number => powInt(clock, 3);
export const MAX_CLOCK = 1.5;

export interface ServerStats {
  /** For answers; one server alone. */
  readonly computeTF: number;
  /** For training, where drives have to keep up too. */
  readonly trainTF: number;
  /** Which link holds the accelerators back most, null when none does. */
  readonly starvedBy: keyof typeof LINK_SHARE | null;
  /** Share of the accelerators' speed that is used, 0..1. */
  readonly fed: number;
  readonly memoryGB: number;
  readonly storageTB: number;
  readonly bandwidth: number;
  readonly drawW: number;
  readonly wallW: number;
  readonly heatW: number;
  readonly coolingW: number;
  readonly celsius: number;
  readonly clockLimit: number;
}

/** paste 0..1: bad paste loses up to a quarter of the cooling. */
export function serverStats(p: ServerParts, clock = 1, paste = 1, roomC = ROOM_C): ServerStats {
  const c = clamp(clock, 0.5, MAX_CLOCK);
  let raw = 0;
  let memoryGB = 0;
  let watts = p.board.watts + p.cooler.watts + (p.network ? p.network.watts : 0);
  let hot = p.processor.watts;
  let clockLimit = Math.min(MAX_CLOCK, p.processor.maxClock, p.cooler.maxClock);
  for (const a of p.accelerator) {
    raw += a.compute;
    memoryGB += a.memoryGB;
    hot += a.watts;
    clockLimit = Math.min(clockLimit, a.maxClock);
  }
  let ramBandwidth = 0;
  for (const m of p.memory) {
    ramBandwidth += m.bandwidth;
    watts += m.watts;
  }
  let storageTB = 0;
  let read = 0;
  for (const d of p.drive) {
    storageTB += d.storageTB;
    read += d.bandwidth;
    watts += d.watts;
  }
  const drawW = watts + hot * clockHeat(c);
  const coolingW = p.cooler.coolingW * (0.75 + 0.25 * clamp(paste, 0, 1)) + p.chassis.airflow;
  const celsius = temperature(drawW, coolingW, roomC);
  const speed = c * throttleAt(celsius);
  const need = feedNeed(raw * speed);
  let fed = 1;
  let starvedBy: ServerStats["starvedBy"] = null;
  const links = { processor: p.processor.bandwidth, memory: ramBandwidth, cable: p.cable.bandwidth } as const;
  for (const id of ["processor", "memory", "cable"] as const) {
    const share = need > 0 ? links[id] / (need * LINK_SHARE[id]) : 1;
    if (share < fed) {
      fed = share;
      starvedBy = id;
    }
  }
  // A server without a network card works alone; with one, a slow card holds a shared model back.
  if (p.network && need > 0 && p.network.bandwidth / (need * LINK_SHARE.network) < fed) {
    fed = p.network.bandwidth / (need * LINK_SHARE.network);
    starvedBy = "network";
  }
  const drives = need > 0 ? Math.min(1, read / (need * LINK_SHARE.drive)) : 1;
  const own = p.processor.compute * speed;
  if (drives < fed) starvedBy = "drive";
  return {
    computeTF: own + raw * speed * fed,
    trainTF: own + raw * speed * Math.min(fed, drives),
    starvedBy,
    fed,
    memoryGB,
    storageTB,
    bandwidth: p.network ? p.network.bandwidth : 0,
    drawW,
    wallW: drawW / Math.max(0.1, p.psu.rating),
    heatW: drawW,
    coolingW,
    celsius,
    clockLimit,
  };
}

// ── Many servers as one ──

/**
 * Servers that share a model wait for each other. `count` of them do the work of count / (1 + count / together):
 * stamping goes on for ever at a flat price, but only `together` servers' worth of work can come out.
 */
export const effectiveServers = (count: number, together: number): number => (count <= 0 ? 0 : count / (1 + count / together));
/** `share`: network speed against what the servers need (NETWORK link); fibre: racks linked, of those standing, 0..1. */
export const clusterSize = (share: number, fibre: number): number => 12 + 48 * clamp(share, 0, 1) + 60 * clamp(fibre, 0, 1);

// ── Budgets for the parts table ──

/** Era in which each tier goes on sale. */
export const TIER_ERA: readonly EraId[] = [1, 2, 3, 4, 5, 7, 8, 10];
/** Accelerators in the reference server of each tier. */
export const TIER_ACCELERATORS: readonly number[] = [1, 1, 2, 4, 8, 8, 8, 8];
/** How a server's price is split over its slots; for memory, accelerators and drives over all pieces together. */
export const SLOT_PRICE_SHARE: Readonly<Record<SlotKind, number>> = {
  chassis: 0.06, board: 0.1, processor: 0.14, cooler: 0.05, memory: 0.08, accelerator: 0.4, drive: 0.06, psu: 0.05, network: 0.04, cable: 0.02,
};
export const REFERENCE_MEMORY_STICKS = 2;
export const REFERENCE_DRIVES = 2;
/** A server against one unit of its era's first bulk type. The first is dearer on purpose: it takes some saving up. */
export const SERVER_PRICE_MULTIPLE: readonly number[] = [6, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5];
export const SERVER_COMPUTE_MULTIPLE = 1.5;
export const PRICE_BAND = { value: 0.7, standard: 1, premium: 1.6 } as const;
/** What a cheap or a dear part of the same tier gives, against the standard stats. */
export const BAND_STATS = { value: 0.8, standard: 1, premium: 1.25 } as const;

export const serverPrice = (tier: PartTier): number => rowCost(firstRank(TIER_ERA[tier - 1])) * SERVER_PRICE_MULTIPLE[tier - 1];
export const serverComputeTF = (tier: PartTier): number => rowCompute(firstRank(TIER_ERA[tier - 1])) * SERVER_COMPUTE_MULTIPLE;

export interface PartBudget {
  readonly slot: SlotKind;
  readonly tier: PartTier;
  readonly era: EraId;
  /** Dollars for one piece: value, standard, premium. */
  readonly price: readonly [number, number, number];
  /** Field names as in types.ts, at the standard price. A field that is not here is free for the data author. */
  readonly stats: Readonly<Record<string, number>>;
}

const TIERS: readonly PartTier[] = [1, 2, 3, 4, 5, 6, 7, 8];
const partRow = (tier: PartTier): PartBudget[] => {
  const i = tier - 1;
  const era = TIER_ERA[i];
  const bulk = HARDWARE_BUDGET[firstRank(era) - 1];
  const cards = TIER_ACCELERATORS[i];
  const tf = serverComputeTF(tier);
  const cardTF = (tf * 0.9) / cards;
  const feed = feedNeed(cardTF * cards) * 1.1;
  const cardW = round3((bulk.watts * 1.2) / cards);
  const cpuW = round3(bulk.watts * 0.4);
  const heat = bulk.watts * 1.9;
  const maxClock = round3(1.1 + 0.05 * i);
  const pieces: Partial<Record<SlotKind, number>> = { memory: REFERENCE_MEMORY_STICKS, accelerator: cards, drive: REFERENCE_DRIVES };
  const stats: Record<SlotKind, Record<string, number>> = {
    chassis: { acceleratorBays: cards, driveBays: REFERENCE_DRIVES + Math.floor(i / 2), airflow: round3(heat * 0.35) },
    board: { memorySlots: tier < 4 ? 2 : 4, acceleratorSlots: cards, driveSlots: REFERENCE_DRIVES + Math.floor(i / 2), watts: round3(bulk.watts * 0.1) },
    processor: { watts: cpuW, compute: round3(tf * 0.1), bandwidth: round3(feed), maxClock },
    cooler: { coolingW: round3(heat * 0.8), watts: round3(bulk.watts * 0.04), maxClock },
    memory: { memoryGB: round3(bulk.memoryGB * 2), bandwidth: round3(feed / REFERENCE_MEMORY_STICKS), watts: round3(bulk.watts * 0.03) },
    accelerator: { compute: round3(cardTF), memoryGB: round3((bulk.memoryGB * 2) / cards), watts: cardW, maxClock },
    drive: { storageTB: round3(bulk.storageTB), bandwidth: round3((feed * LINK_SHARE.drive) / REFERENCE_DRIVES), watts: round3(bulk.watts * 0.02) },
    psu: { capacityW: round3(heat * 1.4), rating: round3(0.8 + 0.022 * i) },
    network: { bandwidth: round3(feed * LINK_SHARE.network), watts: round3(bulk.watts * 0.02) },
    cable: { bandwidth: round3(feed) },
  };
  return (Object.keys(SLOT_PRICE_SHARE) as SlotKind[]).map((slot) => {
    const each = (serverPrice(tier) * SLOT_PRICE_SHARE[slot]) / (pieces[slot] ?? 1);
    return {
      slot,
      tier,
      era,
      price: [round3(each * PRICE_BAND.value), round3(each), round3(each * PRICE_BAND.premium)],
      stats: stats[slot],
    };
  });
};
/** 10 slots x 8 tiers. */
export const PART_BUDGET: readonly PartBudget[] = TIERS.flatMap(partRow);

/** Used parts: price share by wear, and the odds the market rolls. */
export const USED_MARKET = { priceNew: 0.6, priceWorn: 0.2, fakeChance: 0.12, lockedChance: 0.15, ransomwareChance: 0.04 } as const;
export const usedPrice = (price: number, wear: number): number => price * (USED_MARKET.priceNew + (USED_MARKET.priceWorn - USED_MARKET.priceNew) * clamp(wear, 0, 1));
