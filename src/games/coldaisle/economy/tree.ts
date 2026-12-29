/**
 * What the 193 tiles cost and give. The data task lays these rows out as hexagons and names them; it does not change numbers.
 * distance = fewest tiles from the start, going through the group tile for tiles on an inner map.
 */
import { powInt } from "../sim/math";
import type { BranchId, Effect, EraId, FeatureId, StatId, TileKind } from "../types";
import { round3, spread } from "./curves";

export const BRANCHES: readonly BranchId[] = ["silicon", "model", "thermals", "grid", "business", "automation"];
export const BRANCH_TILES = 32;
/** On the main map, with groups and keystones. The other 18 are inside the groups. */
export const MAIN_TILES = 14;
export const TREE_TILES = 1 + BRANCHES.length * BRANCH_TILES;

export const TILE_COST = 22;
export const TILE_COST_STEP = 2.1;
/** Research points for an upgrade tile at this distance. */
export const tileCost = (distance: number): number => round3(TILE_COST * powInt(TILE_COST_STEP, distance - 1));
/** Groups are cheap, because progress waits for them. Keystones are dear. */
export const GROUP_COST = 0.5;
export const KEYSTONE_COST = 2.5;
/** Strength of an upgrade tile: +6% next to the start, +13% at the far end. */
export const tileStrength = (distance: number): number => 0.055 + 0.005 * distance;
/** Upgrade tiles further out wait for later eras. Tiles inside a group wait for the group only. */
export const tileEra = (distance: number): EraId => Math.max(1, Math.min(10, distance)) as EraId;

export interface GroupBudget {
  readonly feature: FeatureId;
  readonly branch: BranchId;
  /** On sale from this era. */
  readonly era: EraId;
  readonly distance: number;
}
export const GROUPS: readonly GroupBudget[] = [
  { feature: "usedMarket", branch: "silicon", era: 2, distance: 1 },
  { feature: "overclocking", branch: "silicon", era: 3, distance: 3 },
  { feature: "clusterNetwork", branch: "silicon", era: 4, distance: 4 },
  { feature: "customChips", branch: "silicon", era: 7, distance: 7 },
  { feature: "compression", branch: "model", era: 5, distance: 4 },
  { feature: "imageGeneration", branch: "model", era: 5, distance: 5 },
  { feature: "speechAndAudio", branch: "model", era: 6, distance: 6 },
  { feature: "reasoning", branch: "model", era: 7, distance: 7 },
  { feature: "worldModels", branch: "model", era: 9, distance: 9 },
  { feature: "containment", branch: "thermals", era: 3, distance: 2 },
  { feature: "liquidLoops", branch: "thermals", era: 5, distance: 4 },
  { feature: "heatReuse", branch: "thermals", era: 7, distance: 6 },
  { feature: "immersion", branch: "thermals", era: 8, distance: 7 },
  { feature: "batteryBackup", branch: "grid", era: 4, distance: 3 },
  { feature: "solarFields", branch: "grid", era: 5, distance: 4 },
  { feature: "reactors", branch: "grid", era: 8, distance: 7 },
  { feature: "orbitLaunch", branch: "grid", era: 10, distance: 9 },
  { feature: "forecasting", branch: "business", era: 3, distance: 2 },
  { feature: "enterprise", branch: "business", era: 5, distance: 4 },
  { feature: "campuses", branch: "business", era: 6, distance: 5 },
  { feature: "blueprints", branch: "automation", era: 3, distance: 1 },
  { feature: "autoBuyers", branch: "automation", era: 3, distance: 2 },
  { feature: "offlineOps", branch: "automation", era: 4, distance: 3 },
  { feature: "autoTraining", branch: "automation", era: 7, distance: 6 },
  { feature: "agents", branch: "automation", era: 8, distance: 7 },
];

