# Kithward — Content Guide

All content is data in `src/games/kithward/data/*.ts`. IDs are stable lowercase kebab strings and **never change or get reused**
once shipped (saves reference them). A test validates every table.

## Kith species
```ts
interface KithSpecies {
  id: string;                 // "cindle"
  name: string;               // ≤ 12 chars
  family: string;             // "wick" (shared by ripening line; used by Kindred Want)
  affinities: [Affinity] | [Affinity, Affinity];
  rarity: "common" | "uncommon" | "rare" | "boss";
  base: { hp: number; atk: number; grd: number; wit: number; spi: number; spd: number; verve: number }; // total 300–540
  growth: "fast" | "medium" | "slow";
  expYield: number;
  traits: [string] | [string, string];
  learnset: Array<{ level: number; move: string }>;
  tutor: string[];
  ripens?: Array<{ to: string; level: number; condition?: RipenCondition }>;
  wants: Want[];              // 1–3 possible Wants
  taste: "sweet" | "salty" | "bitter";
  habitat: string[];          // area ids
  fieldSkill?: Affinity;      // implied by affinity unless overridden
  size: { heightCm: number; weightKg: number };
  sprites: { front: string; back: string; overworld: string; portrait?: string };
  fieldbook: string;          // ≤ 180 chars, observational, present tense
  designNote: string;         // internal: place-habit origin + dominant shape
}
```
**Writing rules for Fieldbook text:** one observed behaviour + one link to its place. No stats, no "legendary", no superlatives.
Good: *"Cindle gutter when they're nervous. Mill families leave a lit stub on the sill so lost ones find the way home."*

**Design gate (all must pass before art):** place-habit origin, one dominant shape, ≤ 3 hues + ink, a behaviour that animates, not
a two-animal splice, passes silhouette test, no franchise look-alike.

**Balance bands:** starters 318 total base at stage 1, ~410 stage 2, ~520 stage 3. Commons 280–420. Boss 600 (battle form).

## Moves
```ts
interface Move {
  id: string; name: string;  // ≤ 14 chars
  affinity: Affinity | "none";
  kind: "force" | "knack" | "status";
  power: number;             // 0, 25–120 step 5
  accuracy: number;          // 50–100, or 0 = never misses
  verve: number;             // 0–12 ; guideline verve ≈ power/10
  priority: -1 | 0 | 1;
  target: "foe" | "foes" | "ally" | "self" | "side" | "all";
  tile?: TileId;             // ✦ moves
  effect?: Effect;           // status chance, stage change, heal, etc.
  text: string;              // ≤ 80 chars, describes what happens, not numbers
}
```
Phase 2 target: ~70 moves (≈ 10 per affinity + 10 neutral). Every kith gets one signature.

## Items
`{ id, name, pocket, price, sell, use: "field" | "battle" | "both" | "held" | "key", effect, text }`. Price bands: Knot 200 / 600 / 1500,
Snack 50, Tonic 100/300/800.

## Maps
Authored as TS modules with ASCII layers (1 char per tile) + an event list:
```ts
export const MILL_RUN: MapDef = {
  id: "mill-run", name: "Mill Run", music: "route", tileset: "valley", palette: "meadow",
  size: [40, 30],
  ground: `...40 chars × 30 rows...`, decor: `...`, collision: `...`, overhead: `...`,
  legend: { ".": "grass", "~": "water", "#": "hedge", ... },
  warps: [{ at: [0, 14], to: "brookfield", spawn: [38, 14], facing: "left" }],
  npcs: [ ... ], items: [ ... ], hidden: [ ... ],
  spawns: [{ zone: [[5,5],[15,12]], table: "mill-run-day", max: 3 }],
  gates: [{ at: [22, 9], needs: "tide" }],
};
```
Rules: every map ≥ 1 secret, ≥ 1 landmark readable from a screen away, warps both ways, no dead-end longer than 1 screen without a
reward. Map size ≤ 64×64.

## Encounter tables
`{ id, entries: [{ kith, weight, levels: [min, max], time?: Phase[], after?: FlagId }] }`. Rare weight ≤ 5% of table.

## NPCs and Trainers
`{ id, name, sprite, portrait?, schedule: [{ phase, path: [x,y][] }], dialogue: DialogueId, trainer?: { party, sight, reward, rematch? } }`.
Every named NPC has a line that changes after at least one story flag.

## Dialogue
Script files: `dialogue/<area>.ts`, keyed nodes `{ id, speaker, text, choices?, sets?, requires? }`. ≤ 3 lines × 38 chars per box.
Voice: plain, warm, specific nouns. No memes, no exclamation-mark chains, no fourth-wall jokes.

## Quests
`{ id, kind: "main" | "errand" | "fieldwork", title, giver, steps: [{ text, done: Condition }], reward }`. Step text ≤ 60 chars,
imperative ("Find Pim at the ford").

## Flags
`FlagId` strings namespaced `story.*`, `area.<id>.*`, `quest.<id>.*`. Saves store set flags only.
