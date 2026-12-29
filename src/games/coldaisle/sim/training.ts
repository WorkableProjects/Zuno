/**
 * Training jobs: data and memory checks, seeded bestStop, overfitting, loss curve,
 * stop/complete scoring using ONLY the datasets assigned to the job.
 */
import { mulOf, type Fold } from "../economy/effects";
import { dataNeedTB, trainNeedTF } from "../economy/eras";
import {
  BEST_STOP_WINDOW,
  OVERFIT_FROM,
  bestStop,
  dataQuality,
  progressAt,
  testLoss,
  trainLoss,
} from "../economy/model";
import { RESEARCH_BONUS_S, researchPerS } from "../economy/progress";
import { trainGB } from "../economy/size";
import type { GameState } from "../types";
import type { ActionResult, SimEvent } from "./api";
import { readyDatasets, weightedQuality } from "./data";
import { clamp, next } from "./math";
import { currentII } from "./model";

export function startTrainingAction(
  state: GameState,
  datasetUids: readonly number[],
  computeShare: number,
  computeTF: number,
  memoryGB: number,
): { result: ActionResult; events: SimEvent[] } {
  if (state.training) {
    return { result: { ok: false, reason: "busy" }, events: [{ type: "refused", reason: "busy" }] };
  }
  const data = readyDatasets(state, datasetUids);
  if (data.length === 0) {
    return { result: { ok: false, reason: "data" }, events: [{ type: "refused", reason: "data" }] };
  }
  const haveTB = data.reduce((sum, d) => sum + d.amountTB, 0);
  const pM = state.model.designPM ?? state.model.pM;
  if (haveTB < dataNeedTB(pM)) {
    return { result: { ok: false, reason: "data" }, events: [{ type: "refused", reason: "data" }] };
  }
  const needMem = trainGB(pM);
  if (memoryGB < needMem) {
    state.feats.count.oversizeStarts++;
    return { result: { ok: false, reason: "memory" }, events: [{ type: "refused", reason: "memory" }] };
  }
  if (computeTF <= 0) {
    return { result: { ok: false, reason: "compute" }, events: [{ type: "refused", reason: "compute" }] };
  }
  const share = clamp(computeShare, 0.05, 0.95);
  const needTF = trainNeedTF(pM);
  const stopRatio = bestStop(next(state.rng));
  const estTFs = Math.max(1e-9, computeTF * share);
  state.training = {
    pM,
    datasetUids: data.map((d) => d.uid),
    computeShare: share,
    elapsedS: 0,
    doneTF: 0,
    needTF,
    loss: [trainLoss(0)],
    bestStopS: (needTF * stopRatio) / estTFs,
    checkpointS: 0,
    crashed: false,
  };
  state.feats.count.trainingRuns++;
  return { result: { ok: true }, events: [] };
}

export function setComputeShareAction(
  state: GameState,
  share: number,
): { result: ActionResult; events: SimEvent[] } {
  if (!state.training) {
    return { result: { ok: false, reason: "empty" }, events: [{ type: "refused", reason: "empty" }] };
  }
  state.training.computeShare = clamp(share, 0.05, 0.95);
  return { result: { ok: true }, events: [] };
}

function finalizeTraining(state: GameState, effects: Fold, events: SimEvent[]): void {
  const job = state.training;
  if (!job) return;
  const usedDatasets = readyDatasets(state, job.datasetUids);
  const usedTB = usedDatasets.reduce((sum, d) => sum + d.amountTB, 0);
  const clean = weightedQuality(usedDatasets);
  const doneRatio = job.needTF > 0 ? job.doneTF / job.needTF : 0;
  const bestRatio = job.elapsedS > 0 ? clamp((job.bestStopS / Math.max(1e-9, job.elapsedS)) * doneRatio, 0.88, 1.12) : 1;

  state.model.pM = job.pM;
  delete state.model.designPM;
  state.model.dataQuality = dataQuality(clean, usedTB, job.pM);
  state.model.progress = progressAt(doneRatio, bestRatio);
  if (doneRatio >= OVERFIT_FROM * bestRatio) {
    state.feats.flags.overfit = true;
  } else if (doneRatio >= bestRatio - BEST_STOP_WINDOW && doneRatio <= bestRatio + BEST_STOP_WINDOW) {
    state.feats.flags.earlyStop = true;
  }
  if (usedDatasets.length > 0 && usedDatasets.every((d) => d.licensed)) {
    state.feats.flags.licensedRun = true;
  }
  if (usedDatasets.length > 0 && usedDatasets.every((d) => d.quality >= 0.95)) {
    state.feats.flags.cleanRun = true;
  }
  if (usedDatasets.length > 0 && usedDatasets.every((d) => d.quality <= 0.5 && !d.touched)) {
    state.feats.flags.unfilteredRun = true;
  }
  if (job.elapsedS > state.feats.best.trainingRunS) {
    state.feats.best.trainingRunS = job.elapsedS;
  }
  const ii = currentII(state, effects);
  state.researchPoints += researchPerS(ii, mulOf(effects, "researchRate")) * RESEARCH_BONUS_S.training;
  state.model.deployed = false;
  state.training = null;
  events.push({ type: "trainingDone", ii });
}

export function stopTrainingAction(
  state: GameState,
  effects: Fold,
): { result: ActionResult; events: SimEvent[] } {
  if (!state.training) {
    return { result: { ok: false, reason: "empty" }, events: [{ type: "refused", reason: "empty" }] };
  }
  const events: SimEvent[] = [];
  finalizeTraining(state, effects, events);
  return { result: { ok: true }, events };
}

export function stepTraining(
  state: GameState,
  dt: number,
  trainTF: number,
  effects: Fold,
  events: SimEvent[],
): void {
  const job = state.training;
  if (!job) return;
  const speed = Math.max(0, trainTF * job.computeShare);
  job.elapsedS += dt;
  job.doneTF += speed * dt;
  const ratio = job.needTF > 0 ? job.doneTF / job.needTF : 0;
  // Auto-stop right past overfit threshold only if player didn't stop? Let the player overfit up to 1.45x so overfitting is real.
  if (job.loss.length < 120 && (state.clock.tick % 10 === 0 || dt >= 1)) {
    const val = testLoss(ratio, 1);
    job.loss.push(val > 0 ? val : trainLoss(ratio));
  }
  if (job.bestStopS > 0 && speed > 0) {
    // Keep bestStopS aligned in wall seconds as hardware changes while training.
    const currentRemaining = Math.max(0, job.needTF - job.doneTF);
    if (job.doneTF < job.needTF) {
      const estTotalS = job.elapsedS + currentRemaining / speed;
      // Only gently blend initial estimate ratio if bestStopS was initialized.
      if (job.elapsedS <= dt) {
        const initRatio = clamp((job.bestStopS * speed) / Math.max(1e-9, job.needTF), 0.88, 1.12);
        job.bestStopS = estTotalS * initRatio;
      }
    }
  }
  if (ratio >= 1.5) {
    finalizeTraining(state, effects, events);
  }
}
