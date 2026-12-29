/**
 * Datasets: gathering and cleaning run as timed jobs priced by economy/model.ts.
 */
import { mulOf, type Fold } from "../economy/effects";
import { DATA_SOURCES, cleanSeconds, gatherRate } from "../economy/model";
import type { DataKind, DataSource, DatasetState, GameState } from "../types";
import type { ActionResult, SimEvent } from "./api";
import { cap, clamp } from "./math";

export function totalDataTB(state: GameState): number {
  let sum = 0;
  for (const d of state.datasets) {
    if (!d.job || d.job.kind !== "gather") sum += d.amountTB;
  }
  return sum;
}

export function readyDatasets(state: GameState, uids: readonly number[]): DatasetState[] {
  const set = new Set(uids);
  return state.datasets.filter((d) => set.has(d.uid) && d.job === null && d.amountTB > 0);
}

export function gatherDataAction(
  state: GameState,
  kind: DataKind,
  source: DataSource,
  amountTB: number,
  effects: Fold,
  incomePerS: number,
  storageCap: number,
): { result: ActionResult; events: SimEvent[] } {
  if (!(amountTB > 0) || !Number.isFinite(amountTB)) {
    return { result: { ok: false, reason: "invalid" }, events: [{ type: "refused", reason: "invalid" }] };
  }
  let usedTB = 0;
  for (const d of state.datasets) usedTB += d.amountTB;
  if (usedTB + amountTB > storageCap && storageCap > 0) {
    // Allow gathering if the player has zero storage cap or fits within storage.
    if (usedTB >= storageCap) {
      return { result: { ok: false, reason: "storage" }, events: [{ type: "refused", reason: "storage" }] };
    }
  }
  const src = DATA_SOURCES[source];
  const rate = gatherRate(state.era, source, mulOf(effects, "dataRate"));
  const crawlRate = gatherRate(state.era, "crawl", mulOf(effects, "dataRate"));
  const crawlS = amountTB / Math.max(1e-12, crawlRate);
  const cost = src.incomeS > 0 ? Math.max(0, incomePerS) * src.incomeS * (crawlS / 90) : 0;
  if (cost > state.money) {
    return { result: { ok: false, reason: "money" }, events: [{ type: "refused", reason: "money" }] };
  }
  if (cost > 0) state.money = cap(state.money - cost);
  const durationS = Math.max(0.1, amountTB / Math.max(1e-12, rate));
  const dataset: DatasetState = {
    uid: state.nextUid++,
    kind,
    source,
    amountTB,
    quality: src.quality,
    licensed: src.licensed,
    fromUsers: source === "users",
    job: { kind: "gather", leftS: durationS, totalS: durationS },
    touched: false,
  };
  state.datasets.push(dataset);
  return { result: { ok: true }, events: [] };
}

export function cleanDataAction(
  state: GameState,
  uid: number,
  targetQuality: number,
  effects: Fold,
): { result: ActionResult; events: SimEvent[] } {
  const d = state.datasets.find((x) => x.uid === uid);
  if (!d) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  if (d.job) return { result: { ok: false, reason: "busy" }, events: [{ type: "refused", reason: "busy" }] };
  const goal = clamp(targetQuality, 0, 1);
  if (goal <= d.quality) return { result: { ok: false, reason: "invalid" }, events: [{ type: "refused", reason: "invalid" }] };
  const crawlRate = gatherRate(state.era, "crawl", mulOf(effects, "dataRate"));
  const gatherS = d.amountTB / Math.max(1e-12, crawlRate);
  const durationS = Math.max(0.1, cleanSeconds(gatherS, d.quality, goal));
  d.job = { kind: "clean", leftS: durationS, totalS: durationS };
  d.touched = true;
  return { result: { ok: true }, events: [] };
}

export function deleteDataAction(
  state: GameState,
  uid: number,
): { result: ActionResult; events: SimEvent[] } {
  const idx = state.datasets.findIndex((x) => x.uid === uid);
  if (idx < 0) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  state.datasets.splice(idx, 1);
  return { result: { ok: true }, events: [] };
}

export function stepDatasets(state: GameState, dt: number, effects: Fold): void {
  const crawlRate = gatherRate(state.era, "crawl", mulOf(effects, "dataRate"));
  for (const d of state.datasets) {
    if (!d.job) continue;
    d.job.leftS -= dt;
    if (d.job.leftS <= 0) {
      if (d.job.kind === "gather") {
        state.lifetime.dataTB = cap(state.lifetime.dataTB + d.amountTB);
      } else {
        // The job's duration encodes the selected target. This survives save/load and worker restarts.
        const gatherS = Math.max(1e-12, d.amountTB / Math.max(1e-12, crawlRate));
        const startHard = 0.1 / (1.01 - clamp(d.quality, 0, 1));
        const endQ = 1.01 - 0.1 / (startHard + d.job.totalS / (gatherS * 1.25));
        d.quality = clamp(Math.max(d.quality, endQ), 0, 1);
      }
      d.job = null;
    }
  }
}

export function weightedQuality(datasets: readonly DatasetState[]): number {
  let total = 0;
  let weighted = 0;
  for (const d of datasets) {
    total += d.amountTB;
    weighted += d.quality * d.amountTB;
  }
  return total > 0 ? clamp(weighted / total, 0, 1) : 0;
}
