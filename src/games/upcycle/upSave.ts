/**
 * UPCYCLE saves (PLAN.md §14). Three slots in IndexedDB with a localStorage fallback under
 * zuno.upcycle.slot{1..3}, plus export/import as a .zuno.json file. Mirrors tidewater/twSave.ts:
 * a write is reported only once storage confirms it, the newest readable copy wins on load, and
 * untrusted data is validated and repaired (never executed).
 *
 * Save format history:
 *   v1: first release.
 */
import { CURRENT_SCHEMA_VERSION, LIMITS, isRecord } from "../../game-files/schema/common";
import { UPCYCLE_TYPE, validateUpcycle } from "../../game-files/schema/upcycle";
import { ACTS } from "./upData";
import { UPCYCLE_SAVE_VERSION } from "./upEngine";
import type { UpSave } from "./upTypes";
import { validateUpSave } from "./upValidate";

const DB = "zuno-upcycle";
const STORE = "saves";
const LS_PREFIX = "zuno.upcycle.slot";
export const SETTINGS_KEY = "zuno.upcycle.settings";
export const ACHIEVEMENTS_KEY = "zuno.upcycle.achievements";
export const SLOTS = [1, 2, 3] as const;
export type SlotId = (typeof SLOTS)[number];

export interface SlotInfo {
  slot: SlotId;
  act: number;
  actName: string;
  /** Seconds of play recorded by the engine tick. */
  playedS: number;
  lifetimeEarnings: number;
  finished: boolean;
  ngPlus: number;
  updatedAt: number;
  corrupt?: string;
}
export interface SaveResult {
  ok: boolean;
  error?: string;
}

function isQuota(e: unknown): boolean {
  const x = e as { name?: string; code?: number } | null;
  return !!x && (x.name === "QuotaExceededError" || x.name === "NS_ERROR_DOM_QUOTA_REACHED" || x.code === 22 || x.code === 1014);
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<{ ok: boolean; value: T | null; quota: boolean }> {
  const db = await openDb();
  if (!db) return { ok: false, value: null, quota: false };
  return new Promise((resolve) => {
    let value: T | null = null;
    try {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      req.onsuccess = () => (value = (req.result as T) ?? null);
      tx.oncomplete = () => {
        db.close();
        resolve({ ok: true, value, quota: false });
      };
      const fail = () => {
        const quota = isQuota(tx.error) || isQuota(req.error);
        try {
          db.close();
        } catch {
          /* ignore */
        }
        resolve({ ok: false, value: null, quota });
      };
      tx.onerror = fail;
      tx.onabort = fail;
    } catch (e) {
      resolve({ ok: false, value: null, quota: isQuota(e) });
    }
  });
}

const lsKey = (slot: number) => `${LS_PREFIX}${slot}`;

/** Writes a save. `nowIso` is the time recorded as lastSavedAt. */
export async function writeSave(s: UpSave, nowIso = new Date().toISOString()): Promise<SaveResult> {
  if (!SLOTS.includes(s.slotId)) return { ok: false, error: "That save slot doesn't exist." };
  let text: string;
  try {
    text = JSON.stringify({ ...s, lastSavedAt: nowIso, saveVersion: UPCYCLE_SAVE_VERSION });
  } catch {
    return { ok: false, error: "The save could not be written." };
  }
  const w = await idb("readwrite", (st) => st.put(text, `slot${s.slotId}`));
  if (w.ok) {
    try {
      localStorage.removeItem(lsKey(s.slotId));
    } catch {
      /* ignore */
    }
    return { ok: true };
  }
  try {
    localStorage.setItem(lsKey(s.slotId), text);
    await idb("readwrite", (st) => st.delete(`slot${s.slotId}`));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: w.quota || isQuota(e) ? "Browser storage is full. Export your save to a file to keep it." : "This browser isn't letting UPCYCLE store saves (private mode or blocked site data). Export your save to a file to keep it." };
  }
}

async function readRaw(slot: number): Promise<string[]> {
  const out: string[] = [];
  const r = await idb<string>("readonly", (st) => st.get(`slot${slot}`));
  if (typeof r.value === "string" && r.value) out.push(r.value);
  try {
    const t = localStorage.getItem(lsKey(slot));
    if (t) out.push(t);
  } catch {
    /* ignore */
  }
  return out;
}

export type LoadResult = { status: "ok"; save: UpSave; warnings: string[] } | { status: "empty" } | { status: "corrupt"; reason: string; raw: string };

