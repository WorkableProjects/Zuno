/**
 * Cold Aisle 0.2 canonical schema contracts.
 * - Single source of truth for movable room layout footprints (migrated from field3d/roomLayout.ts).
 * - Atomic command bus result & reaction event types (Section 5 of Master Game Plan).
 * - Shipping order contract, God mode settings, and 2.0 50-state expansion manifest hook.
 * - Backward-compatible: all new GameState fields are optional so 0.1 saves load cleanly.
 */
import type { EraId } from "../types";

export const COLDAISLE_VERSION = "0.2.0" as const;

// ───────────────────────── Command Bus Contracts ─────────────────────────

export type ImpactTier = "micro" | "meso" | "macro" | "fault";

export type CommandReasonCode =
  | "NO_FUNDS"
  | "NO_POWER_PORT"
  | "NO_C19_PORT"
  | "NO_NET_PORT"
  | "BREAKER_CONT_LIMIT"
  | "BREAKER_PEAK_LIMIT"
  | "COLLISION"
  | "THERMAL_LIMIT"
  | "LOCKED_ERA"
  | "LOW_CREDIT_SCORE"
  | "UTILITY_SHUTOFF"
  | "OUT_OF_BOUNDS"
  | "INVALID_ARG"
  | "UNKNOWN_TARGET"
  | "ALREADY_EXISTS"
  | "NOT_READY";

export interface ReactionEvent {
  tier: ImpactTier;
  type: string;
  targetId?: string;
  worldPos?: [number, number, number];
  sfx?: string;
  badgeText?: string;
}

export interface CommandResult<T = void> {
  ok: boolean;
  reasonCode?: CommandReasonCode;
  userMessage?: string;
  data?: T;
  reactions: ReactionEvent[];
}

export interface CommandLogEntry {
  seed: number;
  tick: number;
  cmdType: string;
  ok: boolean;
  reasonCode?: CommandReasonCode;
}

// ───────────────────────── Shipping Contract ─────────────────────────

export type ShippingTier = "ground" | "express" | "freight_liftgate";
export type BoxType = "small" | "medium" | "large" | "pallet";

export interface ShippingOrder {
  id: string;
  tier: ShippingTier;
  orderedAtTick: number;
  etaTick: number;
  cargoWeightKg: number;
  boxType: BoxType;
  fragile: boolean;
  contents: Array<{ sku: string; qty: number; isPreBuilt?: boolean }>;
  delivered?: boolean;
  damaged?: boolean;
}

export interface PhysicalBoxState {
  id: string;
  sku: string;
  x: number;
  y: number;
  z: number;
  boxType: BoxType;
  weightKg: number;
  opened: boolean;
  flattened: boolean;
}

// ───────────────────────── Room Layout State ─────────────────────────

export interface RoomDimensions {
  readonly roomW: number;
  readonly roomD: number;
  readonly wallH: number;
  readonly wallT: number;
  readonly expandW: number;
  readonly doorX: number;
  readonly doorW: number;
  readonly doorH: number;
  readonly windowX: number;
  readonly windowY: number;
  readonly windowW: number;
  readonly windowH: number;
}

export interface RoomObjectPose {
  id: string;
  kind: "bench" | "model-plinth" | "desk" | "shelf" | "stool" | "box-stack" | "rack" | "cdu" | "ups" | "crate";
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  yaw: number;
  movable: boolean;
  solid: boolean;
  /** Optional vertical height above floor (for wall items or physics boxes). */
  y?: number;
}

export interface RoomLayoutState {
  version: 1;
  expanded: boolean;
  objects: RoomObjectPose[];
  loadingBay: { x: number; z: number };
  physicsBoxes: PhysicalBoxState[];
}

export const DEFAULT_ROOM_DIMENSIONS: RoomDimensions = {
  roomW: 8.4,
  roomD: 7.0,
  wallH: 3.1,
  wallT: 0.24,
  expandW: 2.4,
  doorX: 2.15,
  doorW: 0.96,
  doorH: 2.1,
  windowX: -1.1,
  windowY: 2.28,
  windowW: 2.6,
  windowH: 0.96,
};

export const DEFAULT_BENCH_POS = { x: -1.15, z: -2.62, w: 2.24, d: 0.98, h: 0.88 } as const;
export const DEFAULT_HERO_LOCAL = { x: -0.18, z: -0.04 } as const;
export const DEFAULT_MODEL_POS = { x: 0.62, z: -2.62, w: 0.52, d: 0.52, plinthH: 0.92 } as const;
export const DEFAULT_DESK_POS = { x: 2.08, z: -2.66, w: 1.72, d: 0.82, h: 0.76 } as const;
export const DEFAULT_SHELF_POS = { x: -3.84, z: -0.15, w: 0.56, d: 2.2, h: 2.05 } as const;
export const DEFAULT_STOOL_POS = { x: 3.42, z: -2.72, r: 0.24, h: 0.52 } as const;
export const DEFAULT_BOX_STACK_POS = { x: -3.55, z: 2.35, w: 0.72, d: 0.72, h: 0.88 } as const;
export const DEFAULT_BREAKER_POS = { x: 4.18, z: -0.95, y: 1.52 } as const;
export const DEFAULT_THERM_POS = { x: 4.18, z: -1.95, y: 1.52 } as const;
export const DEFAULT_CRATE_POS = { x: 3.3, z: -1.2, w: 0.62, d: 0.5 } as const;
export const DEFAULT_SPAWN_POSE = { x: 1.25, z: 2.25, yaw: 0.34, pitch: -0.06 } as const;

