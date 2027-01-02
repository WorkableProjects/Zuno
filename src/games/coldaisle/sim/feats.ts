/**
 * Updates feat bests, streaks, flags and missables for Release 0.1.
 */
import type { GameState, MissableId, MissableState, SkillId } from "../types";
import type { SimEvent } from "./api";

export function setMissable(
  state: GameState,
  id: MissableId,
  nextState: MissableState,
  events: SimEvent[],
): void {
  const cur = state.feats.missables[id];
  if (cur !== "open" || nextState === "open") return;
  state.feats.missables[id] = nextState;
  events.push({ type: "missable", id, state: nextState });
}

export function syncFeats(
  state: GameState,
  ii: number,
  utilisation: number,
  pueValue: number,
  heatW: number,
  dt: number,
  events: SimEvent[],
): void {
  if (state.era > state.feats.best.era) state.feats.best.era = state.era;
  if (state.model.pM > state.feats.best.pM) state.feats.best.pM = state.model.pM;
  if (ii > state.feats.best.ii) state.feats.best.ii = ii;
  if (state.model.contextTokens > state.feats.best.contextTokens) {
    state.feats.best.contextTokens = state.model.contextTokens;
  }
  if (state.plots.length > state.feats.best.plots) {
    state.feats.best.plots = state.plots.length;
  }
  if (state.servers.length > state.feats.best.serversAtOnce) {
    state.feats.best.serversAtOnce = state.servers.length;
  }
  if (heatW > 1e5 && (state.feats.bestPue === null || pueValue < state.feats.bestPue)) {
    state.feats.bestPue = pueValue;
  }
  for (const id of Object.keys(state.model.skills) as SkillId[]) {
    if (state.model.skills[id] > state.feats.bestSkill[id]) {
      state.feats.bestSkill[id] = state.model.skills[id];
    }
  }
  if (dt > 0) {
    if (utilisation >= 0.95) {
      state.feats.streakS.highUtil += dt;
      if (state.feats.streakS.highUtil > state.feats.best.highUtilS) {
        state.feats.best.highUtilS = state.feats.streakS.highUtil;
      }
    } else {
      state.feats.streakS.highUtil = 0;
    }
    if (state.trust.uptime >= 0.99999) {
      state.feats.streakS.fiveNines += dt;
      if (state.feats.streakS.fiveNines > state.feats.best.fiveNinesS) {
        state.feats.best.fiveNinesS = state.feats.streakS.fiveNines;
      }
    } else {
      state.feats.streakS.fiveNines = 0;
    }
  }
  if (state.model.pM >= 1 && state.model.firstWords === null && state.model.progress > 0) {
    state.model.firstWords = "hello world";
    events.push({ type: "fact", flag: null });
  }
}
