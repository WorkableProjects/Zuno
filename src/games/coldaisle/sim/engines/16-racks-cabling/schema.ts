import type { EngineId, EngineManifestEntry } from "../../schema";
import { clamp, sqrt } from "../../math";

export const ENGINE_ID: EngineId = "16-racks-cabling";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Racks, Power & Cabling",
  wave: 1,
  status: "locked-math",
  startEra: 1,
};

export type PowerStepId = 1 | 2 | 3 | 4 | 5 | 6;
export type CoolingTierId = "room_air" | "containment_crac" | "rdhx" | "d2c_liquid" | "immersion";
export type NetworkFabricId = "1g" | "10g" | "40g" | "400g_rocev2" | "ib_ndr_xdr" | "optical_spine";
export type RackSpecId = "24U" | "42U" | "24U-2";
export type PowerPortKind = "NEMA_5_15" | "L15_20" | "C13" | "C19" | "IEC_60309";
export type NetPortKind = "rj45" | "sfp28" | "qsfp_dd" | "osfp_ib";

export interface PowerStepSpec {
  readonly step: PowerStepId;
  readonly label: string;
  readonly supply: string;
  readonly connector: string;
  readonly continuousWatts: number;
  readonly peakWatts: number;
  readonly rackKWMin: number;
  readonly rackKWMax: number;
  readonly backupWatts: number;
  readonly threePhase: boolean;
}

export interface CoolingTierSpec {
  readonly id: CoolingTierId;
  readonly label: string;
  readonly pueMin: number;
  readonly pueTypical: number;
  readonly pueMax: number;
}

export interface NetworkFabricSpec {
  readonly id: NetworkFabricId;
  readonly label: string;
  readonly minGbps: number;
  readonly maxGbps: number;
  readonly portKind: NetPortKind;
}

export interface EiaRackSpec {
  readonly id: RackSpecId;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
  readonly weightLb?: number;
  readonly slotsU: number;
  readonly doubleWide: boolean;
}

export interface CablePort {
  readonly id: string;
  readonly kind: PowerPortKind;
  occupiedBy?: string;
}

export interface NetPort {
  readonly id: string;
  readonly kind: NetPortKind;
  occupiedBy?: string;
}

export interface RackState {
  id: string;
  specId: RackSpecId;
  powerStep: PowerStepId;
  coolingTier: CoolingTierId;
  fabricId: NetworkFabricId;
  continuousLimitWatts: number;
  peakTripWatts: number;
  currentDrawWatts: number;
  usedU: number;
  powerPorts: CablePort[];
  netPorts: NetPort[];
  breakerTripped: boolean;
}

export interface RacksCablingState {
  racks: RackState[];
  activePowerStep: PowerStepId;
  activeCoolingTier: CoolingTierId;
  activeFabricId: NetworkFabricId;
  totalItWatts: number;
  totalFacilityWatts: number;
  trippedCount: number;
}

/** NEC 80% continuous derate three-phase kW calculation using deterministic sqrt(3). */
export function threePhaseKW(
  amps: number,
  volts: number,
  pf = 0.9,
  continuousDerate = 0.8,
): number {
  if (amps <= 0 || volts <= 0) return 0;
  return (amps * volts * sqrt(3) * pf * continuousDerate) / 1000;
}

/** Total facility power including cooling/UPS overhead. */
export function totalFacilityWatts(itWatts: number, pue: number): number {
  if (itWatts <= 0) return 0;
  return itWatts * clamp(pue, 1.0, 5.0);
}

/** Uptime Institute 2026 baseline telemetry constants. */
export const UPTIME_2026 = {
  avgPue: 1.52,
  modalRackKW: 7.8,
  serverLifespanMonths: 41,
} as const;