/** Stats that upgrade tiles of a branch take in turn; the first of each branch come most often. "less" ones shrink. */
const MIX: Readonly<Record<BranchId, readonly StatId[]>> = {
  silicon: ["compute", "memory", "compute", "bandwidth", "clock", "hardwareCost"],
  model: ["serveSpeed", "trainSpeed", "iiBonus", "dataRate", "trainSpeed", "storage"],
  thermals: ["cooling", "heat", "cooling", "compute", "cooling", "tokenCost"],
  grid: ["powerSupply", "power", "powerSupply", "buildCost", "storage", "space"],
  business: ["demand", "tokenPrice", "contractPay", "trust", "demand", "queueSize"],
  automation: ["researchRate", "autoSpeed", "researchRate", "offlineHours", "incidentRate", "compute"],
};
const LESS: ReadonlySet<StatId> = new Set<StatId>(["hardwareCost", "heat", "tokenCost", "power", "buildCost", "incidentRate"]);
/** II points of one "iiBonus" tile, and hours of one "offlineHours" tile. */
export const TILE_II = 1;
export const TILE_OFFLINE_HOURS = 1;

const upgradeEffect = (stat: StatId, distance: number): Effect => {
  if (stat === "iiBonus") return { stat, op: "add", value: TILE_II };
  if (stat === "offlineHours") return { stat, op: "add", value: TILE_OFFLINE_HOURS };
  const s = tileStrength(distance);
  return { stat, op: "mul", value: round3(LESS.has(stat) ? 1 / (1 + s) : 1 + s) };
};

export interface KeystoneBudget {
  readonly branch: BranchId;
  readonly name: string;
  readonly distance: number;
  readonly era: EraId;
  readonly effects: readonly Effect[];
  /** The price of it. Always at least one number that gets worse. */
  readonly downside: readonly Effect[];
}
const mul = (stat: StatId, value: number): Effect => ({ stat, op: "mul", value });
const add = (stat: StatId, value: number): Effect => ({ stat, op: "add", value });
export const KEYSTONES: readonly KeystoneBudget[] = [
  { branch: "silicon", name: "Overclock", distance: 6, era: 5, effects: [mul("compute", 1.5)], downside: [mul("heat", 1.8)] },
  { branch: "silicon", name: "Wafer Scale", distance: 9, era: 9, effects: [mul("compute", 1.7), mul("memory", 1.3)], downside: [mul("bandwidth", 0.6), mul("hardwareCost", 1.15)] },
  { branch: "model", name: "Mixture of Experts", distance: 6, era: 6, effects: [mul("serveSpeed", 1.6), mul("trainSpeed", 1.25)], downside: [mul("memory", 0.7)] },
  { branch: "model", name: "One Step Image", distance: 8, era: 8, effects: [mul("demand", 1.4), mul("serveSpeed", 1.15)], downside: [add("iiBonus", -2)] },
  { branch: "thermals", name: "Immersion", distance: 8, era: 8, effects: [mul("cooling", 1.8), mul("compute", 1.1)], downside: [mul("space", 0.85)] },
  { branch: "thermals", name: "Sell the Heat", distance: 9, era: 9, effects: [mul("tokenCost", 0.4), mul("tokenPrice", 1.1)], downside: [mul("cooling", 0.8)] },
  { branch: "grid", name: "Island Mode", distance: 6, era: 6, effects: [mul("powerSupply", 1.3), mul("incidentRate", 0.6)], downside: [mul("buildCost", 1.4)] },
  { branch: "grid", name: "Reactor Fleet", distance: 8, era: 8, effects: [mul("powerSupply", 1.8)], downside: [mul("trust", 0.9)] },
  { branch: "business", name: "Free Tier", distance: 7, era: 6, effects: [mul("demand", 4)], downside: [mul("tokenPrice", 0.75)] },
  { branch: "business", name: "Enterprise Only", distance: 9, era: 9, effects: [mul("contractPay", 2), mul("tokenPrice", 1.5)], downside: [mul("demand", 0.6)] },
  { branch: "automation", name: "Lights Out Ops", distance: 8, era: 8, effects: [mul("autoSpeed", 2), mul("compute", 1.2)], downside: [mul("incidentRate", 1.5)] },
  { branch: "automation", name: "Self Improving Scheduler", distance: 9, era: 9, effects: [mul("trainSpeed", 1.6), mul("researchRate", 1.25)], downside: [mul("serveSpeed", 0.92)] },
];

