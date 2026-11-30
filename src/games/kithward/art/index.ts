/** Every sprite in the game by name, for lookups and the palette-compliance test. */
import { ICONS } from "./icons";
import { KITH_SPRITE_DEFS } from "./kith";
import { TILE_DEFS } from "./tiles/valley";
import { ACTOR_DEFS } from "./actors";
import type { SpriteDef } from "./sprite";

export const ALL_SPRITES: Record<string, SpriteDef> = { ...ICONS, ...KITH_SPRITE_DEFS, ...TILE_DEFS, ...ACTOR_DEFS };
export const spriteByName = (name: string): SpriteDef | undefined => ALL_SPRITES[name];