export const POWER_STEPS: Readonly<Record<PowerStepId, PowerStepSpec>> = {
  1: {
    step: 1,
    label: "Wall socket",
    supply: "15A/120V",
    connector: "NEMA 5-15P",
    continuousWatts: 1440,
    peakWatts: 1800,
    rackKWMin: 1.44,
    rackKWMax: 1.8,
    backupWatts: 0,
    threePhase: false,
  },
  2: {
    step: 2,
    label: "Dedicated panel",
    supply: "20A/120V + 208V 3ph 20A",
    connector: "L15-20P",
    continuousWatts: 5700,
    peakWatts: 7125,
    rackKWMin: 1.92,
    rackKWMax: 5.7,
    backupWatts: 0,
    threePhase: true,
  },
  3: {
    step: 3,
    label: "Rack PDUs + UPS",
    supply: "208V 3ph 30-50A",
    connector: "C13/C19",
    continuousWatts: 14400,
    peakWatts: 18000,
    rackKWMin: 8.6,
    rackKWMax: 14.4,
    backupWatts: 50000,
    threePhase: true,
  },
  4: {
    step: 4,
    label: "High-density 3ph + Gen",
    supply: "208V 60A / 415V Wye 30A",
    connector: "IEC 60309 A+B",
    continuousWatts: 17300,
    peakWatts: 21625,
    rackKWMin: 17.3,
    rackKWMax: 17.3,
    backupWatts: 500000,
    threePhase: true,
  },
  5: {
    step: 5,
    label: "Solar & battery",
    supply: "5 MW microgrid",
    connector: "IEC 60309 A+B",
    continuousWatts: 5000000,
    peakWatts: 6250000,
    rackKWMin: 20,
    rackKWMax: 100,
    backupWatts: 5000000,
    threePhase: true,
  },
  6: {
    step: 6,
    label: "Substation / SMR",
    supply: "100 MW+ campus feed",
    connector: "Busway / MV",
    continuousWatts: 100000000,
    peakWatts: 125000000,
    rackKWMin: 40,
    rackKWMax: 250,
    backupWatts: 100000000,
    threePhase: true,
  },
};

export const COOLING_TIERS: Readonly<Record<CoolingTierId, CoolingTierSpec>> = {
  room_air: { id: "room_air", label: "Room Air", pueMin: 1.6, pueTypical: 1.72, pueMax: 1.85 },
  containment_crac: { id: "containment_crac", label: "Containment + CRAC", pueMin: 1.35, pueTypical: 1.44, pueMax: 1.52 },
  rdhx: { id: "rdhx", label: "Rear-Door Heat Exchanger", pueMin: 1.28, pueTypical: 1.33, pueMax: 1.38 },
  d2c_liquid: { id: "d2c_liquid", label: "Direct-to-Chip Liquid", pueMin: 1.25, pueTypical: 1.25, pueMax: 1.25 },
  immersion: { id: "immersion", label: "Immersion", pueMin: 1.05, pueTypical: 1.1, pueMax: 1.15 },
};

export const NETWORK_FABRICS: Readonly<Record<NetworkFabricId, NetworkFabricSpec>> = {
  "1g": { id: "1g", label: "1G Ethernet", minGbps: 1, maxGbps: 1, portKind: "rj45" },
  "10g": { id: "10g", label: "10G Ethernet", minGbps: 10, maxGbps: 10, portKind: "sfp28" },
  "40g": { id: "40g", label: "40G Ethernet", minGbps: 40, maxGbps: 40, portKind: "qsfp_dd" },
  "400g_rocev2": { id: "400g_rocev2", label: "400G/800G RoCEv2", minGbps: 400, maxGbps: 800, portKind: "qsfp_dd" },
  ib_ndr_xdr: { id: "ib_ndr_xdr", label: "400G-1.6T InfiniBand NDR/XDR", minGbps: 400, maxGbps: 1600, portKind: "osfp_ib" },
  optical_spine: { id: "optical_spine", label: "1.6T-100Tbps+ Optical", minGbps: 1600, maxGbps: 100000, portKind: "osfp_ib" },
};

export const EIA_RACK_SPECS: Readonly<Record<RackSpecId, EiaRackSpec>> = {
  "24U": { id: "24U", widthMm: 600, depthMm: 850, heightMm: 1158, weightLb: 123, slotsU: 24, doubleWide: false },
  "42U": { id: "42U", widthMm: 600, depthMm: 1000, heightMm: 2000, slotsU: 42, doubleWide: false },
  "24U-2": { id: "24U-2", widthMm: 1200, depthMm: 850, heightMm: 1158, slotsU: 48, doubleWide: true },
};