export interface TileBudget {
  readonly branch: BranchId | "core";
  readonly kind: TileKind;
  readonly distance: number;
  /** null on the main map, else the feature of the group it is inside of. */
  readonly inside: FeatureId | null;
  readonly feature: FeatureId | null;
  readonly keystone: string | null;
  readonly era: EraId;
  readonly cost: number;
  readonly effects: readonly Effect[];
}

function branchRows(branch: BranchId): TileBudget[] {
  const groups = GROUPS.filter((g) => g.branch === branch);
  const stones = KEYSTONES.filter((k) => k.branch === branch);
  const rows: TileBudget[] = [];
  const used = new Map<number, number>();
  const at = (d: number): void => void used.set(d, (used.get(d) ?? 0) + 1);
  for (const g of groups) {
    at(g.distance);
    rows.push({ branch, kind: "group", distance: g.distance, inside: null, feature: g.feature, keystone: null, era: g.era, cost: round3(tileCost(g.distance) * GROUP_COST), effects: [] });
  }
  for (const k of stones) {
    at(k.distance);
    rows.push({
      branch, kind: "keystone", distance: k.distance, inside: null, feature: null, keystone: k.name, era: k.era,
      cost: round3(tileCost(k.distance) * KEYSTONE_COST), effects: [...k.effects, ...k.downside],
    });
  }
  let turn = 0;
  const upgrade = (distance: number, inside: FeatureId | null, era: EraId): void => {
    const stats = MIX[branch];
    rows.push({ branch, kind: "upgrade", distance, inside, feature: null, keystone: null, era, cost: tileCost(distance), effects: [upgradeEffect(stats[turn++ % stats.length], distance)] });
  };
  // Upgrades on the main map: first one per empty distance so that the road never breaks, then a second on the near ones.
  const far = Math.max(...used.keys());
  let left = MAIN_TILES - groups.length - stones.length;
  const spots: number[] = [];
  for (let d = 1; d <= far && left > 0; d++) if (!used.has(d)) { spots.push(d); left--; }
  for (let d = 1; left > 0; d = d >= far ? 1 : d + 1, left--) spots.push(d);
  // A tile must not wait longer than the groups and keystones behind it.
  const latest = (d: number): number => Math.min(10, ...[...groups, ...stones].filter((x) => x.distance > d).map((x) => x.era));
  for (const d of spots.sort((a, b) => a - b)) upgrade(d, null, Math.min(tileEra(d), latest(d)) as EraId);
  spread(BRANCH_TILES - MAIN_TILES, groups.length).forEach((count, i) => {
    for (let j = 1; j <= count; j++) upgrade(groups[i].distance + j, groups[i].feature, groups[i].era);
  });
  return rows;
}

/** All 193: the start, then branch by branch. */
export const TILE_BUDGET: readonly TileBudget[] = [
  { branch: "core", kind: "start", distance: 0, inside: null, feature: null, keystone: null, era: 1, cost: 0, effects: [] },
  ...BRANCHES.flatMap(branchRows),
];
export const TREE_COST = TILE_BUDGET.reduce((sum, t) => sum + t.cost, 0);

/** The most each stat may gain (or shrink to) inside one branch: exactly what the rows above add up to. The data tests hold the tree to it. */
export const BRANCH_BUDGET: Readonly<Record<BranchId, Readonly<Partial<Record<StatId, { readonly add: number; readonly mul: number }>>>>> = (() => {
  const out = {} as Record<BranchId, Partial<Record<StatId, { add: number; mul: number }>>>;
  for (const b of BRANCHES) out[b] = {};
  for (const t of TILE_BUDGET) {
    if (t.branch === "core") continue;
    for (const e of t.effects) {
      const row = (out[t.branch][e.stat] ??= { add: 0, mul: 1 });
      if (e.op === "add") row.add += e.value;
      else row.mul *= e.value;
    }
  }
  return out;
})();
