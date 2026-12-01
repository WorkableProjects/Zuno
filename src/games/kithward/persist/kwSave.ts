/**
 * Three save slots in IndexedDB with a localStorage fallback, plus export/import as a .zuno.json file.
 * Same guarantees as Tidewater's twSave.ts: a write is reported only once storage confirms it, the newest
 * readable copy wins on load, quota errors are detected, and untrusted data is migrated (never executed).
 *
 * Save format history:
 *   v1: vertical slice (Phase 1).
 *   v2: chapters. `chapter` added; v1 saves are Chapter 1.
 */
import { CURRENT_SCHEMA_VERSION } from "../../../game-files/schema/common";
import { KITHWARD_SAVE_VERSION, KITHWARD_TYPE, checkKithwardSave } from "../../../game-files/schema/kithward";
import { validateGameFileText } from "../../../game-files/schema/validateGameFile";
import { hasItem } from "../data/items";
import { speciesById } from "../data/kith";
import { hasMove } from "../data/moves";
import type { Dir, StatusId } from "../data/types";
import { MAX_LEVEL, movesAt, statsOf, type KithInstance } from "../kith/instance";
import { LOOKS, MEADOW_SIZE, NAME_MAX, PARTY_MAX, START, newSave, type KwSave } from "../state/save";
import { hasMap, mapById } from "../data/maps";
import { CHAPTERS } from "../data/chapters";
import { loadMap, walkable } from "../world/map";

const DB = "zuno-kithward";
const STORE = "saves";
const LS_PREFIX = "zuno.kithward.slot";
export const SLOTS = [1, 2, 3] as const;

/** Old ids → current ids, for content renamed after shipping. Ids are permanent, so this should stay tiny. */
export const RENAMES: { species: Record<string, string>; moves: Record<string, string>; items: Record<string, string> } = { species: {}, moves: {}, items: {} };

