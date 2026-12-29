/**
 * Model Intelligence Index, design, era advancement, skill checks and deploy rules.
 */
import { SKILLS } from "../data";
import { addOf, mulOf, type Fold } from "../economy/effects";
import { ERA_IDS, FEATURES_BY_ERA, GATE_PM, gateOpen } from "../economy/eras";
import { contextTokens, iiParts, intelligence } from "../economy/model";
import { holdGB, trainGB } from "../economy/size";
import type { EraId, FeatureId, GameState, LimitId, SkillId, SkillLevel } from "../types";
import type { ActionResult, ModelView, SimEvent } from "./api";
import { totalDataTB } from "./data";

export function currentII(state: GameState, effects: Fold): number {
  const researchII = state.model.researchII + addOf(effects, "iiBonus");
  return intelligence(state.model.pM, state.model.dataQuality, state.model.progress, researchII);
}

export function currentIIParts(state: GameState, effects: Fold) {
  const researchII = state.model.researchII + addOf(effects, "iiBonus");
  return iiParts(state.model.pM, state.model.dataQuality, state.model.progress, researchII);
}

export function designModelAction(
  state: GameState,
  pM: number,
  skills: SkillId[],
  name?: string,
): { result: ActionResult; events: SimEvent[] } {
  if (!(pM > 0) || !Number.isFinite(pM)) {
    return { result: { ok: false, reason: "invalid" }, events: [{ type: "refused", reason: "invalid" }] };
  }
  if (state.training) {
    return { result: { ok: false, reason: "busy" }, events: [{ type: "refused", reason: "busy" }] };
  }
  const maxPM = state.era < 10 ? GATE_PM[state.era] : 1_500_000_000;
  if (pM > maxPM) {
    return { result: { ok: false, reason: "era" }, events: [{ type: "refused", reason: "era" }] };
  }
  // The old model goes on selling until the new one has been trained.
  if (pM === state.model.pM) delete state.model.designPM;
  else state.model.designPM = pM;
  if (name !== undefined && name.trim().length > 0) {
    state.model.name = name.trim().slice(0, 48);
  }
  state.model.targetSkills = [...skills];
  return { result: { ok: true }, events: [] };
}

export function deployAction(state: GameState): { result: ActionResult; events: SimEvent[] } {
  if (state.model.pM <= 0 || state.model.progress <= 0) {
    return { result: { ok: false, reason: "notNow" }, events: [{ type: "refused", reason: "notNow" }] };
  }
  state.model.deployed = true;
  if (state.model.firstWords === null) {
    state.model.firstWords = state.model.pM >= 1 ? "hello world" : "e";
  }
  return { result: { ok: true }, events: [] };
}

export function checkEraAdvance(
  state: GameState,
  effects: Fold,
  events: SimEvent[],
): void {
  const ii = currentII(state, effects);
  // Release 0.1 supports eras 1 and 2; advance smoothly up to era 2 (and further when unlocked).
  while (state.era < 2) {
    const nextEra = (state.era + 1) as EraId;
    if (!gateOpen(nextEra, state.model.pM, ii)) break;
    state.era = nextEra;
    state.model.contextTokens = contextTokens(
      state.era,
      state.model.skills.memory,
      mulOf(effects, "contextLength"),
    );
    if (state.era > state.feats.best.era) {
      state.feats.best.era = state.era;
      state.feats.eraAtS[state.era] = state.clock.playedS;
    }
    for (const [feat, eraReq] of Object.entries(FEATURES_BY_ERA) as [FeatureId, EraId][]) {
      if (eraReq <= state.era && !state.features.includes(feat)) {
        state.features.push(feat);
        events.push({ type: "feature", feature: feat });
      }
    }
    events.push({ type: "era", era: state.era });
  }
  for (const id of ERA_IDS) {
    if (id === state.era && state.feats.eraAtS[id] === undefined) {
      state.feats.eraAtS[id] = state.clock.playedS;
    }
  }
}

export function buildNextSkills(
  state: GameState,
  ii: number,
  computeTF: number,
): ModelView["nextSkills"] {
  const dataTB = totalDataTB(state);
  return SKILLS.map((def) => {
    const cur = state.model.skills[def.id];
    const nextLevel = Math.min(5, cur + 1) as SkillLevel;
    const need = def.levels[nextLevel - 1];
    const missing: LimitId[] = [];
    if (cur >= 5) {
      return { skill: def.id, level: 5 as SkillLevel, ready: false, missing: [] };
    }
    if (ii < need.ii) missing.push("intelligence");
    if (dataTB < need.dataTB) missing.push("data");
    if (computeTF <= 0) missing.push("compute");
    return {
      skill: def.id,
      level: nextLevel,
      ready: def.era <= state.era && missing.length === 0,
      missing,
    };
  });
}

export function buildModelView(
  state: GameState,
  effects: Fold,
  haveGB: number,
  computeTF: number,
  tokensPerS: number,
  dollarsPerS: number,
): ModelView {
  const ii = currentII(state, effects);
  return {
    model: state.model,
    ii,
    iiParts: currentIIParts(state, effects),
    holdGB: holdGB(state.model.pM, state.model.precision),
    trainGB: trainGB(state.model.designPM ?? state.model.pM),
    haveGB,
    tokensPerS,
    costPerToken: tokensPerS > 0 ? dollarsPerS / tokensPerS : 0,
    nextSkills: buildNextSkills(state, ii, computeTF),
  };
}
