/**
 * Three save slots in IndexedDB with a localStorage fallback, plus export/import as a .zuno.json file.
 * Same guarantees as Gridiron GM's saves: a write is reported only once storage confirms it, the newest
 * readable copy wins on load, and untrusted data is migrated (never executed).
 *
 * Save format history:
 *   v1: first release.
 *   v2: RNG pets (variants, several active pets), enchant rolls, upgrades, rebirth and the legacy tree.
 *       `activePet` became `activePets`.
 *   v3: huge pets (`huge`) and pet traits (`trait`) from the pet enchant machine.
 *   v4: ten zones folded into five bigger ones (ZONE_MERGE); old zone ids are mapped on load.
 *   v5: fish modifiers (`mod` on catches, `mods` in the Fishdex) and auto-fishing stats.
 *   v6: up to thirty stacking mutations per catch (`mods`), Usain speed, giant fish.
 *   v7 (5.0): seasons, rod mastery, pantry and buffs, collections, trophies, titles, Sunken Archive.
 */
import { FISH_KEY } from "../scenes/stage/fishKey";
import { CURRENT_SCHEMA_VERSION } from "../../game-files/schema/common";
import { TIDEWATER_SAVE_VERSION, TIDEWATER_TYPE, checkTidewaterSave } from "../../game-files/schema/tidewater";
import { validateGameFileText } from "../../game-files/schema/validateGameFile";
import { BIOMES, FISH_MODS, GEAR_SLOTS, PARTS, PET_TRAITS, SPECIES, zoneOf } from "./twData";
import { ARCHIVE_UNLOCK_NOTES, NOTE_IDS, TROPHY_MAX } from "./twArchive";
import { newSave, type TwSave } from "./twEngine";

const DB = "zuno-tidewater";
const STORE = "saves";
const LS_PREFIX = "zuno.tidewater.slot";
export const SLOTS = [1, 2, 3] as const;

