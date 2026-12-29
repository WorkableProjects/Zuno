import { OFFLINE_RATE, paidOffline } from "../economy/progress";
import type { GameState, OfflineReport } from "../types";
import { companyNow } from "./company";
import { stepDatasets } from "./data";
import { stepTraining } from "./training";
import { stepServing } from "./serving";
import { stepContracts, fillContractOffers } from "./contracts";
import { checkEraAdvance } from "./model";
import { cap } from "./math";

/** Applies the normal company systems in coarse, deterministic slices without equipment wear. */
export function offline(state: GameState, seconds: number): OfflineReport {
  const paidS = paidOffline(Math.max(0, seconds), 0);
  const beforeMoney = state.money;
  const beforeTokens = state.lifetime.tokens;
  let trainingS = 0;
  const steps = Math.max(1, Math.min(3000, Math.ceil(paidS / 10)));
  const dt = steps > 0 ? paidS / steps : 0;
  for (let i = 0; i < steps && paidS > 0; i++) {
    state.clock.playedS += dt;
    state.clock.tick += Math.round(dt * 10);
    state.clock.day += dt / 86400;
    while (state.clock.day >= 1) { state.clock.day -= 1; state.clock.days++; state.feats.count.dayCycles++; }
    let c = companyNow(state);
    stepDatasets(state, dt, c.effects);
    if (state.training) {
      trainingS += dt;
      stepTraining(state, dt, c.trainTF, c.effects, []);
    }
    c = companyNow(state);
    // Offline sales use the same rates as online, scaled by the designed offline factor.
    const sales = { ...c.serving, dollarsPerS: c.serving.dollarsPerS * OFFLINE_RATE, sales: { ...c.serving.sales, tokensPerS: c.serving.sales.tokensPerS * OFFLINE_RATE, requestsPerS: c.serving.sales.requestsPerS * OFFLINE_RATE } };
    stepServing(state, dt, sales, c.facility.powerFactor);
    stepContracts(state, dt, c.serving.servingTF * OFFLINE_RATE, c.effects, c.ii, []);
    if (state.model.deployed) state.researchPoints += c.researchRate * OFFLINE_RATE * dt;
    checkEraAdvance(state, c.effects, []);
    if (state.era >= 2) fillContractOffers(state);
  }
  const report: OfflineReport = {
    seconds,
    paidS,
    money: cap(state.money - beforeMoney),
    tokens: cap(state.lifetime.tokens - beforeTokens),
    trainingS,
  };
  state.offline.last = report;
  state.feats.count.offlineCollects++;
  if (paidS >= 8 * 3600) state.feats.count.fullCapCollects++;
  return report;
}
