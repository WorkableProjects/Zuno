/**
 * Serving, pricing, queue, trust movement and hand-served prompts from economy/market.ts.
 */
import { mulOf, type Fold } from "../economy/effects";
import { TOKENS_PER_REQUEST, demandTF } from "../economy/eras";
import {
  PATIENCE_S,
  PRICE_MAX,
  PRICE_MIN,
  QUEUE_S,
  TRUST_MOVES,
  handServe,
  moveTrust,
  queueWait,
  sell,
  trustDemand,
  trustFades,
  type Sales,
} from "../economy/market";
import { sizeSpeed, skillDemand } from "../economy/model";
import { serveSync } from "../economy/size";
import type { GameState } from "../types";
import type { ActionResult, SimEvent } from "./api";
import { cap, clamp } from "./math";

export interface ServingMetrics {
  pull: number;
  demandTF: number;
  servingTF: number;
  freeTF: number;
  sales: Sales;
  dollarsPerS: number;
  utilisation: number;
}

export function skillLevelTotal(state: GameState): number {
  let sum = 0;
  for (const v of Object.values(state.model.skills)) sum += v;
  return sum;
}

export function servingMetrics(
  state: GameState,
  effects: Fold,
  computeTF: number,
  bandwidth: number,
  ii: number,
  runningCostShare: number,
): ServingMetrics {
  const trainShare = state.training ? state.training.computeShare : 0;
  const sync = clamp(bandwidth / Math.max(1e-9, serveSync(state.model.pM, state.model.precision)), 0.3, 1);
  const servingTF = state.model.deployed
    ? Math.max(0, computeTF * (1 - trainShare) * sizeSpeed(state.model.pM, state.model.precision) * mulOf(effects, "serveSpeed") * sync)
    : 0;
  const pull = trustDemand(state.trust.score, state.era) * skillDemand(skillLevelTotal(state)) * mulOf(effects, "demand");
  const demand = demandTF(ii) * pull;
  const contractShare = state.market.active.length > 0 ? 0.3 : 0;
  const freeTF = servingTF * (1 - contractShare);
  const sales = sell(freeTF, demand, state.market.price, state.era, mulOf(effects, "tokenPrice"));
  const dollarsPerS = sales.dollarsPerS * (1 - runningCostShare);
  const utilisation = servingTF > 0 ? clamp(sales.soldTF / servingTF, 0, 1) : 0;
  return {
    pull,
    demandTF: demand,
    servingTF,
    freeTF,
    sales,
    dollarsPerS,
    utilisation,
  };
}

export function setPriceAction(
  state: GameState,
  price: number,
): { result: ActionResult; events: SimEvent[] } {
  if (!Number.isFinite(price) || price <= 0) {
    return { result: { ok: false, reason: "invalid" }, events: [{ type: "refused", reason: "invalid" }] };
  }
  state.market.price = clamp(price, PRICE_MIN, PRICE_MAX);
  return { result: { ok: true }, events: [] };
}

export function handServeAction(
  state: GameState,
  dollarsPerS: number,
): { result: ActionResult; events: SimEvent[] } {
  if (!state.model.deployed) {
    return { result: { ok: false, reason: "notBooted" }, events: [{ type: "refused", reason: "notBooted" }] };
  }
  const earned = handServe(dollarsPerS);
  const tokens = TOKENS_PER_REQUEST[state.era - 1];
  state.money = cap(state.money + earned);
  state.lifetime.money = cap(state.lifetime.money + earned);
  state.lifetime.tokens = cap(state.lifetime.tokens + tokens);
  state.lifetime.requestsServed = cap(state.lifetime.requestsServed + 1);
  if (state.market.queue > 0) state.market.queue = Math.max(0, state.market.queue - 1);
  if (state.feats.count.apiCustomers === 0) state.feats.count.apiCustomers = 1;
  return {
    result: { ok: true },
    events: [{ type: "token", count: tokens }],
  };
}

export function stepServing(
  state: GameState,
  dt: number,
  metrics: ServingMetrics,
  powerFactor: number,
): void {
  const earned = metrics.dollarsPerS * dt;
  const tokens = metrics.sales.tokensPerS * dt;
  const reqs = metrics.sales.requestsPerS * dt;
  state.money = cap(state.money + earned);
  state.lifetime.money = cap(state.lifetime.money + earned);
  state.lifetime.tokens = cap(state.lifetime.tokens + tokens);
  state.lifetime.requestsServed = cap(state.lifetime.requestsServed + reqs);
  if (metrics.sales.tokensPerS > 0 && state.feats.count.apiCustomers === 0) {
    state.feats.count.apiCustomers = 1;
  }
  state.market.demand = metrics.sales.requestsPerS;

  const maxQueue = Math.max(1, metrics.sales.requestsPerS * QUEUE_S);
  if (metrics.sales.turnedAwayTF > 0 && state.model.deployed) {
    const incoming = Math.max(0, metrics.sales.requestsPerS * dt * 0.25);
    const nextQueue = state.market.queue + incoming;
    if (nextQueue > maxQueue) {
      state.lifetime.requestsRejected = cap(state.lifetime.requestsRejected + (nextQueue - maxQueue));
      state.market.queue = maxQueue;
      state.trust.score = moveTrust(state.trust.score, (TRUST_MOVES.turnedAwayMinute * dt) / 60);
    } else {
      state.market.queue = nextQueue;
    }
    const wait = queueWait(state.market.queue, metrics.sales.requestsPerS);
    if (wait > PATIENCE_S) {
      state.trust.score = moveTrust(state.trust.score, (TRUST_MOVES.turnedAwayMinute * dt) / 60);
    }
  } else {
    const drain = Math.max(0.2, metrics.sales.requestsPerS) * dt;
    state.market.queue = Math.max(0, state.market.queue - drain);
  }

  state.trust.uptime = state.model.deployed ? clamp(state.trust.uptime * 0.999 + powerFactor * 0.001, 0, 1) : state.trust.uptime;
  if (state.era > 1) {
    state.trust.score = trustFades(state.trust.score, dt);
  }
}
