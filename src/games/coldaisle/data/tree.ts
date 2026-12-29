/**
 * Skill tree for Release 0.1: only the start tile. The full 193-tile hex map arrives in 0.2+.
 */
import { TILE_BUDGET } from "../economy/tree";
import type { TreeNodeDef } from "../types";

const start = TILE_BUDGET[0];

export const TREE: readonly TreeNodeDef[] = [
  {
    id: "start",
    map: "main",
    q: 0,
    r: 0,
    kind: "start",
    branch: "core",
    name: "Cold Aisle",
    text: "Starting point for all upgrades and feature branches.",
    icon: "start",
    era: start.era,
    cost: start.cost,
    effects: start.effects,
  },
];
