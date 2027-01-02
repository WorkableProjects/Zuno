/**
 * Contracts: offer generation from data/contracts.ts templates, qualification checks,
 * accepting/dropping, serving progress, deadlines and completion payouts.
 */
import { CONTRACTS, CONTRACT_BY_ID, FIRST_CUSTOMER } from "../data";
import { mulOf, type Fold } from "../economy/effects";
import { TOKENS_PER_REQUEST, tokensPerTF } from "../economy/eras";
import { CONTRACT, CONTRACT_COMPUTE_SHARE, TRUST_MOVES, moveTrust } from "../economy/market";
import { RESEARCH_BONUS_S, researchPerS } from "../economy/progress";
import type { ContractState, ContractTemplate, GameState } from "../types";
import type { ActionResult, ContractView, SimEvent } from "./api";
import { cap, int, range } from "./math";

export function isContractQualified(
  state: GameState,
  contract: ContractState,
  ii: number,
): boolean {
  if (ii < contract.ii) return false;
  for (const req of contract.skills) {
    if (state.model.skills[req.skill] < req.level) return false;
  }
  return true;
}

function templateMeta(templateId: string): { client: string; text: string } {
  if (templateId === FIRST_CUSTOMER.id) {
    return { client: FIRST_CUSTOMER.client, text: FIRST_CUSTOMER.text };
  }
  const tpl = CONTRACT_BY_ID.get(templateId);
  return {
    client: tpl?.client ?? templateId,
    text: tpl?.text ?? "",
  };
}

export function buildContractView(
  state: GameState,
  contract: ContractState,
  ii: number,
): ContractView {
  const meta = templateMeta(contract.templateId);
  return {
    ...contract,
    client: meta.client,
    text: meta.text,
    progress: contract.requests > 0 ? Math.min(1, contract.served / contract.requests) : 0,
    dueInS: contract.dueS === null ? null : Math.max(0, contract.dueS - state.clock.playedS),
    qualified: isContractQualified(state, contract, ii),
  };
}

export function acceptContractAction(
  state: GameState,
  uid: number,
  ii: number,
): { result: ActionResult; events: SimEvent[] } {
  const idx = state.market.offers.findIndex((c) => c.uid === uid);
  if (idx < 0) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  const offer = state.market.offers[idx];
  if (!isContractQualified(state, offer, ii)) {
    return { result: { ok: false, reason: "intelligence" }, events: [{ type: "refused", reason: "intelligence" }] };
  }
  state.market.offers.splice(idx, 1);
  offer.status = "active";
  state.market.active.push(offer);
  if (state.story.firstCustomer === null && offer.templateId === FIRST_CUSTOMER.id) {
    state.story.firstCustomer = { uid: offer.uid, lost: false };
  }
  if (offer.enterprise) state.feats.count.enterpriseSigned++;
  return {
    result: { ok: true },
    events: [{ type: "contract", uid: offer.uid, status: "active" }],
  };
}

export function dropContractAction(
  state: GameState,
  uid: number,
): { result: ActionResult; events: SimEvent[] } {
  const idx = state.market.active.findIndex((c) => c.uid === uid);
  if (idx < 0) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  const [dropped] = state.market.active.splice(idx, 1);
  dropped.status = "failed";
  if (state.story.firstCustomer?.uid === dropped.uid) {
    state.story.firstCustomer.lost = true;
  }
  state.trust.score = moveTrust(state.trust.score, TRUST_MOVES.brokenContract);
  return {
    result: { ok: true },
    events: [{ type: "contract", uid: dropped.uid, status: "failed" }],
  };
}

function finishContract(
  state: GameState,
  contract: ContractState,
  effects: Fold,
  ii: number,
  events: SimEvent[],
): void {
  contract.status = "done";
  const pay = contract.pay * mulOf(effects, "contractPay");
  state.money = cap(state.money + pay);
  state.lifetime.money = cap(state.lifetime.money + pay);
  state.lifetime.contractsDone++;
  const trustGain = (contract.enterprise ? TRUST_MOVES.enterprise : TRUST_MOVES.contract) * mulOf(effects, "trust");
  state.trust.score = moveTrust(state.trust.score, trustGain);
  state.researchPoints += researchPerS(ii, mulOf(effects, "researchRate")) * RESEARCH_BONUS_S.contract;
  events.push({ type: "contract", uid: contract.uid, status: "done" });
}

export function advanceContracts(
  state: GameState,
  requests: number,
  effects: Fold,
  ii: number,
  events: SimEvent[],
): void {
  if (requests <= 0 || state.market.active.length === 0) return;
  const remaining: ContractState[] = [];
  let left = requests;
  for (const contract of state.market.active) {
    const need = contract.requests - contract.served;
    if (left > 0 && need > 0) {
      const give = Math.min(need, left);
      contract.served += give;
      left -= give;
    }
    if (contract.served >= contract.requests) {
      finishContract(state, contract, effects, ii, events);
    } else {
      remaining.push(contract);
    }
  }
  state.market.active = remaining;
}

export function fillContractOffers(state: GameState): void {
  if (state.era < 2 && state.lifetime.contractsDone === 0 && state.market.offers.length > 0) {
    return;
  }
  const desired = CONTRACT.normal.offers;
  if (state.market.offers.length >= desired) return;
  const pool: readonly ContractTemplate[] = CONTRACTS.filter((t) => t.era <= state.era && !t.enterprise);
  if (pool.length === 0) return;
  while (state.market.offers.length < desired) {
    const tpl = pool[int(state.rng, 0, pool.length - 1)];
    const requests = Math.max(1, Math.round(range(state.rng, tpl.requests[0], tpl.requests[1])));
    const pay = Math.max(1, Math.round(range(state.rng, tpl.pay[0], tpl.pay[1])));
    const ii = range(state.rng, tpl.ii[0], tpl.ii[1]);
    const deadlineSpan = range(state.rng, tpl.deadlineS[0], tpl.deadlineS[1]);
    state.market.offers.push({
      uid: state.nextUid++,
      templateId: tpl.id,
      enterprise: tpl.enterprise,
      ii,
      skills: [...tpl.skills],
      requests,
      served: 0,
      pay,
      dueS: state.clock.playedS + deadlineSpan,
      status: "offered",
    });
  }
}

export function stepContracts(
  state: GameState,
  dt: number,
  servingTF: number,
  effects: Fold,
  ii: number,
  events: SimEvent[],
): void {
  if (state.market.active.length > 0 && servingTF > 0) {
    const contractReqPerS =
      (servingTF * CONTRACT_COMPUTE_SHARE * tokensPerTF(state.era)) / TOKENS_PER_REQUEST[state.era - 1];
    advanceContracts(state, contractReqPerS * dt, effects, ii, events);
  }
  if (state.market.active.length > 0) {
    const keep: ContractState[] = [];
    for (const contract of state.market.active) {
      if (contract.dueS !== null && state.clock.playedS >= contract.dueS) {
        contract.status = "failed";
        if (state.story.firstCustomer?.uid === contract.uid) {
          state.story.firstCustomer.lost = true;
        }
        state.trust.score = moveTrust(state.trust.score, TRUST_MOVES.brokenContract);
        events.push({ type: "contract", uid: contract.uid, status: "failed" });
      } else {
        keep.push(contract);
      }
    }
    state.market.active = keep;
  }
  if (state.era >= 2 || state.lifetime.contractsDone > 0) {
    fillContractOffers(state);
  }
}
