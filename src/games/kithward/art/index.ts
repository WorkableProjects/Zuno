/** Every sprite in the game by name, for lookups and the palette-compliance test. */
import { ICONS } from "./icons";
import type { SpriteDef } from "./sprite";

export const ALL_SPRITES: Record<string, SpriteDef> = { ...ICONS };
export const spriteByName = (name: string): SpriteDef | undefined => ALL_SPRITES[name];
