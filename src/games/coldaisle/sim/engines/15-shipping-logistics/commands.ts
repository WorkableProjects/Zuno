import type { BoxType, CommandResult, ShippingOrder, ShippingTier } from "../../schema";
import { createShippingOrder, type ShippingLogisticsState } from "./schema";

export type ShippingLogisticsCommand =
  | {
      type: "shipping/placeOrder";
      tier: ShippingTier;
      orderedAtTick: number;
      cargoWeightKg: number;
      boxType: BoxType;
      fragile: boolean;
      contents: Array<{ sku: string; qty: number; isPreBuilt?: boolean }>;
    }
  | { type: "shipping/cancelOrder"; orderId: string };

export function handleCommand(
  state: ShippingLogisticsState,
  cmd: ShippingLogisticsCommand,
): CommandResult<ShippingOrder | void> {
  switch (cmd.type) {
    case "shipping/placeOrder": {
      if (cmd.contents.length === 0 || cmd.cargoWeightKg < 0) {
        return {
          ok: false,
          reasonCode: "INVALID_ARG",
          userMessage: "shipping order requires contents and non-negative weight",
          reactions: [],
        };
      }
      const order = createShippingOrder({
        id: `ship-${state.nextOrderSeq}`,
        tier: cmd.tier,
        orderedAtTick: cmd.orderedAtTick,
        cargoWeightKg: cmd.cargoWeightKg,
        boxType: cmd.boxType,
        fragile: cmd.fragile,
        contents: cmd.contents,
      });
      state.nextOrderSeq += 1;
      state.queue.push(order);
      return {
        ok: true,
        data: order,
        reactions: [
          {
            tier: "meso",
            type: "shipping/orderPlaced",
            targetId: order.id,
            sfx: "ui_confirm",
          },
        ],
      };
    }
    case "shipping/cancelOrder": {
      const idx = state.queue.findIndex((o) => o.id === cmd.orderId && !o.delivered);
      if (idx === -1) {
        return {
          ok: false,
          reasonCode: "UNKNOWN_TARGET",
          userMessage: `order ${cmd.orderId} not found`,
          reactions: [],
        };
      }
      state.queue.splice(idx, 1);
      return {
        ok: true,
        reactions: [{ tier: "micro", type: "shipping/orderCancelled", targetId: cmd.orderId }],
      };
    }
  }
}
