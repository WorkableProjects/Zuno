/**
 * Parts table for Release 0.1: tiers 1 and 2 (eras 1 and 2).
 * All prices and baseline stats come directly from economy/budgets.ts (PART_BUDGET).
 * Includes value and standard choices for every slot in both tiers, plus mismatched
 * socket and memory parts so assembly checks teach real compatibility errors.
 */
import { BAND_STATS, PART_BUDGET, type PartBudget } from "../economy/server";
import { round3 } from "../economy/curves";
import type {
  AcceleratorPart, BoardPart, CablePart, ChassisPart, CoolerPart, DrivePart,
  FormFactor, MemoryGen, MemoryPart, NetworkPart, PartDef, PartTier, ProcessorPart, PsuPart, SlotKind, SocketId,
} from "../types";

type Band = "value" | "standard";

const budget = (slot: SlotKind, tier: PartTier): PartBudget => {
  const row = PART_BUDGET.find((b) => b.slot === slot && b.tier === tier);
  if (!row) throw new Error(`Missing PART_BUDGET row for ${slot} tier ${tier}`);
  return row;
};

const scaled = (value: number, band: Band): number => round3(value * BAND_STATS[band]);
const priceOf = (row: PartBudget, band: Band): number => (band === "value" ? row.price[0] : row.price[1]);
const clockOf = (value: number, band: Band): number => {
  const raw = band === "value" ? Math.max(1.02, value - 0.05) : value;
  return round3(Math.min(1.5, raw));
};

function makeChassis(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band, form: FormFactor,
): ChassisPart {
  const b = budget("chassis", tier);
  return {
    id, slot: "chassis", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    form,
    acceleratorBays: Math.max(1, Math.round(b.stats.acceleratorBays)),
    driveBays: Math.max(1, Math.round(b.stats.driveBays)),
    airflow: scaled(b.stats.airflow, band),
  };
}

function makeBoard(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band, socket: SocketId, memoryGen: MemoryGen,
): BoardPart {
  const b = budget("board", tier);
  return {
    id, slot: "board", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    socket, memoryGen,
    memorySlots: Math.max(2, Math.round(b.stats.memorySlots)),
    acceleratorSlots: Math.max(1, Math.round(b.stats.acceleratorSlots)),
    driveSlots: Math.max(2, Math.round(b.stats.driveSlots)),
    watts: round3(b.stats.watts * (band === "value" ? 1.1 : 1)),
  };
}

function makeProcessor(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band, socket: SocketId,
): ProcessorPart {
  const b = budget("processor", tier);
  return {
    id, slot: "processor", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    socket,
    watts: round3(b.stats.watts * (band === "value" ? 0.95 : 1)),
    compute: scaled(b.stats.compute, band),
    bandwidth: scaled(b.stats.bandwidth, band),
    maxClock: clockOf(b.stats.maxClock, band),
  };
}

function makeCooler(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band, liquid: boolean,
): CoolerPart {
  const b = budget("cooler", tier);
  return {
    id, slot: "cooler", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    coolingW: scaled(b.stats.coolingW, band),
    watts: round3(b.stats.watts * (band === "value" ? 0.95 : 1)),
    maxClock: clockOf(b.stats.maxClock, band),
    liquid,
  };
}

function makeMemory(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band, memoryGen: MemoryGen,
): MemoryPart {
  const b = budget("memory", tier);
  return {
    id, slot: "memory", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    memoryGen,
    memoryGB: scaled(b.stats.memoryGB, band),
    bandwidth: scaled(b.stats.bandwidth, band),
    watts: round3(b.stats.watts),
  };
}

function makeAccelerator(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band,
): AcceleratorPart {
  const b = budget("accelerator", tier);
  return {
    id, slot: "accelerator", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    compute: scaled(b.stats.compute, band),
    memoryGB: scaled(b.stats.memoryGB, band),
    watts: round3(b.stats.watts * (band === "value" ? 0.95 : 1)),
    maxClock: clockOf(b.stats.maxClock, band),
  };
}

