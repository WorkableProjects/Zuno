/**
 * Tile kinds used by maps. Each kind names its art (art/tiles/valley.ts key) and its collision flags, so
 * the collision layer is derived from the ground layer; a map may still override single tiles.
 */
export interface TileKind {
  art: string;
  solid?: boolean;
  water?: boolean;
  /** One-way drop: walkable only moving down. */
  ledge?: boolean;
  /** Tall-grass decor that can rustle (encounters). */
  rustle?: boolean;
  /** Drawn above the player (rooftops, canopies). */
  overhead?: boolean;
  /** Interact through this tile to the one behind it (shop counters). */
  counter?: boolean;
}

export const TILE_KINDS: Record<string, TileKind> = {
  grass: { art: "grass" },
  grass2: { art: "grass2" },
  flowers: { art: "flowers" },
  dirt: { art: "dirt" },
  tallgrass: { art: "tallgrass", rustle: true },
  hedge: { art: "hedge", solid: true },
  tree: { art: "tree_trunk", solid: true },
  treetop: { art: "tree_top", overhead: true },
  rock: { art: "rock", solid: true },
  fence: { art: "fence", solid: true },
  sign: { art: "sign", solid: true },
  water: { art: "water", solid: true, water: true },
  shore_n: { art: "shore_n", solid: true, water: true },
  shore_s: { art: "shore_s", solid: true, water: true },
  bridge: { art: "bridge" },
  wall: { art: "house_wall", solid: true },
  window: { art: "window", solid: true },
  door: { art: "door" },
  door_shut: { art: "door", solid: true },
  roof: { art: "roof", solid: true },
  roof_edge: { art: "roof_edge", solid: true },
  floor: { art: "floor_wood" },
  rug: { art: "rug" },
  counter: { art: "counter", solid: true, counter: true },
  hearth: { art: "hearth_fire", solid: true },
  bed: { art: "bed", solid: true },
  stone_floor: { art: "stone_floor" },
  stone_wall: { art: "stone_wall", solid: true },
  stone_door: { art: "door" },
  waystone_top: { art: "waystone_top", solid: true },
  waystone_base: { art: "waystone_base", solid: true },
  wheel_tl: { art: "wheel_tl", solid: true },
  wheel_tr: { art: "wheel_tr", solid: true },
  wheel_bl: { art: "wheel_bl", solid: true, water: true },
  wheel_br: { art: "wheel_br", solid: true, water: true },
  mill: { art: "mill_wall", solid: true },
  ledge: { art: "ledge", ledge: true },
  bramble: { art: "bramble", solid: true },
  lantern: { art: "lantern_post", solid: true },
  /** Pitch-dark passage: solid until an Ember kith lights it (a gate). */
  dark: { art: "stone_wall", solid: true },
};
