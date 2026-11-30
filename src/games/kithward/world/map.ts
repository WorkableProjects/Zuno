import type { Dir, Phase } from "../data/types";
import { TILE_KINDS, type TileKind } from "./tiles";

/** A map as authored (CONTENT_GUIDE "Maps"). One char per tile in `ground`; the legend maps chars to tile kinds. */
export interface Warp {
  at: [number, number];
  to: string;
  spawn: [number, number];
  facing: Dir;
}
export interface SignDef {
  at: [number, number];
  text: string;
  /** Alternate text once a flag is set. */
  after?: { flag: string; text: string };
}
export interface NpcDef {
  id: string;
  name: string;
  sprite: "bryn" | "pim" | "miller" | "kid";
  at: [number, number];
  facing: Dir;
  /** Waypoints per time phase; the NPC walks the loop. Missing phase = stand at `at`. `hidden` = indoors. */
  schedule?: Partial<Record<Phase, { path: Array<[number, number]>; hidden?: boolean }>>;
  dialogue: string;
  /** Shown only while this flag is set / not set. */
  requires?: string;
  hiddenIf?: string;
  trainer?: { id: string; sight: number };
  icon?: "heal" | "shop" | "quest";
}
export interface ItemDef {
  at: [number, number];
  item: string;
  n: number;
  flag: string;
  hidden?: boolean;
}
export interface SpawnDef {
  zone: [[number, number], [number, number]];
  table: string;
  max: number;
}
export interface TriggerDef {
  at: [number, number];
  /** Dialogue node started when the player steps here (once the conditions hold). */
  dialogue: string;
  requires?: string;
  unless?: string;
}
export interface EventObj {
  at: [number, number];
  id: string;
  /** Plain interactable (lantern puzzle, locked doors). */
  dialogue?: string;
}
export interface MapDef {
  id: string;
  name: string;
  music: "town" | "route" | "trial" | "interior";
  /** Vista scene shown in the letterbox. */
  vista: string;
  ground: string[];
  legend: Record<string, string>;
  warps: Warp[];
  signs: SignDef[];
  npcs: NpcDef[];
  items: ItemDef[];
  spawns: SpawnDef[];
  triggers: TriggerDef[];
  objects: EventObj[];
  gates: Array<{ at: [number, number]; needs: string }>;
  /** Indoors: no time-of-day tint, no wanderers. */
  indoor?: boolean;
}

export interface LoadedMap {
  def: MapDef;
  w: number;
  h: number;
  kinds: string[];
  /** Per-tile kind lookups (row-major). */
  tile: (x: number, y: number) => TileKind | null;
  kindAt: (x: number, y: number) => string | null;
  overhead: Array<{ x: number; y: number; kind: string }>;
}

/** Parses a MapDef; throws on authoring errors (caught by the map validator test, never at runtime for shipped maps). */
export function loadMap(def: MapDef): LoadedMap {
  const h = def.ground.length;
  const w = def.ground[0]?.length ?? 0;
  const kinds: string[] = [];
  for (let y = 0; y < h; y++) {
    const row = def.ground[y];
    if (row.length !== w) throw new Error(`${def.id}: row ${y} is ${row.length} wide, expected ${w}`);
    for (let x = 0; x < w; x++) {
      const k = def.legend[row[x]];
      if (!k || !TILE_KINDS[k]) throw new Error(`${def.id}: unknown tile '${row[x]}' at ${x},${y}`);
      kinds.push(k);
    }
  }
  const overhead: LoadedMap["overhead"] = [];
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) if (kinds[y * w + x] === "tree") overhead.push({ x, y: y - 1, kind: "treetop" });
  const kindAt = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? null : kinds[y * w + x]);
  return { def, w, h, kinds, overhead, kindAt, tile: (x, y) => TILE_KINDS[kindAt(x, y) ?? ""] ?? null };
}

export const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

/** Whether a walker may enter (x,y) moving in `dir` (ignores actors). Ledges are one-way, downward. */
export function walkable(m: LoadedMap, x: number, y: number, dir: Dir): boolean {
  const t = m.tile(x, y);
  if (!t) return false;
  if (t.ledge) return dir === "down";
  return !t.solid;
}
