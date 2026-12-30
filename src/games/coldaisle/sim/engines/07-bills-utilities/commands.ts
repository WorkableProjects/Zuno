import type { CommandResult } from "../../schema";
import { US_STATE_ENERGY_RATES_2026, type BillStatus, type BillsUtilitiesState } from "./schema";

export type BillsUtilitiesCommand =
  | { type: "bills/setStateRate"; stateCode: string }
  | { type: "bills/addBill"; id: string; label: string; amountDollars: number; dueTick: number }
  | { type: "bills/payBill"; billId: string }
  | { type: "bills/setStatus"; billId: string; status: BillStatus };

export function handleCommand(
  state: BillsUtilitiesState,
  cmd: BillsUtilitiesCommand,
): CommandResult<void> {
  switch (cmd.type) {
    case "bills/setStateRate": {
      const rate = US_STATE_ENERGY_RATES_2026[cmd.stateCode];
      if (rate === undefined) {
        return {
          ok: false,
          reasonCode: "INVALID_ARG",
          userMessage: `unknown state code ${cmd.stateCode}`,
          reactions: [],
        };
      }
      state.activeStateCode = cmd.stateCode;
      state.rateCentsPerKwh = rate;
      return { ok: true, reactions: [{ tier: "micro", type: "bills/rateChanged", targetId: cmd.stateCode }] };
    }
    case "bills/addBill": {
      if (cmd.amountDollars < 0) {
        return { ok: false, reasonCode: "INVALID_ARG", userMessage: "negative bill amount", reactions: [] };
      }
      state.bills.push({
        id: cmd.id,
        label: cmd.label,
        amountDollars: cmd.amountDollars,
        dueTick: cmd.dueTick,
        status: "current",
        lateFeeDollars: 0,
      });
      return { ok: true, reactions: [{ tier: "micro", type: "bills/added", targetId: cmd.id }] };
    }
    case "bills/payBill": {
      const idx = state.bills.findIndex((b) => b.id === cmd.billId);
      if (idx === -1) {
        return { ok: false, reasonCode: "UNKNOWN_TARGET", userMessage: `bill ${cmd.billId} not found`, reactions: [] };
      }
      state.bills.splice(idx, 1);
      state.shutoffActive = state.bills.some((b) => b.status === "shutoff");
      return { ok: true, reactions: [{ tier: "meso", type: "bills/paid", targetId: cmd.billId }] };
    }
    case "bills/setStatus": {
      const bill = state.bills.find((b) => b.id === cmd.billId);
      if (!bill) {
        return { ok: false, reasonCode: "UNKNOWN_TARGET", userMessage: `bill ${cmd.billId} not found`, reactions: [] };
      }
      bill.status = cmd.status;
      state.shutoffActive = state.bills.some((b) => b.status === "shutoff");
      return {
        ok: true,
        reactions: [
          {
            tier: cmd.status === "shutoff" ? "fault" : "meso",
            type: "bills/statusChanged",
            targetId: bill.id,
            badgeText: cmd.status,
          },
        ],
      };
    }
  }
}