export async function loadSave(slot: SlotId): Promise<LoadResult> {
  const texts = await readRaw(slot);
  if (!texts.length) return { status: "empty" };
  let best: { save: UpSave; warnings: string[] } | null = null;
  let reason = "The save is damaged.";
  for (const t of texts) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(t);
    } catch {
      reason = "The save is not valid data (it may have been cut off while writing).";
      continue;
    }
    const v = validateUpSave(parsed);
    if (!v.ok) {
      reason = v.errors.join(" ");
      continue;
    }
    v.save.slotId = slot;
    if (!best || Date.parse(v.save.lastSavedAt) > Date.parse(best.save.lastSavedAt)) best = { save: v.save, warnings: v.warnings };
  }
  return best ? { status: "ok", ...best } : { status: "corrupt", reason, raw: texts[0] };
}

export async function deleteSave(slot: SlotId): Promise<void> {
  await idb("readwrite", (st) => st.delete(`slot${slot}`));
  try {
    localStorage.removeItem(lsKey(slot));
  } catch {
    /* ignore */
  }
}

export function slotInfo(s: UpSave): SlotInfo {
  return { slot: s.slotId, act: s.unlockedActs, actName: ACTS[s.unlockedActs - 1].name, playedS: Math.floor(s.tick / 10), lifetimeEarnings: s.lifetimeEarnings, finished: s.finished, ngPlus: s.ngPlus.count, updatedAt: Date.parse(s.lastSavedAt) || 0 };
}

export async function listSlots(): Promise<Array<SlotInfo | null>> {
  const out: Array<SlotInfo | null> = [];
  for (const slot of SLOTS) {
    const r = await loadSave(slot);
    if (r.status === "ok") out.push(slotInfo(r.save));
    else if (r.status === "corrupt") out.push({ slot, act: 0, actName: "", playedS: 0, lifetimeEarnings: 0, finished: false, ngPlus: 0, updatedAt: 0, corrupt: r.reason });
    else out.push(null);
  }
  return out;
}

/** "4 h 12 m" style time played. */
export function formatPlayed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${m} m` : `${m} m`;
}
/** The label on a slot-overwrite button (§14). */
export const overwriteLabel = (i: SlotInfo) => `Overwrite slot ${i.slot} (Act ${i.act}, ${formatPlayed(i.playedS)})`;
/** The first free slot for an import, or null when all three are taken (the slot picker opens). */
export const firstFreeSlot = (slots: Array<SlotInfo | null>): SlotId | null => {
  const k = slots.findIndex((x) => x === null);
  return k < 0 ? null : SLOTS[k];
};

// ---------------------------------------------------------------------------
// Export and import

export function buildExportFile(s: UpSave) {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: UPCYCLE_TYPE,
    metadata: { title: `UPCYCLE · Act ${s.unlockedActs}`, description: `An UPCYCLE run in Act ${s.unlockedActs} (${ACTS[s.unlockedActs - 1].name})`, author: "UPCYCLE", coverImage: null },
    appearance: { accentColor: "#E8C25A", backgroundPreset: "horizon" },
    content: { save: JSON.parse(JSON.stringify(s)) as unknown },
    settings: {},
  };
}
export const exportText = (s: UpSave) => JSON.stringify(buildExportFile(s), null, 1);
export const exportFileName = (s: UpSave) => `upcycle-slot${s.slotId}-act${s.unlockedActs}.zuno.json`;

export type ImportResult = { ok: true; save: UpSave; warnings: string[] } | { ok: false; errors: string[] };

/** Validates an exported file. Nothing is written here; the caller picks a slot afterwards. */
export function importText(text: string): ImportResult {
  if (new Blob([text]).size > LIMITS.maxFileBytes) return { ok: false, errors: ["This file is too large to be an UPCYCLE save."] };
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, "").trim());
  } catch {
    return { ok: false, errors: ["This is not valid JSON."] };
  }
  if (!isRecord(raw)) return { ok: false, errors: ["This file is not a Zuno game file."] };
  if (raw.schemaVersion !== CURRENT_SCHEMA_VERSION) return { ok: false, errors: ["This file uses an unsupported schema version."] };
  if (raw.gameType !== UPCYCLE_TYPE) return { ok: false, errors: ["This file isn't an UPCYCLE save."] };
  const f = validateUpcycle(raw);
  if (!f.ok) return { ok: false, errors: f.errors };
  if (!f.file.content.save) return { ok: false, errors: ["This file has no saved run in it."] };
  const v = validateUpSave(f.file.content.save);
  if (!v.ok) return { ok: false, errors: v.errors };
  return { ok: true, save: v.save, warnings: v.warnings };
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
