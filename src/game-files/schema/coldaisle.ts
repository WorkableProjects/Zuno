import { BACKGROUND_PRESETS, CURRENT_SCHEMA_VERSION, isRecord, type GameFile, type ValidationResult } from "./common";
import { parseCommon } from "./shared";

/**
 * Cold Aisle files hold one exported save (or nothing, which opens the three save slots).
 * The save is plain JSON data only: it is shape-checked here and fully migrated by games/coldaisle/persist/caSave.ts.
 */
export const COLDAISLE_TYPE = "coldaisle";
/** Newest save format this build writes. */
export const COLDAISLE_SAVE_VERSION = 1;

export interface ColdAisleContent {
  save: Record<string, unknown> | null;
}
export type ColdAisleFile = GameFile<ColdAisleContent, Record<string, never>>;

/** Returns a reason the object cannot be a Cold Aisle save, or null when the basic shape is right. */
export function checkColdAisleSave(s: unknown): string | null {
  if (!isRecord(s)) return "The saved room must be an object.";
  if (s.version !== 1) return "This save is from a version Cold Aisle cannot read.";
  if (typeof s.saveVersion === "number" && s.saveVersion > COLDAISLE_SAVE_VERSION) return "This save was made by a newer version of Cold Aisle.";
  if (typeof s.seed !== "number" || !Number.isFinite(s.seed)) return "The save is missing its seed.";
  if (typeof s.era !== "number" || s.era < 1 || s.era > 10) return "The save has an invalid era.";
  if (typeof s.money !== "number" || !Number.isFinite(s.money)) return "The save has an invalid cash balance.";
  if (!isRecord(s.clock)) return "The save is missing its clock.";
  if (!isRecord(s.model)) return "The save is missing its model.";
  if (!Array.isArray(s.servers)) return "The save is missing its server list.";
  return null;
}

export function validateColdAisle(raw: Record<string, unknown>): ValidationResult<ColdAisleFile> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { metadata, appearance } = parseCommon(raw, COLDAISLE_TYPE, errors, warnings);
  const content: ColdAisleContent = { save: null };
  if (!isRecord(raw.content)) errors.push("The file is missing its content section.");
  else if (raw.content.save !== undefined && raw.content.save !== null) {
    const why = checkColdAisleSave(raw.content.save);
    if (why) errors.push(why);
    else content.save = raw.content.save as Record<string, unknown>;
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, warnings, file: { schemaVersion: CURRENT_SCHEMA_VERSION, gameType: COLDAISLE_TYPE, metadata, appearance, content, settings: {} } };
}

export function blankColdAisleFile(): ColdAisleFile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: COLDAISLE_TYPE,
    metadata: { title: "Cold Aisle", description: "Build servers part by part, grow one model, expand from a desk to a ring round the sun.", author: "Zuno", coverImage: null },
    appearance: { accentColor: "#2F7FD1", backgroundPreset: BACKGROUND_PRESETS[1] },
    content: { save: null },
    settings: {},
  };
}
