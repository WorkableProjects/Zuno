import type { PaletteKey } from "../palette";
import type { SpriteDef } from "../sprite";
import { EMBERHULK_SPRITES } from "./emberhulk";

/** Hollow Heart: Emberhulk's shape with its fire gone to cold hum-light (a palette remap, not new art). */
const MAP: Partial<Record<PaletteKey, PaletteKey>> = { lamp0: "hum0", lamp1: "hum1", lamp2: "hum2", lamp3: "pure", earth0: "night0", earth1: "night1", earth2: "night2", earth3: "stone2" };
const re = (d: SpriteDef): SpriteDef => ({ ...d, legend: Object.fromEntries(Object.entries(d.legend).map(([k, v]) => [k, MAP[v] ?? v])) as SpriteDef["legend"] });

export const HOLLOWHEART_FRONT_0 = re(EMBERHULK_SPRITES.front);
export const HOLLOWHEART_FRONT_BLINK = re(EMBERHULK_SPRITES.frontBlink);
export const HOLLOWHEART_BACK_0 = re(EMBERHULK_SPRITES.back);
export const HOLLOWHEART_OW_0 = re(EMBERHULK_SPRITES.ow[0]);
export const HOLLOWHEART_OW_1 = re(EMBERHULK_SPRITES.ow[1]);
export const HOLLOWHEART_SPRITES = { front: HOLLOWHEART_FRONT_0, frontBlink: HOLLOWHEART_FRONT_BLINK, back: HOLLOWHEART_BACK_0, ow: [HOLLOWHEART_OW_0, HOLLOWHEART_OW_1] as const };
