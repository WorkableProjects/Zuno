import { BACKGROUND_PRESETS, CURRENT_SCHEMA_VERSION, isRecord, type GameFile, type ValidationResult } from "./common";
import { parseCommon } from "./shared";

/**
 * Zuno Tidewater files hold one exported angler save (or nothing, which starts the save-slot screen).
 * The save is data only: it is shape-checked here and fully migrated by games/tidewater/twSave.ts.
 */
export const TIDEWATER_TYPE = "tidewater";
/** Newest save format this build writes. */
export const TIDEWATER_SAVE_VERSION = 2;

export interface TidewaterContent {
  save: Record<string, unknown> | null;
}
export type TidewaterFile = GameFile<TidewaterContent, Record<string, never>>;

/** Returns a reason the object can't be a Tidewater save, or null if the basic shape is right. */
export function checkTidewaterSave(k: unknown): string | null {
  if (!isRecord(k)) return "The saved angler must be an object.";
  if (k.version !== 1) return "This save is from a version Tidewater can't read.";
  if (typeof k.saveVersion === "number" && k.saveVersion > TIDEWATER_SAVE_VERSION) return "This save was made by a newer version of Tidewater.";
  if (typeof k.name !== "string" || k.name.length > 40) return "The save has an invalid angler name.";
  if (typeof k.level !== "number" || !Number.isFinite(k.level) || k.level < 1) return "The save has an invalid level.";
  if (typeof k.coins !== "number" || !Number.isFinite(k.coins)) return "The save has an invalid coin count.";
  if (!Array.isArray(k.rods) || k.rods.length < 1) return "The save has no fishing rods.";
  if (!isRecord(k.dex)) return "The save is missing its Fishdex.";
  return null;
}

export function validateTidewater(raw: Record<string, unknown>): ValidationResult<TidewaterFile> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { metadata, appearance } = parseCommon(raw, TIDEWATER_TYPE, errors, warnings);
  const content: TidewaterContent = { save: null };
  if (!isRecord(raw.content)) errors.push("The file is missing its content section.");
  else if (raw.content.save !== undefined && raw.content.save !== null) {
    const why = checkTidewaterSave(raw.content.save);
    if (why) errors.push(why);
    else content.save = raw.content.save as Record<string, unknown>;
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, warnings, file: { schemaVersion: CURRENT_SCHEMA_VERSION, gameType: TIDEWATER_TYPE, metadata, appearance, content, settings: {} } };
}

export function blankTidewaterFile(): TidewaterFile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: TIDEWATER_TYPE,
    metadata: { title: "Zuno Tidewater", description: "A fishing adventure.", author: "Zuno", coverImage: null },
    appearance: { accentColor: "#2FB8C6", backgroundPreset: BACKGROUND_PRESETS[2] },
    content: { save: null },
    settings: {},
  };
}