function makeDrive(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band,
): DrivePart {
  const b = budget("drive", tier);
  return {
    id, slot: "drive", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    storageTB: scaled(b.stats.storageTB, band),
    bandwidth: scaled(b.stats.bandwidth, band),
    watts: round3(b.stats.watts),
  };
}

function makePsu(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band,
): PsuPart {
  const b = budget("psu", tier);
  return {
    id, slot: "psu", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    capacityW: scaled(b.stats.capacityW, band),
    rating: round3(Math.min(0.99, b.stats.rating * (band === "value" ? 0.92 : 1))),
  };
}

function makeNetwork(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band,
): NetworkPart {
  const b = budget("network", tier);
  return {
    id, slot: "network", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    bandwidth: scaled(b.stats.bandwidth, band),
    watts: round3(b.stats.watts),
  };
}

function makeCable(
  id: string, name: string, brand: string, flavour: string,
  tier: PartTier, band: Band,
): CablePart {
  const b = budget("cable", tier);
  return {
    id, slot: "cable", name, brand, flavour, tier, era: b.era, price: priceOf(b, band),
    bandwidth: scaled(b.stats.bandwidth, band),
  };
}

export const PARTS: readonly PartDef[] = [
  // ── Tier 1 (Era 1: Desk) ──
  makeChassis("ch-t1-val", "Crate Frame 1", "Barrow Steel", "Folded sheet steel with taped edges and open side vents.", 1, "value", "openBench"),
  makeChassis("ch-t1-std", "Desk Tower S1", "Barrow Steel", "Thick steel desk box with thumbscrews and front dust foam.", 1, "standard", "tower"),

  makeBoard("bd-t1-val", "PlainBoard A1", "Kestrel Works", "Bare green board with two memory clips and simple power stages.", 1, "value", "s1", 1),
  makeBoard("bd-t1-std", "ShopBoard B1", "Kestrel Works", "Two-slot socket s1 board labelled clearly for desk builds.", 1, "standard", "s1", 1),

  makeProcessor("cpu-t1-val", "Alder 4C", "Vane Silicon", "Four quiet cores tuned for light loads on socket s1.", 1, "value", "s1"),
  makeProcessor("cpu-t1-std", "Cedar 6C", "Vane Silicon", "Balanced six-core socket s1 chip with steady lane speed.", 1, "standard", "s1"),
  makeProcessor("cpu-t1-s2", "Birch 6C (s2)", "Harbor Chip", "Socket s2 shop chip kept on the shelf; will not fit an s1 board.", 1, "standard", "s2"),

  makeCooler("cl-t1-val", "ClipFin 80", "Draftline", "Stamped aluminum block held down by two stiff wire clips.", 1, "value", false),
  makeCooler("cl-t1-std", "BreezeTower 120", "Draftline", "Copper heatpipes and a wide slow fan for cool desk work.", 1, "standard", false),

  makeMemory("mem-t1-val", "PlainDIMM G1", "Loom Memory", "Unshielded gen 1 stick rated for dependable everyday speed.", 1, "value", 1),
  makeMemory("mem-t1-std", "LedgerDIMM G1", "Loom Memory", "Tested gen 1 memory stick with firm latches and even timing.", 1, "standard", 1),
  makeMemory("mem-t1-g2", "LedgerDIMM G2", "Loom Memory", "Newer gen 2 stick that is keyed differently from gen 1 boards.", 1, "standard", 2),

  makeAccelerator("acc-t1-val", "SparkCard Lite", "Trellis Compute", "Salvaged small compute card that runs warm under long jobs.", 1, "value"),
  makeAccelerator("acc-t1-std", "SparkCard 100", "Trellis Compute", "Starter single-fan compute card built for small text runs.", 1, "standard"),

  makeDrive("drv-t1-val", "SpinDisk S", "IronShelf", "Slow desktop drive with heavy platters and plenty of clicks.", 1, "value"),
  makeDrive("drv-t1-std", "FlashBrick S1", "IronShelf", "Solid starter drive that cuts waiting when loading text.", 1, "standard"),

  makePsu("psu-t1-val", "TinBox 400", "Wattmill", "Stiff black cables and honest labels for a tight desk budget.", 1, "value"),
  makePsu("psu-t1-std", "CopperLine 550", "Wattmill", "Heavy desk supply with spare headroom and calm fan speed.", 1, "standard"),

  makeNetwork("net-t1-val", "BasicLink 1", "Quarry Net", "Entry plug-in network card suited to local traffic only.", 1, "value"),
  makeNetwork("net-t1-std", "DeskLink 2", "Quarry Net", "Shielded copper port built to keep small queues steady.", 1, "standard"),

  makeCable("cbl-t1-val", "Loose Loom", "Cordwright", "Plain vinyl leads bundled with two reusable twist ties.", 1, "value"),
  makeCable("cbl-t1-std", "Braided Loom 1", "Cordwright", "Labeled sleeve cables cut cleanly to reach a tower board.", 1, "standard"),

  // ── Tier 2 (Era 2: Garage) ──
  makeChassis("ch-t2-val", "BenchRig 2", "Barrow Steel", "Open garage frame on rubber feet for fast part swaps.", 2, "value", "openBench"),
  makeChassis("ch-t2-std", "RackBox U1", "Barrow Steel", "First rack-ready steel box with straight front intake rails.", 2, "standard", "u1"),

  makeBoard("bd-t2-val", "GarageBoard A2", "Kestrel Works", "Value socket s2 board built for gen 2 memory sticks.", 2, "value", "s2", 2),
  makeBoard("bd-t2-std", "Workhorse B2", "Kestrel Works", "Reinforced socket s2 board with wider traces for garage duty.", 2, "standard", "s2", 2),

  makeProcessor("cpu-t2-val", "Maple 8C", "Harbor Chip", "Cost-cut eight-core socket s2 chip for steady serving.", 2, "value", "s2"),
  makeProcessor("cpu-t2-std", "Oak 12C", "Harbor Chip", "Twelve-core socket s2 chip built to feed faster cards.", 2, "standard", "s2"),

  makeCooler("cl-t2-val", "DualFin 120", "Draftline", "Twin-fan block that clears garage heat with a steady hum.", 2, "value", false),
  makeCooler("cl-t2-std", "ColdBlock 140", "Draftline", "Machined copper base paired with high-pressure intake fans.", 2, "standard", false),

  makeMemory("mem-t2-val", "ShopDIMM G2", "Loom Memory", "Bulk gen 2 stick priced for doubling up early garage builds.", 2, "value", 2),
  makeMemory("mem-t2-std", "ForgeDIMM G2", "Loom Memory", "Tight-timing gen 2 stick wrapped in pale matte heat shields.", 2, "standard", 2),

  makeAccelerator("acc-t2-val", "TorchCard Lite", "Trellis Compute", "Budget garage accelerator with trimmed clocks and wide shroud.", 2, "value"),
  makeAccelerator("acc-t2-std", "TorchCard 200", "Trellis Compute", "Dual-fan compute card tuned for long continuous training.", 2, "standard"),

  makeDrive("drv-t2-val", "CacheBrick S", "IronShelf", "Value solid-state drive built to hold larger text folders.", 2, "value"),
  makeDrive("drv-t2-std", "VaultBrick S2", "IronShelf", "Fast garage drive that keeps feeding batches without stalling.", 2, "standard"),

  makePsu("psu-t2-val", "ShopWatt 700", "Wattmill", "Heavier garage supply rated for two-card peak draws.", 2, "value"),
  makePsu("psu-t2-std", "SteadyRail 850", "Wattmill", "Modular supply with thick braided rails and low heat loss.", 2, "standard"),

  makeNetwork("net-t2-val", "LineCard 2", "Quarry Net", "Dual-jack copper card for handling steady customer queues.", 2, "value"),
  makeNetwork("net-t2-std", "TrunkCard 4", "Quarry Net", "Low-delay garage port that shares traffic cleanly.", 2, "standard"),

  makeCable("cbl-t2-val", "ShopHarness", "Cordwright", "Stiff molded leads long enough for open bench trays.", 2, "value"),
  makeCable("cbl-t2-std", "TrimHarness 2", "Cordwright", "Color-banded flat leads made to lie neatly in shallow cases.", 2, "standard"),
];
