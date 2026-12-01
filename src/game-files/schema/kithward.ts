import { BACKGROUND_PRESETS, CURRENT_SCHEMA_VERSION, isRecord, type GameFile, type ValidationResult } from "./common";
import { parseCommon } from "./shared";

/**
 * Kithward files hold one exported apprentice save (or nothing, which opens the save-slot screen).
 * The save is data only: it is shape-checked here and fully migrated by games/kithward/persist/kwSave.ts.
 */
export const KITHWARD_TYPE = "kithward";
/** Newest save format this build writes. */
export const KITHWARD_SAVE_VERSION = 2;

export interface KithwardContent {
  save: Record<string, unknown> | null;
}
export type KithwardFile = GameFile<KithwardContent, Record<string, never>>;

/** Returns a reason the object can't be a Kithward save, or null if the basic shape is right. */
export function checkKithwardSave(k: unknown): string | null {
  if (!isRecord(k)) return "The saved apprentice must be an object.";
  if (k.version !== 1) return "This save is from a version Kithward can't read.";
  if (typeof k.saveVersion === "number" && k.saveVersion > KITHWARD_SAVE_VERSION) return "This save was made by a newer version of Kithward.";
  if (typeof k.name !== "string" || k.name.length > 40) return "The save has an invalid apprentice name.";
  if (!Array.isArray(k.party)) return "The save has no party.";
  if (typeof k.area !== "string") return "The save has no current area.";
  if (!isRecord(k.fieldbook)) return "The save is missing its Fieldbook.";
  return null;
}

export function validateKithward(raw: Record<string, unknown>): ValidationResult<KithwardFile> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { metadata, appearance } = parseCommon(raw, KITHWARD_TYPE, errors, warnings);
  const content: KithwardContent = { save: null };
  if (!isRecord(raw.content)) errors.push("The file is missing its content section.");
  else if (raw.content.save !== undefined && raw.content.save !== null) {
    const why = checkKithwardSave(raw.content.save);
    if (why) errors.push(why);
    else content.save = raw.content.save as Record<string, unknown>;
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, warnings, file: { schemaVersion: CURRENT_SCHEMA_VERSION, gameType: KITHWARD_TYPE, metadata, appearance, content, settings: {} } };
}

export function blankKithwardFile(): KithwardFile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: KITHWARD_TYPE,
    metadata: { title: "Kithward", description: "A creature-befriending RPG.", author: "Zuno", coverImage: null },
    appearance: { accentColor: "#F2A23A", backgroundPreset: BACKGROUND_PRESETS[1] },
    content: { save: null },
    settings: {},
  };
}
