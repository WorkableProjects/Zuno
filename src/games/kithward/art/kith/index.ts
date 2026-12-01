import type { SpriteDef } from "../sprite";
import * as ASHWICK from "./ashwick";
import * as BELFRY from "./belfry";
import * as BURRHOUND from "./burrhound";
import * as CAIRNBACK from "./cairnback";
import * as CINDLE from "./cindle";
import * as EMBERHULK from "./emberhulk";
import * as FOGSNOUT from "./fogsnout";
import * as GALEBURR from "./galeburr";
import * as GLIMMERKOI from "./glimmerkoi";
import * as HEDGELOAF from "./hedgeloaf";
import * as HOLLOWHEART from "./hollowheart";
import * as HUMMOTH from "./hummoth";
import * as KESTRILL from "./kestrill";
import * as LANTHORN from "./lanthorn";
import * as MOSSBUN from "./mossbun";
import * as PEBBIT from "./pebbit";
import * as QUILLAMP from "./quillamp";
import * as RILLET from "./rillet";
import * as ROOKRATTLE from "./rookrattle";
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
  ashwick: ASHWICK.ASHWICK_SPRITES,
  belfry: BELFRY.BELFRY_SPRITES,
  burrhound: BURRHOUND.BURRHOUND_SPRITES,
  cairnback: CAIRNBACK.CAIRNBACK_SPRITES,
  cindle: CINDLE.CINDLE_SPRITES,
  emberhulk: EMBERHULK.EMBERHULK_SPRITES,
  fogsnout: FOGSNOUT.FOGSNOUT_SPRITES,
  galeburr: GALEBURR.GALEBURR_SPRITES,
  glimmerkoi: GLIMMERKOI.GLIMMERKOI_SPRITES,
  hedgeloaf: HEDGELOAF.HEDGELOAF_SPRITES,
  hollowheart: HOLLOWHEART.HOLLOWHEART_SPRITES,
  hummoth: HUMMOTH.HUMMOTH_SPRITES,
  kestrill: KESTRILL.KESTRILL_SPRITES,
  lanthorn: LANTHORN.LANTHORN_SPRITES,
  mossbun: MOSSBUN.MOSSBUN_SPRITES,
  pebbit: PEBBIT.PEBBIT_SPRITES,
  quillamp: QUILLAMP.QUILLAMP_SPRITES,
  rillet: RILLET.RILLET_SPRITES,
  rookrattle: ROOKRATTLE.ROOKRATTLE_SPRITES,
  sodwump: SODWUMP.SODWUMP_SPRITES,
  thistuft: THISTUFT.THISTUFT_SPRITES,
  weirling: WEIRLING.WEIRLING_SPRITES,
};

const isDef = (v: unknown): v is SpriteDef => !!v && typeof v === "object" && "rows" in v && "legend" in v;

/** Every kith sprite by export name (for the palette-compliance test). */
export const KITH_SPRITE_DEFS: Record<string, SpriteDef> = Object.fromEntries(
  [ASHWICK, BELFRY, BURRHOUND, CAIRNBACK, CINDLE, EMBERHULK, FOGSNOUT, GALEBURR, GLIMMERKOI, HEDGELOAF, HOLLOWHEART, HUMMOTH, KESTRILL, LANTHORN, MOSSBUN, PEBBIT, QUILLAMP, RILLET, ROOKRATTLE, SODWUMP, THISTUFT, WEIRLING].flatMap((m) => Object.entries(m as Record<string, unknown>).flatMap(([k, v]) => (isDef(v) ? [[k, v] as const] : []))),
);