export interface SlotInfo {
  slot: number;
  name: string;
  level: number;
  day: number;
  dex: number;
  biome: string;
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

export type MigrateResult = { ok: true; save: TwSave; notes: string[] } | { ok: false; error: string };

const num = (x: unknown, d: number, lo = -Infinity, hi = Infinity) => (typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d);

/**
 * Upgrades an untrusted parsed save to the current shape. Missing fields get defaults from a fresh save;
 * unknown ids (removed content) are dropped so the game never looks up something that isn't there.
 */
export function migrateSave(raw: unknown, slot?: number): MigrateResult {
  const why = checkTidewaterSave(raw);
  if (why) return { ok: false, error: why };
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  } catch {
    return { ok: false, error: "The save can't be copied." };
  }
  const notes: string[] = [];
  const base = newSave(String(r.name), slot ?? num(r.slot, 1, 1, 3), () => 0.5);
  const s = { ...base, ...r } as unknown as TwSave;
  const from = num(r.saveVersion, 1);
  if (from < TIDEWATER_SAVE_VERSION) notes.push(`Upgraded from save format ${from} to ${TIDEWATER_SAVE_VERSION}.`);
  s.saveVersion = TIDEWATER_SAVE_VERSION;
  s.slot = slot ?? num(r.slot, 1, 1, 3);
  s.level = Math.floor(num(r.level, 1, 1, 70));
  s.coins = Math.floor(num(r.coins, 0, 0, 1e12));
  s.glass = Math.floor(num(r.glass, 0, 0, 1e9));
  s.xp = num(r.xp, 0, 0);
  s.perkPoints = Math.floor(num(r.perkPoints, 0, 0, 200));
  s.day = Math.floor(num(r.day, 1, 1));
  s.minute = num(r.minute, 360, 0, 1439);
  s.updatedAt = num(r.updatedAt, 0);
  s.nextId = Math.floor(num(r.nextId, 1000, 1));
  for (const k of ["perks", "bait", "dex", "equipped"] as const) if (!isObj(r[k])) (s as unknown as Record<string, unknown>)[k] = { ...(base[k] as object) };
  for (const k of ["ownedParts", "gear", "pets", "eggs", "visited", "bucket", "aquarium", "feats", "quests", "log"] as const) if (!Array.isArray(r[k])) (s as unknown as Record<string, unknown>)[k] = [...(base[k] as unknown[])];
  if (!isObj(r.rodMastery)) s.rodMastery = {};
  if (!isObj(r.pantry)) s.pantry = {};
  if (!Array.isArray(r.buffs)) s.buffs = [];
  if (!Array.isArray(r.collections)) s.collections = [];
  if (!Array.isArray(r.trophies)) s.trophies = [];
  if (typeof r.title !== "string") s.title = null;
  {
    const a = isObj(r.archive) ? r.archive : {};
    const notes = Array.isArray(a.notes) ? [...new Set((a.notes as unknown[]).filter((x): x is string => typeof x === "string" && NOTE_IDS.includes(x)))] : [];
    s.archive = { notes, unlocked: a.unlocked === true || notes.length >= ARCHIVE_UNLOCK_NOTES, legendaryCaught: a.legendaryCaught === true };
  }
  s.collections = (r.collections as unknown[] | undefined)?.filter((x): x is string => typeof x === "string") ?? s.collections;
  s.trophies = (Array.isArray(r.trophies) ? (r.trophies as unknown[]) : []).filter((c): c is TwSave["trophies"][number] => isObj(c) && typeof c.uid === "string" && typeof c.species === "string" && typeof c.weight === "number" && SPECIES.some((x) => x.id === c.species)).slice(0, TROPHY_MAX);
  if (s.title && !(Array.isArray(r.cosmetics) ? r.cosmetics : []).includes(`title:${s.title}`)) s.title = null;
  s.pantry = Object.fromEntries(Object.entries(s.pantry).filter(([, n]) => typeof n === "number" && n > 0).map(([k, n]) => [k, Math.floor(n)]));
  if (!Array.isArray(r.cosmetics)) (s as unknown as Record<string, unknown>).cosmetics = [];
  if (!Array.isArray(r.festivalsDone)) (s as unknown as Record<string, unknown>).festivalsDone = [];
  s.stats = { ...base.stats, ...(isObj(r.stats) ? (r.stats as object) : {}) };
  s.settings = { ...base.settings, ...(isObj(r.settings) ? (r.settings as object) : {}) };
  s.settings.autoSell = Math.floor(num(s.settings.autoSell, 0, 0, 6));
  if (!isObj(r.market)) s.market = base.market;
  const partIds = new Set(PARTS.map((p) => p.id));
  s.ownedParts = s.ownedParts.filter((id) => typeof id === "string" && partIds.has(id));
  for (const id of base.ownedParts) if (!s.ownedParts.includes(id)) s.ownedParts.push(id);
  s.rods = (s.rods as unknown[]).filter(isObj).map((x) => x as unknown as TwSave["rods"][number]).filter((rod) => typeof rod.id === "string" && isObj(rod.parts) && Object.values(rod.parts).every((p) => partIds.has(p as string)));
  for (const rod of s.rods) {
    if (!isObj(rod.enchants)) rod.enchants = {};
    rod.name = typeof rod.name === "string" ? rod.name.slice(0, 24) : "Rod";
    rod.color = typeof rod.color === "string" && /^#[0-9a-f]{6}$/i.test(rod.color) ? rod.color : "#a27a4b";
    rod.catches = num(rod.catches, 0, 0);
  }
  if (!s.rods.length) {
    s.rods = base.rods;
    notes.push("The rods in this save were damaged, so a starter rod was given back.");
  }
  if (!s.rods.some((x) => x.id === s.activeRod)) s.activeRod = s.rods[0].id;
  const sp = new Set(SPECIES.map((x) => x.id));
  const okCatch = (c: unknown) => isObj(c) && typeof c.uid === "string" && sp.has(c.species as string) && typeof c.weight === "number";
  s.bucket = s.bucket.filter(okCatch);
  s.aquarium = s.aquarium.filter(okCatch);
  for (const c of [...s.bucket, ...s.aquarium]) {
    const ids = Array.isArray(c.mods) ? c.mods : c.mod ? [c.mod] : [];
    const ok = ids.filter((id, i) => typeof id === "string" && FISH_MODS.some((m) => m.id === id) && ids.indexOf(id) === i);
    delete c.mod;
    if (ok.length) c.mods = ok;
    else delete c.mods;
  }
  for (const k of Object.keys(s.dex)) if (!sp.has(k) || !isObj(s.dex[k])) delete s.dex[k];
  s.biome = zoneOf(String(s.biome));
  if (!BIOMES.some((b) => b.id === s.biome)) s.biome = "pond";
  s.visited = [...new Set((s.visited as unknown[]).filter((x): x is string => typeof x === "string").map(zoneOf))].filter((id) => BIOMES.some((b) => b.id === id));
  for (const c of [...s.bucket, ...s.aquarium]) if (typeof c.biome === "string") c.biome = zoneOf(c.biome);
  for (const q of s.quests) if (q && q.kind === "biome") q.target = zoneOf(q.target);
  if (s.tournament && typeof s.tournament.biome === "string") s.tournament.biome = zoneOf(s.tournament.biome);
  for (const slotName of Object.keys(s.equipped)) if (!GEAR_SLOTS.includes(slotName as never) || !s.gear.includes(s.equipped[slotName as never] as string)) delete s.equipped[slotName as never];
  for (const p of s.pets) {
    if (!["normal", "shiny", "golden", "rainbow"].includes(p.variant)) p.variant = "normal";
    p.level = Math.floor(num(p.level, 1, 1, 20));
    if (p.huge !== true) delete p.huge;
    if (p.trait && !(isObj(p.trait) && PET_TRAITS.some((x) => x.id === p.trait!.id) && typeof p.trait.tier === "number")) delete p.trait;
    else if (p.trait) p.trait.tier = Math.floor(num(p.trait.tier, 1, 1, 3));
  }
  const legacyActive = typeof r.activePet === "string" ? [r.activePet] : [];
  s.activePets = (Array.isArray(r.activePets) ? (r.activePets as unknown[]) : legacyActive).filter((id): id is string => typeof id === "string" && s.pets.some((p) => p.uid === id));
  delete (s as unknown as Record<string, unknown>).activePet;
  for (const k of ["upgrades", "legacy"] as const) if (!isObj(r[k])) s[k] = {};
  s.pearls = Math.floor(num(r.pearls, 0, 0));
  s.rebirths = Math.floor(num(r.rebirths, 0, 0));
  s.bucketCap = Math.floor(num(r.bucketCap, 20, 20, 100));
  s.aquariumSlots = Math.floor(num(r.aquariumSlots, 3, 3, 12));
  s.aquariumDay = Math.floor(num(r.aquariumDay, s.day, 1));
  s.boat = Math.floor(num(r.boat, 0, 0, 4));
  if (s.tournament !== null && !isObj(s.tournament)) s.tournament = null;
  return { ok: true, save: s, notes };
}

