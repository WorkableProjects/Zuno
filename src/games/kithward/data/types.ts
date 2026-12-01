/** Shared content types. All content is data; ids are permanent once shipped (CONTENT_GUIDE). */
export type Affinity = "ember" | "tide" | "bloom" | "gale" | "stone" | "hum";
export const AFFINITIES: readonly Affinity[] = ["ember", "tide", "bloom", "gale", "stone", "hum"];
export type Want = "weary" | "hungry" | "curious" | "proud" | "restless" | "kindred";
export type Taste = "sweet" | "salty" | "bitter";
export type StatusId = "scorch" | "soak" | "jitter" | "drowsy" | "rooted" | "daunted";
export type TileId = "embers" | "puddle" | "thicket" | "gust" | "rubble" | "static";
export type Phase = "dawn" | "day" | "dusk" | "night";
export type Dir = "up" | "down" | "left" | "right";
export type StatKey = "hp" | "atk" | "grd" | "wit" | "spi" | "spd";
export type Stage = "atk" | "grd" | "wit" | "spi" | "spd" | "acc" | "eva";
export type Rarity = "common" | "uncommon" | "rare" | "boss";

export interface BaseStats {
  hp: number;
  atk: number;
  grd: number;
  wit: number;
  spi: number;
  spd: number;
  /** Maximum Verve (stamina), 20–60; does not grow with level. */
  verve: number;
}

export interface KithSpecies {
  id: string;
  name: string;
  family: string;
  affinities: [Affinity] | [Affinity, Affinity];
  rarity: Rarity;
  base: BaseStats;
  growth: "fast" | "medium" | "slow";
  expYield: number;
  traits: [string] | [string, string];
  learnset: Array<{ level: number; move: string }>;
  tutor: string[];
  ripens?: Array<{ to: string; level: number; condition?: string }>;
  wants: Want[];
  /** For the Curious want: the affinity it is curious about. */
  curiousOf?: Affinity;
  taste: Taste;
  habitat: string[];
  fieldSkill?: Affinity;
  size: { heightCm: number; weightKg: number };
  sprites: { front: string; back: string; overworld: string; portrait?: string };
  personality: string;
  role: "striker" | "bulwark" | "weaver" | "support" | "boss";
  fieldbook: string;
  designNote: string;
}

export type Effect =
  | { kind: "status"; status: StatusId; chance: number }
  | { kind: "stage"; who: "self" | "target"; stage: Stage; by: number; chance?: number }
  | { kind: "heal"; frac: number };

export interface Move {
  id: string;
  name: string;
  affinity: Affinity | "none";
  kind: "force" | "knack" | "status";
  power: number;
  accuracy: number;
  verve: number;
  priority: -1 | 0 | 1;
  target: "foe" | "foes" | "ally" | "self" | "side" | "all";
  tile?: TileId;
  effect?: Effect[];
  text: string;
}

export type Pocket = "knots" | "snacks" | "cures" | "trinkets" | "keepsakes";
export type ItemEffect =
  | { kind: "knot"; mult: number; heart?: boolean }
  | { kind: "snack"; taste: Taste | "any" }
  | { kind: "heal"; hp: number }
  | { kind: "verve"; frac: number }
  | { kind: "cure"; status: StatusId | "all" }
  | { kind: "quiet"; steps: number }
  | { kind: "boost"; affinity: Affinity }
  | { kind: "held"; what: "guard" | "verve" | "speed" | "crit" | "regen" | "wake" }
  | { kind: "key" };

export interface Item {
  id: string;
  name: string;
  pocket: Pocket;
  price: number;
  sell: number;
  use: "field" | "battle" | "both" | "held" | "key";
  effect: ItemEffect;
  text: string;
}

export interface Trait {
  id: string;
  name: string;
  text: string;
}
