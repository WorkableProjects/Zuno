import { BACKGROUND_PRESETS, CURRENT_SCHEMA_VERSION, isRecord, type GameFile, type ValidationResult } from "./common";
import { parseCommon } from "./shared";
import { validateUpSave } from "../../games/upcycle/upValidate";
import { UPCYCLE_SAVE_VERSION } from "../../games/upcycle/upEngine";

/**
 * Zuno UPCYCLE files hold one exported run (or nothing, which opens the save-slot screen).
 * The save is data only: it is checked and repaired by games/upcycle/upValidate.ts and never executed.
 */
export const UPCYCLE_TYPE = "upcycle";
export { UPCYCLE_SAVE_VERSION };

export interface UpcycleContent {
  save: Record<string, unknown> | null;
}
export type UpcycleFile = GameFile<UpcycleContent, Record<string, never>>;

export function validateUpcycle(raw: Record<string, unknown>): ValidationResult<UpcycleFile> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { metadata, appearance } = parseCommon(raw, UPCYCLE_TYPE, errors, warnings);
  const content: UpcycleContent = { save: null };
  if (!isRecord(raw.content)) errors.push("The file is missing its content section.");
  else if (raw.content.save !== undefined && raw.content.save !== null) {
    const v = validateUpSave(raw.content.save);
    if (!v.ok) errors.push(...v.errors);
    else {
      warnings.push(...v.warnings);
      content.save = raw.content.save as Record<string, unknown>;
    }
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, warnings, file: { schemaVersion: CURRENT_SCHEMA_VERSION, gameType: UPCYCLE_TYPE, metadata, appearance, content, settings: {} } };
}

export function blankUpcycleFile(): UpcycleFile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: UPCYCLE_TYPE,
    metadata: { title: "UPCYCLE", description: "Climb 50 industries across 10 Acts.", author: "Zuno", coverImage: null },
    appearance: { accentColor: "#E8C25A", backgroundPreset: BACKGROUND_PRESETS[1] },
    content: { save: null },
    settings: {},
  };
}
