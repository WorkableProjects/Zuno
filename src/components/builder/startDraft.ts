import { clearDraft, loadDraft, saveDraft } from "../../app/storage";
import type { GameFile } from "../../game-files/schema/common";
import type { JeopardyFile } from "../../game-files/schema/jeopardy";
import { JEOPARDY_TYPE } from "../../game-files/schema/jeopardy";
import { HEADBANDS_TYPE } from "../../game-files/schema/headbands";
import { LIAR_TYPE } from "../../game-files/schema/liar";
import { RPG_TYPE } from "../../game-files/schema/rpg";
import { DRAWIT_TYPE, FEUD_TYPE, type FeudFile } from "../../game-files/schema/party";
import { feudDraftFromFile } from "../../games/party/partyEditorModel";
import { getEngine } from "../../games/registry";
import { loadGameText } from "../import/loadGame";
import { draftFromFile } from "./editorModel";

/**
 * Where each visual editor keeps its autosaved draft. Jeopardy and Headbands
 * use app/storage; the others use their own localStorage keys.
 */
const LOCAL_KEYS: Record<string, string> = {
  [LIAR_TYPE]: "zuno.draft.liar",
  [RPG_TYPE]: "zuno.draft.rpg",
  [DRAWIT_TYPE]: "zuno.draft.drawit",
  [FEUD_TYPE]: "zuno.draft.feud",
};

function readKey(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** What the editor of this game would store for a loaded file, so it opens on it. */
export function draftForFile(file: GameFile): unknown {
  if (file.gameType === JEOPARDY_TYPE) return draftFromFile(file as JeopardyFile);
  if (file.gameType === FEUD_TYPE) return feudDraftFromFile(file as FeudFile);
  return file;
}

export function hasDraft(gameType: string): boolean {
  if (gameType === JEOPARDY_TYPE) return loadDraft("jeopardy") !== null;
  if (gameType === HEADBANDS_TYPE) return loadDraft("headbands") !== null;
  const key = LOCAL_KEYS[gameType];
  return key ? readKey(key) !== null : false;
}

/** Forgets the saved draft so the editor opens empty. */
export function startBlank(gameType: string): void {
  if (gameType === JEOPARDY_TYPE) return clearDraft("jeopardy");
  if (gameType === HEADBANDS_TYPE) return clearDraft("headbands");
  const key = LOCAL_KEYS[gameType];
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    /* nothing stored */
  }
}

/** Stores a loaded file as the editor draft. False when storage is unavailable. */
export function storeDraft(file: GameFile): boolean {
  const draft = draftForFile(file);
  if (file.gameType === JEOPARDY_TYPE) return saveDraft(draft, "jeopardy");
  if (file.gameType === HEADBANDS_TYPE) return saveDraft(draft, "headbands");
  const key = LOCAL_KEYS[file.gameType];
  if (!key) return false;
  try {
    localStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

/** Downloads the game's sample, validates it and makes it the editor draft. Returns an error message, or null on success. */
export async function startFromSample(gameType: string): Promise<string | null> {
  const filename = getEngine(gameType)?.sampleFile;
  if (!filename) return "This game has no sample.";
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}samples/${filename}`);
    if (!res.ok) throw new Error();
    const result = await loadGameText(await res.text(), filename, gameType);
    if (!result.ok) return result.errors[0] ?? "The sample did not validate.";
    return storeDraft(result.game.file) ? null : "This browser would not save the draft.";
  } catch {
    return "The sample could not be downloaded. Check your connection and try again.";
  }
}
