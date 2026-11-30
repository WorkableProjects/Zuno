import type { SpriteDef } from "../sprite";
import * as CINDLE from "./cindle";
import * as MOSSBUN from "./mossbun";
import * as RILLET from "./rillet";
import * as PEBBIT from "./pebbit";
import * as SODWUMP from "./sodwump";

export interface KithSpriteSet {
  front: SpriteDef;
  frontBlink: SpriteDef;
  back: SpriteDef;
  ow: readonly [SpriteDef, SpriteDef];
}

/** Battle and overworld sprites per species id. */
export const KITH_SPRITES: Record<string, KithSpriteSet> = {
  cindle: CINDLE.CINDLE_SPRITES,
  mossbun: MOSSBUN.MOSSBUN_SPRITES,
  rillet: RILLET.RILLET_SPRITES,
  pebbit: PEBBIT.PEBBIT_SPRITES,
  sodwump: SODWUMP.SODWUMP_SPRITES,
};

const isDef = (v: unknown): v is SpriteDef => !!v && typeof v === "object" && "rows" in v && "legend" in v;

/** Every kith sprite by export name (for the palette-compliance test). */
export const KITH_SPRITE_DEFS: Record<string, SpriteDef> = Object.fromEntries(
  [CINDLE, MOSSBUN, RILLET, PEBBIT, SODWUMP].flatMap((m) => Object.entries(m as Record<string, unknown>).flatMap(([k, v]) => (isDef(v) ? [[k, v] as const] : []))),
);
