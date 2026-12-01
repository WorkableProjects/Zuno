import type { Phase } from "./types";

/** Encounter tables (CONTENT_GUIDE). Rare weight ≤ 5% of a table. */
export interface EncounterTable {
  id: string;
  /** Chance a wanderer spawns as a pair (2v2 wild). */
  pair: number;
  entries: Array<{ kith: string; weight: number; levels: [number, number]; time?: Phase[]; after?: string }>;
}
export const ENCOUNTERS: EncounterTable[] = [
  {
    id: "mill-run",
    pair: 0.25,
    entries: [
      { kith: "pebbit", weight: 55, levels: [3, 5] },
      { kith: "sodwump", weight: 45, levels: [3, 5] },
    ],
  },
  {
    id: "lantern-ford",
    pair: 0.25,
    entries: [
      { kith: "fogsnout", weight: 40, levels: [11, 14] },
      { kith: "rillet", weight: 25, levels: [11, 13] },
      { kith: "thistuft", weight: 20, levels: [11, 13] },
      { kith: "hummoth", weight: 12, levels: [11, 14], time: ["dusk", "night"] },
      { kith: "glimmerkoi", weight: 3, levels: [13, 15], time: ["dusk"] },
    ],
  },
  {
    id: "reedmarsh",
    pair: 0.25,
    entries: [
      { kith: "fogsnout", weight: 40, levels: [15, 18] },
      { kith: "thistuft", weight: 20, levels: [15, 17] },
      { kith: "hummoth", weight: 35, levels: [15, 18], time: ["dusk", "night"] },
      { kith: "glimmerkoi", weight: 4, levels: [16, 18], time: ["dusk"] },
    ],
  },
  {
    id: "bellmere",
    pair: 0.2,
    entries: [
      { kith: "rookrattle", weight: 60, levels: [17, 20] },
      { kith: "hummoth", weight: 40, levels: [17, 20] },
    ],
  },
  { id: "fernhollow", pair: 0.25, entries: [{ kith: "thistuft", weight: 45, levels: [19, 22] }, { kith: "sodwump", weight: 25, levels: [19, 22] }, { kith: "quillamp", weight: 30, levels: [19, 22], time: ["dusk", "night"] }] },
  { id: "gloamcave", pair: 0.2, entries: [{ kith: "pebbit", weight: 50, levels: [21, 24] }, { kith: "cairnback", weight: 45, levels: [22, 25] }, { kith: "quillamp", weight: 5, levels: [22, 24] }] },
  { id: "saltreach", pair: 0.2, entries: [{ kith: "kestrill", weight: 50, levels: [23, 26] }, { kith: "rillet", weight: 50, levels: [23, 26] }] },
  { id: "cindertop", pair: 0.25, entries: [{ kith: "kestrill", weight: 40, levels: [27, 30] }, { kith: "ashwick", weight: 45, levels: [27, 30] }, { kith: "galeburr", weight: 15, levels: [28, 30] }] },
];
const byId = new Map(ENCOUNTERS.map((e) => [e.id, e]));
export const encounterById = (id: string) => byId.get(id);
