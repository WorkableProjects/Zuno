/**
 * Bulk hardware totals, purchasing (1, 10, 100, max) and view rows.
 */
import { HARDWARE, HARDWARE_BY_ID } from "../data";
import { mulOf, type Fold } from "../economy/effects";
import {
  hardwareAffordable,
  hardwareCompute,
  hardwareCost,
  toNextDouble,
} from "../economy/hardware";
import { HARDWARE_ROWS as LAST_HARDWARE_RANK } from "../economy/eras";
import type { GameState } from "../types";
import type { ActionResult, BuyAmount, HardwareView, LayoutView, SimEvent } from "./api";
import { cap } from "./math";

export interface HardwareTotals {
  computeTF: number;
  memoryGB: number;
  storageTB: number;
  bandwidth: number;
  watts: number;
  space: number;
}

export function hardwareTotals(state: GameState): HardwareTotals {
  let computeTF = 0;
  let memoryGB = 0;
  let storageTB = 0;
  let bandwidth = 0;
  let watts = 0;
  let space = 0;
  for (const h of HARDWARE) {
    const count = state.hardware[h.id] ?? 0;
    if (count <= 0) continue;
    computeTF += hardwareCompute(h.rank, count);
    memoryGB += h.memoryGB * count;
    storageTB += h.storageTB * count;
    bandwidth += h.bandwidth * count;
    watts += h.watts * count;
    space += h.space * count;
  }
  return {
    computeTF: cap(computeTF),
    memoryGB: cap(memoryGB),
    storageTB: cap(storageTB),
    bandwidth: cap(bandwidth),
    watts: cap(watts),
    space: cap(space),
  };
}

export function buyHardwareAction(
  state: GameState,
  hardwareId: string,
  amount: BuyAmount,
  effects: Fold,
  spaceUsed: number,
  spaceCap: number,
): { result: ActionResult; events: SimEvent[] } {
  const def = HARDWARE_BY_ID.get(hardwareId);
  if (!def) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  if (def.era > state.era) return { result: { ok: false, reason: "era" }, events: [{ type: "refused", reason: "era" }] };
  const owned = state.hardware[def.id] ?? 0;
  const costMult = mulOf(effects, "hardwareCost");
  const count = amount === "max" ? hardwareAffordable(def.rank, owned, state.money, costMult) : amount;
  if (count < 1) return { result: { ok: false, reason: "money" }, events: [{ type: "refused", reason: "money" }] };
  const freeSpace = spaceCap - spaceUsed;
  if (freeSpace < def.space) {
    return { result: { ok: false, reason: "space" }, events: [{ type: "refused", reason: "space" }] };
  }
  const actualCount = amount === "max" ? Math.min(count, Math.floor(freeSpace / def.space)) : count;
  if (actualCount < 1) {
    return { result: { ok: false, reason: "space" }, events: [{ type: "refused", reason: "space" }] };
  }
  if (def.space * actualCount > freeSpace) {
    return { result: { ok: false, reason: "space" }, events: [{ type: "refused", reason: "space" }] };
  }
  const cost = hardwareCost(def.rank, owned, actualCount, costMult);
  if (cost > state.money) {
    return { result: { ok: false, reason: "money" }, events: [{ type: "refused", reason: "money" }] };
  }
  state.money = cap(state.money - cost);
  state.hardware[def.id] = owned + actualCount;
  if (owned + actualCount > state.feats.best.oneHardwareOwned) {
    state.feats.best.oneHardwareOwned = owned + actualCount;
  }
  if (def.rank > state.feats.best.hardwareRank) {
    state.feats.best.hardwareRank = def.rank;
  }
  if (def.rank === LAST_HARDWARE_RANK) {
    state.feats.flags.lastHardware = true;
  }
  return {
    result: { ok: true },
    events: [{ type: "bought", what: "hardware", id: def.id, count: actualCount }],
  };
}

export function buildHardwareViews(
  state: GameState,
  effects: Fold,
  companyMult: number,
  spaceUsed: number,
  spaceCap: number,
): HardwareView[] {
  const costMult = mulOf(effects, "hardwareCost");
  const freeSpace = Math.max(0, spaceCap - spaceUsed);
  return HARDWARE.map((h) => {
    const owned = state.hardware[h.id] ?? 0;
    const unlocked = h.era <= state.era;
    const maxAffordable = hardwareAffordable(h.rank, owned, state.money, costMult);
    const maxFits = Math.floor(freeSpace / h.space);
    const maxCount = Math.min(maxAffordable, maxFits);
    const buyFor = (n: number) => {
      const cost = hardwareCost(h.rank, owned, n, costMult);
      const affordable = n >= 1 && cost <= state.money && h.space * n <= freeSpace;
      return { count: n, cost, affordable };
    };
    const nextCompute = hardwareCompute(h.rank, owned + 1) - hardwareCompute(h.rank, owned);
    return {
      id: h.id,
      owned,
      unlocked,
      buy: {
        "1": buyFor(1),
        "10": buyFor(10),
        "100": buyFor(100),
        max: maxCount >= 1 ? buyFor(maxCount) : { count: 0, cost: hardwareCost(h.rank, owned, 1, costMult), affordable: false },
      },
      outputPerS: nextCompute * companyMult,
      toNextDouble: toNextDouble(owned),
    };
  });
}

export function buildLayoutHardware(
  state: GameState,
  utilisation: number,
  heatShare: number,
): LayoutView["hardware"] {
  const clampedUtil = utilisation < 0 ? 0 : utilisation > 1 ? 1 : utilisation;
  const clampedHeat = heatShare < 0 ? 0 : heatShare > 1 ? 1 : heatShare;
  return HARDWARE.map((h) => {
    const count = state.hardware[h.id] ?? 0;
    return {
      id: h.id,
      count,
      busy: count > 0 ? clampedUtil : 0,
      heat: count > 0 ? clampedHeat : 0,
    };
  });
}
