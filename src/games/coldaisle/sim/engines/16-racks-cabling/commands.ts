import type { CommandResult } from "../../schema";
import {
  COOLING_TIERS,
  POWER_STEPS,
  diagnoseAutoWire,
  totalFacilityWatts,
  type CoolingTierId,
  type NetworkFabricId,
  type PowerPortKind,
  type PowerStepId,
  type RacksCablingState,
} from "./schema";

export type RacksCablingCommand =
  | {
      type: "racks/autoWire";
      rackId: string;
      deviceId: string;
      drawWatts: number;
      heightU: number;
      requiredPowerPort: PowerPortKind;
      requiresNetwork: boolean;
    }
  | { type: "racks/setPowerStep"; step: PowerStepId }
  | { type: "racks/setCoolingTier"; tier: CoolingTierId }
  | { type: "racks/setFabric"; fabricId: NetworkFabricId }
  | { type: "racks/resetBreaker"; rackId: string };

export function handleCommand(
  state: RacksCablingState,
  cmd: RacksCablingCommand,
): CommandResult<void> {
  switch (cmd.type) {
    case "racks/autoWire": {
      const rack = state.racks.find((r) => r.id === cmd.rackId);
      if (!rack) {
        return {
          ok: false,
          reasonCode: "UNKNOWN_TARGET",
          userMessage: `unknown rack ${cmd.rackId}`,
          reactions: [],
        };
      }
      const diag = diagnoseAutoWire({
        rack,
        deviceId: cmd.deviceId,
        drawWatts: cmd.drawWatts,
        heightU: cmd.heightU,
        requiredPowerPort: cmd.requiredPowerPort,
        requiresNetwork: cmd.requiresNetwork,
      });
      if (!diag.ok) {
        return {
          ok: false,
          reasonCode: diag.reasonCode ?? "INVALID_ARG",
          userMessage: diag.diagnostics.join("; "),
          reactions: [
            {
              tier: "fault",
              type: "racks/wireRejected",
              targetId: rack.id,
              badgeText: diag.diagnostics[0],
            },
          ],
        };
      }
      const powerPort = rack.powerPorts.find((p) => p.id === diag.powerPortId);
      if (powerPort) powerPort.occupiedBy = cmd.deviceId;
      if (diag.netPortId) {
        const netPort = rack.netPorts.find((p) => p.id === diag.netPortId);
        if (netPort) netPort.occupiedBy = cmd.deviceId;
      }
      rack.usedU += cmd.heightU;
      rack.currentDrawWatts += cmd.drawWatts;
      state.totalItWatts = state.racks.reduce((sum, r) => sum + r.currentDrawWatts, 0);
      state.totalFacilityWatts = totalFacilityWatts(
        state.totalItWatts,
        COOLING_TIERS[state.activeCoolingTier].pueTypical,
      );
      return {
        ok: true,
        reactions: [
          {
            tier: "meso",
            type: "racks/wired",
            targetId: rack.id,
            sfx: "plug_click",
          },
        ],
      };
    }
    case "racks/setPowerStep": {
      const spec = POWER_STEPS[cmd.step];
      state.activePowerStep = cmd.step;
      for (const rack of state.racks) {
        rack.powerStep = cmd.step;
        rack.continuousLimitWatts = spec.continuousWatts;
        rack.peakTripWatts = spec.peakWatts;
      }
      return {
        ok: true,
        reactions: [{ tier: "macro", type: "racks/powerStepChanged", badgeText: spec.label }],
      };
    }
    case "racks/setCoolingTier": {
      state.activeCoolingTier = cmd.tier;
      for (const rack of state.racks) rack.coolingTier = cmd.tier;
      state.totalFacilityWatts = totalFacilityWatts(
        state.totalItWatts,
        COOLING_TIERS[cmd.tier].pueTypical,
      );
      return {
        ok: true,
        reactions: [
          { tier: "macro", type: "racks/coolingChanged", badgeText: COOLING_TIERS[cmd.tier].label },
        ],
      };
    }
    case "racks/setFabric": {
      state.activeFabricId = cmd.fabricId;
      for (const rack of state.racks) rack.fabricId = cmd.fabricId;
      return {
        ok: true,
        reactions: [{ tier: "meso", type: "racks/fabricChanged", targetId: cmd.fabricId }],
      };
    }
    case "racks/resetBreaker": {
      const rack = state.racks.find((r) => r.id === cmd.rackId);
      if (!rack) {
        return {
          ok: false,
          reasonCode: "UNKNOWN_TARGET",
          userMessage: `unknown rack ${cmd.rackId}`,
          reactions: [],
        };
      }
      rack.breakerTripped = false;
      state.trippedCount = state.racks.filter((r) => r.breakerTripped).length;
      return {
        ok: true,
        reactions: [{ tier: "meso", type: "racks/breakerReset", targetId: rack.id, sfx: "breaker_clack" }],
      };
    }
  }
}
