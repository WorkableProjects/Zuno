import type {
  BoxType,
  EngineId,
  EngineManifestEntry,
  ReactionEvent,
  ShippingOrder,
  ShippingTier,
} from "../../schema";
import { chance, type RngState } from "../../rng";

export const ENGINE_ID: EngineId = "15-shipping-logistics";

export const ENGINE_MANIFEST: EngineManifestEntry = {
  id: ENGINE_ID,
  name: "Shipping & Logistics",
  wave: 1,
  status: "locked-math",
  startEra: 1,
};

export interface ShippingTierSpec {
  readonly id: ShippingTier;
  readonly label: string;
  /** Deterministic ETA duration in simulation ticks at 10 Hz. */
  readonly etaTicks: number;
  readonly costPerKg: number;
  readonly baseFee: number;
  readonly fragileDamageProbability: number;
}

/** Deterministic 10 Hz shipping tiers. */
export const SHIPPING_TIERS: Readonly<Record<ShippingTier, ShippingTierSpec>> = {
  ground: {
    id: "ground",
    label: "Ground",
    etaTicks: 1800, // 3 minutes at 10 Hz
    costPerKg: 1.5,
    baseFee: 12,
    fragileDamageProbability: 0.08,
  },
  express: {
    id: "express",
    label: "Express",
    etaTicks: 600, // 1 minute at 10 Hz
    costPerKg: 3.75,
    baseFee: 35,
    fragileDamageProbability: 0.04,
  },
  freight_liftgate: {
    id: "freight_liftgate",
    label: "Freight Liftgate",
    etaTicks: 3000, // 5 minutes at 10 Hz
    costPerKg: 0.9,
    baseFee: 120,
    fragileDamageProbability: 0.02,
  },
};

export interface ShippingLogisticsState {
  queue: ShippingOrder[];
  deliveredCount: number;
  damagedCount: number;
  nextOrderSeq: number;
}

export interface CreateShippingOrderInput {
  id: string;
  tier: ShippingTier;
  orderedAtTick: number;
  cargoWeightKg: number;
  boxType: BoxType;
  fragile: boolean;
  contents: Array<{ sku: string; qty: number; isPreBuilt?: boolean }>;
}

/** Computes shipping fee from tier, base fee, and cargo weight. */
export function shippingCostDollars(tier: ShippingTier, cargoWeightKg: number): number {
  const spec = SHIPPING_TIERS[tier];
  const weight = cargoWeightKg > 0 ? cargoWeightKg : 0;
  return spec.baseFee + weight * spec.costPerKg;
}

/** Creates a deterministic shipping order. Pre-builts are always purchasable and tagged. */
export function createShippingOrder(input: CreateShippingOrderInput): ShippingOrder {
  const spec = SHIPPING_TIERS[input.tier];
  return {
    id: input.id,
    tier: input.tier,
    orderedAtTick: input.orderedAtTick,
    etaTick: input.orderedAtTick + spec.etaTicks,
    cargoWeightKg: input.cargoWeightKg > 0 ? input.cargoWeightKg : 0,
    boxType: input.boxType,
    fragile: input.fragile,
    contents: input.contents.map((item) => ({
      sku: item.sku,
      qty: item.qty,
      isPreBuilt: Boolean(item.isPreBuilt),
    })),
    delivered: false,
    damaged: false,
  };
}

export interface AdvanceQueueResult {
  remaining: ShippingOrder[];
  delivered: ShippingOrder[];
  reactions: ReactionEvent[];
}

/**
 * Advances shipping queue deterministically using seeded RNG for fragile damage rolls.
 */
export function advanceShippingQueue(
  queue: readonly ShippingOrder[],
  currentTick: number,
  rng: RngState,
): AdvanceQueueResult {
  const remaining: ShippingOrder[] = [];
  const delivered: ShippingOrder[] = [];
  const reactions: ReactionEvent[] = [];

  for (const order of queue) {
    if (order.delivered || currentTick < order.etaTick) {
      remaining.push(order);
      continue;
    }
    const spec = SHIPPING_TIERS[order.tier];
    const damaged = order.fragile ? chance(rng, spec.fragileDamageProbability) : false;
    const arrived: ShippingOrder = {
      ...order,
      delivered: true,
      damaged,
    };
    delivered.push(arrived);
    reactions.push({
      tier: damaged ? "fault" : "meso",
      type: damaged ? "shipping/arrivedDamaged" : "shipping/delivered",
      targetId: arrived.id,
      sfx: damaged ? "box_crumble" : "box_thud",
      badgeText: damaged ? "damaged" : spec.label,
    });
  }

  return { remaining, delivered, reactions };
}

export function createDefaultShippingLogisticsState(): ShippingLogisticsState {
  return {
    queue: [],
    deliveredCount: 0,
    damagedCount: 0,
    nextOrderSeq: 1,
  };
}
