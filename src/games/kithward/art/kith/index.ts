import type { SpriteDef } from "../sprite";
import * as BELFRY from "./belfry";
import * as CAIRNBACK from "./cairnback";
import * as CINDLE from "./cindle";
import * as HEDGELOAF from "./hedgeloaf";
import * as HUMMOTH from "./hummoth";
import * as KESTRILL from "./kestrill";
import * as LANTHORN from "./lanthorn";
import * as MOSSBUN from "./mossbun";
import * as PEBBIT from "./pebbit";
import * as RILLET from "./rillet";
import * as SODWUMP from "./sodwump";
import * as THISTUFT from "./thistuft";
import * as WEIRLING from "./weirling";

export interface KithSpriteSet {
  front: SpriteDef;
  frontBlink: SpriteDef;
  back: SpriteDef;
  ow: readonly [SpriteDef, SpriteDef];
}

/** Battle and overworld sprites per species id. Generated from the files in this folder. */
export const KITH_SPRITES: Record<string, KithSpriteSet> = {
  belfry: BELFRY.BELFRY_SPRITES,
  cairnback: CAIRNBACK.CAIRNBACK_SPRITES,
  cindle: CINDLE.CINDLE_SPRITES,
  hedgeloaf: HEDGELOAF.HEDGELOAF_SPRITES,
  hummoth: HUMMOTH.HUMMOTH_SPRITES,
  kestrill: KESTRILL.KESTRILL_SPRITES,
  lanthorn: LANTHORN.LANTHORN_SPRITES,
  mossbun: MOSSBUN.MOSSBUN_SPRITES,
  pebbit: PEBBIT.PEBBIT_SPRITES,
  rillet: RILLET.RILLET_SPRITES,
  sodwump: SODWUMP.SODWUMP_SPRITES,
  thistuft: THISTUFT.THISTUFT_SPRITES,
  weirling: WEIRLING.WEIRLING_SPRITES,
};

const isDef = (v: unknown): v is SpriteDef => !!v && typeof v === "object" && "rows" in v && "legend" in v;

/** Every kith sprite by export name (for the palette-compliance test). */
export const KITH_SPRITE_DEFS: Record<string, SpriteDef> = Object.fromEntries(
  [BELFRY, CAIRNBACK, CINDLE, HEDGELOAF, HUMMOTH, KESTRILL, LANTHORN, MOSSBUN, PEBBIT, RILLET, SODWUMP, THISTUFT, WEIRLING].flatMap((m) => Object.entries(m as Record<string, unknown>).flatMap(([k, v]) => (isDef(v) ? [[k, v] as const] : []))),
);
