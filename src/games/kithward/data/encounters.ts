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
];
const byId = new Map(ENCOUNTERS.map((e) => [e.id, e]));
export const encounterById = (id: string) => byId.get(id);