export interface SlotInfo {
  slot: number;
  name: string;
  lead: string | null;
  seals: number;
  chapter: number;
  playMs: number;
  area: string;
  updatedAt: number;
  corrupt?: string;
}
export interface SaveResult {
  ok: boolean;
  error?: string;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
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

// ---------------------------------------------------------------------------
// Migration

export type MigrateResult = { ok: true; save: KwSave; notes: string[] } | { ok: false; error: string };

const num = (x: unknown, d: number, lo = -Infinity, hi = Infinity) => (typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d);
const STATUSES: StatusId[] = ["scorch", "soak", "jitter", "drowsy", "rooted", "daunted"];
const DIRS: Dir[] = ["up", "down", "left", "right"];

/** Cleans one stored kith. Returns null when its species can't be read. */
function cleanKith(raw: unknown, fallbackUid: () => string): KithInstance | null {
  if (!isObj(raw) || typeof raw.species !== "string") return null;
  const species = RENAMES.species[raw.species] ?? raw.species;
  const sp = speciesById(species);
  if (!sp) return null;
  const level = Math.floor(num(raw.level, 1, 1, MAX_LEVEL));
  const bloom = Math.floor(num(raw.bloom, 0, 0, 20));
  const k: KithInstance = {
    uid: typeof raw.uid === "string" && raw.uid.length <= 24 ? raw.uid : fallbackUid(),
    species,
    level,
    exp: Math.floor(num(raw.exp, 0, 0, 1e9)),
    hp: 0,
    verve: 0,
    status: typeof raw.status === "string" && STATUSES.includes(raw.status as StatusId) ? (raw.status as StatusId) : null,
    moves: [],
    trait: typeof raw.trait === "string" && sp.traits.includes(raw.trait) ? raw.trait : sp.traits[0],
    bloom,
    lamplit: raw.lamplit === true,
    metAt: typeof raw.metAt === "string" ? raw.metAt.slice(0, 40) : "",
  };
  if (typeof raw.nick === "string" && raw.nick.trim()) k.nick = raw.nick.trim().slice(0, NAME_MAX);
  if (typeof raw.trinket === "string" && hasItem(raw.trinket)) k.trinket = raw.trinket;
  const moves = (Array.isArray(raw.moves) ? raw.moves : []).map((m) => (typeof m === "string" ? RENAMES.moves[m] ?? m : "")).filter((m, i, a) => m && hasMove(m) && a.indexOf(m) === i).slice(0, 4);
  k.moves = moves.length ? moves : movesAt(sp, level);
  const st = statsOf(k);
  k.hp = Math.floor(num(raw.hp, st.hp, 0, st.hp));
  k.verve = Math.floor(num(raw.verve, st.verve, 0, st.verve));
  return k;
}

/**
 * Upgrades an untrusted parsed save to the current shape. Missing fields get defaults from a fresh save;
 * unknown ids are renamed via RENAMES or dropped with a note. Never throws.
 */
export function migrateSave(raw: unknown, slot?: number): MigrateResult {
  try {
    return migrateInner(raw, slot);
  } catch {
    return { ok: false, error: "The save could not be read." };
  }
}

function migrateInner(raw: unknown, slot?: number): MigrateResult {
  const why = checkKithwardSave(raw);
  if (why) return { ok: false, error: why };
  const r = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  const notes: string[] = [];
  const s = newSave(String(r.name), slot ?? Math.floor(num(r.slot, 1, 1, 3)), { seed: Math.floor(num(r.rngSeed, 1, 0, 2 ** 32 - 1)) });
  const from = num(r.saveVersion, 1);
  if (from < KITHWARD_SAVE_VERSION) notes.push(`Upgraded from save format ${from} to ${KITHWARD_SAVE_VERSION}.`);
  s.look = Math.floor(num(r.look, 0, 0, LOOKS.length - 1));
  s.difficulty = r.difficulty === "gentle" || r.difficulty === "wardened" ? r.difficulty : "standard";
  s.playMs = num(r.playMs, 0, 0);
  s.nextUid = Math.floor(num(r.nextUid, 1, 1));
  const uid = () => `k${s.nextUid++}`;

  s.area = typeof r.area === "string" && hasMap(r.area) ? r.area : START.area;
  const pos = Array.isArray(r.pos) ? r.pos : [];
  const px = Math.floor(num(pos[0], -1, -1, 63));
  const py = Math.floor(num(pos[1], -1, -1, 63));
  const onGate = mapById(s.area)!.gates.some((g) => g.at[0] === px && g.at[1] === py);
  if (s.area === r.area && pos.length === 2 && (onGate || walkable(loadMap(mapById(s.area)!), px, py, "down"))) s.pos = [px, py];
  else {
    s.area = START.area;
    s.pos = [...START.pos];
  }
  s.facing = DIRS.includes(r.facing as Dir) ? (r.facing as Dir) : "down";
  s.phaseSteps = Math.floor(num(r.phaseSteps, 600, 0));

  let lost = 0;
  const readList = (list: unknown): KithInstance[] => {
    const out: KithInstance[] = [];
    for (const x of Array.isArray(list) ? list : []) {
      const k = cleanKith(x, uid);
      if (k) out.push(k);
      else lost++;
    }
    return out;
  };
  const party = readList(r.party);
  s.party = party.slice(0, PARTY_MAX);
  const meadows = (Array.isArray(r.commons) ? r.commons : []).map(readList);
  const overflow = party.slice(PARTY_MAX);
  const flat = [...overflow, ...meadows.flat()];
  s.commons = [];
  for (let i = 0; i < flat.length; i += MEADOW_SIZE) s.commons.push(flat.slice(i, i + MEADOW_SIZE));
  if (!s.commons.length) s.commons = [[]];
  const seenUid = new Set<string>();
  for (const k of [...s.party, ...s.commons.flat()]) {
    if (seenUid.has(k.uid)) k.uid = uid();
    seenUid.add(k.uid);
  }
  if (lost) notes.push(`${lost} kith couldn't be read and ${lost === 1 ? "rests" : "rest"} in the Commons as a Lost Note.`);

  s.bag = {};
  if (isObj(r.bag)) {
    for (const [id0, n] of Object.entries(r.bag)) {
      const id = RENAMES.items[id0] ?? id0;
      const c = Math.floor(num(n, 0, 0, 999));
      if (c > 0 && hasItem(id)) s.bag[id] = (s.bag[id] ?? 0) + c;
    }
  }
  if (!s.bag["wardens-lantern"]) s.bag["wardens-lantern"] = 1;
  s.coins = Math.floor(num(r.coins, 0, 0, 9_999_999));
  s.fieldbook = {};
  if (isObj(r.fieldbook)) {
    for (const [id0, e] of Object.entries(r.fieldbook)) {
      const id = RENAMES.species[id0] ?? id0;
      if (!speciesById(id) || !isObj(e)) continue;
      s.fieldbook[id] = { seen: e.seen === true || e.befriended === true, befriended: e.befriended === true, lamplit: e.lamplit === true };
    }
  }
  s.flags = [...new Set((Array.isArray(r.flags) ? r.flags : []).filter((f): f is string => typeof f === "string" && f.length <= 80))];
  s.quests = {};
  if (isObj(r.quests)) for (const [q, n] of Object.entries(r.quests)) if (typeof n === "number" && Number.isFinite(n)) s.quests[q] = Math.floor(n);
  s.seals = Math.floor(num(r.seals, 0, 0, 5));
  // v1 → v2: saves before chapters are Chapter 1; never point past the newest chapter this build knows.
  s.chapter = Math.floor(num(r.chapter, 1, 1, Math.max(1, ...CHAPTERS.map((c) => c.id))));
  s.quietSteps = Math.floor(num(r.quietSteps, 0, 0, 300));
  s.bonds = {};
  if (isObj(r.bonds)) for (const [k, v] of Object.entries(r.bonds)) if (/^k\d+\|k\d+$/.test(k) && typeof v === "number") s.bonds[k] = Math.floor(num(v, 0, 0, 10));
  s.rngSeed = Math.floor(num(r.rngSeed, s.rngSeed, 0, 2 ** 32 - 1)) >>> 0;
  if (isObj(r.settings)) {
    const st = r.settings;
    if (st.textSpeed === "slow" || st.textSpeed === "fast" || st.textSpeed === "normal") s.settings.textSpeed = st.textSpeed;
    if (st.battleAnim === "fast" || st.battleAnim === "off" || st.battleAnim === "full") s.settings.battleAnim = st.battleAnim;
    if (typeof st.sfx === "boolean") s.settings.sfx = st.sfx;
    if (st.touchSide === "left" || st.touchSide === "right") s.settings.touchSide = st.touchSide;
  }
  s.notices = [...(Array.isArray(r.notices) ? r.notices.filter((n): n is string => typeof n === "string").slice(0, 5) : []), ...notes.filter((n) => n.includes("Lost Note"))];
  s.updatedAt = num(r.updatedAt, 0, 0);
  // A game that never reached the starter table restarts at home.
  if (!s.party.length && s.commons.flat().length) s.party.push(s.commons[0].shift()!);
  return { ok: true, save: s, notes };
}

// ---------------------------------------------------------------------------
// Slots

const lsKey = (slot: number) => `${LS_PREFIX}${slot}`;

export async function writeSave(s: KwSave): Promise<SaveResult> {
  if (!SLOTS.includes(s.slot as 1 | 2 | 3)) return { ok: false, error: "That save slot doesn't exist." };
  const prev = s.updatedAt;
  s.updatedAt = Date.now();
  s.saveVersion = KITHWARD_SAVE_VERSION;
  let text: string;
  try {
    text = JSON.stringify(s);
  } catch {
    s.updatedAt = prev;
    return { ok: false, error: "The save could not be written." };
  }
  const w = await idb("readwrite", (st) => st.put(text, `slot${s.slot}`));
  if (w.ok) {
    try {
      localStorage.removeItem(lsKey(s.slot));
    } catch {
      /* ignore */
    }
    return { ok: true };
  }
  try {
    localStorage.setItem(lsKey(s.slot), text);
    await idb("readwrite", (st) => st.delete(`slot${s.slot}`));
    return { ok: true };
  } catch (e) {
    s.updatedAt = prev;
    return { ok: false, error: w.quota || isQuota(e) ? "Browser storage is full. Export your save to a file to keep it." : "This browser isn't letting Kithward store saves (private mode or blocked site data). Export your save to a file to keep it." };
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

export type LoadResult = { status: "ok"; save: KwSave; notes: string[] } | { status: "empty" } | { status: "corrupt"; reason: string; raw: string };

export async function loadSave(slot: number): Promise<LoadResult> {
  const texts = await readRaw(slot);
  if (!texts.length) return { status: "empty" };
  let best: { save: KwSave; notes: string[] } | null = null;
  let reason = "The save is damaged.";
  for (const t of texts) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(t);
    } catch {
      reason = "The save is not valid data (it may have been cut off while writing).";
      continue;
    }
    const m = migrateSave(parsed, slot);
    if (!m.ok) {
      reason = m.error;
      continue;
    }
    if (!best || m.save.updatedAt > best.save.updatedAt) best = { save: m.save, notes: m.notes };
  }
  return best ? { status: "ok", ...best } : { status: "corrupt", reason, raw: texts[0] };
}

export async function deleteSave(slot: number): Promise<void> {
  await idb("readwrite", (st) => st.delete(`slot${slot}`));
  try {
    localStorage.removeItem(lsKey(slot));
  } catch {
    /* ignore */
  }
}

export async function listSlots(): Promise<Array<SlotInfo | null>> {
  const out: Array<SlotInfo | null> = [];
  for (const slot of SLOTS) {
    const r = await loadSave(slot);
    if (r.status === "ok") out.push(slotInfo(r.save));
    else if (r.status === "corrupt") out.push({ slot, name: "Unreadable save", lead: null, seals: 0, chapter: 1, playMs: 0, area: "", updatedAt: 0, corrupt: r.reason });
    else out.push(null);
  }
  return out;
}

export function slotInfo(s: KwSave): SlotInfo {
  return { slot: s.slot, name: s.name, lead: s.party[0]?.species ?? null, seals: s.seals, chapter: s.chapter, playMs: s.playMs, area: s.area, updatedAt: s.updatedAt };
}

/** Raw text of a slot, for "Export raw" on a corrupt slot. */
export async function rawSlotText(slot: number): Promise<string | null> {
  return (await readRaw(slot))[0] ?? null;
}

// ---------------------------------------------------------------------------
// Export and import

export function buildExportFile(s: KwSave) {
  const copy = JSON.parse(JSON.stringify(s)) as KwSave;
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: KITHWARD_TYPE,
    metadata: { title: `${s.name} · Chapter ${s.chapter} · ${s.seals} seals`, description: `${s.name}'s Kithward save`, author: s.name, coverImage: null },
    appearance: { accentColor: "#F2A23A", backgroundPreset: "horizon" },
    content: { save: copy },
    settings: {},
  };
}
export const exportText = (s: KwSave) => JSON.stringify(buildExportFile(s), null, 1);
export const exportFileName = (s: KwSave) => `kithward-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "apprentice"}.zuno.json`;

export type ImportResult = { ok: true; save: KwSave; warnings: string[] } | { ok: false; errors: string[] };

export function importText(text: string): ImportResult {
  const v = validateGameFileText(text, KITHWARD_TYPE);
  if (!v.ok) return { ok: false, errors: v.errors };
  const k = (v.file as { content: { save: unknown } }).content.save;
  if (!k) return { ok: false, errors: ["This file has no saved apprentice in it."] };
  const m = migrateSave(k);
  if (!m.ok) return { ok: false, errors: [m.error] };
  return { ok: true, save: m.save, warnings: [...(v.warnings ?? []), ...m.notes] };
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
