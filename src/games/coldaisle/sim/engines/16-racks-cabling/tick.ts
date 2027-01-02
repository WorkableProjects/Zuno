import type { ReactionEvent } from "../../schema";
import { COOLING_TIERS, totalFacilityWatts, type RacksCablingState } from "./schema";

export interface TickContext {
  tick: number;
}

export function tick(
  state: RacksCablingState,
  dt: number,
  _ctx?: TickContext,
): ReactionEvent[] {
  if (dt <= 0) return [];
  const reactions: ReactionEvent[] = [];
  let itTotal = 0;
  let tripped = 0;

  for (const rack of state.racks) {
    if (rack.currentDrawWatts > rack.peakTripWatts && !rack.breakerTripped) {
      rack.breakerTripped = true;
      reactions.push({
        tier: "fault",
        type: "racks/breakerTripped",
        targetId: rack.id,
        sfx: "breaker_trip",
        badgeText: `peak trip ${rack.peakTripWatts} W`,
      });
    }
    if (rack.breakerTripped) {
      tripped += 1;
    } else {
      itTotal += rack.currentDrawWatts;
    }
  }

  state.totalItWatts = itTotal;
  state.trippedCount = tripped;
  state.totalFacilityWatts = totalFacilityWatts(
    itTotal,
    COOLING_TIERS[state.activeCoolingTier].pueTypical,
  );
  return reactions;
}
