/**
 * Contracts for Release 0.1: the hand-written first customer and 10 templates for eras 1 and 2.
 * All numeric ranges come from economy/market.ts (CONTRACT_BUDGET).
 */
import { CONTRACT_BUDGET, TRUST_MOVES } from "../economy/market";
import type { ContractDef, ContractTemplate, EraId } from "../types";

const rowFor = (era: EraId) => {
  const row = CONTRACT_BUDGET.find((b) => b.era === era && !b.enterprise);
  if (!row) throw new Error(`Missing CONTRACT_BUDGET row for era ${era}`);
  return row;
};

const era1 = rowFor(1);
const era2 = rowFor(2);

/** Fixed first paying customer, guaranteed completable without a deadline once deployed. */
export const FIRST_CUSTOMER: ContractDef = {
  id: "first-customer",
  client: "Corner Print Shop",
  text: "Check short flyer drafts and guess missing letters before each print run.",
  era: 1,
  enterprise: false,
  skills: [],
  ii: 0.5,
  requests: 20,
  pay: 40,
  deadlineS: null,
  trust: TRUST_MOVES.contract,
};

function template(id: string, era: EraId, client: string, text: string): ContractTemplate {
  const b = era === 1 ? era1 : era2;
  return {
    id,
    client,
    text,
    era,
    enterprise: false,
    skills: [],
    ii: b.ii,
    requests: b.requests,
    pay: b.pay,
    deadlineS: b.deadlineS,
    trust: b.trust,
  };
}

export const CONTRACTS: readonly ContractTemplate[] = [
  // Era 1 (Desk)
  template("ct-e1-01", 1, "Harbor Ledger", "Sort short invoice notes and suggest the next label."),
  template("ct-e1-02", 1, "Elm Street Bakery", "Clean up daily order lists for the early counter crew."),
  template("ct-e1-03", 1, "Barrow Bike Repair", "Match part numbers typed in a hurry to shelf names."),
  template("ct-e1-04", 1, "Oakridge Library", "Complete cut-off shelf titles from old card scans."),
  template("ct-e1-05", 1, "Canal Weather Log", "Fill missing station notes in hourly river records."),

  // Era 2 (Garage)
  template("ct-e2-01", 2, "Redwood Tool Supply", "Draft plain short replies for stock questions."),
  template("ct-e2-02", 2, "Gravel Road Freight", "Group overnight dock receipts into simple morning lists."),
  template("ct-e2-03", 2, "Northside Clinic Desk", "Standardize appointment reminders without missing times."),
  template("ct-e2-04", 2, "Quarry Radio Club", "Tidy up messy listener call logs into readable tables."),
  template("ct-e2-05", 2, "Pier Nine Hardware", "Tag short customer reviews by tool type and finish."),
];
