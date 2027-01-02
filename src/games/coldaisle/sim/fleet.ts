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
import type { CoolingKind, CrateState, GameState, PowerKind } from "../types";
import type { ActionResult, BuyAmount, HardwareView, LayoutView, SimEvent } from "./api";
import { cap } from "./math";

/** How many of a kind stand in crates: they count for the price and the floor, not for the work. */
export function crated(state: GameState, what: CrateState["what"], id: string): number {
  let n = 0;
  for (const c of state.crates ?? []) if (c.what === what && c.id === id) n += c.count;
  return n;
}

/** One crate for each kind: what is bought before it is unpacked goes in the same one. */
export function deliver(state: GameState, what: CrateState["what"], id: string, count: number): void {
  const crates = (state.crates ??= []), same = crates.find((c) => c.what === what && c.id === id);
  if (same) same.count += count;
  else crates.push({ uid: state.nextUid++, what, id, count });
}

export function unpackAction(state: GameState, uid: number): { result: ActionResult; events: SimEvent[] } {
  const crates = state.crates ?? [], at = crates.findIndex((c) => c.uid === uid);
  if (at < 0) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  const [{ what, id, count }] = crates.splice(at, 1);
  if (what === "hardware") state.hardware[id] = (state.hardware[id] ?? 0) + count;
  else if (what === "power") state.power.sources[id as PowerKind] = (state.power.sources[id as PowerKind] ?? 0) + count;
  else state.cooling.units[id as CoolingKind] = (state.cooling.units[id as CoolingKind] ?? 0) + count;
  return { result: { ok: true }, events: [{ type: "unpacked", what, id, count }] };
}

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
    space += h.space * crated(state, "hardware", h.id);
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
  inCrate = false,
): { result: ActionResult; events: SimEvent[] } {
  const def = HARDWARE_BY_ID.get(hardwareId);
  if (!def) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  if (def.era > state.era) return { result: { ok: false, reason: "era" }, events: [{ type: "refused", reason: "era" }] };
  const owned = (state.hardware[def.id] ?? 0) + crated(state, "hardware", def.id);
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
  if (inCrate) deliver(state, "hardware", def.id, actualCount);
  else state.hardware[def.id] = (state.hardware[def.id] ?? 0) + actualCount;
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
    const owned = (state.hardware[h.id] ?? 0) + crated(state, "hardware", h.id);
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