// ---------------------------------------------------------------------------
// Slots

const lsKey = (slot: number) => `${LS_PREFIX}${slot}`;

export async function writeSave(s: TwSave): Promise<SaveResult> {
  if (!SLOTS.includes(s.slot as 1 | 2 | 3)) return { ok: false, error: "That save slot doesn't exist." };
  const prev = s.updatedAt;
  s.updatedAt = Date.now();
  s.saveVersion = TIDEWATER_SAVE_VERSION;
  let text: string;
  try {
    text = JSON.stringify(s);
  } catch {
    s.updatedAt = prev;
    return { ok: false, error: "The save could not be written." };
  }
  // The home screen hangs up the fish you have found (scenes/stage/mine.ts).
  try {
    localStorage.setItem(FISH_KEY, String(Object.keys(s.dex).length));
  } catch {
    /* only decoration */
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
    return { ok: false, error: w.quota || isQuota(e) ? "Browser storage is full. Export your save to a file to keep it." : "This browser isn't letting Tidewater store saves (private mode or blocked site data). Export your save to a file to keep it." };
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

export type LoadResult = { status: "ok"; save: TwSave; notes: string[] } | { status: "empty" } | { status: "corrupt"; reason: string };

export async function loadSave(slot: number): Promise<LoadResult> {
  const texts = await readRaw(slot);
  if (!texts.length) return { status: "empty" };
  let best: { save: TwSave; notes: string[] } | null = null;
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
  return best ? { status: "ok", ...best } : { status: "corrupt", reason };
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
    else if (r.status === "corrupt") out.push({ slot, name: "Unreadable save", level: 0, day: 0, dex: 0, biome: "", updatedAt: 0, corrupt: r.reason });
    else out.push(null);
  }
  return out;
}

export function slotInfo(s: TwSave): SlotInfo {
  return { slot: s.slot, name: s.name, level: s.level, day: s.day, dex: Object.keys(s.dex).length, biome: s.biome, updatedAt: s.updatedAt };
}

// ---------------------------------------------------------------------------
// Export and import

export function buildExportFile(s: TwSave) {
  const copy = JSON.parse(JSON.stringify(s)) as TwSave;
  copy.log = copy.log.slice(-40);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gameType: TIDEWATER_TYPE,
    metadata: { title: `${s.name} · Level ${s.level}`, description: `${s.name}'s Tidewater save, day ${s.day}`, author: s.name, coverImage: null },
    appearance: { accentColor: "#2FB8C6", backgroundPreset: "tide" },
    content: { save: copy },
    settings: {},
  };
}
export const exportText = (s: TwSave) => JSON.stringify(buildExportFile(s), null, 1);
export const exportFileName = (s: TwSave) => `tidewater-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "angler"}-day${s.day}.zuno.json`;

export type ImportResult = { ok: true; save: TwSave; warnings: string[] } | { ok: false; errors: string[] };

export function importText(text: string): ImportResult {
  const v = validateGameFileText(text, TIDEWATER_TYPE);
  if (!v.ok) return { ok: false, errors: v.errors };
  const k = (v.file as { content: { save: unknown } }).content.save;
  if (!k) return { ok: false, errors: ["This file has no saved angler in it."] };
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