export interface AutoWireRequest {
  rack: RackState;
  deviceId: string;
  drawWatts: number;
  heightU: number;
  requiredPowerPort: PowerPortKind;
  requiresNetwork: boolean;
}

export interface AutoWireDiagnosis {
  ok: boolean;
  reasonCode?: "NO_POWER_PORT" | "NO_C19_PORT" | "NO_NET_PORT" | "BREAKER_CONT_LIMIT" | "BREAKER_PEAK_LIMIT" | "OUT_OF_BOUNDS";
  diagnostics: string[];
  powerPortId?: string;
  netPortId?: string;
}

/** Strict auto-wire diagnostic check returning exact plan strings on failure. */
export function diagnoseAutoWire(req: AutoWireRequest): AutoWireDiagnosis {
  const { rack, drawWatts, heightU, requiredPowerPort, requiresNetwork } = req;
  const spec = EIA_RACK_SPECS[rack.specId];
  const diagnostics: string[] = [];
  let reasonCode: AutoWireDiagnosis["reasonCode"];

  if (rack.usedU + heightU > spec.slotsU) {
    reasonCode = "OUT_OF_BOUNDS";
    diagnostics.push(`rack U limit exceeded: ${rack.usedU + heightU}U / ${spec.slotsU}U`);
  }

  const openPower = rack.powerPorts.find((p) => !p.occupiedBy && p.kind === requiredPowerPort);
  if (!openPower) {
    if (requiredPowerPort === "C19") {
      reasonCode = reasonCode ?? "NO_C19_PORT";
      diagnostics.push("no open power port (requires C19)");
    } else {
      reasonCode = reasonCode ?? "NO_POWER_PORT";
      diagnostics.push(`no open power port (requires ${requiredPowerPort})`);
    }
  }

  const openNet = requiresNetwork ? rack.netPorts.find((p) => !p.occupiedBy) : undefined;
  if (requiresNetwork && !openNet) {
    reasonCode = reasonCode ?? "NO_NET_PORT";
    diagnostics.push("no open Ethernet/IB port");
  }

  const projectedDraw = rack.currentDrawWatts + drawWatts;
  if (projectedDraw > rack.continuousLimitWatts) {
    reasonCode =
      reasonCode ?? (projectedDraw > rack.peakTripWatts ? "BREAKER_PEAK_LIMIT" : "BREAKER_CONT_LIMIT");
    diagnostics.push(
      `continuous circuit limit exceeded: draw ${projectedDraw} W / safe limit ${rack.continuousLimitWatts} W; peak trip ${rack.peakTripWatts} W`,
    );
  }

  return {
    ok: diagnostics.length === 0,
    reasonCode,
    diagnostics,
    powerPortId: openPower?.id,
    netPortId: openNet?.id,
  };
}

export function createDefaultRacksCablingState(): RacksCablingState {
  const step1 = POWER_STEPS[1];
  const cooling = COOLING_TIERS.room_air;
  return {
    racks: [
      {
        id: "rack-01",
        specId: "24U",
        powerStep: 1,
        coolingTier: "room_air",
        fabricId: "1g",
        continuousLimitWatts: step1.continuousWatts,
        peakTripWatts: step1.peakWatts,
        currentDrawWatts: 0,
        usedU: 0,
        powerPorts: [
          { id: "pdu-1-a", kind: "NEMA_5_15" },
          { id: "pdu-1-b", kind: "C13" },
        ],
        netPorts: [
          { id: "eth-1-a", kind: "rj45" },
          { id: "eth-1-b", kind: "rj45" },
        ],
        breakerTripped: false,
      },
    ],
    activePowerStep: 1,
    activeCoolingTier: "room_air",
    activeFabricId: "1g",
    totalItWatts: 0,
    totalFacilityWatts: totalFacilityWatts(0, cooling.pueTypical),
    trippedCount: 0,
  };
}