export function createDefaultRoomLayout(expanded = false): RoomLayoutState {
  return {
    version: 1,
    expanded,
    loadingBay: { x: DEFAULT_CRATE_POS.x, z: DEFAULT_CRATE_POS.z },
    physicsBoxes: [],
    objects: [
      { id: "bench", kind: "bench", x: DEFAULT_BENCH_POS.x, z: DEFAULT_BENCH_POS.z, w: DEFAULT_BENCH_POS.w, d: DEFAULT_BENCH_POS.d, h: DEFAULT_BENCH_POS.h, yaw: 0, movable: true, solid: true },
      { id: "model-plinth", kind: "model-plinth", x: DEFAULT_MODEL_POS.x, z: DEFAULT_MODEL_POS.z, w: DEFAULT_MODEL_POS.w, d: DEFAULT_MODEL_POS.d, h: DEFAULT_MODEL_POS.plinthH, yaw: 0, movable: true, solid: true },
      { id: "desk", kind: "desk", x: DEFAULT_DESK_POS.x, z: DEFAULT_DESK_POS.z, w: DEFAULT_DESK_POS.w, d: DEFAULT_DESK_POS.d, h: DEFAULT_DESK_POS.h, yaw: 0, movable: true, solid: true },
      { id: "shelf", kind: "shelf", x: DEFAULT_SHELF_POS.x, z: DEFAULT_SHELF_POS.z, w: DEFAULT_SHELF_POS.w, d: DEFAULT_SHELF_POS.d, h: DEFAULT_SHELF_POS.h, yaw: 0, movable: true, solid: true },
      { id: "stool", kind: "stool", x: DEFAULT_STOOL_POS.x, z: DEFAULT_STOOL_POS.z, w: DEFAULT_STOOL_POS.r * 2, d: DEFAULT_STOOL_POS.r * 2, h: DEFAULT_STOOL_POS.h, yaw: 0, movable: true, solid: true },
      { id: "box-stack", kind: "box-stack", x: DEFAULT_BOX_STACK_POS.x, z: DEFAULT_BOX_STACK_POS.z, w: DEFAULT_BOX_STACK_POS.w, d: DEFAULT_BOX_STACK_POS.d, h: DEFAULT_BOX_STACK_POS.h, yaw: 0, movable: true, solid: true },
    ],
  };
}

// ───────────────────────── God Mode & Expansion Hook ─────────────────────────

export type GodSpeed = 1 | 5 | 25 | 100;

export interface GodModeState {
  used: boolean;
  speed: GodSpeed;
}

/** Modular 2.0 Expansion Manifest hook (all 50 US states carry-over). 1.0 starts in CA. */
export interface ExpansionManifestHook {
  activeStateCode: string;
  energyRateCentsPerKwh: number;
  unlockedStateCodes: string[];
  manifestVersion: 1;
}

export const DEFAULT_EXPANSION_MANIFEST: ExpansionManifestHook = {
  activeStateCode: "CA",
  energyRateCentsPerKwh: 19.88,
  unlockedStateCodes: ["CA"],
  manifestVersion: 1,
};

// ───────────────────────── 24-Engine Metadata & State Envelope ─────────────────────────

export type EngineId =
  | "01-life-needs"
  | "02-personal-care"
  | "03-time-sleep"
  | "04-character"
  | "05-mirrors-cameras"
  | "06-banking-credit"
  | "07-bills-utilities"
  | "08-jobs-career"
  | "09-properties-living"
  | "10-leisure-lifestyle"
  | "11-vehicles-fleet"
  | "12-tools-equipment"
  | "13-custom-designer"
  | "14-manufacturing"
  | "15-shipping-logistics"
  | "16-racks-cabling"
  | "17-os-devices"
  | "18-staff-social"
  | "19-ai-models-market"
  | "20-tutorials"
  | "21-auto-arrange"
  | "22-world-events"
  | "23-trophies-progression"
  | "24-asset-attribution";

export interface EngineManifestEntry {
  readonly id: EngineId;
  readonly name: string;
  readonly wave: 1 | 2 | 3 | 4 | 5;
  readonly status: "locked-math" | "scaffold";
  readonly startEra: EraId;
}

/** Typed envelope for modular 0.2 engine states stored optionally on GameState.engines. */
export interface EnginesState {
  version: 1;
  shippingQueue: ShippingOrder[];
  commandLog: CommandLogEntry[];
  expansion: ExpansionManifestHook;
  /** Per-engine JSON payloads keyed by EngineId; each engine owns its typed slice. */
  slices: Partial<Record<EngineId, unknown>>;
}

export function createDefaultEnginesState(): EnginesState {
  return {
    version: 1,
    shippingQueue: [],
    commandLog: [],
    expansion: { ...DEFAULT_EXPANSION_MANIFEST, unlockedStateCodes: [...DEFAULT_EXPANSION_MANIFEST.unlockedStateCodes] },
    slices: {},
  };
}
