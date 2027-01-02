import { describe, expect, it } from "vitest";
import { log10 } from "../src/games/coldaisle/sim/math";
import { rngState } from "../src/games/coldaisle/sim/rng";
import {
  ENGINE_IDS,
  ENGINE_MANIFESTS,
  aiModelsMarketEngine,
  assetAttributionEngine,
  autoArrangeEngine,
  bankingCreditEngine,
  billsUtilitiesEngine,
  characterEngine,
  customDesignerEngine,
  jobsCareerEngine,
  leisureLifestyleEngine,
  lifeNeedsEngine,
  manufacturingEngine,
  mirrorsCamerasEngine,
  osDevicesEngine,
  personalCareEngine,
  propertiesLivingEngine,
  racksCablingEngine,
  shippingLogisticsEngine,
  staffSocialEngine,
  timeSleepEngine,
  toolsEquipmentEngine,
  trophiesProgressionEngine,
  tutorialsEngine,
  vehiclesFleetEngine,
  worldEventsEngine,
} from "../src/games/coldaisle/sim/engines";

describe("Cold Aisle 0.2 modular engines", () => {
  it("exports 24 unique manifests matching ENGINE_IDS", () => {
    expect(ENGINE_IDS).toHaveLength(24);
    expect(ENGINE_MANIFESTS).toHaveLength(24);
    const ids = ENGINE_MANIFESTS.map((m) => m.id);
    expect(new Set(ids).size).toBe(24);
    expect(ids).toEqual(ENGINE_IDS);
  });

  it("passes default state invariants for every engine", () => {
    const checks: Array<[string, string[]]> = [
      ["01-life-needs", lifeNeedsEngine.checkInvariants(lifeNeedsEngine.createDefaultLifeNeedsState())],
      ["02-personal-care", personalCareEngine.checkInvariants(personalCareEngine.createDefaultPersonalCareState())],
      ["03-time-sleep", timeSleepEngine.checkInvariants(timeSleepEngine.createDefaultTimeSleepState())],
      ["04-character", characterEngine.checkInvariants(characterEngine.createDefaultCharacterState())],
      ["05-mirrors-cameras", mirrorsCamerasEngine.checkInvariants(mirrorsCamerasEngine.createDefaultMirrorsCamerasState())],
      ["06-banking-credit", bankingCreditEngine.checkInvariants(bankingCreditEngine.createDefaultBankingCreditState())],
      ["07-bills-utilities", billsUtilitiesEngine.checkInvariants(billsUtilitiesEngine.createDefaultBillsUtilitiesState())],
      ["08-jobs-career", jobsCareerEngine.checkInvariants(jobsCareerEngine.createDefaultJobsCareerState())],
      ["09-properties-living", propertiesLivingEngine.checkInvariants(propertiesLivingEngine.createDefaultPropertiesLivingState())],
      ["10-leisure-lifestyle", leisureLifestyleEngine.checkInvariants(leisureLifestyleEngine.createDefaultLeisureLifestyleState())],
      ["11-vehicles-fleet", vehiclesFleetEngine.checkInvariants(vehiclesFleetEngine.createDefaultVehiclesFleetState())],
      ["12-tools-equipment", toolsEquipmentEngine.checkInvariants(toolsEquipmentEngine.createDefaultToolsEquipmentState())],
      ["13-custom-designer", customDesignerEngine.checkInvariants(customDesignerEngine.createDefaultCustomDesignerState())],
      ["14-manufacturing", manufacturingEngine.checkInvariants(manufacturingEngine.createDefaultManufacturingState())],
      ["15-shipping-logistics", shippingLogisticsEngine.checkInvariants(shippingLogisticsEngine.createDefaultShippingLogisticsState())],
      ["16-racks-cabling", racksCablingEngine.checkInvariants(racksCablingEngine.createDefaultRacksCablingState())],
      ["17-os-devices", osDevicesEngine.checkInvariants(osDevicesEngine.createDefaultOsDevicesState())],
      ["18-staff-social", staffSocialEngine.checkInvariants(staffSocialEngine.createDefaultStaffSocialState())],
      ["19-ai-models-market", aiModelsMarketEngine.checkInvariants(aiModelsMarketEngine.createDefaultAiModelsMarketState())],
      ["20-tutorials", tutorialsEngine.checkInvariants(tutorialsEngine.createDefaultTutorialsState())],
      ["21-auto-arrange", autoArrangeEngine.checkInvariants(autoArrangeEngine.createDefaultAutoArrangeState())],
      ["22-world-events", worldEventsEngine.checkInvariants(worldEventsEngine.createDefaultWorldEventsState())],
      ["23-trophies-progression", trophiesProgressionEngine.checkInvariants(trophiesProgressionEngine.createDefaultTrophiesProgressionState())],
      ["24-asset-attribution", assetAttributionEngine.checkInvariants(assetAttributionEngine.createDefaultAssetAttributionState())],
    ];
    for (const [id, issues] of checks) {
      expect(issues, `${id} failed invariants`).toEqual([]);
    }
  });

  it("computes NEC 80% 3-phase PDU math and strict auto-wire diagnostics", () => {
    // 208V 3ph 20A @ pf=0.9, 80% continuous derate ~= 5.19 kW (or 5.76 kW at pf=1.0)
    expect(racksCablingEngine.threePhaseKW(20, 208, 1.0, 0.8)).toBeCloseTo(5.76426, 4);
    expect(racksCablingEngine.threePhaseKW(30, 208, 0.9, 0.8)).toBeCloseTo(7.78175, 4);
    expect(racksCablingEngine.UPTIME_2026).toEqual({
      avgPue: 1.52,
      modalRackKW: 7.8,
      serverLifespanMonths: 41,
    });
    expect(racksCablingEngine.totalFacilityWatts(1000, 1.52)).toBeCloseTo(1520, 6);

    const state = racksCablingEngine.createDefaultRacksCablingState();
    const rack = state.racks[0];
    const diag = racksCablingEngine.diagnoseAutoWire({
      rack,
      deviceId: "gpu-node-1",
      drawWatts: 1600,
      heightU: 2,
      requiredPowerPort: "C19",
      requiresNetwork: true,
    });
    expect(diag.ok).toBe(false);
    expect(diag.diagnostics).toContain("no open power port (requires C19)");
    expect(diag.diagnostics).toContain(
      "continuous circuit limit exceeded: draw 1600 W / safe limit 1440 W; peak trip 1800 W",
    );

    // Exhaust Ethernet ports and verify exact net port diagnostic
    for (const p of rack.netPorts) p.occupiedBy = "busy";
    const netDiag = racksCablingEngine.diagnoseAutoWire({
      rack,
      deviceId: "srv-2",
      drawWatts: 400,
      heightU: 1,
      requiredPowerPort: "NEMA_5_15",
      requiresNetwork: true,
    });
    expect(netDiag.ok).toBe(false);
    expect(netDiag.diagnostics).toContain("no open Ethernet/IB port");
  });

  it("handles shipping order creation, ETA tick arrival, pre-built flag, and deterministic fragile rolls", () => {
    const order = shippingLogisticsEngine.createShippingOrder({
      id: "ord-1",
      tier: "express",
      orderedAtTick: 100,
      cargoWeightKg: 25,
      boxType: "medium",
      fragile: true,
      contents: [{ sku: "prebuilt-4u", qty: 1, isPreBuilt: true }],
    });
    expect(order.etaTick).toBe(100 + shippingLogisticsEngine.SHIPPING_TIERS.express.etaTicks);
    expect(order.contents[0].isPreBuilt).toBe(true);

    // Not yet arrived
    const early = shippingLogisticsEngine.advanceShippingQueue([order], order.etaTick - 1, rngState(42));
    expect(early.remaining).toHaveLength(1);
    expect(early.delivered).toHaveLength(0);

    // Same seed gives identical damaged outcome on arrival
    const runA = shippingLogisticsEngine.advanceShippingQueue([order], order.etaTick, rngState(9001));
    const runB = shippingLogisticsEngine.advanceShippingQueue([order], order.etaTick, rngState(9001));
    expect(runA.delivered).toHaveLength(1);
    expect(runA.delivered[0].delivered).toBe(true);
    expect(runA.delivered[0].damaged).toBe(runB.delivered[0].damaged);
  });

  it("enforces banking permanent institution lock, utilization thresholds, and credit score clamp", () => {
    const state = bankingCreditEngine.createDefaultBankingCreditState();
    const lockOk = bankingCreditEngine.handleCommand(state, {
      type: "bank/selectInstitution",
      institutionId: "community_credit_union",
    });
    expect(lockOk.ok).toBe(true);
    expect(state.institutionLocked).toBe(true);

    const lockRefused = bankingCreditEngine.handleCommand(state, {
      type: "bank/selectInstitution",
      institutionId: "national_megabank",
    });
    expect(lockRefused.ok).toBe(false);
    expect(state.institutionId).toBe("community_credit_union");

    expect(bankingCreditEngine.calculateUtilization(2500, 10000)).toEqual({
      ratio: 0.25,
      warning: false,
      scoreHit: false,
    });
    expect(bankingCreditEngine.calculateUtilization(3500, 10000).warning).toBe(true);
    expect(bankingCreditEngine.calculateUtilization(8500, 10000).scoreHit).toBe(true);

    bankingCreditEngine.handleCommand(state, { type: "bank/adjustCreditScore", delta: 9999 });
    expect(state.creditScore).toBe(850);
    bankingCreditEngine.handleCommand(state, { type: "bank/adjustCreditScore", delta: -9999 });
    expect(state.creditScore).toBe(300);
  });

  it("computes CA 19.88 c/kWh utility bill with PUE multiplication", () => {
    expect(billsUtilitiesEngine.US_STATE_ENERGY_RATES_2026.CA).toBe(19.88);
    // 1000 W IT * 1.52 PUE * 10 h = 15.2 kWh * $0.1988 = $3.02176
    const bill = billsUtilitiesEngine.electricBillDollars(1000, 1.52, 10);
    expect(bill).toBeCloseTo(3.02176, 5);
  });

  it("computes deterministic AI model II formula using sim log10", () => {
    const pM = 1000;
    const dataQuality = 0.85;
    const progress = 0.6;
    const researchPoints = 4.5;
    const expected = 10 * log10(1 + pM) * dataQuality * progress + researchPoints;
    expect(
      aiModelsMarketEngine.intelligenceIndex(pM, dataQuality, progress, researchPoints),
    ).toBeCloseTo(expected, 10);
  });
});
